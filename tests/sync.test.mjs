// Pins what sync.mjs does today: it runs with a maintainer's arguments, in a throwaway repository, and the tests
// check its exit code, what it prints and what it writes. It runs in the test process, so mutation testing can tell
// which tests cover which code; tests/cli.test.mjs checks the command line itself.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, test } from 'vitest';
import { run as runGates } from '../skills/adopt-fonderie/scripts/gates.mjs';
import { run } from '../skills/adopt-fonderie/scripts/sync.mjs';
import { output } from './output.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'skills/adopt-fonderie/assets');
const BEGIN = '<!-- fonderie:begin (managed by Fonderie, do not edit inside this block) -->';
const END = '<!-- fonderie:end -->';
const HASH_BEGIN = '# fonderie:begin (managed by Fonderie, do not edit inside this block)';

let repo;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fonderie-sync-'));
});
afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

const sync = (...args) => {
  const stdout = output();
  const stderr = output();
  const status = run(['--target', repo, ...args], { stdout, stderr });
  return { status, stdout: stdout.text, stderr: stderr.text };
};
const read = (file) => readFileSync(join(repo, file), 'utf8');
const put = (file, content) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), content);
};
const has = (file) => existsSync(join(repo, file));
// The report: one line per file, "<status> <file>". A file reported twice keeps its first status.
const statuses = (output) =>
  Object.fromEntries(
    output
      .trim()
      .split('\n')
      .filter((line) => !line.startsWith('contract'))
      .map((line) => [line.slice(15), line.slice(0, 15).trim()])
      .reverse(),
  );

