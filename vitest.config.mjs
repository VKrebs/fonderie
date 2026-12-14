import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Tests that create Git repositories take a few seconds on a loaded Windows machine.
  test: { include: ['tests/**/*.test.mjs'], testTimeout: 20_000 },
});
