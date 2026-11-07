import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: '@/App/Router',
        replacement: fileURLToPath(new URL('./src/App/Router.static.tsx', import.meta.url)),
      },
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url)),
      },
    ],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/Test/Setup.ts'],
    testTimeout: 30000,
    css: false,
    fileParallelism: false,
    pool: 'threads',
  },
})
