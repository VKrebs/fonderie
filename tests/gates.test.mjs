// The quality-gates specification: each test is named after its scenario. The runner runs in the test process, in a
// throwaway product, with a fake just: each recipe is a list of commands that log the gate, copy a prepared report
// into reports/, record the changed files the recipe receives, or exit with a given code. tests/cli.test.mjs runs the
// runner with the real just.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, test } from 'vitest';
import { run } from '../skills/adopt-fonderie/scripts/gates.mjs';
import { output } from './output.mjs';

const GATES = ['install', 'format-check', 'lint', 'test', 'mutation'];

let repo;
let recipesOfProduct;
let justfileBroken;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fonderie-gates-'));
  recipesOfProduct = {};
  justfileBroken = false;
});
afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

// One command of a fake recipe: `log <gate>`, `copy <from> <to>`, `changed` or `exit <code>`. Returns the exit code
// that ends the recipe, if any.
function command(line, { cwd, env }) {
  const [action, ...args] = line.split(' ');
  if (action === 'log') appendFileSync(join(cwd, 'order.log'), `${args[0]}\n`);
  if (action === 'copy') {
    mkdirSync(dirname(join(cwd, args[1])), { recursive: true });
    copyFileSync(join(cwd, args[0]), join(cwd, args[1]));
  }
  if (action === 'changed') {
    const list = env.FONDERIE_CHANGED_FILES;
    writeFileSync(join(cwd, 'changed.txt'), list === undefined ? 'UNSET' : readFileSync(list, 'utf8'));
  }
  if (action === 'exit') return Number(args[0]);
  return undefined;
}

// A fake just, which knows the recipes the test gave to product().
const fakeJust = {
  recipes() {
    // What just says about a justfile with a syntax error.
    if (justfileBroken) throw new Error("error: Unknown start of token '~'");
    return Object.keys(recipesOfProduct);
  },
  async run(gate, options) {
    for (const line of recipesOfProduct[gate]) {
      const code = command(line, options);
      if (code !== undefined) return code;
    }
    return 0;
  },
};

const put = (file, content) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), content);
};
const read = (file) => readFileSync(join(repo, file), 'utf8');
const order = () => (existsSync(join(repo, 'order.log')) ? read('order.log').trim().split('\n') : []);

// A JUnit report: each case is [name, status], status being passed, failed, error or skipped.
function junit(cases, suite = 'suite') {
  const body = cases
    .map(([name, status]) => {
      const child = {
        passed: '',
        failed: '<failure message="expected true">AssertionError</failure>',
        error: '<error message="boom">TypeError</error>',
        skipped: '<skipped/>',
      }[status];
      return child
        ? `    <testcase name="${name}" classname="${suite}" time="0.01">${child}</testcase>`
        : `    <testcase name="${name}" classname="${suite}" time="0.01"/>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites>\n  <testsuite name="${suite}" tests="${cases.length}">\n${body}\n  </testsuite>\n</testsuites>\n`;
}
const passing = (count, prefix = 'test') => Array.from({ length: count }, (_, i) => [`${prefix} ${i + 1}`, 'passed']);

// A mutation-testing report with the given number of mutants per status.
function mutationReport(counts) {
  const mutants = [];
  for (const [status, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) {
      mutants.push({
        id: String(mutants.length + 1),
        mutatorName: 'BooleanLiteral',
        replacement: 'false',
        location: { start: { line: mutants.length + 1, column: 1 }, end: { line: mutants.length + 1, column: 5 } },
        status,
      });
    }
  }
  return JSON.stringify({
    schemaVersion: '2',
    thresholds: { high: 80, low: 60 },
    files: { 'src/a.js': { language: 'javascript', source: 'true;\n', mutants } },
  });
}

// The recipes of a product whose gates all pass, with valid evidence. Each recipe is a list of commands.
function passingRecipes() {
  put('fixtures/junit.xml', junit(passing(3)));
  put('fixtures/mutation.json', mutationReport({ Killed: 9, Survived: 1 }));
  return {
    install: ['log install'],
    'format-check': ['log format-check'],
    lint: ['log lint'],
    test: ['log test', 'copy fixtures/junit.xml reports/tests/junit.xml'],
    mutation: ['log mutation', 'copy fixtures/mutation.json reports/mutation/mutation.json'],
  };
}

function product(recipes, settings) {
  recipesOfProduct = recipes;
  if (settings) put('.fonderie.json', JSON.stringify({ name: 'Example product', ...settings }));
}

// Variables the CI may set in the environment running these tests, which would change the runner's behaviour.
const CI_VARIABLES = ['FONDERIE_BASE_REF', 'FONDERIE_FULL_RUN', 'FONDERIE_CHANGED_FILES', 'GITHUB_STEP_SUMMARY'];

async function ci(env = {}) {
  const stdout = output();
  const stderr = output();
  const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => !CI_VARIABLES.includes(key)));
  const status = await run([], { cwd: repo, env: { ...base, ...env }, stdout, stderr, just: fakeJust });
  return { status, stdout: stdout.text, stderr: stderr.text };
}

