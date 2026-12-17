import { defineConfig } from 'vite';

// GitHub Pages user site (rahatkhann.github.io) → base "/".
export default defineConfig({
  base: '/',
  appType: 'spa', // dev server serves index.html for /projects/:id etc.
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { port: 5173 },
});
