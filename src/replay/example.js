import { t } from '../i18n/index.js'
import { compose, draftDeal } from './composer.js'
import { composeMove, frames } from './records.js'

// A short, repeatable exercise. No saved games or network access required.
export function example(count) {
  const draft = draftDeal(count)
  draft.scenario = {...draft.scenario,title:t('東単騎への一手'),goal:'win'}
  draft.indicator='p9'
  draft.hands[0] = (count===3?'s7 s8 s9':'m1 m2 m3').split(' ')
    .concat('p1 p2 p3 s1 s2 s3 z5 z5 z1 z2'.split(' '))
  draft.draws.splice(0,2,'z5','z1')
  let seed = 13
  let record = compose(draft,()=>((seed=seed*16807%2147483647)/2147483647))
  for (const select of [
    a=>a.type==='discard' && a.tile==='z2',
    a=>a.type==='pass',
    a=>a.type==='discard' && a.drawn,
    (a,id)=>a.type===(id===0?'ron':'pass'),
  ]) {
    const frame = frames(record,0).at(-1)
    record=composeMove(record,0,frame,frame.author.actors.map(({id,actions})=>actions.findIndex(a=>select(a,id))))
  }
  return {...record,focus:{hand:0,event:1,seat:0}}
}
