// Pins what rulesets.mjs does today. It runs in the test process, so mutation testing can tell which tests cover which
// code; tests/cli.test.mjs checks the command line itself. GitHub is replaced: `check` reads its rulesets from
// --live-file or from a fake fetch, and `apply` calls a fake gh that records each call.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, test } from 'vitest';
import { run } from '../skills/adopt-fonderie/scripts/rulesets.mjs';
import { output } from './output.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAIN = JSON.parse(
  readFileSync(join(ROOT, 'skills/adopt-fonderie/assets/github/rulesets/fonderie-main.json'), 'utf8'),
);

let repo;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fonderie-rulesets-'));
  mkdirSync(join(repo, '.github/rulesets'), { recursive: true });
});
afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

const rulesets = async (args, options = {}) => {
  const stdout = output();
  const stderr = output();
  const status = await run(args, { cwd: repo, env: {}, stdout, stderr, ...options });
  return { status, stdout: stdout.text, stderr: stderr.text };
};
const putRuleset = (file, ruleset) => writeFileSync(join(repo, '.github/rulesets', file), JSON.stringify(ruleset));
const check = (live, ...args) => {
  writeFileSync(join(repo, 'live.json'), JSON.stringify(live));
  return rulesets(['check', '--live-file', 'live.json', ...args]);
};
// Git in the throwaway repository; a failing command is ignored, like removing a remote that is not there yet.
const git = (...args) => spawnSync('git', args, { cwd: repo, stdio: 'ignore' });
const copy = (value) => structuredClone(value);
// What GitHub returns for a ruleset: the file's settings plus keys of its own.
const asGitHub = (ruleset, id = 1) => ({
  id,
  source_type: 'Repository',
  source: 'owner/name',
  created_at: '2026-12-01T00:00:00Z',
  ...copy(ruleset),
});
const drift = (result) =>
  result.stderr
    .split('\n')
    .filter((line) => line.startsWith('drift'))
    .map((line) => line.slice(15));

