// Mutation testing of the scripts Fonderie ships. The tests run the scripts in the test process, so Stryker knows
// which tests cover each mutant (perTest) and runs only those.
export default {
  mutate: ['skills/adopt-fonderie/scripts/*.mjs'],
  testRunner: 'vitest',
  coverageAnalysis: 'perTest',
  // Kept between CI runs in .cache/: only mutants of changed code, or covered by changed tests, are run again.
  incremental: true,
  incrementalFile: '.cache/stryker-incremental.json',
  ignorePatterns: ['.cache', 'reports', '_canary', '.agents', '.claude/skills'],
  tempDirName: '.cache/stryker-tmp',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  thresholds: { high: 95, low: 90, break: 90 },
};
