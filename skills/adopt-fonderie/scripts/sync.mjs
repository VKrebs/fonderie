#!/usr/bin/env node
// Installs or updates Fonderie's files in a repository (Fonderie ADR-0002), deterministically.
// Run it from the repository root, or pass --target. Node 18 or later, no dependencies.
//
//   node sync.mjs --name "My product" [--description "..."] [--visibility public|private]
//                 [--agents claude-code,codex] [--fonderie-ref main] [--rulesets true|false] [--target .] [--check]
//
// Answers are stored in .fonderie.json, so later runs need no arguments.
// --check writes nothing and exits with code 1 if any managed file is out of date.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const CONFIG_FILE = '.fonderie.json';
const BEGIN = '<!-- fonderie:begin (managed by Fonderie, do not edit inside this block) -->';
const END = '<!-- fonderie:end -->';
const AGENTS = ['claude-code', 'codex', 'cursor', 'github-copilot', 'opencode'];

// Overwritten on every run: Fonderie owns them.
const MANAGED = [
  ['github/workflows/fonderie.yml', '.github/workflows/fonderie.yml'],
  ['docs/adr/adr-template.md', 'docs/adr/adr-template.md'],
  ['github/pull_request_template.md', '.github/pull_request_template.md'],
];
// Only when rulesets are on: the default branch's protection, as code. Applied by rulesets.mjs, never by this script.
const RULESETS = [['github/rulesets/fonderie-main.json', '.github/rulesets/fonderie-main.json']];
// Only for Claude Code: the reviewer subagents (adapter of the peer-review skill), and CLAUDE.md as a starter.
const CLAUDE_CODE = [
  ['claude/agents/security-reviewer.md', '.claude/agents/security-reviewer.md'],
  ['claude/agents/quality-reviewer.md', '.claude/agents/quality-reviewer.md'],
];
// A managed block inside a file the product owns: [block asset, file, head asset used on creation].
const BLOCKS = [
  ['AGENTS.block.md', 'AGENTS.md', 'AGENTS.head.md'],
  ['CONTRIBUTING.block.md', 'CONTRIBUTING.md', 'CONTRIBUTING.head.md'],
];
// Created only when missing: the product owns them afterwards.
const STARTERS = [
  ['README.md', 'README.md'],
  ['mise.toml', 'mise.toml'],
  ['justfile', 'justfile'],
  ['editorconfig', '.editorconfig'],
  ['gitattributes', '.gitattributes'],
  ['gitignore', '.gitignore'],
  ['renovate.json', 'renovate.json'],
  ['docs/adr/README.md', 'docs/adr/README.md'],
  ['docs/adr/0001-inherit-fonderie-decisions.md', 'docs/adr/0001-inherit-fonderie-decisions.md'],
];
// The product's first ADR is only offered to a repository that has no ADR yet, so numbers never clash.
const INHERIT_ADR = 'docs/adr/0001-inherit-fonderie-decisions.md';
const PRODUCT_SECTION = '\n## Product-specific rules\n\n_Add the rules of this product here, outside the Fonderie block._\n';

function fail(message) {
  console.error(`fonderie: ${message}`);
  process.exit(2);
}

const { values: args } = parseArgs({
  options: {
    target: { type: 'string', default: '.' },
    name: { type: 'string' },
    description: { type: 'string' },
    visibility: { type: 'string' },
    agents: { type: 'string' },
    'fonderie-ref': { type: 'string' },
    rulesets: { type: 'string' },
    check: { type: 'boolean', default: false },
  },
});

const target = resolve(args.target);
const configPath = join(target, CONFIG_FILE);
const saved = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
const config = {
  name: args.name ?? saved.name,
  description: args.description ?? saved.description ?? '',
  visibility: args.visibility ?? saved.visibility ?? 'public',
  agents: args.agents ? args.agents.split(',').map((a) => a.trim()).filter(Boolean) : saved.agents ?? ['claude-code'],
  fonderieRef: args['fonderie-ref'] ?? saved.fonderieRef ?? 'main',
  rulesets: args.rulesets === undefined ? saved.rulesets ?? true : args.rulesets === 'true',
};
if (args.rulesets !== undefined && !['true', 'false'].includes(args.rulesets)) fail('--rulesets must be true or false.');
if (!config.name) fail('--name is required on the first run.');
if (!['public', 'private'].includes(config.visibility)) fail('--visibility must be public or private.');
const unknown = config.agents.filter((a) => !AGENTS.includes(a));
if (unknown.length) fail(`unknown agents: ${unknown.join(', ')} (known: ${AGENTS.join(', ')}).`);
if (!/^[\w./-]+$/.test(config.fonderieRef)) fail('--fonderie-ref must be a branch, tag or commit.');

