import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { checkpoint } from './fixtures/pacing.mjs'
import { fixedWall } from './sanma-fixture.js'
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
      async function play(resume,inspectCPU = false) {
        return page.evaluate(async ({wall,resume,inspectCPU})=>{
          const {createMatch} = await import('/src/engine/index.js')
          const {publicDiscard,publicScores} = await import('/src/games/extension-host.js')
          const options = {
            gameId:'journey', modeId:'story', rules:{length:'single'}, speedMs:0,inspectCPU,
            firstDealer:3, lineup:['minato','mio','hotaru','saku'],
            cpu:[null,null,{engine:'practice'}], scenario:{wall}, resume,
          }
          return new Promise((resolve,reject)=>{
            let save, discard
            const timeout = setTimeout(()=>reject(Error('CPU match stalled')),12000)
            const match = createMatch(options,s=>{
              if (s.event.type === 'discard') discard = publicDiscard(s.event,s.cpu)
              if (!s.actions.length) return
              clearTimeout(timeout)
              match.dispose()
              resolve({save,cpu:s.cpu,players:s.players,drawn:s.drawn,result:s.result,actions:s.actions,
                ...(s.cpuDiagnostics && {diagnostics:s.cpuDiagnostics,discard,scores:publicScores(s.players,s.cpu)})})
            },s=>{save = s},reject)
            match.start()
          })
        },{wall:round.wall,resume,inspectCPU})
      }

      const first = await play()
      assert(!('diagnostics' in first))
      assert.equal(first.cpu[2].engine,'practice','the starting policy fell back before replay')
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
      const custom = await play(undefined,true)
      const inspected = {player:3,engine:'practice',calls:1,invalid:0,failure:null}
      assert.deepEqual(custom.diagnostics,[inspected])
      assert.equal(requests,1)
      assert.equal(custom.result.winner,3)
      assert.deepEqual(custom.save.cpuLog,[[],[],['tsumo']])
      for (const [failure,body] of Object.entries({
        timeout:'export function decide() { for (;;) {} }',
        load:null,
        export:'export function choose(c) { return c.defaultAction }',
        exception:'export function decide(c) { throw Error(JSON.stringify(c)) }',
        invalid:'export default function () { return "illegal" }',
      })) {
        await page.unroute(path)
        const before = requests
        await page.route(path,route=>{
          requests++
          return body ? route.fulfill({contentType:'text/javascript',body}) : route.abort()
        })
        const fallback = await play(undefined,true)
        assert.equal(requests,before+1)
        assert.equal(fallback.drawn,first.drawn)
        const permanent = failure !== 'invalid'
        assert.deepEqual(fallback.diagnostics,[{...inspected,...(permanent ? {failure} : {invalid:1})}])
        assert.equal(fallback.discard.cpuFallback,permanent)
        assert.deepEqual(fallback.scores.map(p=>p.cpuFallback),[false,false,false,permanent])
        assert.equal(fallback.cpu[2].engine,permanent ? 'default' : 'practice')
        if (permanent) {
          assert.equal(fallback.cpu[2].fallback,'tsumogiri')
          assert.equal(fallback.cpu[2].characterStyles,false)
        }
        assert.equal(fallback.save.cpu[2].engine,'practice')
        assert(!('cpuDiagnostics' in fallback.save))
        assert.deepEqual(fallback.save.cpuLog,first.save.cpuLog)
        if (failure === 'export') {
          const restored = await play(fallback.save,true)
          assert.deepEqual(restored.diagnostics,[{...inspected,calls:0}])
          assert.equal(restored.scores[3].cpuFallback,false)
          assert.equal(requests,before+1)
        }
      }
      // A North can be robbed either way. Keep the hand fixed and change
      // only the dealer's sanma profile, using the actual registered module.
      const wall = fixedWall({hands:['p123456s123567z1', 'p112244s336688z4'],draws:'z4'})
      function sanma(dealer, previous) {
        const resume = previous ?? {
          version:3, gameId:'triad', modeId:'trial', rules:{sanma:true,length:'single',level:'normal'},
          firstDealer:2, names:['私','南','東'], lineup:['east',dealer==='east'?'west':'east',dealer],
          decisions:[], record:{id:'sanma-worker',partial:false,hands:[]},
          round:{zhuangfeng:0,jushu:0,changbang:0,lizhibang:0,defen:[35000,35000,35000],wall,sequence:0},
        }
        return page.evaluate(async resume=>{
          const {createMatch} = await import('/src/engine/index.js')
          return new Promise((resolve,reject)=>{
            let save
            const timeout = setTimeout(()=>reject(Error('Sanma CPU stalled')),10000)
            const match = createMatch({gameId:'triad',modeId:'trial',speedMs:0,resume},s=>{
              if (!s.actions.length) return
              clearTimeout(timeout)
              match.dispose()
              resolve({save,pending:s.pending,actions:s.actions})
            },s=>{save=s},reject)
            match.start()
          })
        },resume)
      }
      const north = await sanma('east')
      assert.deepEqual(north.pending,{type:'nuki',player:2,tile:'z4'})
      assert.deepEqual(north.actions.map(a=>a.type),['ron','pass'])
      assert.equal(north.save.cpu[1].engine,'north')
      const discard = await sanma('west')
      assert.deepEqual(discard.pending,{type:'discard',player:2,tile:'z4'})
      let reloads = 0
      await page.route('**/tests/games/triad/north.js*',route=>{reloads++;return route.abort()})
      assert.deepEqual(await sanma('east',north.save),north)
      assert.equal(reloads,0,'sanma replay must not re-run the policy')
      assert.deepEqual((await sanma('east')).pending,discard.pending)
      assert.equal(reloads,1)
      console.log(type.name()+': yonma and sanma custom CPU, replay and worker fallback passed')
    } finally { await browser.close() }
  }
})