describe('first adoption', () => {
  test('installs the managed files, the blocks, the starters and the settings', () => {
    const run = sync('--name', 'Example product', '--description', 'Does one thing.');
    assert.equal(run.status, 0, run.stderr);
    for (const file of [
      '.github/workflows/fonderie.yml',
      'docs/adr/adr-template.md',
      '.github/pull_request_template.md',
      '.github/rulesets/fonderie-main.json',
      '.github/fonderie/rulesets.mjs',
      '.claude/agents/security-reviewer.md',
      '.claude/agents/quality-reviewer.md',
      '.claude/agents/combined-reviewer.md',
      'AGENTS.md',
      'CONTRIBUTING.md',
      'README.md',
      'mise.toml',
      'justfile',
      '.editorconfig',
      '.gitattributes',
      '.gitignore',
      'renovate.json',
      'docs/adr/0001-inherit-fonderie-decisions.md',
      'CLAUDE.md',
      '.fonderie.json',
    ]) {
      assert.ok(has(file), `${file} is missing`);
      assert.equal(statuses(run.stdout)[file], 'created', file);
    }
  });

  test('copies managed files from the assets unchanged', () => {
    sync('--name', 'Example product');
    assert.equal(
      read('.github/workflows/fonderie.yml'),
      readFileSync(join(ASSETS, 'github/workflows/fonderie.yml'), 'utf8'),
    );
    assert.equal(
      read('.github/fonderie/rulesets.mjs'),
      readFileSync(join(ROOT, 'skills/adopt-fonderie/scripts/rulesets.mjs'), 'utf8'),
    );
  });

  test('fills the placeholders with the settings and today', () => {
    sync('--name', 'Example product', '--description', 'Does one thing.');
    const readme = read('README.md');
    assert.match(readme, /Example product/);
    assert.match(readme, /Does one thing\./);
    assert.doesNotMatch(readme, /@@/);
    const today = new Date().toISOString().slice(0, 10);
    assert.match(read('docs/adr/0001-inherit-fonderie-decisions.md'), new RegExp(`^date: ${today}$`, 'm'));
  });

  test('uses a placeholder sentence when there is no description', () => {
    sync('--name', 'Example product');
    assert.match(read('README.md'), /_Describe the product in one sentence\._/);
  });

  test('creates AGENTS.md and CONTRIBUTING.md from their head, the block and a product section', () => {
    sync('--name', 'Example product');
    for (const file of ['AGENTS.md', 'CONTRIBUTING.md']) {
      const content = read(file);
      const head = readFileSync(join(ASSETS, file.replace('.md', '.head.md')), 'utf8')
        .replace(/\n+$/, '')
        .replace('@@NAME@@', 'Example product')
        .replace('@@DESCRIPTION@@', '_Describe the product in one sentence._');
      const block = readFileSync(join(ASSETS, file.replace('.md', '.block.md')), 'utf8').trim();
      assert.ok(content.startsWith(`${head}\n\n${BEGIN}\n\n${block}\n\n${END}\n`), file);
      assert.ok(
        content.endsWith(
          '\n## Product-specific rules\n\n_Add the rules of this product here, outside the Fonderie block._\n',
        ),
        file,
      );
    }
  });

  test('adds the update recipe to the starter justfile in a managed block', () => {
    sync('--name', 'Example product');
    const justfile = read('justfile');
    assert.ok(justfile.includes(`${HASH_BEGIN}\n\n`));
    assert.match(justfile, /^update-fonderie:/m);
    assert.ok(justfile.endsWith('# fonderie:end\n'));
  });

  test('stores the settings with their defaults', () => {
    sync('--name', 'Example product');
    assert.deepEqual(JSON.parse(read('.fonderie.json')), {
      name: 'Example product',
      description: '',
      visibility: 'public',
      agents: ['claude-code'],
      rulesets: true,
      source: 'https://github.com/vkrebs/fonderie',
    });
  });

  test('stores the settings given on the command line', () => {
    sync('--name', 'Example product', '--visibility', 'private', '--agents', 'codex, cursor,', '--rulesets', 'false');
    const saved = JSON.parse(read('.fonderie.json'));
    assert.equal(saved.visibility, 'private');
    assert.deepEqual(saved.agents, ['codex', 'cursor']);
    assert.equal(saved.rulesets, false);
  });

  test('records the Fonderie commit the skills were installed from', () => {
    put('skills-lock.json', JSON.stringify({ skills: { 'adopt-fonderie': { commit: 'abc123' } } }));
    sync('--name', 'Example product');
    assert.equal(JSON.parse(read('.fonderie.json')).fonderieCommit, 'abc123');
  });

  test('records no Fonderie commit when the skills lock does not list adopt-fonderie', () => {
    for (const lock of [{ skills: { openspec: { commit: 'def456' } } }, {}]) {
      put('skills-lock.json', JSON.stringify(lock));
      const run = sync('--name', 'Example product');
      assert.equal(run.status, 0, run.stderr);
      assert.equal(JSON.parse(read('.fonderie.json')).fonderieCommit, undefined);
    }
  });

  test('does not install the rulesets when they are off', () => {
    sync('--name', 'Example product', '--rulesets', 'false');
    assert.ok(!has('.github/rulesets/fonderie-main.json'));
    assert.ok(!has('.github/fonderie/rulesets.mjs'));
  });

  test('installs the Claude Code adapters and CLAUDE.md only for Claude Code', () => {
    sync('--name', 'Example product', '--agents', 'codex');
    assert.ok(!has('.claude/agents/security-reviewer.md'));
    assert.ok(!has('.claude/agents/combined-reviewer.md'));
    assert.ok(!has('CLAUDE.md'));
  });

  test('reports a product contract with nothing missing', () => {
    const run = sync('--name', 'Example product');
    assert.doesNotMatch(run.stdout, /^contract/m);
  });
});

describe('settings errors', () => {
  test('requires a name on the first run', () => {
    const run = sync();
    assert.equal(run.status, 2);
    assert.equal(run.stderr.trim(), 'fonderie: --name is required on the first run.');
    assert.ok(!has('.fonderie.json'));
  });

  test('rejects an unknown visibility', () => {
    const run = sync('--name', 'Example product', '--visibility', 'internal');
    assert.equal(run.status, 2);
    assert.equal(run.stderr.trim(), 'fonderie: --visibility must be public or private.');
  });

  test('rejects unknown agents and lists the known ones', () => {
    const run = sync('--name', 'Example product', '--agents', 'claude-code,emacs,vim');
    assert.equal(run.status, 2);
    assert.equal(
      run.stderr.trim(),
      'fonderie: unknown agents: emacs, vim (known: claude-code, codex, cursor, github-copilot, opencode).',
    );
  });

  test('stops on a settings file that is not JSON, as an unexpected error', () => {
    put('.fonderie.json', '{ name: ');
    assert.throws(() => sync(), SyntaxError);
  });

  test('rejects a rulesets value other than true or false', () => {
    const run = sync('--name', 'Example product', '--rulesets', 'yes');
    assert.equal(run.status, 2);
    assert.equal(run.stderr.trim(), 'fonderie: --rulesets must be true or false.');
  });
});