// The gate table of the summary: `| <gate> | <result> |` rows.
function results(text) {
  const rows = {};
  for (const [, gate, result] of text.matchAll(/^\| ([a-z-]+) \| (.+) \|$/gm)) {
    if (gate !== 'gate') rows[gate] = result;
  }
  return rows;
}

const git = (...args) => {
  const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout;
};
// A Git repository whose `origin/main` is its first commit, with the product's files ignored by Git.
function gitProduct(files) {
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  put('.gitignore', 'order.log\nchanged.txt\nreports/\n.cache/\nbuild/\n');
  for (const [file, content] of Object.entries(files)) put(file, content);
  git('add', '.');
  git('commit', '--quiet', '-m', 'base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
  git('switch', '--quiet', '-c', 'feature');
}
const changed = () => read('changed.txt').trim().split('\n').filter(Boolean).sort();

describe('Requirement: The quality gates run in a fixed order', () => {
  test('The gates run in order', async () => {
    const recipes = passingRecipes();
    product(Object.fromEntries(Object.entries(recipes).reverse()));
    await ci();
    assert.deepEqual(order(), GATES);
  });

  test('Every gate passes', async () => {
    product(passingRecipes());
    const result = await ci();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(results(result.stdout), {
      install: 'passed',
      'format-check': 'passed',
      lint: 'passed',
      test: 'passed',
      mutation: 'passed',
    });
  });

  test("The product's other checks run last", async () => {
    product({ ...passingRecipes(), checks: ['log checks'] });
    const result = await ci();
    assert.deepEqual(order(), [...GATES, 'checks']);
    assert.equal(results(result.stdout).checks, 'passed');
  });

  test('No checks recipe', async () => {
    product(passingRecipes());
    const result = await ci();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(results(result.stdout).install, 'passed');
    assert.equal(results(result.stdout).checks, undefined);
  });
});

describe('Requirement: Every gate runs even after one fails', () => {
  test('The linter fails', async () => {
    product({ ...passingRecipes(), lint: ['log lint', 'exit 1'] });
    const result = await ci();
    assert.deepEqual(order(), GATES);
    assert.deepEqual(results(result.stdout), {
      install: 'passed',
      'format-check': 'passed',
      lint: 'failed',
      test: 'passed',
      mutation: 'passed',
    });
    assert.notEqual(result.status, 0);
  });
});

describe('Requirement: A failed install stops the run', () => {
  test('Dependencies cannot be installed', async () => {
    product({ ...passingRecipes(), install: ['log install', 'exit 1'] });
    const result = await ci();
    assert.deepEqual(order(), ['install']);
    assert.equal(results(result.stdout).install, 'failed');
    assert.notEqual(result.status, 0);
  });
});

describe('Requirement: Missing gate recipes stop the run before any gate', () => {
  const ask = (gate) => `add a \`${gate}\` recipe to the justfile, or skip the gate in .fonderie.json`;

  test('No lint recipe', async () => {
    const recipes = passingRecipes();
    delete recipes.lint;
    product(recipes);
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(ask('lint')), result.stderr);
  });

  test('Several recipes missing', async () => {
    product({ install: ['log install'] });
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    for (const gate of ['format-check', 'lint', 'test', 'mutation']) {
      assert.ok(result.stderr.includes(ask(gate)), `${gate}: ${result.stderr}`);
    }
  });

  test('A skipped gate needs no recipe', async () => {
    const recipes = passingRecipes();
    delete recipes.mutation;
    product(recipes, { skippedGates: { mutation: 'documentation only, no code' } });
    const result = await ci();
    assert.ok(!result.stderr.includes('`mutation` recipe'), result.stderr);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(results(result.stdout).install, 'passed');
  });

  test('A justfile just cannot read', async () => {
    product(passingRecipes());
    justfileBroken = true;
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(
      result.stderr.includes("fonderie: just cannot read the justfile: error: Unknown start of token '~'"),
      result.stderr,
    );
    assert.ok(!result.stderr.includes('recipe to the justfile'), result.stderr);
  });

  test('No install recipe', async () => {
    const recipes = passingRecipes();
    delete recipes.install;
    product(recipes);
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('add an `install` recipe to the justfile'), result.stderr);
    assert.ok(!result.stderr.includes('add an `install` recipe to the justfile, or skip'), result.stderr);
  });
});

