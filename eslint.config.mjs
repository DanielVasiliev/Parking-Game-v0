// The rules `npm run lint` checks, and `npm run format` puts in order by itself.
export default [
  { ignores: ['lib/**', 'js/blocks.js', 'js/version.js', 'dist/**'] },
  {
    files: ['**/*.js', '**/*.mjs'],
    linterOptions: { reportUnusedDisableDirectives: false },
    rules: {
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
