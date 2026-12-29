// The rules `npm run lint` checks. `npm run format` puts most of them in order by itself.
import globals from 'globals';

export default [
  { ignores: ['lib/**', 'js/town/house-blocks.js', 'js/version.js', 'dist/**'] },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { globals: { ...globals.browser, ...globals.node, THREE: 'readonly' } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      curly: ['error', 'all'],
      'one-var': ['error', 'never'],
      'no-lonely-if': 'error',
      'padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'multiline-block-like', next: '*' },
        { blankLine: 'always', prev: '*', next: ['function', 'class'] },
      ],
      'lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],
    },
  },
];