const asset = (name) =>
  readFileSync(join(ASSETS, name), 'utf8')
    .replaceAll('@@NAME@@', config.name)
    .replaceAll('@@DESCRIPTION@@', config.description || '_Describe the product in one sentence._')
    .replaceAll('@@VISIBILITY@@', config.visibility)
    .replaceAll('@@FONDERIE_REF@@', config.fonderieRef)
    .replaceAll('@@TODAY@@', new Date().toISOString().slice(0, 10));

const report = [];
let outdated = false;

function write(file, content, status) {
  const path = join(target, file);
  const current = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (current === content) return report.push(['unchanged', file]);
  outdated = true;
  report.push([current === null ? 'created' : status, file]);
  if (args.check) return;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

const managedBlock = (block) => `${BEGIN}\n\n${block.trim()}\n\n${END}`;

function withBlock(existing, block) {
  const managed = managedBlock(block);
  const start = existing.indexOf(BEGIN);
  const end = existing.indexOf(END);
  if (start !== -1 && end > start) return existing.slice(0, start) + managed + existing.slice(end + END.length);
  if (start !== -1 || end !== -1) fail('a Fonderie block marker is missing or out of order; fix it by hand.');
  // No block yet: insert it after the first title, or at the top. The rest of the file is left as is.
  const lines = existing.split('\n');
  const title = lines.findIndex((line) => line.startsWith('# '));
  const at = title === -1 ? 0 : title + 1;
  const before = lines.slice(0, at).join('\n').replace(/\n+$/, '');
  const after = lines.slice(at).join('\n').replace(/^\n+/, '');
  const result = [before, managed, after].filter((part) => part !== '').join('\n\n');
  return result.endsWith('\n') ? result : `${result}\n`;
}

for (const [from, to] of MANAGED) write(to, asset(from), 'updated');
if (config.rulesets) for (const [from, to] of RULESETS) write(to, asset(from), 'updated');
if (config.agents.includes('claude-code')) for (const [from, to] of CLAUDE_CODE) write(to, asset(from), 'updated');

for (const [blockAsset, file, headAsset] of BLOCKS) {
  const path = join(target, file);
  const content = existsSync(path)
    ? withBlock(readFileSync(path, 'utf8'), asset(blockAsset))
    : `${asset(headAsset)}\n${managedBlock(asset(blockAsset))}\n${PRODUCT_SECTION}`;
  write(file, content, 'block updated');
}

const starters = config.agents.includes('claude-code') ? [...STARTERS, ['CLAUDE.md', 'CLAUDE.md']] : STARTERS;
const adrDir = join(target, 'docs', 'adr');
const hasAdrs = existsSync(adrDir) && readdirSync(adrDir).some((file) => /^\d{4}-.+\.md$/.test(file));
for (const [from, to] of starters) {
  if (existsSync(join(target, to))) report.push(['kept', to]);
  else if (to === INHERIT_ADR && hasAdrs) report.push(['skipped', `${to} (the repository already has ADRs)`]);
  else write(to, asset(from), 'created');
}

write(CONFIG_FILE, `${JSON.stringify({ ...config, source: 'https://github.com/vkrebs/fonderie' }, null, 2)}\n`, 'updated');

// The product contract (Fonderie ADR-0001): report what is missing, never overwrite the product's files.
const warnings = [];
const justfile = join(target, 'justfile');
if (!args.check) {
  if (!existsSync(join(target, 'mise.toml'))) warnings.push('mise.toml is missing.');
  if (!existsSync(justfile)) warnings.push('justfile is missing.');
  else if (!/^ci\s*:/m.test(readFileSync(justfile, 'utf8'))) warnings.push('the justfile has no `ci` recipe.');
}

for (const [status, file] of report) console.log(`${status.padEnd(14)} ${file}`);
for (const warning of warnings) console.log(`contract       ${warning}`);
if (args.check && outdated) {
  console.error('fonderie: managed files are out of date; run sync.mjs without --check.');
  process.exit(1);
}
