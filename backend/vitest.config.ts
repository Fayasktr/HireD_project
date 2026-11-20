import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@config': path.resolve(rootDir, 'src/config'),
      '@shared': path.resolve(rootDir, 'src/shared'),
      '@modules': path.resolve(rootDir, 'src/modules'),
    },
  },
  test: {
    testTimeout: 15000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false,
      },
    },
  },
});