describe('Requirement: A maintainer can skip a gate on purpose', () => {
  test('Mutation testing skipped for a documentation-only product', async () => {
    product(passingRecipes(), { skippedGates: { mutation: 'documentation only, no code' } });
    const result = await ci();
    assert.ok(!order().includes('mutation'));
    assert.equal(results(result.stdout).mutation, 'skipped: documentation only, no code');
    assert.equal(result.status, 0, result.stderr);
  });
});

describe('Requirement: Invalid gate settings stop the run before any gate', () => {
  const refuses = async (settings, message) => {
    product(passingRecipes(), settings);
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(message), result.stderr);
  };

  test('Settings that are not JSON', async () => {
    product(passingRecipes());
    put('.fonderie.json', '{ "name": ');
    const result = await ci();
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('fonderie: .fonderie.json is not valid JSON'), result.stderr);
  });

  test('Skipped gates that are not mapped to reasons', async () => {
    for (const skippedGates of [['lint'], 'lint']) {
      await refuses({ skippedGates }, 'skippedGates must map each gate to its reason');
      assert.ok(!existsSync(join(repo, 'order.log')));
    }
  });

  test('Minimum out of range', () =>
    refuses({ mutationMinimum: 120 }, 'mutationMinimum must be a number from 0 to 100'));

  test('Minimum written as text', () =>
    refuses({ mutationMinimum: '90' }, 'mutationMinimum must be a number from 0 to 100'));

  test('Skipping a gate that cannot be skipped', () =>
    refuses(
      { skippedGates: { install: 'nothing to install' } },
      'skippedGates: install cannot be skipped (format-check, lint, test, mutation can)',
    ));

  test('Skipping without a reason', () =>
    refuses({ skippedGates: { lint: '' } }, 'skippedGates: give the reason for skipping lint'));

  test('Skipping with a blank reason', () =>
    refuses({ skippedGates: { lint: '   ' } }, 'skippedGates: give the reason for skipping lint'));
});

describe('Requirement: Evidence comes from the current run only', () => {
  test('A test report left by an earlier run', async () => {
    product({ ...passingRecipes(), test: ['log test'] });
    put('reports/tests/old.xml', junit(passing(3)));
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed: no test report in reports/tests/');
  });
});

