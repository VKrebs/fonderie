// Fonderie's mutation recipe (`just mutation`): Stryker on the shipped scripts listed in FONDERIE_CHANGED_FILES, or on
// all of them without the list (a full run). Stryker refuses to run with nothing to mutate, so when no shipped script
// changed, this writes a mutation report with no mutants, which the gate runner accepts.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SHIPPED_SCRIPT = /^skills\/adopt-fonderie\/scripts\/[^/]+\.mjs$/;
const STRYKER = 'node_modules/@stryker-mutator/core/bin/stryker.js';

const list = process.env.FONDERIE_CHANGED_FILES;
const changed =
  list === undefined
    ? undefined
    : readFileSync(list, 'utf8')
        .split('\n')
        .filter((file) => SHIPPED_SCRIPT.test(file));

if (changed !== undefined && changed.length === 0) {
  mkdirSync('reports/mutation', { recursive: true });
  writeFileSync('reports/mutation/mutation.json', JSON.stringify({ schemaVersion: '2', thresholds: {}, files: {} }));
  console.log('No shipped script changed: no mutant to run.');
} else {
  const mutate = changed === undefined ? [] : ['--mutate', changed.join(',')];
  const result = spawnSync(process.execPath, [STRYKER, 'run', ...mutate], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
