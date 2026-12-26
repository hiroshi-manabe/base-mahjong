// Keep portraits by their own hands and preserve readable discards.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const engines = { chromium, firefox, webkit };
// Minimum face widths in CSS pixels. The shorter tablet can keep slim
// side portraits. The taller one uses the upper lane to fit wider rivers.
const sizes = [
  [820, 1021, 'middle', 39],
  [820, 1180, 'upper', 47],
  [820, 1021, 'middle', 39],
  [390, 844, 'upper', 27],
  [375, 667, 'upper', 21],
  [375, 515, 'middle', 18],
  [375, 502, 'middle', 18],
  [320, 480, 'middle', 13],
  [480, 320, 'middle', 13],
  [502, 375, 'middle', 16],
  [568, 320, 'middle', 15],
  [667, 375, 'middle', 20],
  [844, 390, 'middle', 22],
  [720, 480, 'middle', 22],
  [1024, 768, 'middle', 29],
  [1280, 800, 'middle', 39],
  [1440, 900, 'middle', 46],
];

async function mount() {
  const { feltHTML, rackHTML, names, openingHTML } = await import('/src/table.js');
  const { railHTML } = await import('/src/match-menu.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  document.querySelector('#game-rail').innerHTML = railHTML();
  document.querySelector('.table-type').textContent = '東風戦';
  const hand = 'm5 m6 m7 m9 m9 p2 p3 p4 p7 p7 s3 s4 s5'.split(' ');
  const pon = (tile, from) => ({ kind: 'pon', tiles: Array(3).fill(tile), calledIndex: 1, from });
  const calls = [[], [pon('z1', 3), pon('s6', 0), pon('m4', 2)], [], [pon('z7', 1)]];
  window.showSeats = (turn = 0, open = false, reveal = false, discardCount = 18, numbered = false, nickname = '') => {
    const players = names.map((name, id) => {
      const melds = open ? calls[id] : [];
      const riichi = !melds.length;
      return {
        name: numbered ? '0' + (id + 1) : name, characterId: numbered ? '0' + (id + 1) : undefined,
        id, wind: '西北東南'[id], score: [18000, 20000, 39000, 20000][id],
        concealedCount: 13 - 3 * melds.length + Number(turn === id), melds, riichi,
        discards: Array.from({ length: discardCount }, (_, i) => ({ tile: hand[(i + id) % hand.length], riichi: riichi && i === 4 })),
      };
    });
    const state = {
      players, hand, turn, phase: reveal ? 'result' : 'playing', roundWind: '東', handNumber: 1,
      honba: 2, riichiSticks: open ? 2 : 4, dora: ['p8', 'm3', 's7', 'z2', 'p5'], actions: [], remaining: reveal ? 0 : 3,
    };
    if (nickname) {
      players[0].name = nickname;
      const intro = document.createElement('div');
      intro.innerHTML = openingHTML({ ...state, rules: { length: 'east' } });
      if (intro.querySelector('.self .opening-player bdi')?.textContent !== nickname)
        throw Error('Player name missing or interpreted as markup in the opening');
    }
    if (reveal) {
      state.result = { title: '流局', deltas: [0, 0, 0, 0],
        revealed: players.map(p => ({ id: p.id, hand: hand.slice(0, p.concealedCount) })) };
    }
    const options = { announced: reveal ? 4 : 0, drawSettled: reveal };
    document.querySelector('#felt').innerHTML = feltHTML(state, null, options);
    document.querySelector('#rack').innerHTML = rackHTML(state, options);
  };
  window.showSeats();
  await document.fonts.ready;
}

function checkSeats([placement, minWidth]) {
  const felt = document.querySelector('#felt');
  const bounds = el => el.getBoundingClientRect();
  const boxes = selector => [...felt.querySelectorAll(selector)].map(bounds).filter(r => r.width && r.height);
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const table = bounds(felt);
  const initial = new Map();
  const check = (scene, status = '.riichi-pin') => {
    const obstacles = boxes('.dora, .compass, .river .mj-tile, .opponent-hand .tile-solid, .opponent-hand .mj-tile__face, ' +
      '.nameplate.seat-2, .seat-2 :is(.riichi-pin, .seat-declaration)');
    const discard = bounds(felt.querySelector('.river-anchor.seat-0 .mj-tile'));
    if (discard.width < minWidth - .1) throw Error(`${scene} reduced discards to ${discard.width}px`);
    for (const id of [1, 3]) {
      const fail = reason => { throw Error(`${scene}, seat ${id}: ${reason}`); };
      const badge = felt.querySelector(`.nameplate.seat-${id}`);
      const plate = bounds(badge);
      const tag = status && badge.querySelector(status);
      if ((status && !tag?.offsetWidth) || !bounds(badge.querySelector('.portrait')).width)
        fail('missing portrait or status');
      const name = id === 1 ? '旅人' : '夜梟';
      const score = felt.querySelector(`.center-seat.seat-${id}`);
      if (badge.querySelector('.seat-name').innerText !== name || badge.dataset.riverOwner !== String(id)
        || score.querySelector('.seat-label').innerText !== name
        || badge.querySelector('.wind').textContent !== score.querySelector('.wind').textContent
        || !score.getAttribute('aria-label').includes(name) || score.dataset.riverOwner !== String(id))
        fail('portrait, score and river belong to different players');
      for (const r of tag ? [plate, bounds(tag)] : [plate]) {
        if (r.left < table.left - 1 || r.top < table.top - 1 || r.bottom > table.bottom + 1 || r.right > table.right + 1)
          fail('nameplate or status extends outside the table');
        if (obstacles.some(other => overlap(r, other))) fail('nameplate or status overlaps a tile, score or indicator');
      }
      const rack = bounds(felt.querySelector(`.opponent-hand.seat-${id}`));
      if (placement === 'middle') {
        // A leaning rack's lower end can extend past the portrait below
        // it. Compare only tiles level with that portrait, including rims.
        const beside = boxes(`.opponent-hand.seat-${id} .tile-solid`)
          .filter(r => r.bottom > plate.top && r.top < plate.bottom);
        const outside = beside.every(r => id === 1 ? plate.left >= r.right - 1 : plate.right <= r.left + 1);
        if (Math.abs(plate.y + plate.height / 2 - rack.y - rack.height / 2) > rack.height * .12
          || (!outside && table.height > 375))
          fail('expected a portrait beside the middle of the hand');
      } else if (plate.y + plate.height / 2 > rack.top + rack.height * .12 || plate.left > rack.right || plate.right < rack.left) {
        fail('expected a portrait at the upper end of the hand');
      }
      if (!initial.has(id)) initial.set(id, plate);
      if (['x', 'y', 'width', 'height'].some(k => Math.abs(initial.get(id)[k] - plate[k]) > .1))
        fail('nameplate moved during play');
    }
  };
  // Check the existing DOM after resize, before a new render can correct it.
  check('resize');
  for (const turn of [1, 3, 0]) {
    window.showSeats(turn);
    check(turn ? 'draw' : 'discard');
  }
  window.showSeats(1, true);
  check('open hands', null);
  window.showSeats(null, true, true);
  check('reveal', '.seat-declaration');
  // Exercise all reserved slots, including the final short row.
  window.showSeats(null, true, true, 27);
  if (felt.querySelectorAll('.river-slot').length !== 4 * 27) throw Error('incomplete rivers');
  check('overflow', '.seat-declaration');

  // The opposite portrait can straddle the toolbar. Test its painted
  // bounds and hit target, not just the nominal box on the felt.
  for (const reveal of [false, true]) {
    window.showSeats(reveal ? null : 2, reveal, reveal, 27, true);
    const controls = [...document.querySelectorAll('#game-rail button, .rail-name, .table-type')].map(bounds);
    const obstacles = [...controls, ...boxes('.dora, .table-counters, .opponent-hand .tile-solid, .river .mj-tile')];
    for (const id of [2, 1, 3]) {
      const badge = felt.querySelector(`.nameplate.seat-${id}`);
      const picture = bounds(badge.querySelector('.portrait.numbered'));
      const tag = bounds(badge.querySelector(reveal ? '.seat-declaration' : '.riichi-pin'));
      const x = picture.left + picture.width / 2;
      const y = picture.top + picture.height / 2;
      if (picture.width < 18 || picture.height < 18 || !badge.contains(document.elementFromPoint(x, y)))
        throw Error(`seat ${id} portrait hidden or unclickable ${JSON.stringify(picture)}`);
      if (id === 2 && felt.dataset.rackLayout !== 'short' && Math.abs(x - table.left - table.width / 2) > 1)
        throw Error('opposite portrait is off centre');
      for (const rect of [picture, bounds(badge), tag]) {
        if (!rect.width || rect.top < -1 || rect.bottom > table.bottom + 1 ||
            rect.left < table.left - 1 || rect.right > table.right + 1 || obstacles.some(r => overlap(rect, r)))
          throw Error(`seat ${id} clipped or obstructed at ${JSON.stringify(rect)} by ${JSON.stringify(obstacles.find(r => overlap(rect, r)))}`);
      }
      obstacles.push(bounds(badge), picture, tag);
    }
  }
  const nickname = '<i>雀士&🎴東';
  window.showSeats(0, false, false, 6, true, nickname);
  if (document.querySelector('#rack .seat-style') || felt.querySelectorAll('.seat-style').length !== 3)
    throw Error('Only the three CPU seats should have a playing style');
  const seat = felt.querySelector('.center-seat.seat-0');
  for (const name of [seat.querySelector('.seat-label'), document.querySelector('#rack .seat-name')]) {
    if (name.textContent !== nickname || name.children.length || name.clientWidth < 1)
      throw Error('Player name missing or interpreted as markup on the table');
    if (name.clientWidth > name.parentElement.clientWidth + 1)
      throw Error('Nickname exceeds its label');
  }
  if (seat.scrollWidth > seat.clientWidth + 1 || seat.clientWidth > seat.parentElement.clientWidth + 1 ||
      overlap(bounds(seat.querySelector('.seat-label')), bounds(seat.querySelector('.table-score'))))
    throw Error('Nickname obscures the score or overflows the centre');
  window.showSeats();
}

async function checkSharedAvatar() {
  const { roster } = await import('/src/games/content.js');
  const { openingHTML } = await import('/src/table.js');
  const { menuHTML } = await import('/src/match-menu.js');
  const person = roster[1];
  const players = [person, ...roster.slice(0, 3)].map(({id: characterId, name}, id) =>
    ({ id, characterId, name: id ? name : 'あなた', wind: '東南西北'[id], score: 25000, melds: [], discards: [] }));
  const state = { players, dora: ['p4'], rules: {length:'east'}, roundWind: '東', handNumber: 1 };
  const panel = document.createElement('div');
  panel.innerHTML = openingHTML(state);
  const seat = panel.querySelector('.opening-seat.self');
  if (!seat.querySelector('.opening-player').textContent.includes(person.name) ||
      seat.textContent.includes(person.style) || seat.querySelector('.opening-ribbon').textContent !== 'あなた')
    throw Error('An avatar should introduce the player without assigning the CPU style');
  if (seat.querySelector('.base-art') &&
      !panel.querySelectorAll('.opening-seat')[2].textContent.includes(person.style))
    throw Error('Opponent sharing the avatar lost its own playing style');
  panel.innerHTML = menuHTML('rivers', state, null, null, null, 0);
  if (panel.querySelector('.river-avatar bdi')?.textContent !== person.name ||
      panel.querySelector('dl') || panel.textContent.includes(person.style))
    throw Error('Personal discard viewer must show only the avatar identity');
  panel.innerHTML = menuHTML('rivers', state, null, null, null, 2);
  if (panel.querySelectorAll('dd').length !== 5 || !panel.textContent.includes(person.style))
    throw Error('Opponent discard viewer must keep its full profile');
  // A mode may assign the fixed stock CPU to just one opponent.
  state.cpu = [null, { engine: 'stock' }, null];
  panel.innerHTML = openingHTML(state);
  if (panel.querySelectorAll('.opening-seat')[2].textContent.includes(person.style))
    throw Error('Opening still advertises a profile ignored by the active engine');
  panel.innerHTML = menuHTML('rivers', state, null, null, null, 2);
  if (panel.querySelector('dl') || panel.textContent.includes(person.style))
    throw Error('A stock opponent must have no custom tendencies');
  panel.innerHTML = menuHTML('rivers', state, null, null, null, 3);
  if (panel.querySelectorAll('dd').length !== 5)
    throw Error('An override on a different seat suppressed a valid profile');
}

async function checkPlateNames() {
  const { feltHTML, rackHTML, scoresHTML } = await import('/src/table.js');
  const { character } = await import('/src/games/content.js');
  const felt = document.querySelector('#felt');
  const rack = document.querySelector('#rack');
  for (const sanma of [true, false]) for (const short of [false, true]) {
    const cast = sanma ? ['traveler','traveler','owl'] : ['traveler','traveler','crane','owl'];
    const labels = { traveler:'翡翠', owl:'燕', crane:'鶴' };
    const players = cast.map((characterId, id) => {
      const person = character(characterId);
      if (short) person.tableName = labels[characterId];
      else delete person.tableName;
      person.style = '門前立直派';
      const name = !id ? '私の名前' : { traveler:'カワセミ', owl:'ツバメ', crane:'白鶴' }[characterId];
      return { id, name, characterId, wind:'東南西北'[id], score:25000, concealedCount:13, melds:[], discards:[] };
    });
    const state = { players, phase:'playing', turn:0, rules:{sanma}, hand:[], actions:[], dora:[], remaining:30 };
    for (const phase of ['ordinary','riichi','tenpai']) {
      for (const p of players) p.riichi = phase !== 'ordinary';
      if (phase === 'tenpai') state.result = { title:'流局', revealed: players.map(p=>({id:p.id, hand:[]})) };
      felt.innerHTML = feltHTML(state, null, {announced:4});
      rack.innerHTML = rackHTML(state, {announced:4});
      for (const p of players) {
        const expected = short && p.id ? labels[p.characterId] : p.name;
        const owner = '[data-river-owner="'+p.id+'"]';
        const badge = document.querySelector('.nameplate'+owner);
        const score = felt.querySelector('.center-seat'+owner);
        const name = badge.querySelector('.seat-name');
        if (name.textContent !== expected || score.querySelector('.seat-label').textContent !== expected ||
            !badge.ariaLabel.includes(p.name) || !score.ariaLabel.includes(p.name) || !scoresHTML(state).includes(p.name))
          throw Error('Table name leaked into or replaced the full identity of '+p.name);
        if (!p.id) continue;
        const plate = badge.getBoundingClientRect();
        const side = !badge.classList.contains('seat-2');
        const style = badge.querySelector('.seat-style');
        if (phase !== 'ordinary') {
          const status = badge.querySelector(phase === 'riichi' ? '.riichi-pin' : '.seat-declaration');
          if (!status?.offsetWidth || !felt.querySelector('.bet-anchor[data-player="'+p.id+'"]'))
            throw Error('Missing '+phase+' label or riichi stick for '+p.name);
        }
        if (side && innerWidth >= 1200 && !sanma && !style?.offsetWidth)
          throw Error('Playing style unnecessarily removed from a large plaque');
        if (side && innerWidth <= 844 && style?.offsetWidth)
          throw Error('A short plaque should omit the playing style first');
        if (side && (innerWidth >= 844 || short && innerWidth >= 502)) {
          const checkFit = () => {
            if (!name.offsetWidth || name.scrollHeight > name.clientHeight + 1)
              throw Error(`${p.name} truncated at ${innerWidth}×${innerHeight} (${players.length} seats, ${phase}, ${name.scrollHeight}/${name.clientHeight}px)`);
          };
          checkFit();
          // Exercise the Linux fallback's 99px / 4 glyphs at 20.7px on
          // systems whose default Japanese face has a shorter advance.
          const css = getComputedStyle(name);
          if (expected === 'カワセミ' && css.writingMode === 'vertical-rl') {
            const range = document.createRange();
            range.selectNodeContents(name);
            const advance = range.getBoundingClientRect().height / 4;
            const extra = 1.2 * parseFloat(css.fontSize) - advance;
            if (extra > 0) {
              name.style.letterSpacing = (parseFloat(css.letterSpacing) + extra) + 'px';
              checkFit();
              name.style.removeProperty('letter-spacing');
            }
          }
        }
        for (const el of [name, style]) {
          if (!el?.offsetWidth) continue;
          const r = el.getBoundingClientRect();
          if (r.left < plate.left - 1 || r.top < plate.top - 1 || r.right > plate.right + 1 || r.bottom > plate.bottom + 1)
            throw Error(el.textContent+' overflow at '+innerWidth+' in '+phase);
        }
      }
    }
  }
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
try {
  await server.listen();
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await engines[name.trim()].launch();
    try {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      await page.goto(server.resolvedUrls.local[0]);
      await page.locator('body[data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(checkSharedAvatar);
      await page.evaluate(mount);
      for (const [width, height, placement, minWidth] of sizes) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        try { await page.evaluate(checkSeats, [placement, minWidth]); }
        catch (cause) { throw Error(`${name} ${width}×${height}`, { cause }); }
      }
      await page.goto(server.resolvedUrls.local[0] + '?game=tsukikage');
      await page.locator('body[data-game="tsukikage"][data-screen="title"] #foyer button').first().waitFor();
      await page.evaluate(checkSharedAvatar);
      await page.evaluate(mount);
      for (const [width, height] of [[1200,780],[1366,820],[375,502],[502,375],[844,390]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.evaluate(checkPlateNames);
      }
      // Some CJK fonts take more than one em per character vertically.
      await page.setViewportSize({ width: 1200, height: 780 });
      await page.addStyleTag({ content: `
        @font-face {
          font-family: TallName;
          src: local("Noto Sans CJK JP"), local("HiraginoSans-W3"), local("Yu Gothic");
          size-adjust: 125%;
        }
        .nameplate:is(.seat-1,.seat-3) .seat-name { font-family: TallName, var(--serif); }
      ` });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(checkPlateNames);
      console.log(name + ' seat geometry and independent avatar and CPU profiles passed');
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
