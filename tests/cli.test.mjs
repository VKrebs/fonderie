// The scripts as a maintainer and the installed CI run them: a separate Node process, its exit code and its output.
// The behaviour itself is tested in sync.test.mjs, rulesets.test.mjs and gates.test.mjs; here the gate runner also
// meets the real just: reading the recipes, running them, their exit codes and their environment.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, test } from 'vitest';

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '../skills/adopt-fonderie/scripts');

let repo;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fonderie-cli-'));
});
afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

const node = (script, ...args) =>
  spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd: repo, encoding: 'utf8' });

describe('sync.mjs', () => {
  test('installs into the current folder, then --check passes', () => {
    const first = node('sync.mjs', '--name', 'Example product');
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /^created {8}\.github\/workflows\/fonderie\.yml$/m);
    assert.equal(node('sync.mjs', '--check').status, 0);
  });

  test('exits with 1 when --check finds a hand edit', () => {
    node('sync.mjs', '--name', 'Example product');
    writeFileSync(join(repo, '.github/pull_request_template.md'), 'edited\n');
    const result = node('sync.mjs', '--check');
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'fonderie: managed files are out of date; run sync.mjs without --check.\n');
  });

  test('exits with 2 and a message on a mistake', () => {
    const result = node('sync.mjs');
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: --name is required on the first run.\n');
  });
});

describe('rulesets.mjs', () => {
  const ruleset = { name: 'Main', enforcement: 'active' };
  beforeEach(() => {
    mkdirSync(join(repo, '.github/rulesets'), { recursive: true });
    writeFileSync(join(repo, '.github/rulesets/main.json'), JSON.stringify(ruleset));
  });

  test('exits with 0 when GitHub matches the files', () => {
    writeFileSync(join(repo, 'live.json'), JSON.stringify([{ id: 1, ...ruleset }]));
    const result = node('rulesets.mjs', 'check', '--live-file', 'live.json');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'rulesets match .github/rulesets (1 checked).\n');
  });

  test('exits with 1 on drift', () => {
    writeFileSync(join(repo, 'live.json'), '[]');
    assert.equal(node('rulesets.mjs', 'check', '--live-file', 'live.json').status, 1);
  });

  test('exits with 2 and the usage without a command', () => {
    const result = node('rulesets.mjs');
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: usage: rulesets.mjs apply|check [--dir <dir>] [--repo owner/name]\n');
  });

  test('is installed in products unchanged', () => {
    // sync.mjs copies it to .github/fonderie/rulesets.mjs, which the installed CI runs from the product.
    node('sync.mjs', '--name', 'Example product');
    assert.equal(
      readFileSync(join(repo, '.github/fonderie/rulesets.mjs'), 'utf8'),
      readFileSync(join(SCRIPTS, 'rulesets.mjs'), 'utf8'),
    );
  });
});

