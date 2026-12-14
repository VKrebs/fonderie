#!/usr/bin/env node
// Keeps a repository's rulesets as code (Fonderie ADR-0004): one GitHub ruleset per file in .github/rulesets/,
// in the JSON format of GitHub's REST API (the same as GitHub's ruleset export). Node 18 or later, no dependencies.
//
//   node rulesets.mjs apply [--dir .github/rulesets] [--repo owner/name]
//       Creates or updates each ruleset with your signed-in GitHub CLI (gh). Needs admin rights on the repository.
//       Run by a human (through the adopt-fonderie skill), never by CI: CI holds no admin token.
//   node rulesets.mjs check [--dir .github/rulesets] [--repo owner/name]
//       Read-only. Exits with code 1 if GitHub's rulesets differ from the files. Uses GH_TOKEN or GITHUB_TOKEN if set.
//
// --live-file <file> (check only, for tests) reads the live rulesets from a JSON array instead of GitHub.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: 'string', default: '.github/rulesets' },
    repo: { type: 'string' },
    'live-file': { type: 'string' },
  },
});
const command = positionals[0];

function fail(message, code = 2) {
  console.error(`fonderie: ${message}`);
  process.exit(code);
}

if (!['apply', 'check'].includes(command)) fail('usage: rulesets.mjs apply|check [--dir <dir>] [--repo owner/name]');

function loadFiles() {
  if (!existsSync(args.dir)) fail(`${args.dir} does not exist: there is no ruleset to ${command}.`);
  const sets = readdirSync(args.dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({ file, ruleset: JSON.parse(readFileSync(join(args.dir, file), 'utf8')) }));
  if (!sets.length) fail(`${args.dir} holds no ruleset file.`);
  const names = new Set();
  for (const { file, ruleset } of sets) {
    if (!ruleset.name) fail(`${file} has no "name".`);
    if (names.has(ruleset.name)) fail(`two files define the ruleset "${ruleset.name}".`);
    names.add(ruleset.name);
  }
  return sets;
}

function repoFromGit() {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
    return url.match(/github\.com[:/]([^/]+\/[^/]+?)(\.git)?$/)?.[1];
  } catch {
    return undefined;
  }
}

// Arrays of objects are matched by key (rules by type, status checks by context, bypass actors by actor),
// so their order does not matter. Keys GitHub adds that the file does not set are ignored.
function keyOf(item) {
  if (item === null || typeof item !== 'object') return undefined;
  if (item.type !== undefined) return `type:${item.type}`;
  if (item.context !== undefined) return `context:${item.context}`;
  if (item.actor_id !== undefined) return `actor:${item.actor_type}:${item.actor_id}`;
  return undefined;
}

function differences(expected, actual, path) {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return [`${path}: expected a list`];
    const keyed = [...expected, ...actual].every((item) => keyOf(item) !== undefined);
    if (!keyed) {
      const norm = (list) => list.map((item) => JSON.stringify(item)).sort().join('\n');
      return norm(expected) === norm(actual) ? [] : [`${path}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`];
    }
    const found = [];
    for (const item of expected) {
      const match = actual.find((other) => keyOf(other) === keyOf(item));
      if (!match) found.push(`${path}: ${keyOf(item)} is missing`);
      else found.push(...differences(item, match, `${path}[${keyOf(item)}]`));
    }
    for (const other of actual) {
      if (!expected.some((item) => keyOf(item) === keyOf(other))) found.push(`${path}: ${keyOf(other)} is not in the file`);
    }
    return found;
  }
  if (expected !== null && typeof expected === 'object') {
    if (actual === null || typeof actual !== 'object') return [`${path}: expected an object`];
    const found = [];
    for (const [key, value] of Object.entries(expected)) {
      // GitHub returns bypass actors only to tokens with write access to the ruleset.
      if (key === 'bypass_actors' && !(key in actual)) continue;
      if (!(key in actual)) found.push(`${path}.${key}: missing`);
      else found.push(...differences(value, actual[key], `${path}.${key}`));
    }
    return found;
  }
  return expected === actual ? [] : [`${path}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`];
}

function gh(ghArgs, input) {
  return execFileSync('gh', ghArgs, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
}

function apply() {
  const sets = loadFiles();
  try {
    gh(['auth', 'status']);
  } catch {
    fail('the GitHub CLI (gh) is missing or not signed in. Install it and run `gh auth login`, then retry.');
  }
  // gh replaces {owner}/{repo} with the repository of the current folder.
  const repo = args.repo ?? '{owner}/{repo}';
  const live = JSON.parse(gh(['api', `repos/${repo}/rulesets?includes_parents=false&per_page=100`]))
    .filter((ruleset) => ruleset.source_type === 'Repository');
  for (const { file, ruleset } of sets) {
    const existing = live.find((other) => other.name === ruleset.name);
    const body = JSON.stringify(ruleset);
    if (existing) gh(['api', '--method', 'PUT', `repos/${repo}/rulesets/${existing.id}`, '--input', '-'], body);
    else gh(['api', '--method', 'POST', `repos/${repo}/rulesets`, '--input', '-'], body);
    console.log(`${(existing ? 'updated' : 'created').padEnd(14)} ${ruleset.name} (${file})`);
  }
  for (const other of live) {
    if (!sets.some(({ ruleset }) => ruleset.name === other.name)) {
      console.log(`${'not in code'.padEnd(14)} ${other.name} (left as is: add a file for it, or delete it on GitHub)`);
    }
  }
}

async function check() {
  const sets = loadFiles();
  let live;
  if (args['live-file']) {
    live = JSON.parse(readFileSync(args['live-file'], 'utf8'));
  } else {
    const repo = args.repo ?? process.env.GITHUB_REPOSITORY ?? repoFromGit();
    if (!repo) fail('cannot tell which repository to check: pass --repo owner/name.');
    const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
    const api = async (path) => {
      const response = await fetch(`https://api.github.com/${path}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) fail(`GitHub answered ${response.status} for ${path}.`);
      return response.json();
    };
    const list = (await api(`repos/${repo}/rulesets?includes_parents=false&per_page=100`))
      .filter((ruleset) => ruleset.source_type === 'Repository');
    live = await Promise.all(list.map((ruleset) => api(`repos/${repo}/rulesets/${ruleset.id}`)));
  }

  const problems = [];
  for (const { file, ruleset } of sets) {
    const match = live.find((other) => other.name === ruleset.name);
    if (!match) problems.push(`"${ruleset.name}" (${file}) is not applied on GitHub`);
    else problems.push(...differences(ruleset, match, ruleset.name));
  }
  for (const other of live) {
    if (!sets.some(({ ruleset }) => ruleset.name === other.name)) problems.push(`"${other.name}" exists on GitHub but in no file`);
  }

  if (!problems.length) {
    console.log(`rulesets match ${args.dir} (${sets.length} checked).`);
    return;
  }
  for (const problem of problems) console.error(`drift          ${problem}`);
  console.error('fonderie: GitHub differs from the files. Apply them with the adopt-fonderie skill (rulesets.mjs apply), or change the files to match.');
  process.exit(1);
}

if (command === 'apply') apply();
else await check();
