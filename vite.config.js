import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';

// The engine comes from node_modules (package.json pins it). To play against a checkout of the engine
// instead, `npm install ../madness-engine`: npm links it, and the dev server is let read it where it is.
const engine = (() => {
  try { return realpathSync(resolve('node_modules/madness-engine')); } catch { return null; }
})();

export default defineConfig({
  // Each skater is built and posed in a worker of his own (src/skater.worker.js), which loads the body when it is asked for.
  worker: { format: 'es' },
  base: './',
  server: { host: true, fs: { allow: [searchForWorkspaceRoot(process.cwd()), ...(engine ? [engine] : [])] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
});
