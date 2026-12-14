#!/usr/bin/env node
// Keeps a repository's rulesets as code (Fonderie ADR-0002): one GitHub ruleset per file in .github/rulesets/,
// in the JSON format of GitHub's REST API (the same as GitHub's ruleset export). Node 18 or later, no dependencies.
//
//   node rulesets.mjs apply [--dir .github/rulesets] [--repo owner/name]
//       Creates or updates each ruleset with your signed-in GitHub CLI (gh). Needs admin rights on the repository.
//       Run by a human (through the adopt-fonderie skill), never by CI: CI holds no admin token.
//   node rulesets.mjs check [--dir .github/rulesets] [--repo owner/name]
//       Read-only. Exits with code 1 if GitHub's rulesets differ from the files. Uses GH_TOKEN or GITHUB_TOKEN if set.
//
// --live-file <file> (check only, for tests) reads the live rulesets from a JSON array instead of GitHub.
// Tests import run(), which takes the same arguments and returns the exit code; they can replace gh and fetch.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// A problem the maintainer must fix: reported as "fonderie: <message>", exit code 2.
class Failure extends Error {}

function fail(message) {
  throw new Failure(message);
}

const USAGE = 'usage: rulesets.mjs apply|check [--dir <dir>] [--repo owner/name]';

function loadFiles(dir, shownDir, command) {
  if (!existsSync(dir)) fail(`${shownDir} does not exist: there is no ruleset to ${command}.`);
  // Stryker disable next-line MethodExpression: sorting keeps the output stable where a file system lists files
  // unsorted; the ones tests run on already list them sorted, so no test can tell.
  const sets = readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({ file, ruleset: JSON.parse(readFileSync(join(dir, file), 'utf8')) }));
  if (!sets.length) fail(`${shownDir} holds no ruleset file.`);
  const names = new Set();
  for (const { file, ruleset } of sets) {
    if (!ruleset.name) fail(`${file} has no "name".`);
    if (names.has(ruleset.name)) fail(`two files define the ruleset "${ruleset.name}".`);
    names.add(ruleset.name);
  }
  return sets;
}

function repoFromGit(cwd) {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd, encoding: 'utf8' }).trim();
    return url.match(/github\.com[:/]([^/]+\/[^/]+?)(\.git)?$/)?.[1];
  } catch {
    return undefined;
  }
}

