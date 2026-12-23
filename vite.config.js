import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The preview proxy reaches the dev server with Host: <port>-<sandbox id>.<domain>.
// Allow that sandbox domain (and only it) in addition to Vite's localhost defaults.
const sandboxDomain = process.env.BASE44_SANDBOX_HOST_DOMAIN;

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: sandboxDomain ? [`.${sandboxDomain}`] : undefined,
    watch: { usePolling: true, interval: 400 },
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
      '/uploads': { target: 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
});