describe('later runs', () => {
  test('change nothing and need no arguments', () => {
    sync('--name', 'Example product');
    const run = sync();
    assert.equal(run.status, 0, run.stderr);
    const found = new Set(Object.values(statuses(run.stdout)));
    assert.deepEqual([...found].sort(), ['kept', 'unchanged']);
  });

  test('keep the settings saved by the first run', () => {
    sync('--name', 'Example product', '--agents', 'codex', '--rulesets', 'false', '--visibility', 'private');
    const before = read('.fonderie.json');
    sync();
    assert.equal(read('.fonderie.json'), before);
  });

  test('store the settings they change', () => {
    sync('--name', 'Example product', '--rulesets', 'false');
    const run = sync('--rulesets', 'true');
    assert.equal(statuses(run.stdout)['.fonderie.json'], 'updated');
    assert.equal(JSON.parse(read('.fonderie.json')).rulesets, true);
    assert.ok(has('.github/rulesets/fonderie-main.json'));
  });

  test('rewrite the managed files edited by hand', () => {
    sync('--name', 'Example product');
    const files = [
      '.github/workflows/fonderie.yml',
      '.github/rulesets/fonderie-main.json',
      '.claude/agents/quality-reviewer.md',
    ];
    for (const file of files) put(file, 'edited\n');
    const run = sync();
    for (const file of files) assert.equal(statuses(run.stdout)[file], 'updated', file);
    assert.equal(
      read('.github/workflows/fonderie.yml'),
      readFileSync(join(ASSETS, 'github/workflows/fonderie.yml'), 'utf8'),
    );
  });

  test('keep the starters the product changed', () => {
    sync('--name', 'Example product');
    put('README.md', '# Mine\n');
    const run = sync();
    assert.equal(statuses(run.stdout)['README.md'], 'kept');
    assert.equal(read('README.md'), '# Mine\n');
  });

  test('rewrite only the block of a file the product owns', () => {
    sync('--name', 'Example product');
    const original = read('AGENTS.md');
    const edited = original.replace(BEGIN, `Before.\n\n${BEGIN}\n\nEdited inside.`).replace(END, `${END}\n\nAfter.`);
    put('AGENTS.md', edited);
    const run = sync();
    assert.equal(statuses(run.stdout)['AGENTS.md'], 'block updated');
    const result = read('AGENTS.md');
    assert.ok(!result.includes('Edited inside.'));
    assert.ok(result.includes(`Before.\n\n${BEGIN}`));
    assert.ok(result.includes(`${END}\n\nAfter.`));
  });

  test('leave in place the adapters of an agent no longer listed', () => {
    sync('--name', 'Example product');
    sync('--agents', 'codex');
    assert.ok(has('.claude/agents/security-reviewer.md'));
  });
});

describe('--check', () => {
  test('passes and writes nothing when everything is up to date', () => {
    sync('--name', 'Example product');
    const run = sync('--check');
    assert.equal(run.status, 0, run.stderr);
  });

  test('fails on a hand edit and leaves the file as is', () => {
    sync('--name', 'Example product');
    put('.github/pull_request_template.md', 'edited\n');
    const run = sync('--check');
    assert.equal(run.status, 1);
    assert.equal(run.stderr.trim(), 'fonderie: managed files are out of date; run sync.mjs without --check.');
    assert.equal(statuses(run.stdout)['.github/pull_request_template.md'], 'updated');
    assert.equal(read('.github/pull_request_template.md'), 'edited\n');
  });

  test('fails on a hand edit inside a managed block', () => {
    sync('--name', 'Example product');
    put('CONTRIBUTING.md', read('CONTRIBUTING.md').replace(`${BEGIN}\n\n`, `${BEGIN}\n\nEdited.\n`));
    assert.equal(sync('--check').status, 1);
  });

  test('fails on a missing file and does not create it', () => {
    sync('--name', 'Example product');
    rmSync(join(repo, '.claude/agents/quality-reviewer.md'));
    const run = sync('--check');
    assert.equal(run.status, 1);
    assert.equal(statuses(run.stdout)['.claude/agents/quality-reviewer.md'], 'created');
    assert.ok(!has('.claude/agents/quality-reviewer.md'));
  });

  test('ignores the starters the product changed', () => {
    sync('--name', 'Example product');
    put('mise.toml', '[tools]\n');
    assert.equal(sync('--check').status, 0);
  });

  test('does not report the product contract', () => {
    sync('--name', 'Example product');
    rmSync(join(repo, 'mise.toml'));
    const run = sync('--check');
    assert.doesNotMatch(run.stdout, /^contract/m);
  });
});

