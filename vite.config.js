import { readFileSync } from 'node:fs';
import { readGallery, readGames } from './scripts/game-files.mjs';
import { entries } from './gallery/entries.mjs';
import { gamePlugin } from './scripts/game-plugin.mjs';
import { readDeployment } from './scripts/game-deployment.mjs';
import { defineConfig } from 'vite';

export const configFor = read => ({
  base: './',
  // Concurrent test servers must not replace one another's optimized dependencies.
  cacheDir: process.env.LAYOUT_WORKER ? 'node_modules/.vite-layout-' + process.env.LAYOUT_WORKER : undefined,
  plugins: [gamePlugin(read), {
    name: 'embed-tile-faces',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        // Local SVG references are already painted when the first playable hand appears.
        const source = readFileSync(new URL('./public/tiles/faces.svg', import.meta.url), 'utf8');
        const atlas = source.replace('<svg ', '<svg id="tile-atlas" width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true" focusable="false" ');
        return html.replace('<!-- tile-atlas -->', () => atlas);
      },
    },
  }],
  optimizeDeps: { include: ['@kobalab/majiang-core', '@kobalab/majiang-ai'] },
  worker: { format: 'es', plugins: () => [gamePlugin(read)] },
});

export default defineConfig(({mode}) => {
  const path = process.env.BM_DEPLOYMENT;
  if (path) {
    const options = JSON.parse(readFileSync(path,'utf8'));
    return {...configFor(()=>readDeployment(options)),build:{copyPublicDir:false}};
  }
  return configFor(() => mode === 'gallery'
    ? readGallery(Object.keys(entries)) : readGames(mode === 'framework'));
});
