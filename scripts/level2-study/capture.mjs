// node scripts/level2-study/capture.mjs [filter regexp]
// Only our own test renderer is captured. No reference media is bundled.
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { withGames } from '../../tests/framework-server.mjs'
import { observeTrial } from './watch.mjs'
import { all, out } from './plan.mjs'
import { resultScene } from './results.mjs'

const level1 = process.env.STUDY_LEVEL === '1'
const filter = new RegExp(process.argv[2] || '.')
const click = (frame,selector) => frame.locator(selector).first().evaluate(b => b.click())
async function act(f, name) {
  if (name === 'kan') {
    await click(f,'[data-call-picker=kan]')
    return click(f,'.call-btn.variant:has([data-face="m1"])')
  }
  if (name === 'riichi') await click(f,'[data-cmd=riichi]')
  const label = {pon:'ポン',ron:'ロン',win:'ツモ',yakuman:'ツモ'}[name]
  if (label) return f.getByRole('button',{name:label,exact:true}).evaluate(b => b.click())
  return click(f,'#rack .drawn[data-action]')
}

async function film(page, f, run, save) {
  const {kind,fixture} = run
  const action = ['ron','win','yakuman'].includes(kind) ? 'win' : kind
  const client = await page.context().newCDPSession(page)
  const images = []
  client.on('Page.screencastFrame', ({data,metadata,sessionId}) => {
    client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
    images.push({time:1000 * metadata.timestamp, data})
  })
  await client.send('Page.startScreencast',{format:'jpeg',quality:85,everyNthFrame:1})
  await f.evaluate(key => window.study.start(key), action)
  await act(f,fixture)
  // The compositor can stop delivering frames while a declaration is
  // held still. Also, the first frame of the results may have fully
  // clipped lettering and an invisible hand. Sample both poses explicitly.
  async function still(pose) {
    const before = await f.evaluate(()=>performance.timeOrigin+performance.now())
    const data = await page.screenshot({type:'jpeg',quality:91})
    const after = await f.evaluate(()=>performance.timeOrigin+performance.now())
    images.push({time:(before+after)/2,data,pose})
  }
  const points = (run.source.frames ?? []).filter(({at})=>at>=390)
  if (action === 'win') {
    await f.waitForFunction(()=>performance.timeOrigin + performance.now() - window.study.log.start >= 335)
    await still('announcement')
  }
  const firstYaku = async () => {
    if (action !== 'win') return
    await f.waitForFunction(staticOnly => {
      const scene = document.querySelector('#dialog[open] .score-win[data-show=reading]:not([data-opening])')
      const hand = scene?.querySelector('.win-hand')
      const ink = scene?.querySelector('[data-ink]')
      if (!hand || !ink?.textContent || !hand.querySelector('.mj-tile')) return false
      if (!ink.querySelector('.score-word.is-ready img') ||
          !staticOnly && !scene.querySelector('[data-target="win.yaku"] > *')) return false
      if (scene.querySelector('.score-performance').getAnimations().some(a => a.playState === 'running')) return false
      const visible = el => el.checkVisibility({visibilityProperty:true,opacityProperty:true}) &&
        Number(getComputedStyle(el).opacity) >= .99
      return visible(ink) && visible(hand) && getComputedStyle(scene.querySelector('.score-hero')).clipPath === 'none'
    }, level1)
    await still('yaku')
  }
  const referenceSamples = async () => {
    for (const {at} of points) {
      await f.waitForFunction(ms => performance.timeOrigin + performance.now() - window.study.log.start >= ms, at-30)
      await still()
    }
  }
  await Promise.all([firstYaku(),referenceSamples()])
  await f.waitForFunction(() => window.study.log.end)
  await f.waitForFunction(ms => performance.timeOrigin + performance.now() - window.study.log.start >= ms,
    Math.max(420, run.source.frames?.at(-1).at || 0))
  await page.waitForTimeout(105)
  const {samples,start,end,contact} = await f.evaluate(() => window.study.stop())
  await client.send('Page.stopScreencast')
  await client.detach()
  // Use the actual encoded frame times. Do not interpolate missing poses.
  const frames = []
  for (const {time,data,pose} of images.sort((a,b)=>a.time-b.time)) {
    if (time < (contact ?? start) || time > samples.at(-1).time + 20) continue
    const at = Math.round(time - start)
    if (frames.length && !Buffer.isBuffer(data) && (at < 0 || frames.at(-1).at >= 0) && at - frames.at(-1).at < (at < 350 ? 32 : at < 1200 ? 68 : 145)) continue
    const near = samples.reduce((a,b)=>Math.abs(a.time-time) <= Math.abs(b.time-time) ? a : b)
    if (Math.abs(near.time - time) > 65) continue
    frames.push({at, pose, boxes:near.boxes, file:await save(Buffer.from(data,'base64')), skew:Math.round(near.time - time)})
  }
  assert(frames.length >= 3, 'No animation frames for ' + run.id)
  const peak = action === 'draw' ? 265 : Math.min(360,(end-start)*.46)
  const visible = frames.filter(e=>e.at >= 0 && (e.boxes.effect || action === 'draw'))
  assert(visible.length, 'No signal for ' + run.id)
  if (action === 'win') {
    assert(frames.some(e=>e.pose==='yaku' && e.boxes.result && e.boxes.winningHand && e.boxes.reading),
      'Missing first visible yaku for ' + run.id)
    assert(visible.some(e=>e.pose==='announcement' && e.boxes.hub), 'Missing declaration for ' + run.id)
  }
  const pick = visible.find(e=>e.pose==='announcement') ?? visible.reduce((a,b)=>Math.abs(a.at-peak) < Math.abs(b.at-peak) ? a : b)
  const atContact = contact == null ? undefined : Math.round(contact - start)
  return {...pick, frames, durationMs:Math.round(end-start), atContact,
    note: action === 'win' ? '自家の和了。0 ms は卓上の和了文字が出た時点。和了牌への強調と同時に表示し、役の読み上げと区別した。'
      : action === 'draw' ? '対面の倒牌開始を基準とした。試作では一列が一緒に回転する。'
      : '自家の発声。文字要素が現れてから消えるまでを測定。枠の余白と入退場時間を含む。'}
}