describe('an existing repository', () => {
  test('gets the block after the first title of its AGENTS.md, the rest kept', () => {
    put('AGENTS.md', 'Intro.\n\n# My product\n\n\nOur rules.\n\nMore rules.\n');
    sync('--name', 'Example product');
    const content = read('AGENTS.md');
    assert.ok(content.startsWith(`Intro.\n\n# My product\n\n${BEGIN}\n\n`));
    assert.ok(content.endsWith(`${END}\n\nOur rules.\n\nMore rules.\n`));
  });

  test('gets the block after a title on its second line', () => {
    put('AGENTS.md', 'Intro.\n# My product\nOur rules.\n\nMore rules.\n');
    sync('--name', 'Example product');
    const content = read('AGENTS.md');
    assert.ok(content.startsWith(`Intro.\n# My product\n\n${BEGIN}\n\n`));
    assert.ok(content.endsWith(`${END}\n\nOur rules.\n\nMore rules.\n`));
  });

  test('gets the block at the top of a file with no title', () => {
    put('CONTRIBUTING.md', 'Be kind.');
    sync('--name', 'Example product');
    const content = read('CONTRIBUTING.md');
    assert.ok(content.startsWith(`${BEGIN}\n\n`));
    assert.ok(content.endsWith(`${END}\n\nBe kind.\n`));
  });

  test('gets the block in an empty file', () => {
    put('AGENTS.md', '');
    sync('--name', 'Example product');
    const content = read('AGENTS.md');
    assert.ok(content.startsWith(`${BEGIN}\n\n`));
    assert.ok(content.endsWith(`${END}\n`));
  });

  test('gets the justfile block at the end of its justfile', () => {
    put('justfile', 'test:\n    cargo test\n\n\n');
    sync('--name', 'Example product');
    const content = read('justfile');
    assert.ok(content.startsWith(`test:\n    cargo test\n\n${HASH_BEGIN}\n\n`));
    assert.ok(content.endsWith('# fonderie:end\n'));
  });

  // The update recipe of the starter justfile, in each version Fonderie shipped before the justfile block.
  const COMMENT = "# Update Fonderie's and OpenSpec's skills, then ask your agent to run the adopt-fonderie skill.";
  const ECHO = '    @echo "Now ask your agent to run the adopt-fonderie skill to refresh Fonderie\'s managed files."';
  const LEGACY_RECIPES = [
    ['update-fonderie:', '    npx skills@latest update', '    npx @fission-ai/openspec@latest update', ECHO],
    ['update-fonderie:', '    npx skills@latest update', '    npx --yes @fission-ai/openspec@2 update', ECHO],
    ['update-fonderie:', '    npx --yes skills@1 update', '    npx --yes @fission-ai/openspec@2 update', ECHO],
  ];
  const BLOCK_AT_END = `test:\n    cargo test\n\n${HASH_BEGIN}`;

  test('loses the update recipe of an older Fonderie, replaced by the block', () => {
    for (const recipe of LEGACY_RECIPES) {
      put('justfile', ['test:', '    cargo test', '', COMMENT, ...recipe, ''].join('\n'));
      const run = sync('--name', 'Example product');
      assert.equal(run.status, 0, run.stderr);
      const content = read('justfile');
      assert.equal(content.match(/^update-fonderie:/gm).length, 1, recipe[1]);
      assert.ok(content.startsWith(BLOCK_AT_END), recipe[1]);
    }
  });

  test('loses that recipe at the very end of the file, or with trailing spaces', () => {
    const [name, ...lines] = LEGACY_RECIPES[2];
    for (const justfile of [
      ['test:', '    cargo test', '', name, ...lines].join('\n'),
      ['test:', '    cargo test', '', `${name}  `, lines[0], '    ', lines[1], `${lines[2]} `, ''].join('\n'),
    ]) {
      put('justfile', justfile);
      const run = sync('--name', 'Example product');
      assert.equal(run.status, 0, run.stderr);
      assert.ok(read('justfile').startsWith(BLOCK_AT_END));
      assert.doesNotMatch(read('justfile'), /^ {4}@echo "Now ask.*\n\n# fonderie:begin/m);
    }
  });

  test('keeps a recipe whose name only ends with update-fonderie', () => {
    put('justfile', 'test:\n    cargo test\n\npre-update-fonderie:\n    ./my-script.sh\n');
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 0, run.stderr);
    assert.match(read('justfile'), /^pre-update-fonderie:\n {4}\.\/my-script\.sh$/m);
  });

  const OWN_RECIPE_ERROR =
    'fonderie: justfile has its own update-fonderie recipe, which the Fonderie block now provides; rename or remove it.';

  test('is stopped by an update recipe of its own', () => {
    put('justfile', 'test:\n    cargo test\n\nupdate-fonderie:\n    ./my-script.sh\n');
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 2);
    assert.equal(run.stderr.trim(), OWN_RECIPE_ERROR);
  });

  test('is stopped by an older update recipe it changed', () => {
    const [name, ...lines] = LEGACY_RECIPES[2];
    for (const changed of [
      [name, ...lines, '    ./my-script.sh'],
      [name, '    npx --yes skills@1 update --all', ...lines.slice(1)],
    ]) {
      put('justfile', ['test:', '    cargo test', '', ...changed, ''].join('\n'));
      const run = sync('--name', 'Example product');
      assert.equal(run.status, 2);
      assert.equal(run.stderr.trim(), OWN_RECIPE_ERROR);
    }
  });

  test('is stopped by a block marker missing its pair', () => {
    put('AGENTS.md', `# My product\n\n${BEGIN}\n\nNo end.\n`);
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 2);
    assert.equal(
      run.stderr.trim(),
      'fonderie: a Fonderie block marker in AGENTS.md is missing or out of order; fix it by hand.',
    );
  });

  test('is stopped by an end marker alone', () => {
    put('AGENTS.md', `# My product\n\nNo begin.\n\n${END}\n`);
    assert.equal(sync('--name', 'Example product').status, 2);
  });

  test('is stopped by block markers out of order', () => {
    put('AGENTS.md', `# My product\n\n${END}\n\n${BEGIN}\n`);
    assert.equal(sync('--name', 'Example product').status, 2);
  });

  test('that already has ADRs does not get the inherited-decisions ADR, but gets the other starters', () => {
    put('docs/adr/0001-use-postgres.md', '# Use Postgres\n');
    const run = sync('--name', 'Example product');
    assert.equal(
      statuses(run.stdout)['docs/adr/0001-inherit-fonderie-decisions.md (the repository already has ADRs)'],
      'skipped',
    );
    assert.ok(!has('docs/adr/0001-inherit-fonderie-decisions.md'));
    assert.equal(statuses(run.stdout)['README.md'], 'created');
  });

  test('with other files in docs/adr gets the inherited-decisions ADR', () => {
    put('docs/adr/notes.md', 'Not an ADR.\n');
    sync('--name', 'Example product');
    assert.ok(has('docs/adr/0001-inherit-fonderie-decisions.md'));
  });

  test('gets a starter justfile and mise.toml when they are missing, so the contract is met', () => {
    const run = sync('--name', 'Example product');
    assert.ok(has('justfile') && has('mise.toml'));
    assert.doesNotMatch(run.stdout, /^contract/m);
  });
});

