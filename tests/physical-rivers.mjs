// Run the actual checkpoint, atlas, renderer, worker and extension host.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { mount } from './table-layout.mjs';

function inspect() {
  const felt = document.querySelector('#felt');
  const canvas = felt.querySelector('.physical-river');
  const rect = canvas.getBoundingClientRect();
  const ctx = canvas.getContext('2d');
  const failures = [];
  const seats = new Set();
  // Sample all four banks in screen coordinates, including the stretched
  // deep wall projection. DOM hit targets and painted faces must agree.
  for (const el of felt.querySelectorAll('.river .mj-tile')) {
    const face = el.getBoundingClientRect();
    const x = (face.left + face.width / 2 - rect.left)*canvas.width/rect.width;
    const y = (face.top + face.height / 2 - rect.top)*canvas.height/rect.height;
    const data = ctx.getImageData(Math.floor(x)-1,Math.floor(y)-1,3,3).data;
    if (data.some((v,i)=>i%4===3 && v<250)) failures.push(el.dataset.face);
    seats.add(el.closest('.river').dataset.inspectSeat);
  }
  const invisible = selector=>getComputedStyle(felt.querySelector(selector)).visibility==='hidden';
  return { seats:seats.size, failures, canvas:felt.querySelectorAll('.physical-river').length,
    hit:getComputedStyle(canvas).pointerEvents, hidden:invisible('.river .mj-tile__ink') && invisible('.river-shadow'),
    label:!!felt.querySelector('.river [aria-label]'), longest:Math.max(canvas.width,canvas.height) };
}

// The event targets are still DOM elements. A leftover CSS body can
// cover the painted face even when the underlying canvas is correct.
function inspectRacks() {
  const canvas = document.querySelector('#felt .physical-river');
  const rect = canvas.getBoundingClientRect();
  const ctx = canvas.getContext('2d');
  const errors = [];
  const bodies = document.querySelectorAll('.opponent-hand .tile-solid');
  if (document.querySelectorAll('[data-physical-rack]').length!==3 || bodies.length<39)
    errors.push('missing rack');
  for (const body of bodies) {
    const {left,top,width,height} = body.getBoundingClientRect();
    const x = (left+width/2-rect.left)*canvas.width/rect.width;
    const y = (top+height/2-rect.top)*canvas.height/rect.height;
    const key = [body.closest('[data-inspect-seat]').dataset.inspectSeat,Math.round(x),Math.round(y)];
    if (getComputedStyle(body).backgroundImage!=='none' ||
        ['::before','::after'].some(p=>getComputedStyle(body,p).content!=='none'))
      errors.push('duplicate sprite '+key);
    if (width<2 || height<2 || ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data[3]<250)
      errors.push('missing tile '+key);
  }
  for (const ink of document.querySelectorAll('.opponent-hand .mj-tile__ink,#rack .rack-pieces .mj-tile__ink'))
    if (getComputedStyle(ink).visibility!=='hidden') errors.push('duplicate mark');
  for (const slot of document.querySelectorAll('#rack .hand > *')) {
    const sheet = slot.querySelector('.physical-piece');
    const face = slot.querySelector('.mj-tile__face');
    if (slot.matches('.hand-tile') && getComputedStyle(face.parentElement,'::before').content!=='none')
      errors.push('duplicate hand surface');
    if (!sheet || sheet.getContext('2d').getImageData(sheet.width>>1,sheet.height>>1,1,1).data[3]!==255)
      errors.push('player tile');
  }
  const groups = document.querySelector('#rack .own-melds');
  if (groups.querySelector('.meld') && !groups.querySelector(':scope > .physical-piece'))
    errors.push('missing combined meld layer');
  for (const body of document.querySelectorAll('.tiles-wall[data-projected] [data-run] i:not([hidden])'))
    if (getComputedStyle(body).opacity!=='0') errors.push('duplicate wall');
  if (groups.querySelector('.meld')) {
    const len = parseFloat(getComputedStyle(document.querySelector('#rack')).getPropertyValue('--meld-aspect'));
    const width = groups.querySelector('.meld-piece:not(.sideways)').offsetWidth;
    for (const tile of groups.querySelectorAll('.meld-piece.sideways'))
      if (Math.abs(tile.offsetWidth - len*width)>.51) errors.push('wrong sideways span');
  }
  return errors;
}