// Arrays of objects are matched by key (rules by type, status checks by context, bypass actors by actor),
// so their order does not matter. Keys GitHub adds that the file does not set are ignored.
function keyOf(item) {
  // Stryker disable next-line ConditionalExpression,LogicalOperator: strings and numbers have no key either way, and
  // GitHub puts no null in a list.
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
      const norm = (list) =>
        list
          .map((item) => JSON.stringify(item))
          .sort()
          .join('\n');
      return norm(expected) === norm(actual)
        ? []
        : [`${path}: ${JSON.stringify(actual)} instead of ${JSON.stringify(expected)}`];
    }
    const found = [];
    for (const item of expected) {
      const match = actual.find((other) => keyOf(other) === keyOf(item));
      if (!match) found.push(`${path}: ${keyOf(item)} is missing`);
      else found.push(...differences(item, match, `${path}[${keyOf(item)}]`));
    }
    for (const other of actual) {
      if (!expected.some((item) => keyOf(item) === keyOf(other)))
        found.push(`${path}: ${keyOf(other)} is not in the file`);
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

function apply({ args, sets, gh, stdout }) {
  try {
    gh(['auth', 'status']);
  } catch {
    fail('the GitHub CLI (gh) is missing or not signed in. Install it and run `gh auth login`, then retry.');
  }
  // gh replaces {owner}/{repo} with the repository of the current folder.
  const repo = args.repo ?? '{owner}/{repo}';
  const live = JSON.parse(gh(['api', `repos/${repo}/rulesets?includes_parents=false&per_page=100`])).filter(
    (ruleset) => ruleset.source_type === 'Repository',
  );
  for (const { file, ruleset } of sets) {
    const existing = live.find((other) => other.name === ruleset.name);
    const body = JSON.stringify(ruleset);
    if (existing) gh(['api', '--method', 'PUT', `repos/${repo}/rulesets/${existing.id}`, '--input', '-'], body);
    else gh(['api', '--method', 'POST', `repos/${repo}/rulesets`, '--input', '-'], body);
    stdout.write(`${(existing ? 'updated' : 'created').padEnd(14)} ${ruleset.name} (${file})\n`);
  }
  for (const other of live) {
    if (!sets.some(({ ruleset }) => ruleset.name === other.name)) {
      stdout.write(
        `${'not in code'.padEnd(14)} ${other.name} (left as is: add a file for it, or delete it on GitHub)\n`,
      );
    }
  }
  return 0;
}

async function check({ args, sets, cwd, env, fetch, stdout, stderr }) {
  let live;
  if (args['live-file']) {
    // Stryker disable next-line StringLiteral: JSON.parse reads the file the same as bytes or as text.
    live = JSON.parse(readFileSync(resolve(cwd, args['live-file']), 'utf8'));
  } else {
    const repo = args.repo ?? env.GITHUB_REPOSITORY ?? repoFromGit(cwd);
    if (!repo) fail('cannot tell which repository to check: pass --repo owner/name.');
    const token = env.GH_TOKEN || env.GITHUB_TOKEN;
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
    const list = (await api(`repos/${repo}/rulesets?includes_parents=false&per_page=100`)).filter(
      (ruleset) => ruleset.source_type === 'Repository',
    );
    live = await Promise.all(list.map((ruleset) => api(`repos/${repo}/rulesets/${ruleset.id}`)));
  }

  const problems = [];
  for (const { file, ruleset } of sets) {
    const match = live.find((other) => other.name === ruleset.name);
    if (!match) problems.push(`"${ruleset.name}" (${file}) is not applied on GitHub`);
    else problems.push(...differences(ruleset, match, ruleset.name));
  }
  for (const other of live) {
    if (!sets.some(({ ruleset }) => ruleset.name === other.name))
      problems.push(`"${other.name}" exists on GitHub but in no file`);
  }

  if (!problems.length) {
    stdout.write(`rulesets match ${args.dir} (${sets.length} checked).\n`);
    return 0;
  }
  for (const problem of problems) stderr.write(`drift          ${problem}\n`);
  stderr.write(
    'fonderie: GitHub differs from the files. Apply them with the adopt-fonderie skill (rulesets.mjs apply), or change the files to match.\n',
  );
  return 1;
}

// Stryker disable all: the real GitHub CLI, which the tests of apply replace.
function ghCli(cwd) {
  return (ghArgs, input) =>
    execFileSync('gh', ghArgs, { cwd, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
}
// Stryker restore all

export async function run(
  argv,
  {
    cwd = process.cwd(),
    env = process.env,
    stdout = process.stdout,
    stderr = process.stderr,
    gh = ghCli(cwd),
    fetch = globalThis.fetch,
  } = {},
) {
  try {
    const { values: args, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        dir: { type: 'string', default: '.github/rulesets' },
        repo: { type: 'string' },
        'live-file': { type: 'string' },
      },
    });
    const command = positionals[0];
    if (!['apply', 'check'].includes(command)) fail(USAGE);
    const sets = loadFiles(resolve(cwd, args.dir), args.dir, command);
    if (command === 'apply') return apply({ args, sets, gh, stdout });
    return await check({ args, sets, cwd, env, fetch, stdout, stderr });
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    stderr.write(`fonderie: ${error.message}\n`);
    return 2;
  }
}

// Run from the command line, not when imported. import.meta.main needs Node 22.18 or later.
// Stryker disable all: the command line runs in another process, tested by tests/cli.test.mjs.
const main = import.meta.main ?? resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url);
if (main) process.exitCode = await run(process.argv.slice(2));