describe('check', () => {
  test('passes when GitHub matches the files, ignoring the keys GitHub adds', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const result = await check([asGitHub(MAIN)]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'rulesets match .github/rulesets (1 checked).\n');
    assert.equal(result.stderr, '');
  });

  test('ignores the order of rules and of required status checks', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.rules.reverse();
    live.rules.find((rule) => rule.type === 'required_status_checks').parameters.required_status_checks.reverse();
    assert.equal((await check([live])).status, 0);
  });

  test('ignores the order of a list of plain values', async () => {
    const ruleset = copy(MAIN);
    ruleset.conditions.ref_name.include = ['~DEFAULT_BRANCH', 'refs/heads/release'];
    putRuleset('fonderie-main.json', ruleset);
    const live = asGitHub(ruleset);
    live.conditions.ref_name.include.reverse();
    assert.equal((await check([live])).status, 0);
  });

  test('ignores bypass actors when GitHub does not return them', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    delete live.bypass_actors;
    assert.equal((await check([live])).status, 0);
  });

  test('fails when a ruleset is not applied on GitHub', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const result = await check([]);
    assert.equal(result.status, 1);
    assert.deepEqual(drift(result), ['"Fonderie: default branch" (fonderie-main.json) is not applied on GitHub']);
    assert.ok(
      result.stderr.endsWith(
        'fonderie: GitHub differs from the files. Apply them with the adopt-fonderie skill (rulesets.mjs apply), or change the files to match.\n',
      ),
    );
    assert.equal(result.stdout, '');
  });

  test('fails when GitHub has a ruleset that is in no file', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const result = await check([asGitHub(MAIN), asGitHub({ name: 'Hand made' }, 2)]);
    assert.equal(result.status, 1);
    assert.deepEqual(drift(result), ['"Hand made" exists on GitHub but in no file']);
  });

  test('fails on a changed setting, and names it', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.enforcement = 'disabled';
    live.rules.find((rule) => rule.type === 'pull_request').parameters.required_review_thread_resolution = false;
    const result = await check([live]);
    assert.equal(result.status, 1);
    assert.deepEqual(drift(result), [
      'Fonderie: default branch.enforcement: "disabled" instead of "active"',
      'Fonderie: default branch.rules[type:pull_request].parameters.required_review_thread_resolution: false instead of true',
    ]);
  });

  test('fails on a missing rule, a rule added on GitHub, and a missing setting', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.rules = live.rules.filter((rule) => rule.type !== 'deletion');
    live.rules.push({ type: 'creation' });
    delete live.target;
    const result = await check([live]);
    assert.equal(result.status, 1);
    assert.deepEqual(drift(result), [
      'Fonderie: default branch.target: missing',
      'Fonderie: default branch.rules: type:deletion is missing',
      'Fonderie: default branch.rules: type:creation is not in the file',
    ]);
  });

  test('fails on a required status check removed on GitHub', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    const checks = live.rules.find((rule) => rule.type === 'required_status_checks').parameters;
    checks.required_status_checks = checks.required_status_checks.filter((c) => c.context !== 'fonderie / just ci');
    assert.deepEqual(drift(await check([live])), [
      'Fonderie: default branch.rules[type:required_status_checks].parameters.required_status_checks: context:fonderie / just ci is missing',
    ]);
  });

  test('matches bypass actors by actor', async () => {
    const ruleset = { ...copy(MAIN), bypass_actors: [{ actor_type: 'Team', actor_id: 7, bypass_mode: 'always' }] };
    putRuleset('fonderie-main.json', ruleset);
    const live = asGitHub(ruleset);
    live.bypass_actors[0].bypass_mode = 'pull_request';
    assert.deepEqual(drift(await check([live])), [
      'Fonderie: default branch.bypass_actors[actor:Team:7].bypass_mode: "pull_request" instead of "always"',
    ]);
  });

  test('fails on a changed list of plain values', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.conditions.ref_name.include = ['refs/heads/main'];
    assert.deepEqual(drift(await check([live])), [
      'Fonderie: default branch.conditions.ref_name.include: ["refs/heads/main"] instead of ["~DEFAULT_BRANCH"]',
    ]);
  });

  test('fails when GitHub has a value where the file has a list or an object', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.rules = 'none';
    live.conditions = null;
    assert.deepEqual(drift(await check([live])), [
      'Fonderie: default branch.conditions: expected an object',
      'Fonderie: default branch.rules: expected a list',
    ]);
    live.rules = asGitHub(MAIN).rules;
    live.conditions = 'none';
    assert.deepEqual(drift(await check([live])), ['Fonderie: default branch.conditions: expected an object']);
  });

  test('reports a bypass actor added on GitHub', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const live = asGitHub(MAIN);
    live.bypass_actors = [{ actor_type: 'Team', actor_id: 7, bypass_mode: 'always' }];
    assert.deepEqual(drift(await check([live])), [
      'Fonderie: default branch.bypass_actors: actor:Team:7 is not in the file',
    ]);
  });

  test('compares a list of other objects as a whole, in any order', async () => {
    const tools = [
      { tool: 'CodeQL', alerts_threshold: 'errors', security_alerts_threshold: 'high_or_higher' },
      { tool: 'Semgrep', alerts_threshold: 'errors', security_alerts_threshold: 'high_or_higher' },
    ];
    const ruleset = copy(MAIN);
    ruleset.rules.push({ type: 'code_scanning', parameters: { code_scanning_tools: tools } });
    putRuleset('fonderie-main.json', ruleset);
    const live = asGitHub(ruleset);
    live.rules.at(-1).parameters.code_scanning_tools.reverse();
    assert.equal((await check([live])).status, 0);
    live.rules.at(-1).parameters.code_scanning_tools[0].alerts_threshold = 'none';
    assert.deepEqual(drift(await check([live])), [
      `Fonderie: default branch.rules[type:code_scanning].parameters.code_scanning_tools: ${JSON.stringify(
        live.rules.at(-1).parameters.code_scanning_tools,
      )} instead of ${JSON.stringify(tools)}`,
    ]);
  });

  test('stops on a ruleset file that is not JSON, as an unexpected error', async () => {
    writeFileSync(join(repo, '.github/rulesets/broken.json'), '{ "name": ');
    await assert.rejects(() => check([]), SyntaxError);
  });

  test('checks every file of the folder, and only its JSON files', async () => {
    putRuleset('fonderie-main.json', MAIN);
    putRuleset('product.json', { name: 'Product', enforcement: 'active' });
    writeFileSync(join(repo, '.github/rulesets/README.md'), 'Not a ruleset.');
    const result = await check([asGitHub(MAIN), asGitHub({ name: 'Product', enforcement: 'active' }, 2)]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'rulesets match .github/rulesets (2 checked).\n');
  });

  test('reads the files from another folder with --dir', async () => {
    mkdirSync(join(repo, 'policies'));
    writeFileSync(join(repo, 'policies/main.json'), JSON.stringify(MAIN));
    const result = await check([asGitHub(MAIN)], '--dir', 'policies');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'rulesets match policies (1 checked).\n');
  });
});

