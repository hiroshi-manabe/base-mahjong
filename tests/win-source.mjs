// Inspect the contact point before the result sheet replaces the table.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

async function setup() {
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { meldInfo } = await import('/src/engine/presentation.js');
  const { showWinSource, clearEffects } = await import('/src/table-effects.js');
  const { markWinChoice } = await import('/src/games/win-effects.js');
  const { game } = await import('/src/games/catalog.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  document.querySelector('#table').dataset.scene = 'result';
  const felt = document.querySelector('#felt');
  const rack = document.querySelector('#rack');
  window.focusWin = async ({ kind, seat, han, fu = 30, kiriage, yakuman, name, brief, capture, win, mode, claim, offer }) => {
    const tsumo = kind === 'tsumo', robbed = kind === 'chankan';
    const players = ['あなた', '紅狐', '白鶴', '夜梟'].map((name, id) => ({
      id, name, wind: '東南西北'[id], score: 25000,
      melds: robbed && id === seat ? [...(offer ? [meldInfo('s333=3', seat)] : []), meldInfo('p555+0', seat)] : [],
      concealedCount: id !== seat ? 13 : tsumo ? 14 : robbed ? 10 : 13,
      discards: 'z1 z4 p7 m6 z5 s2 m4 s7 p2'.split(' ').map(tile => ({ tile })),
    }));
    const result = { kind: tsumo ? 'tsumo' : 'ron', title: tsumo ? 'ツモ' : 'ロン',
      winner: tsumo ? seat : (seat + 1) % 4, loser: tsumo ? null : seat, hand: [robbed ? 'p0' : 'p2'],
      yaku: [{ name: robbed ? '槍槓' : name || '断么九' }], han, fu, yakuman };
    const state = {
      players, hand: 'm3 m4 m5 p3 p4 s1 s2 s3 s5 s6 s7 z6 z6'.split(' ').slice(0, players[0].concealedCount),
      drawn: tsumo && !seat ? 'p2' : null, turn: seat, roundWind: '東', handNumber: 3, remaining: 35,
      rules: { length: 'east', kiriage }, dora: ['s3'], honba: 0, riichiSticks: 0, phase: 'result', presenting: result.title, actions: [], result,
    };
    felt.innerHTML = feltHTML(state, { player: seat });
    rack.innerHTML = rackHTML(state, { showHints: false });
    if (tsumo && seat) felt.querySelector('.seat-' + seat + ' .concealed').classList.add('draw-pending');
    const root = seat ? '.rack-anchor.seat-' + seat : '#rack';
    const target = document.querySelector(robbed ? root + ' [data-face="p0"]'
      : !tsumo ? '.river-anchor.seat-' + seat + ' .latest-tile .mj-tile__face'
      : seat ? root + ' .concealed .mj-tile:last-child .tile-solid' : '.hand .drawn .mj-tile');
    if (offer) {
      state.event = { type: robbed ? 'kan' : tsumo ? 'draw' : 'discard', player: seat, tile: result.hand.at(-1) };
      const session = new AbortController();
      const cue = { glow: true, spotlight: true, color: '#55ccff' };
      const update = () => markWinChoice(state, cue, brief, session.signal);
      update();
      if (document.querySelector('.offer-spot')) throw Error('No manual action');
      state.phase = 'playing';
      state.presenting = null;
      state.actions = [{ type: result.kind, id: 'win', label: result.title }];
      rack.innerHTML = rackHTML(state, { showHints: false });
      const button = rack.querySelector('.call-btn.win');
      update();
      update(); // Simulate refreshing the rack.
      const expected = !brief && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const source = tsumo ? rack.querySelector('.hand .drawn .mj-tile') : target;
      if (document.querySelector('.offer-spot') !== (expected ? source : null)
        || button.classList.contains('offer-glow') !== expected) throw Error('Wrong offer marker ' + kind);
      if (expected && (getComputedStyle(source).boxShadow === 'none'
        || getComputedStyle(button, '::before').pointerEvents !== 'none')) throw Error('Invalid offer styling');
      session.abort();
      if (document.querySelector('.offer-glow, .offer-spot')) throw Error('Offer survived end of play');
      return;
    }
    game.table = { ...game.table, effects: { win } };
    const before = target.getBoundingClientRect();
    const done = showWinSource(state, { type: robbed ? 'ron' : tsumo ? 'draw' : 'discard' }, brief, () => claim);
    if (document.querySelector('.winning-source') !== (mode === 'none' ? null : target)) throw Error('Wrong source ' + kind + seat);
    const light = document.querySelector('.source-light');
    if (mode && (light?.dataset.effect ?? (target.classList.contains('winning-outline') ? 'outline' : 'none')) !== mode)
      throw Error('Wrong preset ' + mode);
    const after = target.getBoundingClientRect();
    if (before.x !== after.x || before.y !== after.y) throw Error('Highlight moved a tile');
    if (light) {
      const point = light.getBoundingClientRect();
      if (Math.hypot(point.left - before.left - before.width / 2, point.top - before.top - before.height / 2) > 1)
        throw Error('Detached effect ' + kind + seat);
      if (getComputedStyle(light).pointerEvents !== 'none' || light.dataset.kind !== kind)
        throw Error('Wrong type or an interactive layer');
      if (!!light.querySelector('svg') !== (mode ? mode === 'lightning' : !tsumo && Number(light.dataset.tier) > 0))
        throw Error('Unexpected bolt');
      if (mode === 'beam' && !light.querySelector('.source-beam')?.offsetWidth) throw Error('Missing beam');
      if (win?.color && light.style.getPropertyValue('--fire') !== win.color) throw Error('Wrong palette');
    } else if (target.getAnimations().length) throw Error('Brief mode still animated');
    if (capture) {
      for (const a of [...light.getAnimations({ subtree: true }), ...target.getAnimations()]) {
        a.pause();
        a.currentTime = a.effect.getTiming().duration * .37;
      }
      return;
    }
    clearEffects();
    await done;
    if (document.querySelector('.winning-source, .source-light, .winning-outline') || target.style.getPropertyValue('--win-accent'))
      throw Error('Stale light after interruption');
    return light ? Number(light.dataset.tier) : -1;
  };
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const engine of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[engine].launch();
    try {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(setup);
      const check = options => page.evaluate(args => window.focusWin(args), options);
      for (const width of [375, 1231]) {
        await page.setViewportSize({ width, height: width === 375 ? 502 : 715 });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        for (const kind of ['ron', 'tsumo', 'chankan']) {
          for (let seat = 0; seat < 4; seat++) {
            assert.equal(await check({ kind, seat, han: 1 }), kind === 'chankan' ? 1 : 0);
            assert.equal(await check({ kind, seat, han: 6 }), 1);
          }
          await check({ kind, seat: kind === 'tsumo' ? 0 : 3, han: 1, offer: true });
        }
        const win = { ron: 'halo', tsumo: 'lightning', chankan: 'beam', color: '#55ccff' };
        for (const kind of ['ron', 'tsumo', 'chankan'])
          await check({ kind, seat: kind === 'tsumo' ? 0 : 2, han: 1, win, mode: win[kind] });
        if (process.env.CAPTURES) {
          await mkdir(process.env.CAPTURES, { recursive: true });
          for (const kind of ['ron', 'tsumo']) {
            await check({ kind, seat: kind === 'ron' ? 2 : 0, han: 6, capture: true });
            await page.screenshot({ path: process.env.CAPTURES + '/' + kind + '-' + width + '.png' });
            await page.waitForSelector('.source-light', { state: 'detached' });
          }
        }
      }
      const sample = { kind: 'ron', seat: 3, han: 4 };
      assert.equal(await check(sample), 0);
      assert.equal(await check({ ...sample, kiriage: true }), 1);
      assert.equal(await check({ ...sample, name: '河底撈魚' }), 1);
      assert.equal(await check({ ...sample, han: 13 }), 2);
      assert.equal(await check({ ...sample, han: 0, yakuman: 1 }), 2);
      assert.equal(await check({ ...sample, brief: true }), -1);
      await check({ ...sample, win: { ron: 'none' }, mode: 'none' });
      await check({ ...sample, win: { ron: 'lightning', threshold: 'mangan' }, mode: 'outline' });
      await check({ ...sample, win: { ron: 'lightning' }, claim: true, mode: 'outline' });
      await check({ ...sample, brief: true, offer: true });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await check(sample), -1);
      await check({ ...sample, win: { ron: 'beam' }, mode: 'outline' });
      await check({ ...sample, offer: true });
      console.log(engine + ' verified ron, tsumo and chankan sources, offers, tiers and cleanup');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
