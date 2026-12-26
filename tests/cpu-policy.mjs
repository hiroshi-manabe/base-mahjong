import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { checkpoint } from './fixtures/pacing.mjs'
import { withGames } from './framework-server.mjs'

// The dealer is CPU #3. Its first draw completes a winning hand, but
// journey's practice policy discards it and passes play to the human.
const {round} = checkpoint([
  'm123456789p34s22', 'm678p3789s1289z37',
  'm234p678s35668z11', 'm234p99s3466z4555',
],['p2','p1'],3)

await withGames(async url=>{
  for (const type of [chromium,webkit]) {
    const browser = await type.launch()
    try {
      const page = await browser.newPage()
      await page.route('**/cpu-test',route=>route.fulfill({contentType:'text/html',body:'<title>CPU</title>'}))
      await page.goto(url+'cpu-test')
      let requests = 0
      async function play(resume) {
        return page.evaluate(async ({wall,resume})=>{
          const {createMatch} = await import('/src/engine/index.js')
          const options = {
            gameId:'journey', modeId:'story', rules:{length:'single'}, speedMs:0,
            firstDealer:3, lineup:['minato','mio','hotaru','saku'],
            cpu:[null,null,{engine:'practice'}], scenario:{wall}, resume,
          }
          return new Promise((resolve,reject)=>{
            let save
            const timeout = setTimeout(()=>reject(Error('CPU match stalled')),12000)
            const match = createMatch(options,s=>{
              if (!s.actions.length) return
              clearTimeout(timeout)
              match.dispose()
              resolve({save,players:s.players,drawn:s.drawn,result:s.result,actions:s.actions})
            },s=>{save = s},reject)
            match.start()
          })
        },{wall:round.wall,resume})
      }

      const first = await play()
      assert.equal(first.drawn,'p1')
      assert.deepEqual(first.save.cpuLog,[[],[],['p2_']])
      const path = '**/tests/games/journey/practice.js*'
      await page.route(path,route=>{
        requests++
        // Confirm a working policy can take a different action from its fallback.
        return route.fulfill({contentType:'text/javascript',body:'export function decide(c) { return c.defaultAction }'})
      })
      assert.deepEqual(await play(first.save),first)
      assert.equal(requests,0,'replay must not re-run the policy')
      const custom = await play()
      assert.equal(requests,1)
      assert.equal(custom.result.winner,3)
      assert.deepEqual(custom.save.cpuLog,[[],[],['tsumo']])
      for (const failure of ['timeout','unavailable']) {
        await page.unroute(path)
        const before = requests
        await page.route(path,route=>{
          requests++
          return failure === 'unavailable' ? route.abort()
            : route.fulfill({contentType:'text/javascript',body:'export function decide() { for (;;) {} }'})
        })
        const fallback = await play()
        assert.equal(requests,before+1)
        assert.equal(fallback.drawn,first.drawn)
        assert.deepEqual(fallback.save.cpuLog,first.save.cpuLog)
      }
      console.log(type.name()+': custom CPU, replay, timeout and unavailable worker fallback passed')
    } finally { await browser.close() }
  }
})
