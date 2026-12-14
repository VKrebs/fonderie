#!/usr/bin/env node
// Runs a product's quality gates and checks their evidence (Fonderie ADR-0001), the same on a developer machine and
// in CI. Installed in every product as .fonderie/gates.mjs and run by the `ci` recipe of Fonderie's justfile block.
// Written for Node 18 or later (tested on the Node of mise.toml), no dependencies.
//
//   node .fonderie/gates.mjs
//
// Reads .fonderie.json (mutationMinimum, skippedGates), runs the recipes install, format-check, lint, test,
// mutation and checks with just, checks the JUnit reports in reports/tests/ and the mutation report
// reports/mutation/mutation.json, then prints a summary (also to GITHUB_STEP_SUMMARY when it is set).
// Exits with code 0 when every gate passed or was skipped, 1 otherwise.
// Tests import run(), which takes the same arguments and returns the exit code; they can replace just.

import { spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATES = ['install', 'format-check', 'lint', 'test', 'mutation'];
const SKIPPABLE = ['format-check', 'lint', 'test', 'mutation'];
// The product's other checks: run last when the justfile has the recipe.
const CHECKS = 'checks';
const DEFAULT_MINIMUM = 90;
const TESTS_DIR = 'reports/tests';
const MUTATION_DIR = 'reports/mutation';
const MUTATION_REPORT = `${MUTATION_DIR}/mutation.json`;
const CHANGED_FILES = '.cache/fonderie/changed-files.txt';
const DETECTED = ['Killed', 'Timeout'];
const UNDETECTED = ['Survived', 'NoCoverage'];

// The settings of .fonderie.json this script uses, or the problems that stop the run.
function readSettings(cwd, problems) {
  const path = join(cwd, '.fonderie.json');
  let saved = {};
  if (existsSync(path)) {
    try {
      // Stryker disable next-line StringLiteral: JSON.parse reads the file the same as bytes or as text.
      saved = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      problems.push('.fonderie.json is not valid JSON');
      return { minimum: DEFAULT_MINIMUM, skipped: {} };
    }
  }
  const minimum = saved.mutationMinimum ?? DEFAULT_MINIMUM;
  if (typeof minimum !== 'number' || !(minimum >= 0 && minimum <= 100)) {
    problems.push('mutationMinimum must be a number from 0 to 100');
  }
  const skipped = saved.skippedGates ?? {};
  if (!isObject(skipped)) {
    problems.push('skippedGates must map each gate to its reason');
    return { minimum, skipped: {} };
  }
  for (const [gate, reason] of Object.entries(skipped)) {
    if (!SKIPPABLE.includes(gate)) {
      problems.push(`skippedGates: ${gate} cannot be skipped (${SKIPPABLE.join(', ')} can)`);
    } else if (typeof reason !== 'string' || reason.trim() === '') {
      problems.push(`skippedGates: give the reason for skipping ${gate}`);
    }
  }
  return { minimum, skipped };
}

// Stryker disable all: the real just, which the runner's tests replace with a fake one; tests/cli.test.mjs runs the
// runner with the real just in another process.
const justCli = {
  // The names of the justfile's recipes; throws just's error when it cannot read the justfile.
  recipes(cwd, env) {
    const result = spawnSync('just', ['--summary'], { cwd, env, encoding: 'utf8' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(result.stderr.trim().split('\n')[0]);
    return result.stdout.trim().split(/\s+/);
  },
  // Runs one recipe, its output streamed as it comes; resolves to its exit code.
  run(gate, { cwd, env, stdout, stderr }) {
    return new Promise((done) => {
      const child = spawn('just', [gate], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (chunk) => stdout.write(chunk));
      child.stderr.on('data', (chunk) => stderr.write(chunk));
      child.on('error', (error) => {
        stderr.write(`fonderie: cannot run just: ${error.message}\n`);
        done(1);
      });
      child.on('close', (code) => done(code));
    });
  },
};
// Stryker restore all

function git(cwd, args) {
  // File names as they are, not quoted with escapes when they hold accents or special characters.
  const result = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd, encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : undefined;
}

// The ref the changed files are compared with: FONDERIE_BASE_REF, otherwise the default branch of origin.
function baseOf(cwd, env, problems) {
  if (env.FONDERIE_BASE_REF) {
    // A ref starting with "-" would reach git as an option.
    const known =
      !env.FONDERIE_BASE_REF.startsWith('-') &&
      git(cwd, ['rev-parse', '--verify', '--quiet', `${env.FONDERIE_BASE_REF}^{commit}`]) !== undefined;
    if (!known) {
      problems.push(`FONDERIE_BASE_REF ${env.FONDERIE_BASE_REF} is not a known ref`);
    }
    return env.FONDERIE_BASE_REF;
  }
  return git(cwd, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
}

// Writes the files added, modified or renamed since the base, committed or not, and the untracked files Git does not
// ignore; returns the path of that list.
function writeChangedFiles(cwd, base) {
  const since = git(cwd, ['merge-base', base, 'HEAD']) ?? base;
  const files = new Set();
  for (const args of [
    ['diff', '--name-only', '--diff-filter=AMR', '-M', since],
    ['ls-files', '--others', '--exclude-standard'],
  ]) {
    for (const file of (git(cwd, args) ?? '').split('\n')) if (file) files.add(file);
  }
  const path = join(cwd, CHANGED_FILES);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(
    path,
    [...files]
      .sort()
      .map((file) => `${file}\n`)
      .join(''),
  );
  return path;
}

function xmlFiles(dir, prefix = '') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? xmlFiles(join(dir, entry.name), `${prefix}${entry.name}/`)
        : entry.name.endsWith('.xml')
          ? [`${prefix}${entry.name}`]
          : [],
    );
}

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const MAX_CODE_POINT = 0x10ffff;
// The text with its entities replaced, or undefined when a character reference is not a valid character.
function decode(text) {
  let valid = true;
  const decoded = text.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (entity, name) => {
    if (!name.startsWith('#')) return ENTITIES[name] ?? entity;
    const codePoint = name.startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    if (codePoint > MAX_CODE_POINT) {
      valid = false;
      return entity;
    }
    return String.fromCodePoint(codePoint);
  });
  return valid ? decoded : undefined;
}

// The test cases of a JUnit report, or undefined when the text is not well-formed XML. Only the structure is checked:
// JUnit has several dialects, which all agree on <testcase> and its <failure>, <error> and <skipped> children.
function testCases(text) {
  const body = text
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '');
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
  const open = [];
  const cases = [];
  let roots = 0;
  let position = 0;
  while (position < body.length) {
    const next = body.indexOf('<', position);
    const text = body.slice(position, next === -1 ? undefined : next);
    if (open.length === 0 && text.trim() !== '') return undefined;
    if (next === -1) break;
    tag.lastIndex = next;
    const match = tag.exec(body);
    if (!match) return undefined;
    const [whole, closing, name, attributes, selfClosing] = match;
    position = next + whole.length;
    if (closing) {
      if (attributes.trim() !== '' || selfClosing || open.pop() !== name) return undefined;
      continue;
    }
    if (open.length === 0) roots += 1;
    if (name === 'testcase') {
      const caseName = attributes.match(/\sname\s*=\s*(?:"([^"]*)"|'([^']*)')/);
      const decoded = decode(caseName?.[1] ?? caseName?.[2] ?? '');
      if (decoded === undefined) return undefined;
      cases.push({ name: decoded, failed: false, skipped: false });
    } else if (open.includes('testcase')) {
      if (name === 'failure' || name === 'error') cases.at(-1).failed = true;
      if (name === 'skipped') cases.at(-1).skipped = true;
    }
    if (!selfClosing) open.push(name);
  }
  return open.length === 0 && roots === 1 ? cases : undefined;
}

