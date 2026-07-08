import path from 'node:path';

import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';

const gitignorePath = path.resolve('.', '.gitignore');
const macroRuntimeGlobals = {
  _main_macro_name: 'readonly',
  clearTimeout: 'readonly',
  console: 'readonly',
  globalThis: 'readonly',
  queueMicrotask: 'readonly',
  setInterval: 'readonly',
  setTimeout: 'readonly',
  clearInterval: 'readonly',
  xapi: 'readonly',
};
const nodeTestGlobals = {
  URL: 'readonly',
};

export default defineConfig([
  includeIgnoreFile(gitignorePath),
  js.configs.recommended,
  {
    files: ['OutsideMessage.js'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      globals: macroRuntimeGlobals,
    },
    rules: {
      'consistent-return': 'error',
      'curly': ['error', 'all'],
      'default-case-last': 'error',
      'eqeqeq': ['error', 'always'],
      'no-array-constructor': 'error',
      'no-async-promise-executor': 'error',
      'no-implicit-coercion': 'error',
      'no-nested-ternary': 'error',
      'no-prototype-builtins': 'error',
      'no-shadow': 'error',
      'no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
      }],
      'no-use-before-define': ['error', {
        functions: false,
        classes: true,
        variables: true,
      }],
      'no-var': 'error',
      'object-shorthand': ['error', 'always'],
      'prefer-object-has-own': 'off',
      'prefer-const': 'error',
      'radix': 'error',
      'require-atomic-updates': 'error',
    },
  },
  {
    files: ['test/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: nodeTestGlobals,
    },
  },
]);