async function capture(browser,url,run) {
  const {width,height,game,kind,fixture,scene} = run
  const id = run.id + (level1 ? '-level1' : '-framework')
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(14500)
  const errors = []
  page.on('pageerror',e => errors.push(e.message))
  const path = 'tests/level2.html?game='+game+'&scene='+fixture+'&manual=1'+(level1 ? '&level=1' : '')
  let serial = 0
  await mkdir(out(id),{recursive:true})
  async function save(data) {
    const file = id+'/'+(serial++)+'.jpg'
    await writeFile(out(file),data)
    return file
  }
  const result = {width,height,path,framework:true}
  const shot = async boxes => {
    result.boxes = boxes
    result.file = await save(await page.screenshot({type:'jpeg',quality:92}))
  }
  try {
    await page.goto(url+path,{waitUntil:'domcontentloaded'})
    const f = await (await page.waitForSelector('#game:not([inert])')).contentFrame()
    assert.deepEqual(await f.evaluate(()=>[innerWidth,innerHeight]),[width,height])
    await f.evaluate(observeTrial)
    await f.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(210)
    if (['final','settlement','score','limit','paidWin'].includes(kind)) {
      await act(f,fixture)
      result.note = await resultScene(f,['limit','paidWin'].includes(kind) ? 'score' : kind,shot,level1)
      if (kind === 'limit') {
        result.note = '国士無双の和了。読み上げ後の結果画面。和了形と四家の増減を表示。'
      }
    } else if (['table','choice','after','two','four'].includes(kind)) {
      if (kind === 'choice' && fixture === 'riichi') {
        await f.locator('#rack .drawn').hover()
        await page.waitForTimeout(250)
      }
      if (kind === 'after') {
        await act(f,fixture)
        await f.locator('.own-melds .meld').first().waitFor()
        await f.locator('.call-scene').waitFor({state:'detached'})
        await page.waitForTimeout(160)
      }
      if (kind === 'two' || kind === 'four') {
        const count = kind === 'two' ? 2 : 4
        for (const [i,code] of ['m1','z1','s1','p1'].slice(0,count).entries()) {
          const picker = f.locator('[data-call-picker=kan]')
          if (await picker.count()) {
            await picker.click()
            await f.locator('.call-btn.variant:has([data-face="'+code+'"])').click()
          } else await f.getByRole('button',{name:'カン',exact:true}).click()
          await f.locator('[data-run] [data-indicator]').nth(i+1).waitFor()
          await f.locator('#rack .hand-tile[data-action]').first().waitFor()
        }
        await f.locator('.own-melds .meld').nth(count-1).waitFor()
        await page.waitForTimeout(220)
      }
      const boxes = await f.evaluate(()=>window.study.geometry())
      if (kind === 'choice' && fixture === 'pon') boxes.effect = boxes.actions
      else if (kind === 'choice') boxes.effect = await f.locator(fixture === 'kan' ? '[data-call-picker=kan]' : '[data-cmd=riichi]').evaluate(e=>{
        const b = e.getBoundingClientRect()
        return [b.x,b.y,b.width,b.height]
      })
      if (['two','four','after'].includes(kind)) boxes.target = boxes.meld0
      await shot(boxes)
      result.note = ['two','four'].includes(kind) ? '自家の暗槓を続けた局面。面子欄全体を測った。四槓は資料と席・槓の種類が異なる。'
        : kind === 'choice' ? '自家の選択前。操作ボタンの領域を測定。牌姿と選択肢数は資料と異なる。'
        : kind === 'after' ? '自家のポン直後。副露者の席が異なる。' : '残り29枚、自家の打牌選択中。自家14枚。河や残った山の長さは局面によって異なる。'
    } else {
      Object.assign(result,await film(page,f,run,save))
      if (kind === 'draw') result.note += await resultScene(f,'draw',shot)
    }
    assert.deepEqual(errors,[])
    await writeFile(out(id+'.json'),JSON.stringify(result))
    console.log(id, result.frames?.length ?? '-', result.durationMs ?? '-', result.boxes.hub || '',result.boxes.effect || '')
  } finally { await page.close() }
}

await withGames(async url => {
  const browser = await chromium.launch()
  const jobs = new Map()
  for (const row of all.filter(row=>row.width && row.height)) {
    jobs.set(row.id,row)
  }
  try {
    for (const [name,row] of jobs) {
      if (!filter.test(name)) continue
      try { await capture(browser,url,row) }
      catch(e) { console.error(name,e); process.exitCode = 1 }
    }
  } finally { await browser.close() }
})
