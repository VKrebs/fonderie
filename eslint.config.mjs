import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['.agents/', '.claude/skills/', '_canary/', '.cache/', 'reports/', '.github/fonderie/', '.fonderie/'] },
  js.configs.recommended,
  { files: ['**/*.mjs'], languageOptions: { globals: globals.node } },
];
