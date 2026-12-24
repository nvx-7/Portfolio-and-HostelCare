// vite.config.js - Vite build tool settings for the React frontend.
import { defineConfig } from 'vite';        // Vite config helper
import react from '@vitejs/plugin-react';     // plugin that understands JSX (React syntax)

export default defineConfig({
  plugins: [react()],                        // enable React support
  server: {
    port: 5173,                              // frontend port -> http://localhost:5173
    proxy: {                                 // forward /api calls to backend so no CORS/port in code
      '/api': 'http://localhost:5000'        // backend address (must match backend PORT)
    }
  }
});
