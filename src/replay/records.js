import { t, locale, number as formatted } from '../i18n/index.js'
import { hasYaku } from '../games/challenges.js'
import { defaultNotation } from '../games/notation.js'
// A replay is private study data. Never interpret imported data as a live save
// or accept a roster, policy path, result, or display markup from a file.
import { rulesForMatch } from '../engine/rules.js'
import { SCORE_PAIRS } from '../engine/scoring.js'
import { threeFrames, threeBranch } from '../engine/sanma/bridge.js'
import { fourFrames, fourBranch, fourMoves, fourPaipu } from '../engine/replay-four.js'
import { tilePool as tiles } from './composer.js'

export const maxBytes = 2 ** 21
function check(ok) {
  if (!ok) throw Error('Invalid replay')
}
const number = (n, max, min = 0) => Number.isSafeInteger(n) && n >= min && n <= max
const row = (a, n) => Array.isArray(a) && a.length === n
const label = (s, length = 80) => typeof s === 'string' && s.length <= length &&
  !/[\u0000-\u001f\u007f]/.test(s)

function readRules(raw) {
  check(['single','east','south'].includes(raw?.length))
  if (raw.sanma === true) {
    check(!('level' in raw) || ['normal','easy','strong'].includes(raw.level))
    return {sanma:true, length:raw.length, ...(raw.level && {level:raw.level})}
  }
  check(raw.sanma == null || raw.sanma === false)
  const options = {}
  for (const [key, value] of Object.entries(rulesForMatch())) {
    if (key in raw) {
      check(typeof raw[key] === typeof value)
      options[key] = raw[key]
    }
  }
  const normalized = rulesForMatch(options)
  check(Object.keys(options).every(k => options[k] === normalized[k]))
  return normalized
}

function readScenario(spec) {
  const {title,goal,points,yaku} = spec
  check(label(title,40) && ['practice','points','win','yaku'].includes(goal))
  check(number(points,999900,100) && !(points % 100) && label(yaku,40) && yaku.trim())
  return {title,goal,points,yaku}
}

function readRound(r, rules, pool) {
  const {zhuangfeng,jushu,changbang,lizhibang,defen,wall} = r
  const n = rules.sanma ? 3 : 4
  check(number(zhuangfeng,n-1) && number(jushu,n-1) && number(changbang,999) && number(lizhibang,999))
  check(row(defen,n) && defen.every(v => number(v,1000000,rules.sanma ? 0 : -1000000) && !(v%100)))
  const start = rules.sanma ? 35000 : SCORE_PAIRS[rules.points][0]
  check(defen.reduce((a,b)=>a+b,1000*lizhibang) === n*start)
  check(row(wall,pool.length) && wall.every(t => typeof t === 'string' && t.length === 2))
  const sorted = [...wall].sort()
  check(pool.every((t,i)=>t===sorted[i]))
  const extra = rules.sanma ? {sequence:r.sequence ?? 0} : {maxHand:r.maxHand ?? 0}
  check(number(extra.sequence ?? extra.maxHand,1000000))
  if ('knownWall' in r) {
    check(row(r.knownWall,wall.length))
    extra.knownWall = [...r.knownWall]
    check(extra.knownWall.every(value => typeof value === 'boolean'))
  }
  return {zhuangfeng,jushu,changbang,lizhibang,defen:[...defen],wall:[...wall],...extra}
}

export function frames(record, h) {
  return (record.rules.sanma ? threeFrames : fourFrames)(record,h)
}

export function checkpoint(record, h, frame, seat) {
  check(frame.choices[seat])
  const resume = (record.rules.sanma ? threeBranch : fourBranch)(record,h,frame.cursor,seat)
  if (resume.round.knownWall) resume.round.knownWall = [...resume.round.knownWall]
  return resume
}

