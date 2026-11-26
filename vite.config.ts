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
  },
})
