import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/index.html'),
        cleanup: resolve(__dirname, 'src/cleanup.html'),
      },
    },
  },
  server: {
    port: 3457,
    proxy: {
      '/api': 'http://localhost:8788',
    },
  },
});
