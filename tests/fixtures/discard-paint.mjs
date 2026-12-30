// Chromium can report matching geometry on the main thread while its
// compositor is already painting a later frame of the blank tile.
async function throwTiles() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { clearEffects, discardOrigin, playTableEvent } = await import('/src/table-effects.js');
  const felt = document.querySelector('#felt'), rack = document.querySelector('#rack');
  const oldFelt = [...felt.childNodes], oldRack = [...rack.childNodes];
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: 25000, concealedCount: 13, discards: [], melds: [],
  }));
  const state = {
    players, hand: 'm1 m2 m3 m4 m5 m6 m7 m8 m9 p3 p4 s2 s2'.split(' '), turn: 0, roundWind: '東',
    handNumber: 1, remaining: 69, dora: ['z1'], honba: 0, riichiSticks: 0, phase: 'playing', actions: [],
  };
  const draw = latest => {
    felt.innerHTML = feltHTML(state, latest);
    rack.innerHTML = rackHTML(state, { showHints: false });
  };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  // A small magenta mark on the body must always be covered by a larger
  // green mark on the face. Both markers have the same local centre.
  // Cyan identifies the standing tile before the change of artwork.
  const style = document.createElement('style');
  style.textContent = `
    .river-shadow:has(+ .latest-tile)::after, .river .latest-tile::after {
      content: ''; position: absolute; z-index: 99; left: 7px; top: 7px;
      width: 5px; height: 5px; background: #f0f;
    }
    .river .latest-tile::after {
      left: 3px; top: 3px; width: 13px; height: 13px; background: #0f0;
    }
    #rack .discard-release::after {
      content: ''; position: absolute; z-index: 99; left: 10%; top: 70%;
      width: 80%; height: 20%; background: #0ff;
    }`;
  document.head.append(style);
  // Mark just the frames between the start and completion of playTableEvent.
  const active = document.createElement('i');
  active.style.cssText = 'position:fixed;left:0;top:0;width:8px;height:8px;background:#00f;z-index:999999';
  try {
    for (const stall of [false, true]) {
      state.event = { type: 'draw', player: 0 };
      state.drawn = 'p3';
      players[0].discards = [];
      draw(null);
      await frame();
      await frame();
      state.event = { type: 'discard', player: 0, tile: 'p3' };
      players[0].discards = [{ tile: 'p3', tsumogiri: true }];
      const origin = discardOrigin(state);
      state.drawn = null;
      draw({ player: 0 });
      document.body.append(active);
      const started = performance.now();
      const finished = playTableEvent(state, origin, 195);
      if (stall) {
        // Keep the renderer busy during the carry. The compositor keeps
        // running. Pausing or seeking both animations hides the bug.
        while (performance.now() - started < 145) await frame();
        const until = performance.now() + 90;
        while (performance.now() < until) {}
      }
      await finished;
      active.remove();
      await frame();
    }
    return felt.querySelector('.latest-tile').getBoundingClientRect().left;
  } finally {
    clearEffects();
    active.remove();
    style.remove();
    felt.replaceChildren(...oldFelt);
    rack.replaceChildren(...oldRack);
  }
}

async function inspectFrames({ frames, landing }) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const positions = new Set();
  let upright = 0;
  for (const [index, data] of frames.entries()) {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const [red, greenFlag, blue] = ctx.getImageData(3, 3, 1, 1).data;
    if (red > 10 || greenFlag > 10 || blue < 245) continue;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let magenta = 0, green = 0, cyan = 0, x = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (r > 238 && g < 15 && b > 238) magenta++;
      if (r < 15 && g > 238 && b > 238) cyan++;
      if (r < 15 && g > 238 && b < 15) {
        green++;
        x += (i / 4) % canvas.width;
      }
    }
    if (magenta >= 3) throw Error(`Discard body separated from face in frame ${index} (${magenta} exposed pixels)`);
    if ((cyan > 10) === (green > 20))
      throw Error(`Missing or double discard in frame ${index} (upright ${cyan}px, face ${green}px)`);
    if (cyan > 10) upright++;
    // The draw travels left. Exclude stationary frames at the destination.
    if (green > 20 && x / green > landing + 25) positions.add(Math.round(x / green));
  }
  return { upright, positions: [...positions] };
}

export async function checkDiscardPaint(page) {
  const client = await page.context().newCDPSession(page);
  const frames = [], positions = new Set();
  let upright = 0;
  client.on('Page.screencastFrame', ({ sessionId, data }) => {
    frames.push(data);
    client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  try {
    for (let attempt = 0; attempt < 3 && (positions.size < 3 || !upright); attempt++) {
      frames.length = 0;
      await client.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
      let landing;
      try { landing = await page.evaluate(throwTiles); }
      finally { await client.send('Page.stopScreencast'); }
      const result = await page.evaluate(inspectFrames, { frames, landing });
      upright += result.upright;
      for (const x of result.positions) positions.add(x);
    }
    if (positions.size < 3 || !upright)
      throw Error(`Too few painted discard samples (${upright} upright frames, ${positions.size} moving face positions)`);
    console.log('Chromium discard handoff,', upright, 'upright frames and', positions.size, 'moving face positions');
  } finally { await client.detach(); }
}
