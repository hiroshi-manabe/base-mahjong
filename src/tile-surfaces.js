// Keep sheets inside the build for offline play. Short blob URLs avoid
// reparsing a large inline image for every tile on every animation frame.
const sources = import.meta.glob('./art/{reading-tiles,table-tiles,desktop-tiles,desktop-hand,desktop-melds,side-tiles,winning-tiles}.png', { eager: true, query: '?inline', import: 'default' });
import river from './art/river.webp?inline';
import reveal from './art/reveal.webp?inline';

function imageURL(url) {
  if (!url.startsWith('data:')) return url;
  const [header, data] = url.split(',');
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: header.slice(5, header.indexOf(';')) }));
}

export const sheets = Object.entries({ ...sources, reveal, river }).map(([path, url]) => {
  const name = path.split('/').pop().split('.')[0];
  const src = imageURL(url);
  document.documentElement.style.setProperty('--skin-' + name, 'url("' + src + '")');
  return [name, src];
});
