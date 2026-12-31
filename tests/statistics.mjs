// Use only isolated browser contexts. Never add test matches to a player's records.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { playersFor } from '../src/games/players.js'
import { rulesForMatch } from '../src/engine/rules.js'
import { readFile } from 'node:fs/promises'

function fixture(game) {
  const cast = playersFor(game).slice(0,4)
  const matches = Array.from({ length: 24 }, (_,i) => {
    const standings = [0,1,2,3].map((_,j) => ({
      id: (j+i)%4, rank:j+1, score:[38600,27500,24300,9600][j], points:[38.6,7.5,-15.7,-30.4][j],
    }))
    const winner = standings[0].id
    const win = {winner, loser:null, points:8000, han:5, yakuman:0, loss:0,
      yaku:[{name:'立直',han:1,yakuman:0},{name:'門前清自摸和',han:1,yakuman:0},{name:'ドラ',han:3,yakuman:0}],
      ...(winner===0?{code:'m234567p222s34z11s5',turn:8}: {})}
    return { id:'fixture'+i, gameId:game, date:1760000000000 + i*3600000, rules:rulesForMatch({length:i%3?'east':'south'}),
      lineup:cast.map(p=>p.id), names:['あなた', ...cast.slice(1).map(p=>p.name)], standings,
      hands:Array.from({length:6},(_,j)=>({ round:'東一局',wind:'東',honba:j,open:j===1,riichi:j===2?7:0,tenpai:false,
        draw:'',nagashi:false,delta:100,wins:[j===2?win:{...win,winner:1,loser:j===1?0:null,loss:j===1?8000:0}]})) }
  })
  return { version:1,game,matches }
}

function sanmaFixture(game) {
  const cast = playersFor(game).slice(0,3)
  return {version:1,game,matches:[{
    id:'three',gameId:game,date:1760000000000,rules:{sanma:true,length:'east'},
    lineup:cast.map(p=>p.id),names:['あなた', ...cast.slice(1).map(p=>p.name)],
    standings:[41000,33000,31000].map((score,id)=>({id,rank:id+1,score,points:[36,-7,-29][id]})),
    hands:[{round:'東一局',wind:'南',honba:0,open:false,riichi:0,tenpai:false,draw:'',nagashi:false,
      delta:6000,wins:[{winner:0,loser:null,points:6000,han:5,yakuman:0,loss:0,turn:3,
        code:'p112244s336688z5z5',yaku:[{name:'七対子',han:2,yakuman:0},
          {name:'門前清自摸和',han:1,yakuman:0},{name:'抜きドラ',han:2,yakuman:0}]}]}],
  }]}
}

