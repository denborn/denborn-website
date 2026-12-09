import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist',
      // Downloaded sources, pinned by checksum and read as data (Showdown's battle-dex-data.js among them): never ours to lint.
      '.cache',
      '.wrangler',
      '.agents',
      '.claude',
      'tmp',
      'playwright-report',
      'test-results',
      'storybook-static',
      'src/data/generated',
      'worker-configuration.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Numbers are formatted into messages on purpose; other types still need an explicit conversion.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // `() => setState(x)` is the idiomatic way to write an event handler.
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', '.storybook/preview.tsx'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // The game data's species are read through one of two doors, so that a reading says what it means: what a character's
    // or an enemy's Pokémon is now (`pokemonNow`, which knows its gender and its form), or a Pokédex entry (`speciesEntry`).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/data/**', 'src/domain/pokemon-now.ts', 'src/domain/species-entry.ts', '**/*.test.{ts,tsx}', '**/*.stories.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...["[object.object.name='pack']", "[object.object.property.name='pack']"].map((pack) => ({
          selector: `MemberExpression[computed=true][object.property.name='species']${pack}`,
          message: 'Read a species through pokemonNow (what a Pokémon is now) or speciesEntry (a Pokédex entry).',
        })),
      ],
    },
  },
  {
    // The fight's engine is a layer of its own (.claude/rules/foundation/02-engineering-boundaries.md): it reads the
    // simulator, itself and the pure rules of the game, nothing else of the app.
    files: ['src/battle/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(\\.\\./)+(animations|app|data|domain|features|i18n|network|pwa|scene3d|shared|sound|storage|ui)/',
              message: 'The fight engine imports only the simulator, itself and src/game-rules.',
            },
          ],
        },
      ],
    },
  },
  {
    // Plain JavaScript: this config file and the engine probes (diagnostic scripts).
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
)
