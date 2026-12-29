import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { readGames } from '../scripts/game-files.mjs';
import { withGames } from './framework-server.mjs';
import { presentationCheckpoint } from './fixtures/presentation.mjs';

const registry = readGames(true);
const demo = registry.games.senpu;
demo.art = registry.games.atelier.art;
const settlementNames = ['あなた','ベガ','アルタ','コメット'];
demo.players.forEach((p,i)=>{ p.name = settlementNames[i]; });
const landscape = {width:1200,height:740};
const portrait = {width:506,height:900};
demo.table = {
  projection:'parallel',
  controlLayout:{ slots:{ topRight:['menu'] } },
  display:{
    turn:'edge', winds:'corners', dealer:'pin', hubFrame:'recessed', hub:[250,155],
    counters:'hub', dice:true, remaining:true, ranks:true, resultActions:'nextFirst',
    badgeMeter:'score', doraBack:'tile', stickInset:0,
    notice:[310,12,126,34], formatBadge:[765,12,128,34],
    landscape:{ badges:{far:{at:[600,320],size:[130,64],fallback:[880,148]}} },
    portrait:{ dice:false, doraBack:'slot', notice:[132,50,98,28], formatBadge:[240,50,94,28] },
  },
};
// The same hand and lens, with and without the authored projections.
const baseline = registry.games['plain-plus'], projected = registry.games['plain-table'];
for (const work of [baseline,projected]) {
  const projection = work === projected ? 'table' : undefined;
  work.art = demo.art;
  work.table = {
    projection:'auto', rendering:{mode:'physical',camera:{pitch:30,verticalScale:.85}},
    layout:{scores:'seat',hub:[250,155]},
    display:{
      rails: work === projected ? 'off' : undefined, hubProjection:projection, winds:'corners', badgeMeter:'score',
      badges:{
        self:{at:[430,490],size:[132,62],projection:projection ?? 'screen'},
        right:{at:[1130,308],size:[150,72],angle:-90,projection},
        far:{at:[966,130],size:[130,68],angle:180,projection},
        // At 43 the flat rectangle fits. Its projected near corner does not.
        left:{at:[43,308],fallback:[70,308],size:[150,72],angle:90,projection},
      },
      portrait:{winds:'score',badges:{left:{at:[32,200],size:[122,48],angle:90,projection}}},
    },
  };
}
const save = {...presentationCheckpoint(), version:2, names:settlementNames, decisions:[], lineup:['a','b','c','d']};
// Let the fourth-ranked dealer draw a winning two of circles on the first turn.
save.round.defen = [23000,25000,25000,26000];
save.round.lizhibang = 1;
const wall = save.round.wall, draw = wall.length - 53, wait = wall.indexOf('p2');
[wall[draw],wall[wait]] = [wall[wait],wall[draw]];

const meters = registry.games.atelier;
meters.table = {display:{badgeMeter:'power'}};
const abilities = [4,99,0,1].map((initial,i)=>({initial,capacity:i===1 ? 99 : 5,exchange:1}));
meters.modes = [{
  id:'meters', label:'能力対局', apiVersion:1, entries:['start'], links:[{screen:'title',entry:'start'}],
  challenges:[{id:'test',title:'残量',description:'残量を表示する',objectives:[{type:'rank',max:2}],
    match:{format:'single',firstDealer:0,player:'a',opponents:['b','c','d'],
      scenario:{abilities:{...abilities},hands:{0:['m1','m2','m3','s4','s5','s6','s8','p4','p6','p8','p9','z1','z1']}}}}],
}];

