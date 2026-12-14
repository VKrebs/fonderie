#!/usr/bin/env node
// Installs or updates Fonderie's files in a repository (Fonderie ADR-0002), deterministically.
// Run it from the repository root, or pass --target. Node 18 or later, no dependencies.
//
//   node sync.mjs --name "My product" [--description "..."] [--visibility public|private]
//                 [--agents claude-code,codex] [--rulesets true|false] [--target .] [--check]
//
// Answers are stored in .fonderie.json, so later runs need no arguments.
// --check writes nothing and exits with code 1 if any managed file is out of date.
// Tests import run(), which takes the same arguments and returns the exit code.

import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(SKILL, 'assets');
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
// The drift job of the installed CI runs the rulesets script from the product itself (ADR-0002).
const RULESETS = [
  ['github/rulesets/fonderie-main.json', '.github/rulesets/fonderie-main.json'],
  ['../scripts/rulesets.mjs', '.github/fonderie/rulesets.mjs'],
];
// Only for Claude Code: the reviewer subagents (adapter of the peer-review skill), and CLAUDE.md as a starter.
const CLAUDE_CODE = [
  ['claude/agents/security-reviewer.md', '.claude/agents/security-reviewer.md'],
  ['claude/agents/quality-reviewer.md', '.claude/agents/quality-reviewer.md'],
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
const PRODUCT_SECTION =
  '\n## Product-specific rules\n\n_Add the rules of this product here, outside the Fonderie block._\n';

// A managed block inside a file the product owns. The head asset creates the file when it is missing;
// an existing file keeps everything outside the block.
const MARKDOWN = { begin: BEGIN, end: END };
const HASH = { begin: '# fonderie:begin (managed by Fonderie, do not edit inside this block)', end: '# fonderie:end' };
const BLOCKS = [
  {
    block: 'AGENTS.block.md',
    file: 'AGENTS.md',
    head: 'AGENTS.head.md',
    markers: MARKDOWN,
    // Stryker disable next-line StringLiteral: only 'end' changes where the block goes; this names the default.
    place: 'after-title',
    tail: PRODUCT_SECTION,
  },
  {
    block: 'CONTRIBUTING.block.md',
    file: 'CONTRIBUTING.md',
    head: 'CONTRIBUTING.head.md',
    markers: MARKDOWN,
    // Stryker disable next-line StringLiteral: only 'end' changes where the block goes; this names the default.
    place: 'after-title',
    tail: PRODUCT_SECTION,
  },
  // Fonderie's recipes. Fonderie itself takes its skills from skills/, so it has no update recipe.
  {
    block: 'justfile.block',
    file: 'justfile',
    head: 'justfile',
    markers: HASH,
    place: 'end',
    tail: '',
    skip: (config) => config.fonderieItself,
  },
];
// Before the justfile block existed, the starter justfile held an update-fonderie recipe of its own.
const LEGACY_UPDATE_RECIPE =
  /^(?:# Update Fonderie's and OpenSpec's skills[^\n]*\n)?update-fonderie:[ \t]*\n((?:[ \t]+[^\n]*(?:\n|$))*)/m;
const LEGACY_UPDATE_LINE =
  /^\s*(?:npx (?:--yes )?skills@\S+ update|npx (?:--yes )?@fission-ai\/openspec@\S+ update|@echo "Now ask your agent to run the adopt-fonderie skill[^"]*")\s*$/;

// A problem the maintainer must fix: reported as "fonderie: <message>", exit code 2.
class Failure extends Error {}

function fail(message) {
  throw new Failure(message);
}

const managedBlock = (block, markers) => `${markers.begin}\n\n${block.trim()}\n\n${markers.end}`;

function withBlock(existing, block, spec) {
  const { begin, end } = spec.markers;
  const managed = managedBlock(block, spec.markers);
  const start = existing.indexOf(begin);
  const stop = existing.indexOf(end);
  if (start !== -1 && stop > start) return existing.slice(0, start) + managed + existing.slice(stop + end.length);
  if (start !== -1 || stop !== -1)
    fail(`a Fonderie block marker in ${spec.file} is missing or out of order; fix it by hand.`);
  if (spec.place === 'end') {
    let rest = existing;
    const legacy = rest.match(LEGACY_UPDATE_RECIPE);
    if (legacy) {
      const lines = legacy[1].split('\n').filter((line) => line.trim() !== '');
      if (!lines.every((line) => LEGACY_UPDATE_LINE.test(line))) {
        fail(
          `${spec.file} has its own update-fonderie recipe, which the Fonderie block now provides; rename or remove it.`,
        );
      }
      rest = rest.replace(legacy[0], '');
    }
    return `${rest.replace(/\n+$/, '')}\n\n${managed}\n`;
  }
  // No block yet: insert it after the first title, or at the top. The rest of the file is left as is.
  const lines = existing.split('\n');
  const title = lines.findIndex((line) => line.startsWith('# '));
  const at = title === -1 ? 0 : title + 1;
  const before = lines.slice(0, at).join('\n').replace(/\n+$/, '');
  const after = lines.slice(at).join('\n').replace(/^\n+/, '');
  const result = [before, managed, after].filter((part) => part !== '').join('\n\n');
  return result.endsWith('\n') ? result : `${result}\n`;
}

function sync(argv, stdout, stderr) {
  const { values: args } = parseArgs({
    args: argv,
    options: {
      target: { type: 'string', default: '.' },
      name: { type: 'string' },
      description: { type: 'string' },
      visibility: { type: 'string' },
      agents: { type: 'string' },
      rulesets: { type: 'string' },
      check: { type: 'boolean', default: false },
    },
  });

  const target = resolve(args.target);
  const configPath = join(target, CONFIG_FILE);
  // Stryker disable next-line StringLiteral: JSON.parse reads the file the same as bytes or as text.
  const saved = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
  const config = {
    name: args.name ?? saved.name,
    description: args.description ?? saved.description ?? '',
    visibility: args.visibility ?? saved.visibility ?? 'public',
    agents: args.agents
      ? args.agents
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean)
      : (saved.agents ?? ['claude-code']),
    rulesets: args.rulesets === undefined ? (saved.rulesets ?? true) : args.rulesets === 'true',
    // Only in Fonderie's own repository, set by hand: Fonderie adopts itself without an update recipe.
    ...(saved.fonderieItself === true ? { fonderieItself: true } : {}),
  };
  // The Fonderie commit the skills, and so this script, were installed from (skills-lock.json of the skills CLI).
  // To become a release tag once Fonderie has releases.
  const lockPath = join(target, 'skills-lock.json');
  const fonderieCommit = existsSync(lockPath)
    ? JSON.parse(readFileSync(lockPath, 'utf8')).skills?.['adopt-fonderie']?.commit
    : undefined;
  if (fonderieCommit && !config.fonderieItself) config.fonderieCommit = fonderieCommit;
  if (args.rulesets !== undefined && !['true', 'false'].includes(args.rulesets))
    fail('--rulesets must be true or false.');
  if (!config.name) fail('--name is required on the first run.');
  if (!['public', 'private'].includes(config.visibility)) fail('--visibility must be public or private.');
  const unknown = config.agents.filter((a) => !AGENTS.includes(a));
  if (unknown.length) fail(`unknown agents: ${unknown.join(', ')} (known: ${AGENTS.join(', ')}).`);

  const asset = (name) =>
    readFileSync(join(ASSETS, name), 'utf8')
      .replaceAll('@@NAME@@', config.name)
      .replaceAll('@@DESCRIPTION@@', config.description || '_Describe the product in one sentence._')
      .replaceAll('@@VISIBILITY@@', config.visibility)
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

  for (const [from, to] of MANAGED) write(to, asset(from), 'updated');
  if (config.rulesets) for (const [from, to] of RULESETS) write(to, asset(from), 'updated');
  if (config.agents.includes('claude-code')) for (const [from, to] of CLAUDE_CODE) write(to, asset(from), 'updated');

  for (const spec of BLOCKS) {
    if (spec.skip?.(config)) continue;
    const path = join(target, spec.file);
    const content = existsSync(path)
      ? withBlock(readFileSync(path, 'utf8'), asset(spec.block), spec)
      : `${asset(spec.head).replace(/\n+$/, '')}\n\n${managedBlock(asset(spec.block), spec.markers)}\n${spec.tail}`;
    write(spec.file, content, 'block updated');
  }

  const starters = config.agents.includes('claude-code') ? [...STARTERS, ['CLAUDE.md', 'CLAUDE.md']] : STARTERS;
  const adrDir = join(target, 'docs', 'adr');
  const hasAdrs = existsSync(adrDir) && readdirSync(adrDir).some((file) => /^\d{4}-.+\.md$/.test(file));
  for (const [from, to] of starters) {
    if (existsSync(join(target, to))) report.push(['kept', to]);
    else if (to === INHERIT_ADR && hasAdrs) report.push(['skipped', `${to} (the repository already has ADRs)`]);
    else write(to, asset(from), 'created');
  }

  write(
    CONFIG_FILE,
    `${JSON.stringify({ ...config, source: 'https://github.com/vkrebs/fonderie' }, null, 2)}\n`,
    'updated',
  );

  // The product contract (Fonderie ADR-0001): report what is missing, never overwrite the product's files.
  const warnings = [];
  const justfile = join(target, 'justfile');
  if (!args.check) {
    if (!existsSync(join(target, 'mise.toml'))) warnings.push('mise.toml is missing.');
    if (!existsSync(justfile)) warnings.push('justfile is missing.');
    else if (!/^ci\s*:/m.test(readFileSync(justfile, 'utf8'))) warnings.push('the justfile has no `ci` recipe.');
  }

  for (const [status, file] of report) stdout.write(`${status.padEnd(14)} ${file}\n`);
  for (const warning of warnings) stdout.write(`contract       ${warning}\n`);
  if (args.check && outdated) {
    stderr.write('fonderie: managed files are out of date; run sync.mjs without --check.\n');
    return 1;
  }
  return 0;
}

export function run(argv, { stdout = process.stdout, stderr = process.stderr } = {}) {
  try {
    return sync(argv, stdout, stderr);
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    stderr.write(`fonderie: ${error.message}\n`);
    return 2;
  }
}

// Run from the command line, not when imported. import.meta.main needs Node 22.18 or later.
// Stryker disable all: the command line runs in another process, tested by tests/cli.test.mjs.
// Older Node: compare real paths, so a symlink or a differently cased path still runs the script.
const main =
  import.meta.main ??
  (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)));
if (main) process.exitCode = run(process.argv.slice(2));
