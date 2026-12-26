// Reproduce the three count-matched measurements without any external media.
// Only the public layout state is synthetic. Use the game's own renderers.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { withGames } from '../../tests/framework-server.mjs'
import { observeTrial } from './watch.mjs'
import { scenes, makeScene, meldScene } from './scene-data.mjs'

async function draw({ state, last }) {
  const { feltHTML, rackHTML } = await import('/src/table.js')
  const { wallPainter } = await import('/src/games/wall.js')
  const { game } = await import('/src/games/catalog.js')
  const { players, remaining } = state
  const $ = q => document.querySelector(q)
  $('#felt').innerHTML = feltHTML(state,last,{})
  $('#rack').innerHTML = rackHTML(state,{})
  wallPainter($('.tiles-wall'),game.table.wallOptions)({remaining,dora:state.dora,replacements:0})
  await document.fonts.ready
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity)
    .map(a => a.finished.catch(() => {})))
  const rects = q => Array.from(document.querySelectorAll(q), el => {
    const {x,y,width,height} = el.getBoundingClientRect()
    return [x,y,width,height].map(n => Math.round(n*10)/10)
  })
  const seats = players.map((_,i) => ({
    river:rects('.river-anchor.seat-'+i+' .mj-tile'),
    body:rects('.river-anchor.seat-'+i+' .river-shadow'),
    rack:rects(i ? '.opponent-hand.seat-'+i+' .concealed .tile-solid' : '#rack .hand-tile .mj-tile'),
    wall:rects('[data-run="'+i+'"] > div:has(i:not([hidden]))'),
  }))
  return { g:window.study.geometry(), seats, muted:rects('.hand-tile.call-muted').length, felt:rects('#felt'), rack:rects('#rack'),
    header:rects('#rack .rack-header'), rail:rects('#game-rail') }
}

// Sample the shaded strip below the face on the first player discard in the
// opening frame. Ignore the glyph and specular rim. The measurement depends
// on this fixture's lighting and finish, not just on its geometric thickness.
async function checkSide(page, shot, solid) {
  const pixels = await page.evaluate(async ({image,x,y}) => {
    const img = new Image()
    img.src = 'data:image/png;base64,'+image
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 19
    canvas.height = 24
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img,9-x,-y)
    const data = ctx.getImageData(0,0,19,24).data
    return Array.from({length:24},(_,row) => {
      const green = Array.from({length:19},(_,i)=>data[(row*19+i)*4+1])
      return green.sort((a,b)=>a-b)[14]
    })
  },{image:shot.toString('base64'),x:solid ? 410 : 411,y:427})
  const start = pixels.findIndex(g=>g<200)
  const end = pixels.findIndex(g=>g<100)
  const width = end-start
  console.log('Opening discard, visible side (px)',width)
  assert(start>0 && end>start)
  if (solid) assert(Math.abs(width-13)<=1)
}

// Composite an offline transparent layer beneath the browser controls. The
// trial's hit targets and call cues belong to the playable version only.
async function overlay(page,frame,out) {
  await frame.addStyleTag({content:`
    .tiles-wall,.rack-pieces,.river-plane,.physical-river,.physical-effect,.rack-anchor { display:none!important }
    #table .compass { transform:translate(-50%,-50%) scale(.93) }
    #table #rack .call-actions { translate:0 -10px }
    #table > #study-solids { position:absolute; inset:0; pointer-events:none; z-index:0 }
  `})
  if (process.argv.includes('--stage')) {
    await frame.evaluate(draw,makeScene(meldScene))
    await page.screenshot({path:join(out,'stage.png')})
    return
  }
  for (const scene of [...scenes,meldScene]) {
    await frame.evaluate(draw,makeScene(scene))
    for (const suffix of scene===meldScene ? [''] : ['','-lean']) {
      const path = join(out,scene.name+suffix)
      await frame.evaluate(async data => {
        const img = document.getElementById('study-solids') || new Image()
        img.id = 'study-solids'
        img.src = 'data:image/png;base64,'+data
        await img.decode()
        document.querySelector('#table').prepend(img)
      },readFileSync(path+'-model.png').toString('base64'))
      const shot = await page.screenshot({path:path+'.png'})
      if (scene.name==='early') await checkSide(page,shot,true)
    }
  }
}

const out = process.argv[2] || 'test-results/wall'
mkdirSync(out,{recursive:true})
await withGames(async url => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({viewport:{width:1024,height:768}, deviceScaleFactor:1})
    await page.goto(url+'tests/level2.html?game=slate&scene=table&manual=1')
    const frame = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    await frame.waitForSelector('#felt[data-deep-wall][data-perspective]')
    await frame.evaluate(observeTrial)
    if (process.argv.includes('--solid') || process.argv.includes('--stage')) return await overlay(page,frame,out)
    let first
    for (const scene of scenes) {
      const stats = await frame.evaluate(draw,makeScene(scene))
      const {g,seats} = stats
      assert.equal(stats.muted,scene.name === 'call' ? 9 : 0)
      first ??= g
      assert.deepEqual(seats.map(s=>s.body.length),scene.counts)
      assert.deepEqual(seats.map(s=>s.rack.length),[13,13,13,scene.name === 'early' ? 14 : 13])
      assert.deepEqual(seats.map(s=>s.wall.length),scene.stacks)
      for (const key of ['own','wall0','hub','discard']) assert.deepEqual(g[key],first[key],key)
      if (scene.name === 'call') {
        const [,y,,h] = g.actions
        assert(h >= 44 && y+h <= g.own[1] && y > g.wall0[1] && y < g.wall0[1]+g.wall0[3])
        const cap = await frame.locator('[data-indicator] .wall-cap').boundingBox()
        assert(cap.y+cap.height < y,'call buttons clear the face of the dora indicator')
      }
      writeFileSync(join(out,scene.name+'.json'),JSON.stringify(stats,null,1)+'\n')
      const shot = await page.screenshot({path:join(out,scene.name+'.png')})
      if (scene.name==='early') await checkSide(page,shot,false)
      console.log(scene.name, 'hand',g.own,'near wall',g.wall0,'far wall',g.wall2 ?? 'empty')
    }
  } finally { await browser.close() }
})
