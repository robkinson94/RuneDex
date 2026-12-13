import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// apps/mobile has its own config built on eslint-config-expo; `npm run lint` runs both.
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/lib/**',
      'functions/deploy/**',
      '**/dist/**',
      '**/coverage/**',
      'apps/mobile/**',
      'integrations/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression',
          message: 'Dynamic imports are not allowed in this repository.',
        },
      ],
    },
  },
  prettier,
);