// Pause the actual game animations. Both endpoint poses should have
// exactly the same pixels as the static hand, including the owner's ink
// on the way to noten. Ignore wall, river and shadow-only pixels.
async function checkTurn() {
  const { layDownHand } = await import('/src/reveal.js');
  const { revealTime, steps } = await import('/src/reveal-geometry.js');
  const { feltHTML, rackHTML } = await import('/src/table.js');
  const seats = [0,1,2,3];
  const hand = 'm1 m2 m3 m4 p2 p2 p2 s3 s4 s5 s6 s7 s8'.split(' ');
  const row = i=>document.querySelector(i ? '.opponent-hand.seat-'+i+' .concealed' : '#rack .hand');
  const nextFrame = ()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  function render(end,alternate) {
    const players = seats.map(id=>({id,name:'abcd'[id],characterId:'abcd'[id],wind:'東南西北'[id],
      score:25000,discards:[],concealedCount:13,melds:[]}));
    const state = {players,actions:[],hand,riichiSticks:0,remaining:0,dora:['s2'],honba:0,
      turn:0,roundWind:'東',handNumber:1,phase:'result'};
    if (end) state.result = {title:'流局',deltas:[0,0,0,0],
      revealed:players.filter(p=>p.id%2===alternate).map(p=>({id:p.id,hand}))};
    const opt = {announced:end ? 4 : 0};
    document.querySelector('#felt').innerHTML = feltHTML(state,null,opt);
    document.querySelector('#rack').innerHTML = rackHTML(state,opt);
  }
  function snapshot() {
    const sheets = [document.querySelector('.physical-river'),
      ...document.querySelectorAll('#rack .hand .physical-piece')];
    if (sheets.length!==14) throw Error('wrong number of drawing surfaces '+sheets.length);
    return sheets.map(c=>{
      const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let hash = 1;
      for (let i=0;i<data.length;i+=4) if (data[i+3]===255)
        hash = Math.imul(hash ^ (data[i]<<16 | data[i+1]<<8 | data[i+2]) ^ i,16777619);
      return hash;
    }).join(',');
  }
  for (const who of [0,1]) {
    render(false,who);
    await nextFrame();
    const standing = snapshot(), before = seats.map(row);
    render(true,who);
    const turns = before.map((el,i)=>layDownHand(el,row(i),i));
    async function sample(step) {
      for (const turn of turns) { turn.pause(); turn.currentTime = revealTime(step); }
      await nextFrame();
      return snapshot();
    }
    if (standing!==await sample(0)) throw Error('first frame changed '+who);
    const mid = await sample(12), last = await sample(steps);
    if (mid===standing || mid===last) throw Error('missing intermediate pose');
    for (const turn of turns) turn.cancel();
    await nextFrame();
    if (last!==snapshot()) throw Error('last frame changed '+who);
  }
}

function watch() {
  const started = window.throws = [];
  const felt = document.querySelector('#felt');
  new MutationObserver(changes=>{
    for (const change of changes) if (change.oldValue===null) {
      const ground = change.target;
      const tile = ground.querySelector('.latest-tile');
      started.push({
        seat:tile?.closest('.river').dataset.inspectSeat,
        arc:!!ground.querySelector('.physical-effect'),
        hidden:tile && getComputedStyle(tile).opacity==='0',
      });
    }
  }).observe(felt,{subtree:true,attributeOldValue:true,attributeFilter:['data-flight']});
}

