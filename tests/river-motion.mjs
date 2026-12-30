// Check the painted order, not just the end coordinates of a discard.
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';
import { checkDiscardPaint } from './fixtures/discard-paint.mjs';

async function setup() {
  const { menuHTML } = await import('/src/match-menu.js');
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const { clearEffects, discardOrigin, playTableEvent, showWinSource } = await import('/src/table-effects.js');
  document.body.dataset.screen = 'table';
  document.querySelector('#foyer').hidden = true;
  document.querySelector('#match-screen').hidden = false;
  // Include the real painted ::before rims in hit testing. Production ignores
  // pointer events on the rims, which would otherwise hide this regression.
  const style = document.createElement('style');
  style.textContent = '.river .mj-tile::before, .river-shadow, .river-shadow::before, .opponent-hand .tile-solid { pointer-events: auto !important }';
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

  // The foot of a projected body extends down and towards the centre.
  // The shadow already includes the height of the rim.
  function corners(node, rim) {
    const bottom = rim ? 'calc(100% + var(--river-rim))' : '100%';
    const probes = [['0', '0'], ['100%', '0'], ['100%', bottom], ['0', bottom]].map(([x, y]) => {
      const p = document.createElement('i');
      const left = y === bottom ? `calc(${x} + var(--foot-x))` : x;
      p.style.cssText = `position:absolute;width:0;height:0;pointer-events:none;left:${left};top:${y}`;
      node.append(p);
      return p;
    });
    return () => probes.map(p => p.getBoundingClientRect());
  }
  // The bounding box of a tilted tile also contains felt. Use only the
  // interval common to the upper and lower edges when probing the stack.
  function interior([a, b, c, d]) {
    return { left: Math.max(a.x, d.x), right: Math.min(b.x, c.x),
      top: Math.max(a.y, b.y), bottom: Math.min(c.y, d.y) };
  }
  // A side rack projects each end over the next tile. During lift the
  // released sprite must stay between its two neighbours in paint order.
  function checkPickUp(layer, seat, t) {
    const piece = layer.querySelector('.tile-solid');
    const r = piece.getBoundingClientRect();
    let checked = 0;
    for (const other of layer.parentElement.querySelectorAll('.concealed .tile-solid')) {
      const q = other.getBoundingClientRect();
      const left = Math.max(r.left,q.left), right = Math.min(r.right,q.right);
      const top = Math.max(r.top,q.top), bottom = Math.min(r.bottom,q.bottom);
      if (right-left < 4 || bottom-top < 2) continue;
      const stack = document.elementsFromPoint((left+right)/2, (top+bottom)/2);
      if (!stack.includes(piece) || !stack.includes(other)) continue;
      if ((q.top > r.top) !== (stack.indexOf(other) < stack.indexOf(piece)))
        throw Error('Side rack end covers its nearer neighbour at seat ' + seat + ' t=' + t);
      checked++;
    }
    if (!t && checked !== 2) throw Error('Missing pickup neighbours at seat ' + seat + ': ' + checked);
  }
  // Measure a rendered vertical edge independently of the motion's
  // matrix calculation, including the camera's lateral lean.
  function thickness(el) {
    const point = left => {
      const probe = document.createElement('i');
      probe.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;' + left;
      el.append(probe);
      const r = probe.getBoundingClientRect();
      probe.remove();
      return r;
    };
    const a = point('left:0;top:0'), b = point('left:var(--foot-x,0px);top:var(--river-rim)');
    return {x:b.left-a.left,y:b.top-a.top};
  }
  // Measure both standing and airborne paint in the far seat's fifth
  // discard and the corresponding cases at all three other seats.
  window.checkClearance = async id => {
    clearEffects();
    const rack = document.getElementById('rack');
    const rows = [['z2','m9','s1','p6'], ['s9','z5','s8','m2'], ['z4','m1','s9','p1'], ['s1','z2','p2','m9']];
    const s = { ...state, turn:id, event:{type:'draw',player:id}, remaining:53, dora:['z1'],
      hand:'m3 m4 m5 m7 m8 m8 p3 p4 p5 s3 s4 s6 s7'.split(' '), drawn:id ? null : 'm2',
      players:players.map(p => ({...p, concealedCount:13+Number(id===p.id),
        discards:rows[p.id].map(tile=>({tile}))})) };
    const draw = latest => {
      felt.innerHTML = feltHTML(s,latest);
      rack.innerHTML = rackHTML(s,{showHints:false});
    };
    draw(null);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const tile = id ? 'p9' : 's3';
    s.event = {type:'discard',player:id,tile};
    s.players[id].discards.push({tile});
    const origin = discardOrigin(s,id ? null : 9);
    if (id === 2 && origin.index !== 1) throw Error('Expected the second standing slot');
    s.players[id].concealedCount--;
    if (!id) {
      s.hand.splice(9,1);
      s.hand.unshift(s.drawn);
      s.drawn = null;
    }
    draw({player:id});
    const river = felt.querySelector('.river-anchor.seat-' + id);
    const moving = river.querySelector('.latest-tile');
    const end = moving.getBoundingClientRect();
    const rim = thickness(moving);
    playTableEvent(s,origin,195);
    const layer = document.querySelector('.discard-release');
    const start = layer?.querySelector(id ? '.tile-crown' : '.mj-tile');
    if (!start) throw Error('Missing standing artwork at seat ' + id);
    const lift = layer.getAnimations()[0];
    const motion = moving.closest('.river-slot').getAnimations()[0];
    const cast = felt.querySelector('.discard-cast');
    const floor = cast.getAnimations()[0];
    if (cast.parentElement !== felt || Number(getComputedStyle(cast).zIndex) >= 0)
      throw Error('Shadow must be below the river and the standing racks');
    const paints = [lift, motion, floor];
    for (const animation of paints) {
      if (animation.effect.getTiming().duration !== 300) throw Error('Discard clock drift');
      animation.pause();
    }
    const flip = lift.effect.getKeyframes().find(k => Number(k['--discard-opacity']) === 0).offset;
    if (flip < .374 || flip >= 1 || (id && flip > .65))
      throw Error('Invalid hand-off at seat ' + id + ' t=' + flip);
    const panels = [...felt.querySelectorAll('.nameplate,.nameplate .portrait,.dora,.table-counters')]
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width && r.height);
    // Check both sides of the exact artwork switch and the change to
    // vertical motion. At 279.375 ms the XY carry must be complete.
    const align = 279.375/300;
    const samples = Array.from({length:81},(_,i)=>i/80);
    for (const t of [.1782,.242,flip,align]) samples.push(t-.001,t,t+.001);
    samples.push(.001,.999);
    const ex = end.left+end.width/2, ey = end.top+end.height/2;
    const dx = origin.x-ex, dy = origin.y-ey;
    let prior = Infinity, priorLift = Infinity;
    for (const f of samples.sort((a,b) => a-b)) {
      for (const animation of paints) animation.currentTime = f*300;
      const upright = getComputedStyle(layer).opacity === '1';
      const r = (upright ? start : moving).getBoundingClientRect();
      const x = r.left+r.width/2-ex, y = r.top+r.height/2-ey;
      const where = ' seat ' + id + ' t=' + f;
      if ((f !== flip && upright !== (f < flip)) ||
          +getComputedStyle(moving).opacity !== Number(!upright))
        throw Error('Missing or double artwork at' + where);
      if (!f && Math.hypot(x-dx,y-dy)>1) throw Error('Missed the original slot at' + where);
      if (!id && !f && !Number.isFinite(parseFloat(getComputedStyle(start,'::before').left)))
        throw Error('Missing tile body under player ink');
      if (id % 2 && f <= .1) checkPickUp(layer,id,f);
      if (id && r.top < felt.getBoundingClientRect().top-.1)
        throw Error('Cropped lift at' + where);
      if (id && panels.some(p => r.right>p.left && r.left<p.right && r.top<p.bottom && r.bottom>p.top))
        throw Error('Tile hidden under a panel at' + where);
      const shadow = cast.getBoundingClientRect();
      const gx = shadow.left+shadow.width/2-rim.x-ex, gy = shadow.top+shadow.height/2-rim.y-ey;
      const remaining = Math.hypot(gx,gy);
      if (Math.abs(gx*dy-gy*dx) / Math.hypot(dx,dy) > .15 || remaining > prior+.1)
        throw Error('Shadow left the straight carry at' + where);
      prior = remaining;
      if (f <= .1782 && Math.hypot(gx-dx,gy-dy) > .15) throw Error('Travel before clearance at' + where);
      if (f === .5 && (Math.abs(remaining/Math.hypot(dx,dy)-.7294032) > .002 ||
          +getComputedStyle(cast).opacity <= 0))
        throw Error('Missing or mistimed flight shadow at' + where);
      if (Math.abs((gx-x)*rim.y - (gy-y)*rim.x) / rim.y > 1)
        throw Error('Body detached from its projected vertical at' + where);
      if (f >= align) {
        if (remaining > .15 || -y > priorLift+.1) throw Error('Sliding or bouncing at' + where);
        priorLift = -y;
        if (f === align && Math.hypot(x+rim.x,y+rim.y) > .12)
          throw Error('Expected one thickness above landing at' + where);
        if (f === 1 && Math.hypot(x,y) > .1) throw Error('Missed landing at' + where);
      }
    }
    clearEffects();
    await Promise.resolve();
    if (layer.isConnected || cast.isConnected) throw Error('Release or shadow survived cancellation');
  };
  window.checkContact = async () => {
    for (const [dwell, duration] of [[undefined,300],[195,300],[165,165],[55,55]]) {
      for (const type of ['discard','riichi']) {
        state.event = {type, player:2, tile:'p0'};
        state.dora = ['p4'];
        players[2].discards = [{tile:'p0',riichi:type === 'riichi'}];
        const origin = discardOrigin(state);
        felt.innerHTML = feltHTML(state,{player:2});
        const sounds = [];
        const done = playTableEvent(state,origin,dwell,false,s=>sounds.push(s),null,{announced:true});
        const tile = felt.querySelector('.latest-tile');
        const motion = tile.closest('.river-slot').getAnimations()[0];
        const face = tile.querySelector('.mj-tile__face');
        const flash = () => face.getAnimations().some(a=>a.id === 'dora-contact');
        if (motion.effect.getTiming().duration !== duration) throw Error('Wrong duration for ' + dwell);
        motion.pause();
        motion.currentTime = duration-.1;
        if (sounds.length || flash()) throw Error('Contact fired before the drop ended');
        motion.finish();
        await done;
        const dora = type === 'discard';
        if (sounds.join() !== (dora ? 'doraDiscard' : 'discard') || flash() !== dora)
          throw Error('Wrong sound or light at contact for ' + type);
        if (felt.querySelector('.discard-cast,.discard-release,.crossing,.river-slot.in-flight'))
          throw Error('Motion survived contact');
      }
    }
  };
  window.checkDora = async reduced => {
    const rack = document.querySelector('#rack');
    for (const [indicators, counts] of [[[], [1, 0, 1]], [['p4'], [1, 1, 2]], [['p4','p4'], [1, 2, 3]]]) {
      state.dora = indicators;
      rack.innerHTML = rackHTML({ ...state, hand: ['m0', 'p5', 'p0'] }, {});
      const buttons = rack.querySelectorAll('.hand-tile');
      counts.forEach((count, i) => {
        const tile = buttons[i];
        const face = tile.querySelector('.mj-tile__face');
        const sweep = getComputedStyle(face, '::after').animationName;
        if (tile.classList.contains('hand-dora') !== !!count ||
            tile.classList.contains('multi-dora') !== (count > 1) ||
            (count && !tile.ariaLabel.endsWith('ドラ' + count)) ||
            (sweep === 'dora-sweep') !== (!!count && !reduced))
          throw Error('Dora count or treatment: ' + tile.ariaLabel);
      });
    }
    // Check older tiles, including called and sideways ones, after a new kan.
    const viewer = document.createElement('div');
    for (const p of players) p.discards = [
      { tile: 'p0', called: true }, { tile: 'p5', tsumogiri: true },
      { tile: 'p5', riichi: true }, { tile: 'z2' },
    ];
    for (const indicators of [['z3'], ['z3', 'p4'], ['z3', 'p4', 'p4']]) {
      state.dora = indicators;
      felt.innerHTML = feltHTML(state, null, { showCalledDiscards: true });
      for (const p of players) {
        const river = felt.querySelector('.river-anchor.seat-' + p.id);
        viewer.innerHTML = menuHTML('rivers', state, {}, null, null, p.id);
        for (const row of [river, viewer.querySelector('.record-river')]) {
          const tiles = [...row.querySelectorAll('.mj-tile')];
          const counts = [indicators.length, indicators.length - 1, indicators.length - 1, 0];
          if (tiles.length !== 4 || !tiles[2].matches('.mj-tile--sideways') ||
              tiles.some((tile, i) => tile.matches('.hand-dora') !== !!counts[i] ||
                tile.matches('.multi-dora') !== (counts[i] >= 2) ||
                (counts[i] && !tile.ariaLabel.includes('ドラ' + counts[i]))))
            throw Error('Settled river dora at seat ' + p.id);
        }
        const face = river.querySelector('.called-discard .mj-tile__face');
        if (!river.querySelector('.tsumogiri') || !viewer.querySelector('.was-called') ||
            getComputedStyle(face, '::before').backgroundImage === 'none' ||
            (getComputedStyle(face, '::after').animationName === 'dora-sweep') === reduced)
          throw Error('Dora styling or discard markers missing');
      }
    }
    state.dora = ['p4', 'p4'];
    for (const p of players) {
      for (const [tile, type, expected] of [['p3','discard',0], ['m0','discard',1],
        ['p5','discard',2], ['p0','discard',3], ['p0','riichi',0]]) {
        p.discards = [{ tile, riichi: type === 'riichi', tsumogiri: p.id % 2 === 0 }];
        state.event = { type, player: p.id, tile };
        felt.innerHTML = feltHTML(state, { player: p.id });
        const face = felt.querySelector('.latest-tile .mj-tile__face');
        const sounds = [];
        const done = playTableEvent(state, null, 165, false, kind => sounds.push(kind));
        if (sounds.join() !== (expected ? 'doraDiscard' : 'discard'))
          throw Error('Wrong impact at seat ' + p.id);
        const light = face.getAnimations().find(a => a.id === 'dora-contact');
        if (!!light !== (!!expected && !reduced)) throw Error('Wrong contact light');
        if (light) {
          if (light.effect.getTiming().duration !== 150) throw Error('Dora light duration');
          const win = showWinSource({ result: { loser: p.id, yaku: [] } }, state.event, true);
          if (light.playState !== 'idle') throw Error('Dora light survived ron');
          clearEffects();
          await win;
        }
        clearEffects();
        await done;
      }
    }
  };
  window.checkFlight = (id, count, type, drawn) => {
    clearEffects();
    const abort = new AbortController();
    state.event = { type, player: id, tile: 's3' };
    state.dora = [drawn ? 's2' : 'z1'];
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
    const perspective = felt.hasAttribute('data-perspective');
    // The perspective plane already includes the vertical scale on each face.
    const depth = rect => perspective ? rect.bottom : rect.bottom / scale;
    // Continuations can start on an earlier baseline. Compare with the
    // first face, including the turn allowance, before checking the flight.
    const first = moving.closest('.river').querySelector('.mj-tile');
    const relativeDepth = landingDepth - Number(getComputedStyle(first).zIndex);
    const offset = depth(settled) - depth(first.getBoundingClientRect());
    if (!(Math.abs(relativeDepth - offset) <= 1.1))
      throw Error(`Incorrect landing depth in seat ${id} ${type} #${count}: ${relativeDepth} vs ${offset}`);
    if (!moving.contains(document.elementFromPoint(settled.left + settled.width / 2, settled.top + settled.height / 2)))
      throw Error('Cannot inspect the latest discard ' + id + '/' + count);
    const body = perspective && corners(moving, true);
    const cast = perspective && corners(shadow, false);
    const old = [...felt.querySelectorAll('.river .mj-tile:not(.latest-tile)')].map(tile =>
      ({ tile, body: perspective && corners(tile, true) }));
    const rim = parseFloat(getComputedStyle(felt).getPropertyValue('--river-lift'));
    const bounds = (rect, points) => points ? interior(points) :
      { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom + rim };
    for (const item of old) {
      item.rect = item.tile.getBoundingClientRect();
      item.bounds = bounds(item.rect, item.body && item.body());
    }
    if (type === 'ron') showWinSource({ result: { loser: id, yaku: [] } }, state.event, false);
    else playTableEvent(state, origin, 195, false, null, abort.signal);
    const slot = moving.closest('.river-slot');
    const flight = slot.getAnimations()[0];
    const animation = flight ?? moving.getAnimations({ subtree: true }).find(a => a.animationName !== 'dora-sweep');
    if (moving.getAnimations().length || shadow.getAnimations().length)
      throw Error('The face and body must share one discard animation');
    const floor = felt.querySelector('.discard-cast')?.getAnimations()[0];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (Boolean(animation) === reduced) throw Error('Unexpected motion state: ' + type);
    if (Boolean(flight) !== (!reduced && type !== 'ron')) throw Error('Unexpected shadow motion: ' + type);
    if (flight && !perspective && getComputedStyle(shadow).backgroundImage === 'none')
      throw Error('Missing parallel rim during the crossing');
    // The temporary upper layer protects both the moving face and
    // every face it crosses. Hit testing cannot detect this layer.
    for (const tile of [moving, old[0].tile]) {
      const cap = tile.querySelector('.river-cap');
      const visible = cap && getComputedStyle(cap).display === 'block' &&
        getComputedStyle(cap, '::before').backgroundImage !== 'none';
      if (Boolean(visible) !== (perspective && !!flight))
        throw Error('Incorrect temporary river face layer for ' + type);
    }
    animation?.pause();
    floor?.pause();
    let checked = 0;
    for (const fraction of animation ? [0, .1, .3, .5, .7, .85, .9, .93, .932, .95, .99] : [1]) {
      if (animation) {
        // Seek only the shared tile pose and the separate shadow on the felt.
        const time = fraction * animation.effect.getTiming().duration;
        animation.currentTime = time;
        if (flight) floor.currentTime = time;
      }
      const r = moving.getBoundingClientRect();
      const s = shadow.getBoundingClientRect();
      if (fraction === 0 && flight && (Math.abs(r.left + r.width / 2 - origin.x) > 1 ||
          Math.abs(r.top + r.height / 2 - origin.y) > 1))
        throw Error(`Flight misses rack in seat ${id} ${type} #${count}: ${r.left + r.width / 2 - origin.x}, ${r.top + r.height / 2 - origin.y}`);
      const points = body && body();
      const detached = perspective
        ? cast().some((p, i) => Math.abs(p.x - points[i].x) > .1 || Math.abs(p.y - points[i].y) > .1)
        : Math.abs(r.left - s.left) > .1 || Math.abs(r.top - s.top) > .1 ||
          Math.abs(r.width - s.width) > .1 || Math.abs(r.bottom + rim - s.bottom) > .1;
      if (detached || Number(getComputedStyle(shadow).zIndex) >= 0)
        throw Error(`Detached or raised shadow in seat ${id} ${type} #${count} at ${fraction}`);
      // The airborne face clears the existing row. Once aligned for
      // the drop, restore depth sorting by the face's lower edge.
      const raised = flight && fraction < 279.375/300;
      const depthChange = Number(getComputedStyle(moving).zIndex) - landingDepth;
      const travel = depth(r) - depth(settled);
      if (!Number.isFinite(depthChange) || (raised ? depthChange < 1000 : Math.abs(depthChange - travel) > 1.1))
        throw Error(`Incorrect moving depth in seat ${id} ${type} #${count} at ${fraction}: ${depthChange} vs ${travel}`);
      const current = bounds(r, points);
      for (const { tile, rect, bounds: other } of old) {
        const behind = r.bottom < rect.bottom;
        const l = Math.max(current.left, other.left), right = Math.min(current.right, other.right);
        const hi = Math.max(current.top,other.top), lo = Math.min(rect.bottom,r.bottom);
        if (raised && fraction >= .7 && right-l > 6 && lo-hi > 6 && +getComputedStyle(moving).opacity) {
          const stack = document.elementsFromPoint((l+right)/2,(hi+lo)/2);
          const front = stack.indexOf(moving.querySelector('.mj-tile__face'));
          const rear = stack.indexOf(tile.querySelector('.mj-tile__face'));
          if (front < 0 || rear < 0 || front > rear)
            throw Error('Airborne face hidden by an earlier tile, seat ' + id + ' t=' + fraction);
        }
        // Tilted faces can touch at one corner. Probe the common strip
        // below the rear face and strictly inside the nearer one, even
        // when their bounding rectangles overlap during the flight.
        const top = Math.max(behind ? other.top : current.top, behind ? r.bottom : rect.bottom);
        const h = Math.min(behind ? current.bottom : other.bottom, behind ? rect.bottom : r.bottom) - top;
        if (right - l < 6 || h < 3) continue;
        const rear = behind ? moving : tile;
        // Both projections separate the elevated face from its rim.
        const back = perspective || (raised && rear === moving)
          ? rear.parentElement.querySelector('.river-shadow') : rear;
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
    if (slot.getAnimations().length || slot.classList.contains('in-flight'))
      throw Error('Interrupted discard left its slot moving');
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
      if (name === 'chromium') {
        await page.setViewportSize({ width: 956, height: 720 });
        await checkDiscardPaint(page);
      }
      for (const [width, height] of [[820, 1021], [375, 502], [502, 375], [1231, 715]]) {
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
      for (const [width,height] of [[1200,720],[375,502]]) {
        await page.setViewportSize({width,height});
        for (const id of [2,0,1,3]) await page.evaluate(id => window.checkClearance(id),id);
      }
      await page.evaluate(() => window.checkContact());
      await page.evaluate(() => window.checkDora(false));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => window.checkDora(true));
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