async function checkMeters(browser,url) {
  const page = await browser.newPage({viewport:landscape,reducedMotion:'reduce'});
  const scores = [25400,-11800,-22200,108600];
  const checkpoint = {...presentationCheckpoint(),version:2,decisions:[],gameId:meters.id,lineup:save.lineup};
  checkpoint.round.defen = scores;
  await page.addInitScript(([prefix,checkpoint])=>{
    localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false}));
    localStorage.setItem(prefix+'checkpoint',JSON.stringify(checkpoint));
  },[meters.prefix,checkpoint]);
  for (const power of [false,true]) {
    await page.goto(url+'?game='+meters.id,{timeout:60000});
    if (power) {
      await page.locator('[data-mode-id=meters]').click();
      await page.locator('[data-challenge-id=test]').click();
      await page.locator('[data-challenge-play]').click();
    } else await page.locator('[data-cmd=resume]:visible').click();
    await page.locator('.hand-tile[data-action]').first().waitFor();
    for (const [width,height] of [[375,502],[390,844],[430,502],[502,375],[820,1024],[1280,720]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const badges = await page.locator('.nameplate').evaluateAll(nodes=>nodes.map(node=>{
        const seat = +node.dataset.riverOwner;
        const meter = node.querySelector('.badge-meter');
        const track = meter.querySelector('i');
        const box = node.getBoundingClientRect();
        const inside = [...meter.querySelectorAll('small,strong,i'),meter].every(el=>{
          const r = el.getBoundingClientRect();
          return !r.width || (r.left>=Math.max(0,box.left)-.5 && r.top>=Math.max(0,box.top)-.5 &&
            r.right<=Math.min(innerWidth,box.right)+.5 && r.bottom<=Math.min(innerHeight,box.bottom)+.5 &&
            el.scrollWidth<=el.clientWidth+1);
        });
        return {seat,inside,value:meter.querySelector('strong').textContent,visible:!!meter.clientWidth,
          points:document.querySelector('.center-seat.seat-'+seat+' .table-score').textContent,
          track:track?.getBoundingClientRect().width,fill:track?.querySelector('b').getBoundingClientRect().width};
      }));
      assert.equal(badges.length,4);
      for (const badge of badges) {
        const {seat,inside,value,visible,points,track,fill} = badge;
        const message = JSON.stringify({width,height,badge});
        assert(inside,message);
        if (power) {
          const {initial,capacity} = abilities[seat];
          assert.equal(value,initial+'/'+capacity,message);
          assert(visible && track>=12 && Math.abs(fill-track*initial/capacity)<.1,message);
        } else {
          assert.equal(points,scores[seat].toLocaleString('ja-JP'),message);
          assert.equal(value,points,message);
          if (width===1280 || seat===0) assert(visible,message);
        }
      }
    }
  }
  await page.close();
  console.log(browser.browserType().name(),'badge scores, power readings and proportional fills');
}