// Real recipes are slow where just runs them in Windows PowerShell: about 8 seconds for five gates.
describe('gates.mjs with the real just', { timeout: 60_000 }, () => {
  // The recipes call this script: `node tool.mjs <action> [args]`, the same command in PowerShell and in sh.
  const TOOL = [
    "import { appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';",
    "import { dirname } from 'node:path';",
    'const [action, ...args] = process.argv.slice(2);',
    "if (action === 'log') appendFileSync('order.log', args[0] + '\\n');",
    "if (action === 'exit') process.exit(Number(args[0]));",
    "if (action === 'copy') { mkdirSync(dirname(args[1]), { recursive: true }); copyFileSync(args[0], args[1]); }",
    "if (action === 'changed') writeFileSync('changed.txt', readFileSync(process.env.FONDERIE_CHANGED_FILES, 'utf8'));",
    '',
  ].join('\n');
  const JUNIT = '<testsuites><testsuite name="s"><testcase name="adds"/></testsuite></testsuites>\n';
  const MUTATION = JSON.stringify({
    schemaVersion: '2',
    thresholds: { high: 80, low: 60 },
    files: { 'src/a.js': { language: 'javascript', source: '', mutants: [{ id: '1', status: 'Killed' }] } },
  });
  const RECIPES = {
    install: ['log install'],
    'format-check': ['log format-check'],
    lint: ['log lint'],
    test: ['log test', 'copy fixtures/junit.xml reports/tests/junit.xml'],
    mutation: ['log mutation', 'copy fixtures/mutation.json reports/mutation/mutation.json'],
  };

  function product(recipes) {
    const lines = ['set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]', ''];
    for (const [name, commands] of Object.entries(recipes)) {
      lines.push(`${name}:`, ...commands.map((command) => `    node tool.mjs ${command}`), '');
    }
    writeFileSync(join(repo, 'justfile'), lines.join('\n'));
    writeFileSync(join(repo, 'tool.mjs'), TOOL);
    mkdirSync(join(repo, 'fixtures'));
    writeFileSync(join(repo, 'fixtures/junit.xml'), JUNIT);
    writeFileSync(join(repo, 'fixtures/mutation.json'), MUTATION);
  }
  // The runner as the ci recipe runs it, without the variables of the CI running these tests.
  const gates = (env = {}) => {
    const base = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^(FONDERIE_|GITHUB_STEP_SUMMARY$)/.test(key)),
    );
    return spawnSync(process.execPath, [join(SCRIPTS, 'gates.mjs')], {
      cwd: repo,
      encoding: 'utf8',
      env: { ...base, ...env },
    });
  };
  const rows = (text) => Object.fromEntries([...text.matchAll(/^\| ([a-z-]+) \| (.+) \|$/gm)].map((m) => m.slice(1)));
  const order = () => readFileSync(join(repo, 'order.log'), 'utf8').trim().split(/\r?\n/);

  test('runs every gate and exits with 0 when they pass', () => {
    product(RECIPES);
    const result = gates();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(order(), ['install', 'format-check', 'lint', 'test', 'mutation']);
    assert.deepEqual(Object.values(rows(result.stdout)), ['passed', 'passed', 'passed', 'passed', 'passed']);
  });

  test('exits with 1 when a recipe fails, after running the other gates', () => {
    product({ ...RECIPES, lint: ['log lint', 'exit 3'] });
    const result = gates();
    assert.equal(result.status, 1);
    assert.deepEqual(order(), ['install', 'format-check', 'lint', 'test', 'mutation']);
    assert.equal(rows(result.stdout).lint, 'failed');
  });

  test("reads the justfile's recipes", () => {
    product({ install: RECIPES.install });
    const result = gates();
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /^fonderie: add a `lint` recipe to the justfile, or skip the gate in \.fonderie\.json$/m,
    );
    assert.doesNotMatch(result.stderr, /`install` recipe/);
  });

  test('reports a justfile just cannot read', () => {
    product(RECIPES);
    writeFileSync(join(repo, 'justfile'), 'install:\n    node tool.mjs log install\n~~~\n');
    const result = gates();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^fonderie: just cannot read the justfile: .+/m);
    assert.doesNotMatch(result.stderr, /recipe to the justfile/);
  });

  test('gives the changed files to the mutation recipe', () => {
    const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    git('init', '--quiet', '--initial-branch=main');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'src/a.js'), 'a\n');
    writeFileSync(
      join(repo, '.gitignore'),
      'order.log\nchanged.txt\nreports/\n.cache/\nfixtures/\ntool.mjs\njustfile\n',
    );
    git('add', '.');
    git('commit', '--quiet', '-m', 'base');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    writeFileSync(join(repo, 'src/a.js'), 'a changed\n');
    product({ ...RECIPES, mutation: ['changed', ...RECIPES.mutation.slice(1)] });
    const result = gates({ FONDERIE_BASE_REF: 'origin/main' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(repo, 'changed.txt'), 'utf8'), 'src/a.js\n');
  });
});
