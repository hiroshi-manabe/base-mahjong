// Check the painted order, not just the end coordinates of a discard.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function setup() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { clearEffects, discardOrigin, playTableEvent, showWinSource } = await import('/src/table-effects.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  // Include the real painted ::before rims in hit testing. Production ignores
  // pointer events on the rims, which would otherwise hide this regression.
  const style = document.createElement('style');
  style.textContent = '.river .mj-tile::before { pointer-events: auto !important }';
  document.head.append(style);
  const felt = document.querySelector('#felt');
  const players = [...'東南西北'].map((wind, id) => ({
    id, wind, name: wind, score: 25000, concealedCount: 14, discards: [], melds: [],
  }));
  const state = {
    players, hand: Array(13).fill('m1'), drawn: 'p1', turn: 0, roundWind: '東', handNumber: 1, remaining: 24,
    dora: ['z1'], honba: 0, riichiSticks: 0, phase: 'playing', actions: [],
  };
  document.querySelector('#rack').innerHTML = rackHTML(state, { showHints: false });
  felt.innerHTML = feltHTML(state);
  window.checkFlight = (id, count, type, drawn) => {
    clearEffects();
    const abort = new AbortController();
    state.event = { type, player: id };
    for (const p of players) {
      p.discards = Array.from({ length: p.id === id ? count : Math.min(count, 18) }, (_, i) => ({
        tile: i === count - 1 ? 's3' : 'p9', riichi: i === (type === 'riichi' ? count - 1 : 2),
        tsumogiri: drawn && i === count - 1,
      }));
    }
    const origin = discardOrigin(state);
    felt.innerHTML = feltHTML(state, { player: id });
    const moving = felt.querySelector('.latest-tile');
    const shadow = moving.parentElement.querySelector('.river-shadow');
    const settled = moving.getBoundingClientRect();
    const landingDepth = Number(getComputedStyle(moving).zIndex);
    const scale = parseFloat(getComputedStyle(felt).getPropertyValue('--river-scale'));
    // Continuations can start on an earlier baseline. Compare with the
    // first face, including the turn allowance, before checking the flight.
    const first = moving.closest('.river').querySelector('.mj-tile');
    const relativeDepth = landingDepth - Number(getComputedStyle(first).zIndex);
    const offset = (settled.bottom - first.getBoundingClientRect().bottom) / scale;
    if (!Number.isFinite(relativeDepth) || Math.abs(relativeDepth - offset) > 1.1)
      throw Error(`Incorrect landing depth in seat ${id} ${type} #${count}: ${relativeDepth} vs ${offset}`);
    if (!moving.contains(document.elementFromPoint(settled.left + settled.width / 2, settled.top + settled.height / 2)))
      throw Error('Cannot inspect the latest discard ' + id + '/' + count);
    const old = [...felt.querySelectorAll('.river .mj-tile:not(.latest-tile)')].map(tile =>
      ({ tile, rect: tile.getBoundingClientRect() }));
    const rim = parseFloat(getComputedStyle(felt).getPropertyValue('--river-lift'));
    if (type === 'ron') showWinSource({ result: { loser: id, yaku: [] } }, state.event, false);
    else playTableEvent(state, origin, 165, false, null, abort.signal);
    const animation = moving.getAnimations({ subtree: true })[0];
    const flight = shadow.getAnimations()[0];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (Boolean(animation) === reduced) throw Error('Unexpected motion state: ' + type);
    if (Boolean(flight) !== (!reduced && type !== 'ron')) throw Error('Unexpected shadow motion: ' + type);
    animation?.pause();
    flight?.pause();
    let checked = 0;
    for (const fraction of animation ? [.1, .3, .5, .7, .85, .95, .99] : [1]) {
      if (animation) {
        // Reading currentTime can round the value. Seek both animations
        // to the same unrounded timestamp, even at high speeds.
        const time = fraction * animation.effect.getTiming().duration;
        animation.currentTime = time;
        if (flight) flight.currentTime = time;
      }
      const r = moving.getBoundingClientRect();
      const s = shadow.getBoundingClientRect();
      if (Math.abs(r.left - s.left) > .1 || Math.abs(r.top - s.top) > .1 ||
          Math.abs(r.width - s.width) > .1 || Math.abs(r.bottom + rim - s.bottom) > .1 ||
          Number(getComputedStyle(shadow).zIndex) >= 0)
        throw Error(`Detached or raised shadow in seat ${id} ${type} #${count} at ${fraction}`);
      // Every seat, even ones that have no rim contact in this frame,
      // must use the flying face's current lower edge for depth sorting.
      const depthChange = Number(getComputedStyle(moving).zIndex) - landingDepth;
      const travel = (r.bottom - settled.bottom) / scale;
      if (!Number.isFinite(depthChange) || Math.abs(depthChange - travel) > 1.1)
        throw Error(`Incorrect moving depth in seat ${id} ${type} #${count} at ${fraction}: ${depthChange} vs ${travel}`);
      for (const { tile, rect } of old) {
        const behind = r.bottom <= rect.top + .1;
        if (!behind && rect.bottom > r.top + .1) continue;
        const l = Math.max(r.left, rect.left), right = Math.min(r.right, rect.right);
        const top = behind ? rect.top : r.top;
        const h = (behind ? r.bottom : rect.bottom) + rim - top;
        if (right - l < 6 || h < 3) continue;
        const back = behind ? moving : tile;
        const face = (behind ? tile : moving).querySelector('.mj-tile__face');
        const stack = document.elementsFromPoint((l + right) / 2, top + h / 2);
        const label = `Seat ${id} ${type} #${count} at ${fraction} (${innerWidth}px)`;
        if (!stack.includes(face) || !stack.includes(back)) throw Error(label + ' missing rim or face at probe');
        if (stack.indexOf(back) < stack.indexOf(face)) throw Error(label + ' rim covers the nearer face');
        checked++;
      }
    }
    abort.abort();
    clearEffects();
    if (shadow.getAnimations().length) throw Error('Interrupted discard left its shadow moving');
    return checked;
  };
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(setup);
      for (const [width, height] of [[820, 1021], [375, 502], [1231, 715]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        await page.evaluate(() => {
          for (const id of [2, 1, 0, 3]) {
            for (const type of ['discard', 'riichi', 'ron']) {
              let checked = 0;
              for (const count of [7, 4, 8, 13, 19, 21, 22, 24, 25, 27])
                checked += window.checkFlight(id, count, type, count % 2 === 0);
              if ((id === 1 || (id === 2 && type !== 'riichi')) && !checked) throw Error('No rim coverage tested for seat ' + id + ' ' + type);
            }
          }
        });
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => {
        for (const id of [1, 2]) {
          window.checkFlight(id, 7, 'discard', true);
          window.checkFlight(id, 7, 'ron', false);
        }
      });
      console.log(name, 'passed discard, declaration and ron paint order');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
