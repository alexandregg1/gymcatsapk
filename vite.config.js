import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION || '1.0.0'),
  },
  build: { chunkSizeWarningLimit: 1500 },
});
