/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base path: GitHub Pages project site => /RoQiot/. Custom domain (ROQIOT.NajahAI.com) => set VITE_BASE=/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/RoQiot/',
  plugins: [react()],
  build: {
    target: 'es2022',
  },
  test: { environment: 'jsdom', setupFiles: ['src/test/setup.ts'], globals: true },
})
