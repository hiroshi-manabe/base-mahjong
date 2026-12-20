// Regenerate the opaque Home Screen icons after changing public/base.svg.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const output = new URL('../public/icons/', import.meta.url);
mkdirSync(output, { recursive: true });
// Square caps join the open ends of the B at the bottom left.
const logo = readFileSync(new URL('../public/base.svg', import.meta.url), 'utf8')
  .replace('<svg ', '<svg x="-17" y="-20" width="34" height="38" stroke-linecap="square" ');

function render(file, size, edge = 48) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"
    viewBox="${-edge / 2} ${-edge / 2} ${edge} ${edge}">
    <defs>
      <radialGradient id="felt" cy="32%" r="76%">
        <stop stop-color="#26514b"/><stop offset="1" stop-color="#101a1e"/>
      </radialGradient>
      <linearGradient id="rim">
        <stop stop-color="#377267"/><stop offset=".2" stop-color="#79b7a6"/>
        <stop offset=".8" stop-color="#639d90"/><stop offset="1" stop-color="#28564e"/>
      </linearGradient>
      <linearGradient id="glaze" x2="0" y2="1">
        <stop stop-color="#bcffdf" stop-opacity=".16"/><stop offset="1" stop-color="#001d1d" stop-opacity=".1"/>
      </linearGradient>
    </defs>
    <rect x="${-edge / 2}" y="${-edge / 2}" width="${edge}" height="${edge}" fill="url(#felt)"/>
    <rect x="-15.5" y="-16.5" width="31" height="37" rx="6.5" fill="#081514"/>
    <rect x="-15.5" y="-17.5" width="31" height="37" rx="6.5" fill="url(#rim)"/>
    ${logo}
    <rect x="-14.5" y="-18.5" width="29" height="35" rx="5.5" fill="url(#glaze)"/>
  </svg>`;
  const image = new Resvg(svg, { font: { loadSystemFonts: false } }).render();
  writeFileSync(new URL(file, output), image.asPng());
}

render('apple-touch-icon.png', 180);
render('icon-192.png', 192);
render('icon-512.png', 512);
// Leave the entire rounded tile inside the central 40%-radius safe zone.
render('maskable-512.png', 512, 60);