// Decode into a freshly constructed allow-list. Exercise every response
// against the referee before making any part of the import available.
export function readRecord(data, counts=[3,4]) {
  check(data?.format === 'base-mahjong' && data.version === 1)
  const rules = readRules(data.rules)
  const n = rules.sanma ? 3 : 4
  check(counts.includes(n) && number(data.firstDealer,n-1))
  check(row(data.names,n) && data.names.every(s => label(s)))
  check(Array.isArray(data.hands) && number(data.hands.length,128,1))
  const pool = tiles(rules).sort()
  const hands = data.hands.map(({round,moves}) => {
    check(Array.isArray(moves) && moves.length <= 256)
    check(moves.every(m => n === 3 ? number(m,100) : Array.isArray(m) && m.length <= 4 &&
      m.every(key => typeof key === 'string' && key.length <= 8)))
    return {round:readRound(round,rules,pool),moves:structuredClone(moves)}
  })
  const record = {
    format:'base-mahjong',version:1,rules,firstDealer:data.firstDealer,names:[...data.names],hands,
    gameId:typeof data.gameId==='string' && /^[a-z0-9_-]{1,48}$/.test(data.gameId) ? data.gameId : 'base',
  }
  if (data.scenario) record.scenario = readScenario(data.scenario)
  if (data.estimated === true || hands.some(h => h.round.knownWall?.includes(false))) record.estimated = true
  if (row(data.lineup,n) && data.lineup.every(s=>label(s))) record.lineup = [...data.lineup]
  if (data.focus != null) {
    const {hand,event,seat} = data.focus
    check(number(hand,hands.length-1) && number(event,512) && number(seat,n-1))
    record.focus = {hand,event,seat}
  }
  for (let h=0;h<hands.length;h++) {
    const steps = frames(record,h)
    check(steps.length && (h===hands.length-1 || steps.at(-1).table.result))
    if (record.focus?.hand === h) check(record.focus.event < steps.length)
  }
  return record
}

// Rebuild only the observed part of a Majiang wall. The library deals 13
// at a time from the tail, shifts rinshan from the head and reads indicator
// pairs at positions [4..8] and [9..13] of the original wall.
function observedWall(log) {
  check(Array.isArray(log) && number(log.length,220,2))
  const q = log[0].qipai
  check(row(q.shoupai,4) && row(q.defen,4))
  const wall = Array(136).fill(null)
  let front = 135, back = 0, indicator = 4
  const put = (at,tile) => {
    check(typeof tile === 'string' && /^(?:[mps]\d|z[1-7])$/.test(tile) &&
      (wall[at]===null || wall[at]===tile))
    wall[at] = tile
  }
  for (const code of q.shoupai) {
    check(label(code,32) && /^(?:[mpsz]\d+)+$/.test(code))
    const begin = front
    for (const [,s,ranks] of code.matchAll(/([mpsz])(\d+)/g))
      for (const rank of ranks) put(front--,s+rank)
    check(begin-front===13)
  }
  put(indicator++,q.baopai)
  for (const action of log.slice(1)) {
    check(action && Object.keys(action).length===1)
    if (action.zimo) put(front--,action.zimo.p)
    else if (action.gangzimo) put(back++,action.gangzimo.p)
    else if (action.kaigang) put(indicator++,action.kaigang.baopai)
    else if (action.hule?.fubaopai) {
      const row = action.hule.fubaopai
      check(Array.isArray(row) && row.length <= 5)
      row.forEach((p,i)=>put(9+i,p))
    }
    check(front>=13+back && back<=4 && indicator<=9)
  }
  return wall
}