describe('Requirement: The tests leave a JUnit XML report', () => {
  const withReport = (xml) => {
    put('fixtures/results.xml', xml);
    product({ ...passingRecipes(), test: ['copy fixtures/results.xml reports/tests/results.xml'] });
  };

  test('Passing tests', async () => {
    withReport(junit([...passing(10), ['slow one', 'skipped'], ['slow two', 'skipped']]));
    const result = await ci();
    assert.equal(results(result.stdout).test, 'passed');
    assert.match(result.stdout, /^Tests: 10 passed, 0 failed, 2 skipped$/m);
  });

  test('The test recipe fails', async () => {
    put('fixtures/results.xml', junit(passing(5)));
    product({ ...passingRecipes(), test: ['copy fixtures/results.xml reports/tests/results.xml', 'exit 1'] });
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed');
  });

  test('A failed test', async () => {
    withReport(junit([...passing(3), ['rejects an empty name', 'failed']]));
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed');
    assert.match(result.stdout, /^Failed tests:\n- rejects an empty name$/m);
  });

  test('A test with an error', async () => {
    withReport(junit([...passing(3), ['reads the settings', 'error']]));
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed');
    assert.match(result.stdout, /^Tests: 3 passed, 1 failed, 0 skipped$/m);
  });

  test('No test report', async () => {
    product({ ...passingRecipes(), test: ['log test'] });
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed: no test report in reports/tests/');
  });

  test('A report that is not XML', async () => {
    withReport('not xml');
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed: reports/tests/results.xml is not valid XML');
  });

  test('No test ran', async () => {
    withReport(
      junit([
        ['a', 'skipped'],
        ['b', 'skipped'],
        ['c', 'skipped'],
      ]),
    );
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed: no test ran');
  });

  test('Several report files', async () => {
    put('fixtures/one.xml', junit(passing(4, 'one'), 'one'));
    put('fixtures/two.xml', junit(passing(3, 'two'), 'two'));
    product({
      ...passingRecipes(),
      test: ['copy fixtures/one.xml reports/tests/one.xml', 'copy fixtures/two.xml reports/tests/nested/two.xml'],
    });
    const result = await ci();
    assert.equal(results(result.stdout).test, 'passed');
    assert.match(result.stdout, /^Tests: 7 passed, 0 failed, 0 skipped$/m);
  });

  test('A report with comments and test output', async () => {
    withReport(`<?xml version="1.0"?>
<!-- written by <tool> -->
<testsuites>
  <testsuite name="s">
    <testcase name="prints" classname="s"><system-out><![CDATA[a <b> c]]></system-out></testcase>
    <testcase name="logs" classname="s"><system-err>warning</system-err></testcase>
    <testcase name="later" classname="s"><skipped/></testcase>
  </testsuite>
</testsuites>`);
    const result = await ci();
    assert.equal(results(result.stdout).test, 'passed');
    assert.match(result.stdout, /^Tests: 2 passed, 0 failed, 1 skipped$/m);
  });

  test('Failed test names are shown as written', async () => {
    withReport(`<testsuites><testsuite name="s">
  <testcase name="rejects &quot;&lt;b&gt;&quot; &amp; &#39;x&#39; &#x41;"><failure/></testcase>
  <testcase name='quoted &apos;name&apos;'><failure/></testcase>
</testsuite></testsuites>`);
    const result = await ci();
    assert.match(result.stdout, /^Failed tests:\n- rejects "<b>" & 'x' A\n- quoted 'name'$/m);
  });

  test('A report with mismatched or unescaped tags is not valid XML', async () => {
    for (const xml of [
      '<testsuites><testsuite><testcase name="a"></testsuite></testcase></testsuites>',
      '<testsuites><testsuite><testcase name="a"><failure>1 < 2</failure></testcase></testsuite></testsuites>',
      '<testsuites><testsuite><testcase name="a"/></testsuite attribute="x"></testsuites>',
      '<testsuites><testsuite><testcase name="a"/></testsuite/></testsuites>',
      '<testsuites><testsuite><testcase name="a"/></testsuite>',
      '<testsuite><testcase name="a"/></testsuite><testsuite><testcase name="b"/></testsuite>',
      '<testsuites><testsuite><testcase name="a"/></testsuite></testsuites> trailing text',
      '<testsuites><testcase name="a"/><</testsuites>',
      '<testsuites><testsuite><testcase name="&#99999999;"><failure/></testcase></testsuite></testsuites>',
    ]) {
      withReport(xml);
      const result = await ci();
      assert.equal(results(result.stdout).test, 'failed: reports/tests/results.xml is not valid XML', xml);
    }
  });

  test('Only XML files count', async () => {
    put('fixtures/results.xml', junit(passing(2)));
    put('fixtures/summary.json', '{ "not": "xml" }');
    product({
      ...passingRecipes(),
      test: [
        'copy fixtures/results.xml reports/tests/results.xml',
        'copy fixtures/summary.json reports/tests/summary.json',
      ],
    });
    const result = await ci();
    assert.equal(results(result.stdout).test, 'passed');
    assert.match(result.stdout, /^Tests: 2 passed, 0 failed, 0 skipped$/m);
  });

  // The dialects of the most used test tools, as they write them; the runner counts their test cases the same way.
  const DIALECTS = {
    vitest: `<?xml version="1.0" encoding="UTF-8" ?>
<testsuites name="vitest tests" tests="3" failures="1" errors="0" time="0.5">
    <testsuite name="tests/a.test.mjs" timestamp="2026-12-14T10:00:00.000Z" hostname="host" tests="3" failures="1" errors="0" skipped="1" time="0.2">
        <testcase classname="tests/a.test.mjs" name="a &gt; adds" time="0.01">
        </testcase>
        <testcase classname="tests/a.test.mjs" name="a &gt; rejects" time="0.02">
            <failure message="expected 1 to be 2" type="AssertionError">
AssertionError: expected 1 to be 2
            </failure>
        </testcase>
        <testcase classname="tests/a.test.mjs" name="a &gt; later" time="0">
            <skipped/>
        </testcase>
    </testsuite>
</testsuites>`,
    jest: `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="jest tests" tests="3" failures="1" errors="0" time="1.2">
  <testsuite name="a" errors="0" failures="1" skipped="1" timestamp="2026-12-14T10:00:00" time="0.8" tests="3">
    <testcase classname="a adds" name="a adds" time="0.01">
    </testcase>
    <testcase classname="a rejects" name="a rejects" time="0.02">
      <failure>Error: expect(received).toBe(expected)</failure>
    </testcase>
    <testcase classname="a later" name="a later" time="0">
      <skipped/>
    </testcase>
  </testsuite>
</testsuites>`,
    pytest: `<?xml version="1.0" encoding="utf-8"?><testsuites name="pytest tests"><testsuite name="pytest" errors="0" failures="1" skipped="1" tests="3" time="0.1" timestamp="2026-12-14T10:00:00" hostname="host"><testcase classname="tests.test_a" name="test_adds" time="0.001" /><testcase classname="tests.test_a" name="test_rejects" time="0.001"><failure message="assert 1 == 2">def test_rejects():
&gt;       assert 1 == 2
E       assert 1 == 2</failure></testcase><testcase classname="tests.test_a" name="test_later" time="0.000"><skipped type="pytest.skip" message="later">tests/test_a.py:9: later</skipped></testcase></testsuite></testsuites>`,
    surefire: `<?xml version="1.0" encoding="UTF-8"?>
<testsuite xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="https://maven.apache.org/surefire/maven-surefire-plugin/xsd/surefire-test-report.xsd" name="com.example.ATest" time="0.05" tests="3" errors="0" skipped="1" failures="1">
  <properties>
    <property name="java.version" value="21"/>
  </properties>
  <testcase name="adds" classname="com.example.ATest" time="0.01"/>
  <testcase name="rejects" classname="com.example.ATest" time="0.02">
    <failure message="expected: &lt;2&gt; but was: &lt;1&gt;" type="org.opentest4j.AssertionFailedError"><![CDATA[org.opentest4j.AssertionFailedError: expected: <2> but was: <1>]]></failure>
  </testcase>
  <testcase name="later" classname="com.example.ATest" time="0">
    <skipped/>
  </testcase>
</testsuite>`,
    nextest: `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="nextest-run" tests="3" failures="1" errors="0" uuid="0" timestamp="2026-12-14T10:00:00+00:00" time="0.1">
    <testsuite name="example" tests="3" disabled="1" errors="0" failures="1">
        <testcase name="tests::adds" classname="example" timestamp="2026-12-14T10:00:00+00:00" time="0.01">
        </testcase>
        <testcase name="tests::rejects" classname="example" timestamp="2026-12-14T10:00:00+00:00" time="0.01">
            <failure type="test failure">thread 'tests::rejects' panicked</failure>
            <system-out>running 1 test</system-out>
        </testcase>
        <testcase name="tests::later" classname="example" timestamp="2026-12-14T10:00:00+00:00" time="0">
            <skipped/>
        </testcase>
    </testsuite>
</testsuites>`,
  };

  for (const [tool, xml] of Object.entries(DIALECTS)) {
    test(`Reads the JUnit report of ${tool}`, async () => {
      withReport(xml);
      const result = await ci();
      assert.equal(results(result.stdout).test, 'failed');
      assert.match(result.stdout, /^Tests: 1 passed, 1 failed, 1 skipped$/m);
    });
  }
});