const server=process.env.SMOKE_URL?null:await preview({base:'/base-mahjong/',preview:{host:'127.0.0.1',port:0},logLevel:'error'})
const url=process.env.SMOKE_URL||server.resolvedUrls.local[0]
async function check(engine,width,height){
  const browser=await engine.launch()
  try {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:width<400,hasTouch:width<400,locale:'ja-JP'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    for (const id of ['base','tsukikage']) {
      async function open(){
        await page.goto(url+'?game='+id)
        await page.locator('#boot-screen').waitFor({state:'detached'})
        const f=page.frames().find(z=>z.parentFrame())||page.mainFrame()
        await f.locator('#foyer [data-cmd=stats]').click()
        await f.locator('.stat-body').waitFor()
        return f
      }
      let f=await open()
      const $=s=>f.locator('.stats '+s)
      const load=async data=>{
        await $('input[type=file]').setInputFiles({name:'matches.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
      }
      assert.match(await $('.stat-body').innerText(),/全0戦/)
      await $('.stat-help summary').last().click()
      await load(fixture(id==='base'?'tsukikage':'base'))
      await $('[role=status]').filter({hasText:'読み込めません'}).waitFor()
      await load(fixture(id))
      await $('[role=status]').filter({hasText:'24戦を追加'}).waitFor()
      await load(fixture(id))
      await $('[role=status]').filter({hasText:/^0戦を追加/}).waitFor()
      const download=page.waitForEvent('download')
      await $('[data-export]').click()
      assert.deepEqual(JSON.parse(await readFile(await (await download).path(),'utf8')),fixture(id))
      await load(sanmaFixture(id))
      await $('[role=status]').filter({hasText:/^1戦を追加/}).waitFor()
      await $('[data-filter=players]').selectOption('3')
      assert.equal(await $('.rank-bar').count(),3)
      assert(await $('[data-filter=strength]').isHidden())
      assert.match(await $('.stat-body').innerText(),/全1戦/)
      await $('[data-stat="1"]').click()
      assert.match(await $('.stat-body').innerText(),/満貫以上率\s*100.0%/)
      assert.match(await $('.stat-body').innerText(),/抜きドラのある和了\s*1回/)
      await $('[data-stat="2"]').click()
      assert.doesNotMatch(await $('.trend').first().textContent(), /4位/)
      await $('[data-stat="3"]').click()
      assert.doesNotMatch(await $('.yaku-book').innerText(), /三色同順/)
      assert.match(await $('.yaku-book').innerText(), /七対子\s*1回/)
      await $('[data-stat="4"]').click()
      await $('.match-row summary').click()
      assert.match(await $('.match-row').innerText(), /三人打ち/)
      assert.match(await $('.match-row').innerText(), /35,000点持ち/)
      assert.equal(await $('.stat-tiles .mj-tile').count(),14)
      assert(await $('.stat-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      f=await open()
      assert.match(await $('.stat-hero').innerText(),/2.50/)
      assert.equal(await $('.rank-bar').count(),4)
      for (let i=0;i<5;i++) {
        await $('[data-stat]').nth(i).click()
        if(i===3) {
          assert.equal(await $('.trophy .mj-tile').count(),14)
          assert.match(await $('.yaku-book').innerText(),/立直\s*6回/)
        }
        if(i===4) {
          await $('.match-row summary').first().click()
          assert.equal(await $('.hand-log').count(),120)
          await $('[data-more]').click()
          assert.equal(await $('.match-row').count(),24)
        }
        assert(await $('.stat-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1),id+' overflow tab '+i)
        if (process.env.STAT_SHOTS && i<4) await page.screenshot({path:process.env.STAT_SHOTS+'/'+id+'-'+width+'-'+i+'.png'})
      }
      await $('[data-filter=format]').selectOption('east')
      assert.equal(await $('.match-row').count(),16)
      await $('[data-filter=recent]').selectOption('10')
      assert.equal(await $('.match-row').count(),10)
      const visible = playersFor(id).filter(p=>!p.avatarOnly && (p.availability?.visibility ?? 'visible')==='visible').map(p=>p.id)
      assert.deepEqual(await $('[data-filter=opponent] option').evaluateAll(nodes=>nodes.map(n=>n.value)), ['', ...visible])
      await $('[data-filter=opponent]').selectOption(visible.at(-1))
      assert.equal(await $('.match-row').count(),0)
      await f.locator('#dialog [data-cmd=close]').click()
      // Both games expose the same read-only roster, distinct from seating.
      await f.locator('#foyer [data-guest-book]').click()
      const opponent = playersFor(id)[1].id
      assert.deepEqual(await f.locator('[data-candidate]').evaluateAll(nodes=>nodes.map(n=>n.dataset.candidate)), visible)
      assert.equal(await f.locator('[data-confirm-pick]').count(),0)
      await f.locator('[data-guest-pose=call]').click()
      await f.locator('[data-candidate="'+opponent+'"]').click()
      assert.equal(await f.locator('[data-guest-pose=standing]').getAttribute('aria-pressed'),'true')
      const preview = f.locator('[data-voice-line]')
      assert.equal(await preview.count(),1)
      assert.equal(await preview.isVisible(),id==='tsukikage')
      await f.locator('[data-guest-pose=win]').click()
      assert.equal(await f.locator('[data-quote] option:checked').getAttribute('data-kind'),'win')
      assert.equal(await preview.isVisible(),id==='tsukikage')
      await f.locator('[data-quote]').selectOption({label:'ロン'})
      assert(await preview.isVisible())
      await f.locator('[data-quote]').selectOption({index:0})
      assert.equal(await preview.isVisible(),id==='tsukikage')
      await f.locator('[data-opponent="'+opponent+'"]').click()
      assert.equal(await $('[data-filter=opponent]').inputValue(),opponent)
      await f.locator('#dialog [data-cmd=close]').click()
      await f.locator('#foyer [data-cmd=choose]').click()
      await f.locator('[data-pick="1"]').click()
      await f.locator('[data-candidate="'+opponent+'"]').click()
      await f.locator('[data-opponent="'+opponent+'"]').click()
      assert.equal(await $('[data-filter=opponent]').inputValue(),opponent)
      assert.match(await $('.stat-body').innerText(),/24戦/)
      console.log(engine.name(),id,width,'statistics passed')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
try {
  await check(chromium,1280,800)
  await check(webkit,375,515)
}finally{await server?.close()}