function importedPaipu(data) {
  check(row(data?.player,4) && data.player.every(s=>label(s)) && number(data.qijia,3))
  check(Array.isArray(data.log) && number(data.log.length,128,1))
  const walls = data.log.map(observedWall)
  const first = data.log[0][0].qipai
  const total = first.defen.reduce((a,b)=>a+b,1000*first.lizhibang)
  const points = Object.keys(SCORE_PAIRS).find(key=>SCORE_PAIRS[key][0]*4===total)
  check(points)
  const withoutRed = walls.some(w => ['m5','p5','s5'].some(p=>w.filter(v=>v===p).length===4))
  const rules = rulesForMatch({points,redFives:!withoutRed, length:data.log.length===1?'single':'south'})
  const pool = tiles(rules).sort()
  const hands = walls.map((wall,h) => {
    const q = data.log[h][0].qipai
    const unused = [...pool]
    for (const p of wall) if (p) {
      const i = unused.indexOf(p)
      check(i>=0)
      unused.splice(i,1)
    }
    // One deterministic completion, never represented as the original draw order.
    for (let i=0;i<unused.length;i++) {
      const j=(i*37+19)%unused.length
      ;[unused[i],unused[j]]=[unused[j],unused[i]]
    }
    const defen = Array(4)
    q.defen.forEach((v,i)=>{defen[(data.qijia+q.jushu+i)%4]=v})
    // Record observations by slot before filling gaps. Multiple copies of
    // the same tile can have different provenance.
    const round = readRound({...q,defen,knownWall:wall.map(p=>p!==null),
      wall:wall.map(p=>p ?? unused.pop()),maxHand:rules.length==='single'?0:7},rules,pool)
    return {round,moves:[]}
  })
  const record={format:'base-mahjong',version:1,gameId:'base',rules,names:data.player,firstDealer:data.qijia,hands,estimated:true}
  for (const [i,hand] of hands.entries()) hand.moves = fourMoves(record,i,data.log[i])
  return record
}

export function importReplay(raw, counts=[3,4]) {
  check(typeof raw === 'string' && raw.length <= maxBytes)
  const data = JSON.parse(raw)
  if (data?.format) return readRecord(data,counts)
  check(counts.includes(4) && (!Array.isArray(data) || data.length===1))
  return readRecord(importedPaipu(Array.isArray(data)?data[0]:data),counts)
}

export function exportReplay(record, {anonymous=true,paipu=false}={}) {
  const copy = structuredClone(record)
  if (anonymous) {
    copy.names = copy.names.map((_,i)=>'席'+(i+1))
    delete copy.lineup
  }
  check(!paipu || !copy.rules.sanma)
  return JSON.stringify(paipu ? fourPaipu(copy) : copy)
}

export function composeMove(record,h,frame,selection) {
  const {actors,offset} = frame.author
  const responses = actors.map(({actions},i)=>{
    const action = actions[selection[i]]
    check(action)
    return action.key
  })
  const moves = record.hands[h].moves.slice(0,offset)
  if (record.rules.sanma) moves.push(...responses)
  else moves.push(responses.filter(k=>k!==null))
  const next = {...record, hands:[{round:record.hands[h].round,moves}]}
  delete next.focus
  return next
}

export function goalText(spec, notation = locale==='ja' ? defaultNotation : {text:t,yaku:t}) {
  if (spec?.goal==='points') return locale==='ja' ? formatted(spec.points)+notation.text('点以上で和了')
    : t('{n}点以上で和了',{n:formatted(spec.points)})
  if (spec?.goal==='yaku') return locale==='ja' ? notation.yaku(spec.yaku)+notation.text('で和了')
    : t('{yaku}で和了',{yaku:notation.yaku(spec.yaku)})
  return spec?.goal==='win'?notation.text('和了する'):t('自由練習')
}

export function verdict(spec, result, notation) {
  if (!spec || spec.goal==='practice' || !result || result.moreWinners) return ''
  const win = [...(result.previousWins??[]),result].find(w=>w.winner===0)
  const success = win && (spec.goal==='win' || (spec.goal==='points' && win.points>=spec.points) ||
    (spec.goal==='yaku' && hasYaku(win.yaku,spec.yaku)))
  return t(success?'達成':'未達成')+'　'+goalText(spec,notation)
}