// A fake fetch for GitHub's API: answers each path from `pages`, and records the requests.
function fakeGitHub(pages, status = 200) {
  const requests = [];
  const fetch = async (url, init) => {
    requests.push({ url, headers: init.headers });
    const path = url.replace('https://api.github.com/', '');
    return { ok: status === 200, status, json: async () => pages[path] };
  };
  return { fetch, requests };
}

describe('check against GitHub', () => {
  const LIST = 'repos/owner/name/rulesets?includes_parents=false&per_page=100';
  const pages = {
    [LIST]: [
      { id: 1, name: 'Fonderie: default branch', source_type: 'Repository' },
      { id: 9, name: 'From the organisation', source_type: 'Organization' },
    ],
    'repos/owner/name/rulesets/1': asGitHub(MAIN),
  };

  test('reads the repository rulesets, one by one, with the API version GitHub expects', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const github = fakeGitHub(pages);
    const result = await rulesets(['check', '--repo', 'owner/name'], { fetch: github.fetch });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      github.requests.map((request) => request.url),
      [`https://api.github.com/${LIST}`, 'https://api.github.com/repos/owner/name/rulesets/1'],
    );
    assert.deepEqual(github.requests[0].headers, {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    });
  });

  test("takes the repository from the folder's GitHub remote", async () => {
    putRuleset('fonderie-main.json', MAIN);
    git('init', '--quiet');
    for (const url of [
      'git@github.com:owner/name.git',
      'https://github.com/owner/name.git',
      'https://github.com/owner/name',
    ]) {
      git('remote', 'remove', 'origin');
      git('remote', 'add', 'origin', url);
      const github = fakeGitHub(pages);
      const result = await rulesets(['check'], { fetch: github.fetch });
      assert.equal(result.status, 0, `${url}: ${result.stderr}`);
      assert.equal(github.requests[0].url, `https://api.github.com/${LIST}`, url);
    }
  });

  test('cannot tell the repository from a remote that is not on GitHub', async () => {
    putRuleset('fonderie-main.json', MAIN);
    git('init', '--quiet');
    git('remote', 'add', 'origin', 'https://gitlab.com/owner/name.git');
    const result = await rulesets(['check'], { fetch: fakeGitHub(pages).fetch });
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: cannot tell which repository to check: pass --repo owner/name.\n');
  });

  test('takes the repository from GITHUB_REPOSITORY, and the token from GH_TOKEN first', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const github = fakeGitHub(pages);
    const env = { GITHUB_REPOSITORY: 'owner/name', GH_TOKEN: 'gh-token', GITHUB_TOKEN: 'actions-token' };
    const result = await rulesets(['check'], { fetch: github.fetch, env });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(github.requests[0].headers.Authorization, 'Bearer gh-token');
  });

  test('uses GITHUB_TOKEN when GH_TOKEN is not set', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const github = fakeGitHub(pages);
    const env = { GITHUB_REPOSITORY: 'owner/name', GITHUB_TOKEN: 'actions-token' };
    await rulesets(['check'], { fetch: github.fetch, env });
    assert.equal(github.requests[0].headers.Authorization, 'Bearer actions-token');
  });

  test('prefers --repo to GITHUB_REPOSITORY', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const github = fakeGitHub(pages);
    await rulesets(['check', '--repo', 'owner/name'], {
      fetch: github.fetch,
      env: { GITHUB_REPOSITORY: 'other/repo' },
    });
    assert.equal(github.requests[0].url, `https://api.github.com/${LIST}`);
  });

  test('stops when GitHub refuses', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const github = fakeGitHub(pages, 404);
    const result = await rulesets(['check', '--repo', 'owner/name'], { fetch: github.fetch });
    assert.equal(result.status, 2);
    assert.equal(result.stderr, `fonderie: GitHub answered 404 for ${LIST}.\n`);
  });

  test('stops when it cannot tell the repository', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const result = await rulesets(['check'], { fetch: fakeGitHub(pages).fetch });
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: cannot tell which repository to check: pass --repo owner/name.\n');
  });
});

