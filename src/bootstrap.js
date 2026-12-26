// A touch device or the game itself can require a particular orientation.
// Give the whole game one persistent viewport, including media queries,
// native dialogs and hit testing. Reuse the already downloaded atlas.
function gameViewport() {
  const area = document.createElement('div');
  area.id = 'play-area';
  const frame = document.createElement('iframe');
  frame.id = 'play-viewport';
  frame.title = document.title;
  frame.src = import.meta.env.BASE_URL + 'viewport.html';
  frame.addEventListener('load', () => {
    const game = frame.contentDocument;
    if (!game?.body.matches('[data-screen="loading"]')) {
      window.dispatchEvent(new Event('game-load-error'));
      return;
    }
    game.head.append(document.querySelector('#boot-style').cloneNode(true));
    game.body.replaceChildren(...document.querySelectorAll('#tile-atlas, #foyer, #match-screen, #announce, #dialog'));
    const entry = game.createElement('script');
    entry.type = 'module';
    entry.src = import.meta.url;
    entry.onerror = () => window.dispatchEvent(new Event('game-load-error'));
    game.head.append(entry);
  }, { once: true });
  area.append(frame);
  document.body.append(area);
}

if (document.documentElement.dataset.viewport === 'game' || (window === top && matchMedia('(any-pointer: coarse)').matches)) {
  gameViewport();
} else {
  const host = window.frameElement?.id === 'play-viewport' ? parent : window;
  // The atlas is inline, but the browser still has to decode its engraved images.
  const faces = document.querySelectorAll('#tile-atlas image');
  Promise.all(Array.from(faces, face => face.decode?.()))
    .then(() => import('./main.js'))
    .then(() => host.dispatchEvent(new Event('game-ready')))
    .catch(() => host.dispatchEvent(new Event('game-load-error')));
}