describe('Requirement: Mutation testing leaves a mutation report', () => {
  const withMutation = (counts, settings) => {
    put('fixtures/m.json', mutationReport(counts));
    product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json'] }, settings);
  };

  test('Score at the minimum', async () => {
    withMutation({ Killed: 8, Timeout: 1, Survived: 1, Ignored: 2 }, { mutationMinimum: 90 });
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'passed');
    assert.match(result.stdout, /^Mutation score: 90% \(minimum 90%\)$/m);
  });

  test('Score below the minimum', async () => {
    withMutation({ Killed: 7, Survived: 2, NoCoverage: 1 }, { mutationMinimum: 90 });
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'failed: mutation score 70% is below the minimum of 90%');
    assert.notEqual(result.status, 0);
  });

  test('A score that is not a whole number', async () => {
    withMutation({ Killed: 2, Survived: 1 }, { mutationMinimum: 60 });
    const result = await ci();
    assert.match(result.stdout, /^Mutation score: 66\.67% \(minimum 60%\)$/m);
  });

  test('The mutation recipe fails on a pull request', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    put('fixtures/m.json', mutationReport({ Killed: 10 }));
    product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json', 'exit 1'] });
    const result = await ci({ FONDERIE_BASE_REF: 'origin/main' });
    assert.equal(results(result.stdout).mutation, 'failed');
  });

  test('No mutant', async () => {
    withMutation({ Ignored: 3 });
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'passed');
    assert.match(result.stdout, /^Mutation score: no mutants$/m);
  });

  test('No mutation report', async () => {
    product({ ...passingRecipes(), mutation: ['log mutation'] });
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'failed: no mutation report at reports/mutation/mutation.json');
  });

  test('A report that is not a mutation report', async () => {
    put('fixtures/m.json', JSON.stringify({ score: 100 }));
    product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json'] });
    const result = await ci();
    assert.equal(
      results(result.stdout).mutation,
      'failed: reports/mutation/mutation.json is not a mutation-testing report',
    );
  });

  test('A report that is not JSON', async () => {
    put('fixtures/m.json', 'not json');
    product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json'] });
    const result = await ci();
    assert.equal(
      results(result.stdout).mutation,
      'failed: reports/mutation/mutation.json is not a mutation-testing report',
    );
  });

  test('Reports that are not mutation-testing reports', async () => {
    const mutant = { id: '1', status: 'Killed' };
    for (const report of [
      null,
      { files: { 'a.js': { mutants: [mutant] } } },
      { schemaVersion: '2', files: [{ mutants: [mutant] }] },
      { schemaVersion: '2', files: { 'a.js': { mutants: 'none' } } },
      { schemaVersion: '2', files: { 'a.js': null } },
      { schemaVersion: '2', files: { 'a.js': { mutants: [{ id: '1' }] } } },
      { schemaVersion: '2', files: { 'a.js': { mutants: ['Killed'] } } },
    ]) {
      put('fixtures/m.json', JSON.stringify(report));
      product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json'] });
      const result = await ci();
      assert.equal(
        results(result.stdout).mutation,
        'failed: reports/mutation/mutation.json is not a mutation-testing report',
        JSON.stringify(report),
      );
    }
  });
});

