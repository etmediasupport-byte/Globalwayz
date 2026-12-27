import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['coverage/', 'storage/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: { 'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^(req|res|next|file)$' }] },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
];