// The ci recipe of Fonderie's justfile block.
const CI_RECIPE = /^ci:\n {4}node \.fonderie\/gates\.mjs$/m;

describe("Fonderie's own repository", () => {
  test('has no update recipe, takes no Fonderie commit, and keeps its marker', () => {
    put('.fonderie.json', JSON.stringify({ name: 'Fonderie', fonderieItself: true }));
    put('skills-lock.json', JSON.stringify({ skills: { 'adopt-fonderie': { commit: 'abc123' } } }));
    put('justfile', 'test:\n    echo ok\n');
    sync();
    const justfile = read('justfile');
    assert.ok(justfile.startsWith(`test:\n    echo ok\n\n${HASH_BEGIN}\n\n`), justfile);
    assert.match(justfile, CI_RECIPE);
    assert.doesNotMatch(justfile, /^update-fonderie:/m);
    const saved = JSON.parse(read('.fonderie.json'));
    assert.equal(saved.fonderieItself, true);
    assert.equal(saved.fonderieCommit, undefined);
  });

  test('gets the starter justfile and the ci recipe, without the update recipe, when it has none', () => {
    put('.fonderie.json', JSON.stringify({ name: 'Fonderie', fonderieItself: true }));
    const run = sync();
    assert.equal(statuses(run.stdout)['justfile'], 'created');
    const justfile = read('justfile');
    assert.ok(justfile.startsWith(readFileSync(join(ASSETS, 'justfile'), 'utf8').replace(/\n+$/, '')), justfile);
    assert.match(justfile, CI_RECIPE);
    assert.doesNotMatch(justfile, /^update-fonderie:/m);
  });

  test('a false marker is dropped', () => {
    put('.fonderie.json', JSON.stringify({ name: 'Example product', fonderieItself: false }));
    sync();
    assert.equal(JSON.parse(read('.fonderie.json')).fonderieItself, undefined);
    assert.match(read('justfile'), /^update-fonderie:/m);
  });
});