describe('Requirement: The mutation minimum is 90% unless the product sets it', () => {
  const scoring85 = (settings) => {
    put('fixtures/m.json', mutationReport({ Killed: 17, Survived: 3 }));
    product({ ...passingRecipes(), mutation: ['copy fixtures/m.json reports/mutation/mutation.json'] }, settings);
  };

  test('Default minimum', async () => {
    scoring85({});
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'failed: mutation score 85% is below the minimum of 90%');
  });

  test('Minimum set by the product', async () => {
    scoring85({ mutationMinimum: 80 });
    const result = await ci();
    assert.equal(results(result.stdout).mutation, 'passed');
  });
});

describe('Requirement: Mutation testing is given the changed files', () => {
  const recordChanged = () => {
    const recipes = passingRecipes();
    product({ ...recipes, mutation: ['changed', ...recipes.mutation.slice(1)] });
  };

  test('A pull request that changes two files', async () => {
    gitProduct({ 'src/a.js': 'a\n', 'src/c.js': 'c\n', 'src/e.js': 'e\n' });
    recordChanged();
    put('src/a.js', 'a changed\n');
    put('src/b.js', 'b\n');
    git('mv', 'src/c.js', 'src/d.js');
    git('rm', '--quiet', 'src/e.js');
    git('add', '.');
    git('commit', '--quiet', '-m', 'change');
    await ci({ FONDERIE_BASE_REF: 'origin/main' });
    assert.deepEqual(
      changed().filter((file) => file.startsWith('src/')),
      ['src/a.js', 'src/b.js', 'src/d.js'],
    );
  });

  test('A local run', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    recordChanged();
    put('src/a.js', 'a changed\n');
    git('add', '.');
    git('commit', '--quiet', '-m', 'change');
    await ci();
    assert.ok(changed().includes('src/a.js'), changed().join(', '));
  });

  test('Uncommitted and untracked files', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    recordChanged();
    git('add', '.');
    git('commit', '--quiet', '-m', 'recipes');
    put('src/a.js', 'a changed\n');
    put('src/f.js', 'f\n');
    put('build/out.js', 'out\n');
    await ci();
    assert.ok(changed().includes('src/a.js'), changed().join(', '));
    assert.ok(changed().includes('src/f.js'), changed().join(', '));
    assert.ok(!changed().includes('build/out.js'), changed().join(', '));
  });

  test('No base to compare with', async () => {
    recordChanged();
    await ci();
    assert.equal(read('changed.txt'), 'UNSET');
  });

  test('Changes made on the base branch are not listed', async () => {
    gitProduct({ 'src/a.js': 'a\n', 'src/z.js': 'z\n' });
    recordChanged();
    put('src/a.js', 'a changed\n');
    git('add', 'src/a.js');
    git('commit', '--quiet', '-m', 'branch change');
    // The base branch moves on after the branch started.
    git('switch', '--quiet', 'main');
    put('src/z.js', 'z changed on main\n');
    git('add', 'src/z.js');
    git('commit', '--quiet', '-m', 'main change');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('switch', '--quiet', 'feature');
    await ci({ FONDERIE_BASE_REF: 'origin/main' });
    assert.deepEqual(
      changed().filter((file) => file.startsWith('src/')),
      ['src/a.js'],
    );
  });

  test('A file name with accents', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    recordChanged();
    put('src/été.js', 'summer\n');
    git('add', 'src/été.js');
    git('commit', '--quiet', '-m', 'accents');
    await ci({ FONDERIE_BASE_REF: 'origin/main' });
    assert.deepEqual(
      changed().filter((file) => file.startsWith('src/')),
      ['src/été.js'],
    );
  });

  test('An unknown base that looks like an option', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    recordChanged();
    const result = await ci({ FONDERIE_BASE_REF: '--output=written.txt' });
    assert.deepEqual(order(), []);
    assert.ok(result.stderr.includes('FONDERIE_BASE_REF --output=written.txt is not a known ref'), result.stderr);
    assert.ok(!existsSync(join(repo, 'written.txt')));
  });

  test('An unknown base', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    recordChanged();
    const result = await ci({ FONDERIE_BASE_REF: 'origin/release' });
    assert.deepEqual(order(), []);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('FONDERIE_BASE_REF origin/release is not a known ref'), result.stderr);
  });
});