async function openHand(browser,url,work) {
  const page = await browser.newPage({viewport:landscape,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors = [], rails = [];
  page.on('request',r=>{ if (/rail-(?:left|right)\.webp/.test(r.url())) rails.push(r.url()); });
  page.on('pageerror',e => errors.push(e.message));
  await page.addInitScript(([prefix,save])=>{
    localStorage.setItem(prefix+'prefs',JSON.stringify({muted:true,music:false}));
    localStorage.setItem(prefix+'checkpoint',JSON.stringify(save));
  },[work.prefix,{...save,gameId:work.id}]);
  if (work === demo) await page.route('**/tests/games/senpu/scores.js*',route => route.fulfill({contentType:'text/javascript',
    body:"export default function ({hud}) {hud.show({label:'東の間', details:'個人戦'});}"}));
  await page.goto(url+'?game='+work.id,{timeout:60000});
  const $ = s => page.locator(s);
  await $('[data-cmd=resume]:visible').click();
  await $('.call-btn.win').waitFor();
  return {page,$,errors,rails};
}

async function check(browser,url) {
  const {page,$,errors} = await openHand(browser,url,demo);
  const rail = name => $('#game-rail .'+name);
  async function checkRail(layout) {
    for (const [name,field] of [['rail-notice','notice'],['table-type','formatBadge']]) {
      const node = rail(name);
      await node.waitFor();
      const {x,y,width,height} = await node.boundingBox();
      assert.deepEqual([x,y,width,height],layout[field],name);
      assert((await node.textContent()).trim());
    }
  }
  const win = await $('.call-btn.win').getAttribute('data-action');
  await checkRail(demo.table.display);
  assert.equal(await rail('rail-notice').textContent(),'東の間');
  await rail('rail-notice').click();
  assert.equal(await $('dialog[open] .match-notices p').textContent(),'個人戦');
  await $('dialog[open] [data-cmd=close]').click();
  for (const name of ['turn','winds','dealer','hub-frame','dora-back','counters']) {
    const key = name.replace(/-([a-z])/g, (_,c) => c.toUpperCase());
    assert.equal(await $('#table').getAttribute('data-display-'+name),demo.table.display[key]);
  }
  assert.equal(await $('.dealer-pin.seat-0:visible').count(),1);
  assert.equal(await $('.hub-dice i:visible').count(),2);
  assert.equal(await $('.hub-counters:visible').count(),1);
  assert.equal(await $('.dora .table-counters:visible').count(),0);
  assert.equal(await $('.display-remaining:visible b').textContent(),'69');
  assert.equal(await $('.nameplate .badge-meter:visible').count(),4);
  const far = $('.nameplate.seat-2[data-badge-placement=fallback]');
  await far.waitFor();
  assert.deepEqual(await far.boundingBox(),{x:815,y:116,width:130,height:64});
  async function checkPortrait(badge, size) {
    const dimensions = await badge.locator('img.portrait').evaluate(async image => {
      await image.decode();
      const {width,height} = image.getBoundingClientRect();
      return [width,height];
    });
    assert.deepEqual(dimensions, [size,size], 'far portrait inside a relocated nameplate');
  }
  await checkPortrait(far,56);
  const backs = $('.dora-slot > .mj-tile:visible');
  assert.equal(await backs.count(),4);
  await backs.evaluateAll(async list=>{
    for (const tile of list) {
      const style = getComputedStyle(tile);
      if (style.backgroundSize !== '416% 104%') throw Error('Unexpected dora sheet size '+style.backgroundSize);
      // The third of four padded sprites is the back of a face-down tile.
      if (Math.abs(parseFloat(style.backgroundPositionX) - 66.456) > .01 || style.backgroundPositionY !== '50%')
        throw Error('Unexpected dora back '+style.backgroundPosition);
      const image = new Image();
      image.src = JSON.parse(style.backgroundImage.slice(4,-1));
      await image.decode();
      if (tile.clientWidth < 10 || tile.clientHeight < 14) throw Error('Collapsed indicator');
    }
  });
  await $('.dora-inspect').click();
  await $('dialog[open] .dora-guide').waitFor();
  assert.deepEqual(await $('.dora-guide [data-face]').evaluateAll(nodes=>nodes.map(n=>n.dataset.face)),['m8','m9']);
  await $('dialog[open] [data-cmd=close]').click();
  // The requested center is inside the hub and the fallback hits the right rack.
  // A free-standing toolbar leaves no header strip for a default far badge.
  await page.setViewportSize({width:1040,height:740});
  const corner = $('.nameplate.seat-2[data-badge-placement=corner]');
  await corner.waitFor();
  const box = await corner.boundingBox();
  assert(box.height >= 24 && box.x >= 0 && box.x + box.width <= 1040);
  await checkPortrait(corner,44);
  // Bundling can put the desktop toolbar rules after the relocated badge rules.
  const seats = await page.addStyleTag({path:'src/seats.css'});
  await checkPortrait(corner,44);
  await seats.evaluate(node=>node.remove());
  await page.setViewportSize(portrait);
  await $('#table[data-display-dora-back=slot]').waitFor();
  await checkRail(demo.table.display.portrait);
  assert.equal(await backs.count(),0);
  assert.equal(await $('.dora-slot:visible').count(),4);
  assert.equal(await $('.hub-dice:visible').count(),0);
  await page.waitForFunction(()=>!document.querySelector('.nameplate.seat-2').hasAttribute('data-badge-placement'));
  await page.setViewportSize(landscape);
  await $('#table[data-display-dora-back=tile]').waitFor();
  assert.equal(await backs.count(),4);
  assert.equal(await $('.call-btn.win').getAttribute('data-action'),win);
  await $('.call-btn.win').click();
  await $('dialog[open] .score-controls > .score-primary:first-child').waitFor({state:'attached'});
  assert.equal(await $('.score-pay .payment-rank').count(),4);
  assert.equal(await $('.score-pay .winner .payment-rank').textContent(),'4→1位');
  for (const viewport of [{width:1280,height:720},portrait]) {
    await page.setViewportSize(viewport);
    const names = $('.score-pay .delta bdi');
    await names.first().waitFor();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.deepEqual(await names.allTextContents(),settlementNames);
    assert.match(await $('.score-pay').textContent(),/供託 1,000点/);
    const cut = await names.evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent));
    assert.deepEqual(cut,[],JSON.stringify({viewport,cut}));
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(browser.browserType().name(),'table display, rotation and ranks');
}

async function measureDisplay() {
  const { currentRiverLayout } = await import('/src/river-layout.js');
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const $ = selector=>document.querySelector(selector);
  const box = selector=>$(selector).getBoundingClientRect().toJSON();
  const felt = box('#felt'), camera = currentRiverLayout();
  // Zero-area probes include the border and follow the browser's complete
  // transform. An enclosing rectangle loses both the taper and the yaw.
  function corners(node) {
    const style = getComputedStyle(node);
    const w = parseFloat(style.width), h = parseFloat(style.height);
    const probes = [[0,0],[w,0],[w,h],[0,h],[w/2,h/2]].map(([x,y])=>{
      const p = document.createElement('i');
      p.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;left:'+
        (x-node.clientLeft)+'px;top:'+(y-node.clientTop)+'px';
      return p;
    });
    node.append(...probes);
    return probes.map(p=>{
      const {x,y} = p.getBoundingClientRect();
      p.remove();
      return [x,y];
    });
  }
  const seats = [0,1,2,3].map(i=>{
    const seat = $('.center-seat.seat-'+i);
    const badge = $('.nameplate.seat-'+i);
    const targets = [seat.querySelector('.wind'),seat.querySelector('.table-score')];
    if (badge.dataset.badgePlacement) targets.push(badge);
    for (const node of targets) {
      const {x,y,width,height} = node.getBoundingClientRect();
      const hit = document.elementFromPoint(x+width/2,y+height/2);
      if (hit?.closest('[data-river-owner]') !== (node===badge ? badge : seat))
        throw Error('Unreachable '+i+' '+node.className+' at '+innerWidth);
    }
    return {placement:badge.dataset.badgePlacement, badge:badge.dataset.badgePlacement && corners(badge),
      score:seat.querySelector('.table-score').textContent,
      wind:seat.querySelector('.wind').textContent, meter:badge.querySelector('.badge-meter').textContent};
  });
  return {
    vanishing:camera && [felt.x+felt.width/2,felt.y+camera.cy-camera.distance],
    face:corners($('.compass-face')), clipped:getComputedStyle($('.compass-face')).clipPath !== 'none',
    hub:box('.compass'), seats,
    controls:['#game-rail [data-cmd=table-menu]','.dora-inspect','.call-btn.win','.hand-tile.drawn'].map(box),
  };
}

// WebKit can report perfect projective corners but paint a parallelogram.
// Isolate the painted frame without changing its bounds, clip or transform.
async function checkPaint(page,hub,[cx,vy]) {
  const marker = await page.addStyleTag({content:`
    #table #felt .compass .compass-face {
      background:#ff00ff!important; border-color:#ff00ff!important;
      box-shadow:none!important; border-radius:0!important;
    }
    #table #felt .compass-face > *, #table #felt .compass-face::after {opacity:0!important}
  `});
  let png;
  try { png = await page.screenshot(); } finally { await marker.evaluate(e=>e.remove()); }
  const rows = await page.evaluate(async ({png,hub})=>{
    const img = new Image();
    img.src = 'data:image/png;base64,'+png;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    const ctx = c.getContext('2d',{willReadFrequently:true});
    return [.04,.5,.96].map(ratio=>{
      const y = Math.floor(hub.y+hub.height*ratio);
      ctx.drawImage(img,0,-y);
      const data = ctx.getImageData(0,0,c.width,1).data;
      const xs = [];
      for (let i=Math.floor(hub.x-20);i<hub.x+hub.width+20;i++) {
        if (data[i*4]>215 && data[i*4+1]<40 && data[i*4+2]>215) xs.push(i);
      }
      return [y+.5,xs[0],xs.at(-1)+1];
    });
  }, {png:png.toString('base64'),hub});
  for (const [y,left,right] of rows) {
    const half = hub.width/2*(y-vy)/(hub.y+hub.height/2-vy);
    assert(Math.abs(left-(cx-half))<1.5 && Math.abs(right-(cx+half))<1.5,
      'Unexpected painted edges at '+[y,left,right]+' expected '+[cx-half,cx+half]);
  }
}

// Recover table coordinates from the river camera's vanishing point.
// With ±90° yaw the long edges converge and both short edges stay level.
function checkCorners(label, points, {at:[x,y],size:[w,h],angle=0}, vanishing, fixedHeight=false, clipped=false) {
  assert(points,label+' missing authored placement');
  const radians = angle*Math.PI/180, c = Math.cos(radians), s = Math.sin(radians);
  const local = [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2],[0,0]];
  for (const [i,[px,py]] of points.entries()) {
    if (clipped && i < 2) continue;
    const [u,v] = local[i], dx = c*u-s*v, dy = s*u+c*v;
    const k = vanishing ? (py-vanishing[1])/(y-vanishing[1]) : 1;
    const cx = vanishing?.[0] ?? 0;
    // The hub fits exactly between its reserved near and far edges.
    const expected = [cx+(x+dx-cx)*k,y+dy*(fixedHeight ? 1 : k)];
    assert(Math.hypot(px-expected[0],py-expected[1]) < .15,
      label+' point '+i+' at '+[px,py]+' expected '+expected);
  }
}

