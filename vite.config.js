// Vite config for the standalone Crispr Audio Room app, deployed to GitHub Pages
// at the custom domain room.crisprlearning.com (served from the `docs/` folder on
// `main`). The custom domain serves from root, so `base` stays '/'.
//
// The app is opened as a single URL with a query string:
//   https://room.crisprlearning.com/?id=<audio_stream_id>&t=<access_token>
// so there is no path routing to fall back — index.html at root is enough. We
// still emit a 404.html copy so any accidental deep link resolves to the SPA.

import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const OUT_DIR = 'docs';

function spaFallback() {
  return {
    name: 'spa-404-fallback',
    closeBundle() {
      const dir = resolve(process.cwd(), OUT_DIR);
      copyFileSync(resolve(dir, 'index.html'), resolve(dir, '404.html'));
    },
  };
}

export default defineConfig({
  plugins: [react(), spaFallback()],
  // The getstream client is an optional dependency, loaded via dynamic import
  // only when real credentials are present. Excluding it from pre-bundling keeps
  // `vite dev` working (mock mode) even when it isn't installed.
  optimizeDeps: { exclude: ['@stream-io/video-client'] },
  server: { port: 5176, host: true, open: '/?id=as_demo_2&t=demo' },
  build: { outDir: OUT_DIR, emptyOutDir: true },
});
