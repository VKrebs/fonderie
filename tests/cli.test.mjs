// The scripts as a maintainer and the installed CI run them: a separate Node process, its exit code and its output.
// The behaviour itself is tested in sync.test.mjs and rulesets.test.mjs.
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
