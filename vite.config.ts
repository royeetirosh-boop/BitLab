import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Required for Capacitor (Android / iOS) asset loading
  base: './',
  server: {
    // Dedicated port so ScooterFinder can keep 5173
    port: 5175,
    strictPort: true,
    // Bind IPv4 — Node/Vite on this machine was ::1-only, so
    // browsers resolving localhost → 127.0.0.1 got ERR_CONNECTION_REFUSED (-102)
    host: '127.0.0.1',
  },
})