// The adoption specification: each test is named after its scenario.
describe('Requirement: Adoption makes `just ci` run the quality gates', () => {
  test('A new repository', () => {
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 0, run.stderr);
    const justfile = read('justfile');
    assert.match(justfile.slice(justfile.indexOf(HASH_BEGIN)), CI_RECIPE);
    assert.doesNotMatch(justfile.slice(0, justfile.indexOf(HASH_BEGIN)), /^ci\b/m);
    assert.equal(
      read('.fonderie/gates.mjs'),
      readFileSync(join(ROOT, 'skills/adopt-fonderie/scripts/gates.mjs'), 'utf8'),
    );
  });

  test('An update with no change to the gates', () => {
    sync('--name', 'Example product');
    put('justfile', read('justfile').replace(HASH_BEGIN, `lint:\n    cargo clippy\n\n${HASH_BEGIN}`));
    const before = read('justfile');
    const run = sync();
    assert.equal(statuses(run.stdout)['justfile'], 'unchanged');
    assert.equal(read('justfile'), before);
    assert.match(before, CI_RECIPE);
  });

  test('An update keeps the gate settings', () => {
    sync('--name', 'Example product');
    const settings = JSON.parse(read('.fonderie.json'));
    const skippedGates = { mutation: 'documentation only, no code' };
    put('.fonderie.json', JSON.stringify({ ...settings, mutationMinimum: 80, skippedGates }));
    const run = sync();
    assert.equal(run.status, 0, run.stderr);
    const saved = JSON.parse(read('.fonderie.json'));
    assert.equal(saved.mutationMinimum, 80);
    assert.deepEqual(saved.skippedGates, skippedGates);
  });
});

describe("Requirement: An update stops at a product's own `ci` recipe", () => {
  test('A product adopted before this change', () => {
    put('justfile', 'ci:\n    cargo fmt --check\n    cargo test\n');
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 2);
    assert.equal(
      run.stderr.trim(),
      'fonderie: the justfile has its own ci recipe, which Fonderie now provides: move its commands into the recipes install, format-check, lint, test and mutation (and checks for the others), then remove it',
    );
    assert.equal(read('justfile'), 'ci:\n    cargo fmt --check\n    cargo test\n');
    assert.ok(!has('.fonderie.json'));
    assert.ok(!has('AGENTS.md'));
    assert.ok(!has('.github/workflows/fonderie.yml'));
  });
});

describe('Requirement: Adoption skips no gate', () => {
  test('Adoption writes no skipped gate', () => {
    sync('--name', 'Example product');
    assert.equal(JSON.parse(read('.fonderie.json')).skippedGates, undefined);
  });

  test('The first `just ci` asks for the gate recipes', async () => {
    sync('--name', 'Example product');
    const stdout = output();
    const stderr = output();
    const status = await runGates([], { cwd: repo, env: process.env, stdout, stderr });
    assert.notEqual(status, 0);
    assert.ok(stderr.text.includes('add an `install` recipe to the justfile'), stderr.text);
    for (const gate of ['format-check', 'lint', 'test', 'mutation']) {
      assert.ok(
        stderr.text.includes(`add a \`${gate}\` recipe to the justfile, or skip the gate in .fonderie.json`),
        `${gate}: ${stderr.text}`,
      );
    }
  });
});

describe('Requirement: Adoption installs no ADR index', () => {
  test('A new repository gets no ADR index', () => {
    const run = sync('--name', 'Example product');
    assert.equal(run.status, 0, run.stderr);
    assert.ok(!has('docs/adr/README.md'), 'docs/adr/README.md exists');
  });

  test('An update does not bring back a deleted ADR index', () => {
    sync('--name', 'Example product');
    rmSync(join(repo, 'docs/adr/README.md'), { force: true });
    const run = sync();
    assert.equal(run.status, 0, run.stderr);
    assert.ok(!has('docs/adr/README.md'), 'docs/adr/README.md exists');
  });

  test("An update keeps the product's own ADR index", () => {
    sync('--name', 'Example product');
    put('docs/adr/README.md', '# Decisions of the example product');
    const run = sync();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(read('docs/adr/README.md'), '# Decisions of the example product');
  });
});
