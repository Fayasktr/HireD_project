import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('react') ||
                id.includes('react-dom') ||
                id.includes('react-router-dom')
              ) {
                return 'vendor-react'
              }
              if (id.includes('@tanstack/react-query')) {
                return 'vendor-query'
              }
              if (
                id.includes('leaflet') ||
                id.includes('react-leaflet') ||
                id.includes('@vis.gl/react-google-maps')
              ) {
                return 'vendor-maps'
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons'
              }
              return 'vendor-core'
            }
          },
        },
      },
    },
    server: {
      proxy: env.VITE_DEV_PROXY_TARGET
        ? {
            '/api': {
              target: env.VITE_DEV_PROXY_TARGET,
              changeOrigin: true,
              secure: false,
              headers: { 'ngrok-skip-browser-warning': 'true' },
            },
          }
        : undefined,
    },
  }
})