describe('Requirement: The default branch runs every mutant without enforcing the minimum', () => {
  test('A merge into a product with old, poorly tested code', async () => {
    gitProduct({ 'src/a.js': 'a\n' });
    put('fixtures/m.json', mutationReport({ Killed: 6, Survived: 4 }));
    product({ ...passingRecipes(), mutation: ['changed', 'copy fixtures/m.json reports/mutation/mutation.json'] });
    const result = await ci({ FONDERIE_BASE_REF: 'origin/main', FONDERIE_FULL_RUN: 'true' });
    assert.equal(read('changed.txt'), 'UNSET');
    assert.match(result.stdout, /^Mutation score: 60% \(minimum not applied to a full run\)$/m);
    assert.equal(results(result.stdout).mutation, 'passed');
    assert.equal(result.status, 0, result.stderr);
  });

  test('Mutation testing crashes on the default branch', async () => {
    product({ ...passingRecipes(), mutation: ['exit 1'] });
    const result = await ci({ FONDERIE_FULL_RUN: 'true' });
    assert.equal(results(result.stdout).mutation, 'failed');
    assert.notEqual(result.status, 0);
  });
});

describe('Requirement: One summary, locally and in CI', () => {
  test('Summary in a GitHub run', async () => {
    put('fixtures/results.xml', junit([...passing(2), ['rejects an empty name', 'failed']]));
    product({ ...passingRecipes(), test: ['copy fixtures/results.xml reports/tests/results.xml'] });
    const summary = join(repo, 'step-summary.md');
    writeFileSync(summary, '');
    const result = await ci({ GITHUB_STEP_SUMMARY: summary });
    const written = readFileSync(summary, 'utf8');
    assert.deepEqual(results(written), results(result.stdout));
    assert.equal(results(written).test, 'failed');
    assert.match(written, /^- rejects an empty name$/m);
  });

  test('The same verdict on every platform', async () => {
    put('fixtures/results.xml', 'not xml');
    product({ ...passingRecipes(), test: ['copy fixtures/results.xml reports/tests/results.xml'] });
    const result = await ci();
    // Paths in the summary use forward slashes whatever the platform, so Windows and Linux print the same summary.
    assert.equal(results(result.stdout).test, 'failed: reports/tests/results.xml is not valid XML');
    assert.ok(!result.stdout.includes('\\'), result.stdout);
  });

  test('Names and reasons cannot forge summary lines', async () => {
    put('fixtures/results.xml', junit([...passing(2), ['first&#10;| test | passed |', 'failed']]));
    product(
      { ...passingRecipes(), test: ['copy fixtures/results.xml reports/tests/results.xml'] },
      { skippedGates: { mutation: 'docs | only\n| test | passed |' } },
    );
    const result = await ci();
    assert.equal(results(result.stdout).test, 'failed');
    assert.equal(results(result.stdout).mutation, 'skipped: docs \\| only \\| test \\| passed \\|');
    assert.match(result.stdout, /^- first \| test \| passed \|$/m);
  });

  test('Gates not run after a failed install', async () => {
    product({ ...passingRecipes(), install: ['exit 1'] });
    const result = await ci();
    assert.deepEqual(results(result.stdout), {
      install: 'failed',
      'format-check': 'not run',
      lint: 'not run',
      test: 'not run',
      mutation: 'not run',
    });
  });
});
