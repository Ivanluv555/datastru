import { defineConfig } from 'vite'
const target = process.env.API_TARGET || 'http://127.0.0.1:8080'
const proxy = { '/api/v1': { target, changeOrigin: true } }
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  server: { proxy },
  preview: { proxy },
})
