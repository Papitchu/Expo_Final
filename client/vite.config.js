import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const api = { '/api': 'http://localhost:3000' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Express (locally) and Vercel (in production) serve the built app from the root public/.
  build: { outDir: '../public', emptyOutDir: true },
  server: {
    host: true, // reachable from phones on the same Wi-Fi (for scanning QR invites)
    proxy: api,
    // The app imports ../shared (facility/rule presets shared with the API) from outside client/.
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../shared', import.meta.url))] },
  },
  preview: { proxy: api },
})
