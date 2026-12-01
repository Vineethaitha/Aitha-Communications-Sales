import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Separate from vite.config.ts: vitest bundles its own Vite major, so sharing
// the React plugin causes type conflicts. Tests are pure logic + PGlite SQL.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'supabase/tests/**/*.test.ts'],
    testTimeout: 30000,
  },
});
