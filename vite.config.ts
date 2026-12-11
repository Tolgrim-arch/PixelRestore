import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/PixelRestore/',
  plugins: [react()],
  publicDir: false,
  build: {
    rollupOptions: {
      input: {
        app: 'index.html',
      },
    },
  },
  server: {host: '127.0.0.1', port: 5173},
});
