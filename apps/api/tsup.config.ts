import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  dts: false,
  splitting: false,
  // Bundles the workspace TS packages; keeps node_modules external.
  noExternal: ['@medaster/shared-types', '@medaster/validation'],
  external: ['@prisma/client', 'bullmq', 'ioredis'],
});
