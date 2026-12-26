// The wall-only diagnostic uses the same breaks and count as the Windows
// demo. Rivers and hands still belong to the regular study checkpoint.
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { withGames } from '../../tests/framework-server.mjs';
import { mount, checkGeometry } from '../../tests/table-layout.mjs';

const output = process.argv[2] || 'test-results/wall';
mkdirSync(output, {recursive:true});

// In the physical camera at 1024×768, a cross-section of the right
// wall intersects both ivory courses and the connecting backing band.
// The glint sits on the inward shoulder, near the next transverse seam.
async function sampleStack(data) {
  const img = new Image();
  img.src = 'data:image/png;base64,' + data;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img,0,0);
  const pixels = ctx.getImageData(0,295,img.width,10).data;
  const strips = [];
  let last = -2;
  for (let x=787; x<805; x++) {
    const [r,g,b] = pixels.subarray(x*4,x*4+3);
    if (g < 114 || Math.max(r,g,b)-Math.min(r,g,b) > 24) continue;
    if (x !== last+1) strips.push(x);
    last = x;
  }
  // Honey and ivory have nearly identical green values. Use blue to
  // check two pixels of the band for both finishes.
  const blue = x => pixels[4*x+2];
  const seam = Math.min(blue(792),blue(799)) - Math.max(blue(795),blue(796));
  const green = (x,y) => pixels[4*((y-295)*img.width+x)+1];
  let peak = 0;
  for (let y=300; y<=304; y++) for (let x=805; x<=810; x++) peak = Math.max(peak,green(x,y));
  return { strips, seam, reflection: peak-green(814,295), tint:pixels[814*4]-blue(814) };
}

// Use the responsive override so these dimensions reach the solver.
// Make all 68 stacks obstacles, including empty wall slots. The painted
// discards must stay behind the DOM targets even on a compressed table.
function inspectShortWall() {
  const canvas = document.querySelector('.ground[data-physical] .physical-river');
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const slots = [...document.querySelectorAll('.tiles-wall [data-run] > div')].map(s=>s.getBoundingClientRect());
  const pieces = [...document.querySelectorAll('.river .river-shadow')];
  const errors = [];
  const felt = document.querySelector('#felt').getBoundingClientRect();
  const racks = [...document.querySelectorAll('.opponent-hand .tile-solid')];
  const touchesWall = (box,tolerance) => slots.some(r =>
    Math.min(r.right,box.right)-Math.max(r.left,box.left)>tolerance &&
    Math.min(r.bottom,box.bottom)-Math.max(r.top,box.top)>tolerance);
  for (const [i,body] of racks.entries()) {
    const box = body.getBoundingClientRect();
    if (touchesWall(box,.25)) errors.push(['rack against wall',i]);
    if (Math.max(felt.left-box.left,box.right-felt.right,felt.top-box.top,box.bottom-felt.bottom)>.25)
      errors.push(['rack outside felt',i]);
  }
  const seat = document.querySelector('.nameplate.seat-2').getBoundingClientRect();
  for (const control of document.querySelectorAll('#game-rail button, .opponent-hand.seat-2 .tile-solid')) {
    const r = control.getBoundingClientRect();
    if (Math.min(r.right,seat.right)>Math.max(r.left,seat.left) &&
      Math.min(r.bottom,seat.bottom)>Math.max(r.top,seat.top)) errors.push(['far nameplate',control.className]);
  }
  for (const [i,el] of pieces.entries()) {
    const box = el.getBoundingClientRect();
    if (touchesWall(box,.1)) errors.push(['wall',i]);
    const face = el.parentElement.querySelector('.mj-tile').getBoundingClientRect();
    const x = Math.floor((face.left + face.width/2 - rect.left)*canvas.width/rect.width);
    const y = Math.floor((face.top + face.height/2 - rect.top)*canvas.height/rect.height);
    if (ctx.getImageData(x,y,1,1).data[3]<250) errors.push(['paint',i]);
  }
  return {stacks:slots.length, discards:pieces.length, racks:racks.length, errors};
}

await withGames(async url => {
  for (const type of [chromium, webkit]) {
    const browser = await type.launch();
    try {
      const page = await browser.newPage({ viewport:{width:1024,height:768} });
      await page.goto(url+'tests/level2.html?game=slate&scene=table&manual=1');
      const frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame();
      await frame.waitForSelector('.tiles-wall[data-projected] [data-indicator]');
      await frame.waitForSelector('.ground[data-physical] .physical-river');
      assert.equal(await frame.locator('.tiles-wall [data-indicator]').evaluate(el => getComputedStyle(el).opacity), '0');
      const boxes = await frame.evaluate(async () => {
        const {wallPainter} = await import('/src/games/wall.js');
        const layer = document.querySelector('.tiles-wall');
        const dora = layer.querySelector('[data-indicator]').dataset.indicator;
        const render = wallPainter(layer, {start:10, direction:'counterclockwise'});
        render({remaining:48,dora:[dora],replacements:0});
        await document.fonts.ready;
        return [...layer.querySelectorAll('[data-run]')].map(run => {
          const tiles = [...run.querySelectorAll('i:not([hidden])')].map(el=>el.getBoundingClientRect());
          if (!tiles.length) return [0];
          const min = k => Math.min(...tiles.map(t=>t[k]));
          const max = k => Math.max(...tiles.map(t=>t[k]));
          return [tiles.length, min('left'), min('top'), max('right')-min('left'),
            max('bottom')-min('top'), max('right')].map(Math.round);
        });
      });
      console.log(type.name(),boxes);
      assert.deepEqual(boxes.map(b=>b[0]), [14,34,14,0]);
      for (const [seat,width,height] of [[0,302,56],[2,240,54]]) {
        assert(Math.abs(boxes[seat][3]-width)<=1 && Math.abs(boxes[seat][4]-height)<=1,
          type.name() + ' projected seven-stack run at seat ' + seat);
      }
      for (const finish of ['tide','honey']) {
        if (finish === 'honey') await frame.evaluate(async back => {
          const { applyTheme } = await import('/src/games/themes.js');
          await applyTheme({back});
        }, finish);
        assert.equal(await frame.locator('body').getAttribute('data-finish'),finish);
        const file = type.name() + (finish === 'tide' ? '' : '-honey') + '.png';
        const shot = await page.screenshot({path:join(output,file)});
        const sample = await page.evaluate(sampleStack,shot.toString('base64'));
        const message = file + ' ' + JSON.stringify(sample);
        assert.equal(sample.strips.length,2,message);
        assert(Math.abs(sample.strips[1]-sample.strips[0]-6)<=2,message);
        assert(sample.seam>18,message);
        assert(sample.reflection>18,message);
        assert(finish === 'tide' ? sample.tint < -30 : sample.tint > 100,message);
      }
      await frame.evaluate(mount,{names:['あなた','二','三','四'],lineup:['a','b','c','d'],showCalledDiscards:true});
      for (const [width,height] of [[1024,768],[502,375],[484,320],[760,500],[800,600],[896,414]]) {
        await page.setViewportSize({width,height});
        await frame.waitForFunction(([w,h]) => innerWidth===w && innerHeight===h, [width,height]);
        for (const seat of [1,2,3]) {
          await frame.evaluate(i=>window.showTable(27,i,3),seat);
          await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const label = type.name()+' '+width+'×'+height+' seat '+seat;
          assert.deepEqual(await frame.evaluate(checkGeometry),[],label);
          assert.deepEqual(await frame.evaluate(inspectShortWall),{stacks:68,discards:108,racks:44,errors:[]},label);
        }
      }
    } finally { await browser.close(); }
  }
});
