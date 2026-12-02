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
    // Keep suite on Twilio OTP path; local .env often sets NODE_ENV=development.
    env: {
      NODE_ENV: 'test',
    },
    testTimeout: 15000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false,
      },
    },
  },
});
