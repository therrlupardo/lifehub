import baseConfig from '../../eslint.config.mjs';

export default [
  {
    ignores: ['src/generated/**'],
  },
  ...baseConfig,
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/prisma.config.ts',
            '{projectRoot}/jest.config.{js,cjs,mjs,ts,cts,mts}',
          ],
          // Runtime deps referenced only by the generated Prisma client
          // (which is excluded from linting) or as a driver-adapter peer.
          ignoredDependencies: ['@prisma/client', 'pg'],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
];