async function checkProjection(browser,url) {
  const controls = [];
  for (const work of [baseline,projected]) {
    const {page,$,errors,rails:requests} = await openHand(browser,url,work);
    const win = await $('.call-btn.win').getAttribute('data-action');
    for (const [index,viewport] of [landscape,{width:1260,height:775},portrait,landscape].entries()) {
      await page.setViewportSize(viewport);
      const {face,hub,seats,vanishing,clipped,controls:buttons} = await page.evaluate(measureDisplay);
      const wide = viewport !== portrait;
      assert.equal(!!vanishing,wide);
      const rails = await $('#felt').evaluate(el=>getComputedStyle(el,'::after').backgroundImage);
      assert.equal(rails!=='none',wide && work===baseline, work.id+' '+rails.slice(0,72));
      const display = work.table.display;
      const plane = work === projected && vanishing;
      const legacy = wide && !plane;
      if (plane) await checkPaint(page,hub,vanishing);
      // In the clipped fallback the DOM box spans the wider, near edge.
      checkCorners('hub',face.slice(0,4),
        {at:[hub.x+hub.width/2,hub.y+hub.height/2-(legacy ? 1.3 : 0)],
          size:[hub.width,hub.height*(legacy ? .96 : 1)]},plane,true,clipped && plane);
      const badges = wide ? display.badges : display.portrait.badges;
      for (const [seat,name] of ['self','right','far','left'].entries()) {
        const spec = badges[name], {badge,placement,score,wind,meter} = seats[seat];
        if (spec) {
          const fallback = plane && name === 'left';
          assert.equal(placement,fallback ? 'fallback' : 'primary',name+' placement');
          checkCorners(name,badge,fallback ? {...spec,at:spec.fallback} : spec,plane);
        }
        assert.equal(wind,'東南西北'[seat]);
        assert.equal(score,save.round.defen[seat].toLocaleString('en-US'));
        assert(meter.includes(score),name+' badge reading');
      }
      if (work === baseline) controls.push(buttons);
      else assert.deepEqual(buttons,controls[index],'screen controls at '+viewport.width);
      assert.equal(await $('.call-btn.win').getAttribute('data-action'),win);
    }
    if (work === projected) {
      for (const seat of [0,1,2,3]) {
        for (const selector of ['.center-seat.seat-'+seat+' .table-score','.center-seat.seat-'+seat+' .wind','.nameplate.seat-'+seat]) {
          await $(selector).click();
          await $('dialog[open] [data-seat="'+seat+'"][aria-pressed=true]').waitFor();
          await $('dialog[open] [data-cmd=close]').click();
          await $('dialog[open]').waitFor({state:'hidden'});
        }
      }
    }
    await $('#game-rail [data-cmd=table-menu]').click();
    await $('dialog [data-cmd=title]').click();
    await $('body[data-screen=title] [data-cmd=resume]').waitFor();
    assert.equal(requests.length>0,work===baseline,'Rail requests in '+work.id+': '+requests);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log(browser.browserType().name(),'table-plane hub, nameplates and seat controls');
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,firefox,webkit})[name].launch();
    try { await checkMeters(browser,url); await check(browser,url); await checkProjection(browser,url); } finally { await browser.close(); }
  }
},()=>registry);