describe('ruleset files errors', () => {
  test('a missing folder', async () => {
    rmSync(join(repo, '.github/rulesets'), { recursive: true });
    const result = await check([]);
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: .github/rulesets does not exist: there is no ruleset to check.\n');
  });

  test('a folder with no ruleset file', async () => {
    const result = await check([]);
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: .github/rulesets holds no ruleset file.\n');
  });

  test('a ruleset with no name', async () => {
    putRuleset('nameless.json', { enforcement: 'active' });
    const result = await check([]);
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: nameless.json has no "name".\n');
  });

  test('two files with the same ruleset name', async () => {
    putRuleset('a.json', { name: 'Same' });
    putRuleset('b.json', { name: 'Same' });
    const result = await check([]);
    assert.equal(result.status, 2);
    assert.equal(result.stderr, 'fonderie: two files define the ruleset "Same".\n');
  });
});

describe('usage', () => {
  test('requires apply or check', async () => {
    for (const args of [[], ['delete']]) {
      const result = await rulesets(args);
      assert.equal(result.status, 2);
      assert.equal(result.stderr, 'fonderie: usage: rulesets.mjs apply|check [--dir <dir>] [--repo owner/name]\n');
    }
  });
});

// A fake GitHub CLI: records each call with its input, and answers the list of rulesets with `live`.
function fakeGh(live, { signedIn = true } = {}) {
  const calls = [];
  const gh = (args, input) => {
    calls.push({ args, input });
    if (args[0] === 'auth' && !signedIn) throw new Error('not signed in');
    if (args[0] === 'api' && !args.includes('--method')) return JSON.stringify(live);
    return '';
  };
  return { gh, calls };
}

describe('apply', () => {
  test('creates a ruleset that GitHub does not have', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const fake = fakeGh([]);
    const result = await rulesets(['apply'], { gh: fake.gh });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'created        Fonderie: default branch (fonderie-main.json)\n');
    assert.deepEqual(
      fake.calls.map((call) => call.args),
      [
        ['auth', 'status'],
        ['api', 'repos/{owner}/{repo}/rulesets?includes_parents=false&per_page=100'],
        ['api', '--method', 'POST', 'repos/{owner}/{repo}/rulesets', '--input', '-'],
      ],
    );
    assert.deepEqual(JSON.parse(fake.calls[2].input), MAIN);
  });

  test('updates the rulesets with the same name, creates the others, and lists the rulesets in no file', async () => {
    const product = { name: 'Product', enforcement: 'active' };
    putRuleset('fonderie-main.json', MAIN);
    putRuleset('product.json', product);
    const fake = fakeGh([
      { id: 13, name: 'Hand made', source_type: 'Repository' },
      { id: 12, name: 'Fonderie: default branch', source_type: 'Repository' },
      { id: 14, name: 'From the organisation', source_type: 'Organization' },
    ]);
    const result = await rulesets(['apply', '--repo', 'owner/name'], { gh: fake.gh });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      fake.calls.map((call) => call.args),
      [
        ['auth', 'status'],
        ['api', 'repos/owner/name/rulesets?includes_parents=false&per_page=100'],
        ['api', '--method', 'PUT', 'repos/owner/name/rulesets/12', '--input', '-'],
        ['api', '--method', 'POST', 'repos/owner/name/rulesets', '--input', '-'],
      ],
    );
    assert.deepEqual(JSON.parse(fake.calls[2].input), MAIN);
    assert.deepEqual(JSON.parse(fake.calls[3].input), product);
    assert.equal(
      result.stdout,
      'updated        Fonderie: default branch (fonderie-main.json)\n' +
        'created        Product (product.json)\n' +
        'not in code    Hand made (left as is: add a file for it, or delete it on GitHub)\n',
    );
  });

  test('handles the files in the order of their names, whatever order the folder lists them in', async () => {
    for (const name of ['zeta', 'mid', 'alpha']) putRuleset(`${name}.json`, { name });
    const result = await rulesets(['apply'], { gh: fakeGh([]).gh });
    assert.equal(
      result.stdout,
      'created        alpha (alpha.json)\ncreated        mid (mid.json)\ncreated        zeta (zeta.json)\n',
    );
  });

  test('stops when gh is not signed in', async () => {
    putRuleset('fonderie-main.json', MAIN);
    const fake = fakeGh([], { signedIn: false });
    const result = await rulesets(['apply'], { gh: fake.gh });
    assert.equal(result.status, 2);
    assert.equal(
      result.stderr,
      'fonderie: the GitHub CLI (gh) is missing or not signed in. Install it and run `gh auth login`, then retry.\n',
    );
    assert.equal(fake.calls.length, 1);
  });

  test('checks the files before calling gh', async () => {
    const fake = fakeGh([]);
    const result = await rulesets(['apply'], { gh: fake.gh });
    assert.equal(result.status, 2);
    assert.deepEqual(fake.calls, []);
  });
});
