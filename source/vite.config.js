import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * GitHub Pages serves static files only, so a direct hit on /resume (or a refresh, or a shared
 * configurator link) finds no file and falls back to 404.html. Shipping a copy of index.html as
 * 404.html lets the router take over and render the right route.
 */
function spaFallback() {
  return {
    name: 'spa-fallback-404',
    closeBundle() {
      const out = resolve(import.meta.dirname, 'dist')
      copyFileSync(resolve(out, 'index.html'), resolve(out, '404.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), spaFallback()],
  base: '/github.io/',
  test: {
    // Tests live at the repository root (./tests), outside the app folder.
    include: ['../tests/unit/**/*.test.ts'],
    environment: 'node',
    globals: true,
  },
  server: { fs: { strict: false } },
})
