// The installed CI's part of the quality-gates specification: on a push to the default branch, the run is a full run,
// which restores no .cache/ from earlier runs. The workflow is read as text: Fonderie ships no YAML parser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'vitest';

const WORKFLOW = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../skills/adopt-fonderie/assets/github/workflows/fonderie.yml'),
  'utf8',
);
// The steps of the `ci` job, by name, each with its text.
const ciJob = WORKFLOW.slice(WORKFLOW.indexOf('\n  ci:\n'), WORKFLOW.indexOf('\n  secrets:\n'));
const steps = ciJob
  .split(/\n {6}- /)
  .slice(1)
  .map((text) => ({ name: text.match(/name: (.+)/)?.[1] ?? text.match(/uses: (\S+)/)?.[1], text }));

describe('Requirement: The default branch runs every mutant without enforcing the minimum', () => {
  test('A merge into a product with old, poorly tested code: the run is a full run', () => {
    assert.match(
      ciJob,
      /^ {6}FONDERIE_FULL_RUN: \$\{\{ github\.event_name == 'push' && github\.ref_name == github\.event\.repository\.default_branch \}\}$/m,
    );
  });

  test('A merge into a product with old, poorly tested code: no .cache/ is restored', () => {
    const restore = steps.find((step) => /uses: actions\/cache\/restore@/.test(step.text));
    assert.ok(restore, 'a step restores the cache with actions/cache/restore');
    assert.match(restore.text, /^ {8}if: env\.FONDERIE_FULL_RUN != 'true'$/m);
    assert.ok(!steps.some((step) => /uses: actions\/cache@/.test(step.text)), 'the combined cache action is gone');
  });

  test('A merge into a product with old, poorly tested code: the cache of the full run is saved', () => {
    const save = steps.find((step) => /uses: actions\/cache\/save@/.test(step.text));
    assert.ok(save, 'a step saves the cache with actions/cache/save');
    assert.match(save.text, /^ {8}if: always\(\)$/m);
  });
});