// The test gate's evidence: its counts and failed tests, or the reason it is missing or invalid.
function testEvidence(cwd) {
  const files = xmlFiles(join(cwd, TESTS_DIR));
  if (!files.length) return { problem: `no test report in ${TESTS_DIR}/` };
  const counts = { passed: 0, failed: 0, skipped: 0, failedNames: [] };
  for (const file of files) {
    const cases = testCases(readFileSync(join(cwd, TESTS_DIR, file), 'utf8'));
    if (!cases) return { problem: `${TESTS_DIR}/${file} is not valid XML` };
    for (const testCase of cases) {
      if (testCase.failed) {
        counts.failed += 1;
        counts.failedNames.push(testCase.name);
      } else if (testCase.skipped) counts.skipped += 1;
      else counts.passed += 1;
    }
  }
  return { counts, problem: counts.passed + counts.failed === 0 ? 'no test ran' : undefined };
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// The mutation score in percent, undefined when there is no mutant, or the reason the report is missing or invalid.
function mutationEvidence(cwd) {
  const path = join(cwd, MUTATION_REPORT);
  if (!existsSync(path)) return { problem: `no mutation report at ${MUTATION_REPORT}` };
  const invalid = { problem: `${MUTATION_REPORT} is not a mutation-testing report` };
  let report;
  try {
    report = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return invalid;
  }
  if (!isObject(report) || report.schemaVersion === undefined || !isObject(report.files)) return invalid;
  let detected = 0;
  let undetected = 0;
  for (const file of Object.values(report.files)) {
    if (!isObject(file) || !Array.isArray(file.mutants)) return invalid;
    for (const mutant of file.mutants) {
      if (!isObject(mutant) || typeof mutant.status !== 'string') return invalid;
      if (DETECTED.includes(mutant.status)) detected += 1;
      if (UNDETECTED.includes(mutant.status)) undetected += 1;
    }
  }
  const total = detected + undetected;
  return { score: total === 0 ? undefined : (detected / total) * 100 };
}

const percent = (value) => `${Number(value.toFixed(2))}%`;

// Test names and skip reasons come from the product: on one line, and in a table cell without a column separator, so
// they cannot forge a line of the summary.
const oneLine = (text) => text.replace(/\s*[\r\n]+\s*/g, ' ');
const cell = (text) => oneLine(text).replaceAll('|', '\\|');

function summary(results, tests, mutation) {
  const lines = ['', 'Quality gates', '', '| Gate | Result |', '| :--- | :--- |'];
  for (const [gate, result] of results) lines.push(`| ${gate} | ${cell(result)} |`);
  if (tests) {
    lines.push('', `Tests: ${tests.passed} passed, ${tests.failed} failed, ${tests.skipped} skipped`);
    if (tests.failedNames.length) {
      lines.push('', 'Failed tests:', ...tests.failedNames.map((name) => `- ${oneLine(name)}`));
    }
  }
  if (mutation) lines.push('', `Mutation score: ${mutation}`);
  return `${lines.join('\n')}\n`;
}

export async function run(
  argv,
  { cwd = process.cwd(), env = process.env, stdout = process.stdout, stderr = process.stderr, just = justCli } = {},
) {
  const problems = [];
  const { minimum, skipped } = readSettings(cwd, problems);
  const fullRun = env.FONDERIE_FULL_RUN === 'true';
  const base = fullRun ? undefined : baseOf(cwd, env, problems);
  let recipes;
  try {
    recipes = just.recipes(cwd, env);
  } catch (error) {
    problems.push(`just cannot read the justfile: ${error.message}`);
    recipes = undefined;
  }
  for (const gate of recipes === undefined ? [] : GATES) {
    if (skipped[gate] !== undefined || recipes.includes(gate)) continue;
    problems.push(
      gate === 'install'
        ? 'add an `install` recipe to the justfile'
        : `add a \`${gate}\` recipe to the justfile, or skip the gate in .fonderie.json`,
    );
  }
  if (problems.length) {
    for (const problem of problems) stderr.write(`fonderie: ${problem}\n`);
    return 1;
  }

  for (const dir of [TESTS_DIR, MUTATION_DIR]) rmSync(join(cwd, dir), { recursive: true, force: true });
  const gates = recipes.includes(CHECKS) ? [...GATES, CHECKS] : GATES;
  const results = new Map();
  let tests;
  let mutation;
  let installFailed = false;
  for (const gate of gates) {
    if (skipped[gate] !== undefined) {
      results.set(gate, `skipped: ${skipped[gate]}`);
      continue;
    }
    if (installFailed) {
      results.set(gate, 'not run');
      continue;
    }
    // Stryker disable next-line ObjectLiteral: only the real just uses the rest of the environment (PATH, for example);
    // tests/cli.test.mjs runs the runner with it in another process.
    const gateEnv = { ...env };
    delete gateEnv.FONDERIE_CHANGED_FILES;
    if (gate === 'mutation' && base !== undefined) gateEnv.FONDERIE_CHANGED_FILES = writeChangedFiles(cwd, base);
    stdout.write(`\n--- just ${gate}\n`);
    const passed = (await just.run(gate, { cwd, env: gateEnv, stdout, stderr })) === 0;
    let result = passed ? 'passed' : 'failed';
    if (gate === 'install') installFailed = !passed;
    if (gate === 'test') {
      const evidence = testEvidence(cwd);
      tests = evidence.counts;
      if (passed && evidence.problem) result = `failed: ${evidence.problem}`;
      else if (passed && tests.failed > 0) result = 'failed';
    }
    if (gate === 'mutation') {
      const evidence = mutationEvidence(cwd);
      if (passed && evidence.problem) result = `failed: ${evidence.problem}`;
      else if (!evidence.problem) {
        const { score } = evidence;
        if (score === undefined) mutation = 'no mutants';
        else if (fullRun) mutation = `${percent(score)} (minimum not applied to a full run)`;
        else {
          mutation = `${percent(score)} (minimum ${minimum}%)`;
          if (passed && score < minimum) {
            result = `failed: mutation score ${percent(score)} is below the minimum of ${minimum}%`;
          }
        }
      }
    }
    results.set(gate, result);
  }

  const text = summary(results, tests, mutation);
  stdout.write(text);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, text);
  return [...results.values()].every((result) => result === 'passed' || result.startsWith('skipped')) ? 0 : 1;
}

// Run from the command line, not when imported. import.meta.main needs Node 22.18 or later.
// Stryker disable all: the command line runs in another process, tested by tests/cli.test.mjs.
// Older Node: compare real paths, so a symlink or a differently cased path still runs the script.
const main =
  import.meta.main ??
  (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)));
if (main) process.exitCode = await run(process.argv.slice(2));
