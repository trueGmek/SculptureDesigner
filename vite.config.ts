import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Relative base so the build works from any subpath, including
  // https://<user>.github.io/<repo>/
  base: './',
  plugins: [react(), tailwindcss()],
})
