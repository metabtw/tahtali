import { defineConfig } from 'vite'

export default defineConfig({
  build: { target: 'es2022' },
  server: { allowedHosts: process.env.PUBLIC_ORIGIN ? [new URL(process.env.PUBLIC_ORIGIN).hostname] : [] },
})
