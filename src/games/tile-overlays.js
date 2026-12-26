// CSS backgrounds cannot paint a projected SVG cap. Share one pattern
// for each decoded texture across every stack, including after resizing.
export function setWallTextures({ face, back }) {
  const atlas = document.getElementById('tile-atlas');
  if (!atlas) return;
  for (const [side, href] of Object.entries({ face, back })) {
    const id = 'tile-' + side + '-pattern';
    atlas.querySelector('#' + id)?.remove();
    if (!href) continue;
    const pattern = document.createElementNS(atlas.namespaceURI, 'pattern');
    pattern.id = id;
    pattern.setAttribute('width', '1');
    pattern.setAttribute('height', '1');
    pattern.setAttribute('viewBox', '0 0 120 160');
    const image = document.createElementNS(atlas.namespaceURI, 'image');
    image.setAttribute('width', '120');
    image.setAttribute('height', '160');
    image.setAttribute('preserveAspectRatio', 'none');
    image.setAttribute('href', href);
    pattern.append(image);
    atlas.append(pattern);
  }
}