async function check(browser, url, id, width, height) {
  const page = await browser.newPage({viewport:{width,height}});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  async function visit(stock = false) {
    await page.goto(url+'tests/level2.html?game='+id+'&scene=table&manual=1'+(stock?'&stock=1':''));
    const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
    await f.locator('#rack .drawn[data-action]').waitFor();
    if (!stock) await f.locator('.ground[data-physical] canvas.physical-river').waitFor();
    return f;
  }
  async function discard(frame) {
    const tiles = frame.locator('.river-anchor.seat-0 .mj-tile');
    const n = await tiles.count();
    await frame.evaluate(watch);
    await frame.locator('#rack .drawn[data-action]').click();
    await tiles.nth(n).waitFor();
    await frame.locator('[data-flight],.physical-effect').first().waitFor({state:'detached'});
    return frame.evaluate(()=>window.throws[0]);
  }
  try {
    let frame = await visit();
    const {longest,...actual} = await frame.evaluate(inspect);
    assert(longest<=1024);
    assert.deepEqual(actual,{seats:4,failures:[],canvas:1,hit:'none',hidden:true,label:true});
    if (id==='slate') {
      const finishes = await frame.evaluate(async ()=>{
        const {applyTheme} = await import('/src/games/themes.js');
        const results = [];
        const retired = document.querySelector('.physical-river');
        for (const back of ['', 'honey', '']) {
          await applyTheme({back});
          const canvas = document.querySelector('.physical-river');
          if (back==='honey') {
            if (retired===canvas) throw Error('stale palette');
            retired.dispatchEvent(new Event('contextlost'));
          }
          const data = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          let amber = 0;
          for (let i=0;i<data.length;i+=4) if (data[i]-data[i+2]>75) amber++;
          results.push([document.body.style.getPropertyValue('--skin-backing'),amber]);
        }
        return results;
      });
      assert.deepEqual(finishes.map(f=>f[0]),['#174960','#dd963c','#174960']);
      assert.deepEqual(finishes[0], finishes[2]);
      assert(finishes[1][1]>finishes[0][1], 'physical band did not follow user finish');
    }
    assert.deepEqual(await discard(frame), {seat:'0',arc:id==='voltage',hidden:true});

    await page.emulateMedia({reducedMotion:'reduce'});
    frame = await visit();
    assert.equal(await discard(frame),undefined);
    assert.equal((await frame.evaluate(inspect)).canvas,1);
    await page.emulateMedia({reducedMotion:'no-preference'});

    // A loss during the very first moving frame must remove both layers.
    frame = await visit();
    await frame.evaluate(()=>{
      const felt = document.querySelector('#felt');
      new MutationObserver((changes,observer)=>{
        const ground = felt.querySelector('[data-flight]');
        if (!ground) return;
        observer.disconnect();
        ground.querySelector('.physical-river').dispatchEvent(new Event('contextlost'));
        window.restored = !document.querySelector('[data-physical],[data-flight],.physical-river,.physical-effect,[data-physical-player],[data-physical-rack],.physical-piece') &&
          getComputedStyle(felt.querySelector('.river .mj-tile__ink')).visibility==='visible';
      }).observe(felt,{subtree:true,attributes:true,attributeFilter:['data-flight']});
    });
    await discard(frame);
    assert.equal(await frame.evaluate(()=>window.restored),true);
    assert.equal(await frame.locator('.ground[data-physical],.physical-river').count(),0);

    frame = await visit();
    await frame.evaluate(mount,{names:['あなた','二','三','四'],lineup:['a','b','c','d']});
    await frame.evaluate(()=>window.showTable(27,1,3));
    assert.equal(await frame.locator('.river .mj-tile--sideways').count(),3);
    assert.deepEqual((await frame.evaluate(inspect)).failures,[]);
    assert(await frame.locator('.river .hand-dora .mj-tile__face').first().evaluate(e=>
      getComputedStyle(e,'::before').content!=='none' && getComputedStyle(e).visibility==='visible'));
    for (const seat of [1,2,3,0]) {
      await frame.evaluate(seat=>window.showTable(27,seat,3),seat);
      assert.deepEqual(await frame.evaluate(inspectRacks),[],id+' four melds at seat '+seat);
    }
    await frame.evaluate(()=>window.showTable(18,3,0,'draw'));
    assert.deepEqual(await frame.evaluate(inspectRacks),[],id+' drawn hand');
    await frame.evaluate(checkTurn);
    await frame.evaluate(()=>window.showTable(27,1,3));
    // Switch the projection on the same ground, as in a resize.
    await frame.evaluate(()=>document.querySelector('#felt').removeAttribute('data-perspective'));
    assert.equal(await frame.locator('.physical-river,[data-physical-rack],[data-physical-player],.physical-piece').count(),0);
    await frame.evaluate(()=>document.querySelector('#felt').setAttribute('data-perspective',''));
    assert.deepEqual((await frame.evaluate(inspect)).failures,[]);

    assert.deepEqual(await frame.evaluate(inspectRacks),[]);
    await frame.evaluate(()=>document.querySelector('#rack .physical-piece').dispatchEvent(new Event('contextlost')));
    assert.equal(await frame.locator('.physical-river,[data-physical-rack],[data-physical-player],.physical-piece').count(),0);
    frame = await visit(true);
    assert.equal(await frame.locator('.ground[data-physical],.physical-river').count(),0);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),id,'racks, melds, reveals, projection, flight, reduced motion, fallback and stock passed');
  } finally { await page.close(); }
}

const registry = readGames(true);
registry.games.slate.table.rendering.material.back = '#174960';
await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      await check(browser,url,'slate',1024,768);
      await check(browser,url,'voltage',1144,582);
    } finally { await browser.close(); }
  }
},()=>registry);
