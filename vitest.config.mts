import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 30000,
    pool: 'forks',
  },
  resolve: {
    preserveSymlinks: true,
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
