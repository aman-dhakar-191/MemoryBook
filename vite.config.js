import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'

export default defineConfig({
  plugins: [react()],
  // TEMP: a harness page for checking new page pieces on a preview.
  build: existsSync('demo.html') ? { rollupOptions: { input: { main: 'index.html', demo: 'demo.html' } } } : {},
})
