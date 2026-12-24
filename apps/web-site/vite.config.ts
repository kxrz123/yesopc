import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 4174,
    proxy: {
      '/api': 'http://127.0.0.1:8888',
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4174,
    proxy: {
      '/api': 'http://127.0.0.1:8888',
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        rankings: 'rankings.html',
        market: 'market.html',
      },
    },
  },
});
