import { SCORE_PAIRS, LEVELS, UMA, TARGETS } from '../engine/scoring.js'
import { rulesForMatch, supportsSanma } from '../engine/rules.js'
import { validLineup } from '../games/seating.js'

const integer = n => Number.isSafeInteger(n) && n >= 0
const seat = (n, count) => integer(n) && n < count
const text = s => typeof s === 'string' && s.length <= 80
const points = n => Number.isSafeInteger(n) && n % 100 === 0
const seats = (a, count) => Array.isArray(a) && a.length === count

function validWin(w, count) {
  return seat(w.winner, count) && (w.loser === null || seat(w.loser, count) && w.loser !== w.winner)
    && points(w.points) && points(w.loss) && integer(w.han) && integer(w.yakuman)
    && Array.isArray(w.yaku) && w.yaku.every(y => text(y.name) && integer(y.han)
      && integer(y.yakuman) && (y.liable == null || seat(y.liable, count)))
    && (w.winner !== 0 || integer(w.turn) && text(w.code) && /^[mpsz0-9,+=-]+$/.test(w.code))
}

export function validHand(h, count = 4) {
  return h && text(h.round) && text(h.wind) && text(h.draw) && integer(h.honba)
    && (count !== 3 || /^[東南西][一二三]局$/.test(h.round) && /^[東南西]$/.test(h.wind))
    && integer(h.riichi) && [h.tenpai,h.open,h.nagashi].every(v => typeof v === 'boolean')
    && points(h.delta) && Array.isArray(h.wins) && h.wins.length <= 2 && h.wins.every(w => validWin(w, count))
}

// A mode may read its completed matches. Copy only the public fields from
// the statistics record, including on import and during in-memory fallback.
const ruleKeys = Object.keys(rulesForMatch())
const pick = (obj, keys) => Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]))
export function publicModeRecord(m, modeId) {
  return {
    ...pick(m,['id','gameId','date','legacy','partial']), modeId,
    names:[...m.names], lineup:[...m.lineup], rules:pick(m.rules,ruleKeys),
    standings:m.standings.map(s=>pick(s,['id','rank','score','points'])),
    hands:m.hands.map(h=>({
      ...pick(h,['round','honba','wind','riichi','open','draw','tenpai','nagashi','delta']),
      wins:h.wins.map(w=>({
        ...pick(w,['winner','loser','points','han','yakuman','loss']),
        ...(w.winner === 0 ? {code:w.code,turn:w.turn} : {}),
        yaku:w.yaku.map(y=>pick(y,['name','han','yakuman','liable'])),
      })),
    })),
  }
}

const belongs = (m, game, modeId) => m?.gameId === game && m.modeId === modeId &&
  (!m.rules?.sanma || (modeId === undefined && supportsSanma(game)))
const invalid = () => { throw Error('Invalid statistics backup') }

// Keep the original free-play format. Version 2 prevents old readers from
// silently importing a mode session into a free-play database.
export function serializeBackup(matches, game, modeId) {
  if (!matches.every(m=>belongs(m,game,modeId))) invalid()
  const rows = modeId === undefined ? [...matches] : matches.map(m=>publicModeRecord(m,modeId))
  return JSON.stringify({version:modeId === undefined ? 1 : 2,game,modeId,
    matches:rows.sort((a,b)=>a.date-b.date)})
}

export function parseBackup(raw, game, roster, modeId) {
  const data = JSON.parse(raw)
  const people = new Map(roster.map(p => [p.id, p]))
  const valid = m => {
    const r = m.rules
    const count = r.sanma === true ? 3 : 4
    const validRules = count === 3 ? Object.keys(r).every(k => k === 'sanma' || k === 'length')
      : (r.sanma === undefined || r.sanma === false)
        && [r.points,r.uma,r.level].every(text) && Object.hasOwn(SCORE_PAIRS,r.points)
        && TARGETS.includes(r.target)
        && ['redFives','openTanyao','ippatsu','uraDora','doubleRon','kiriage','bustEnd','agariYame','tenpaiRenchan','extension']
          .every(key => typeof r[key] === 'boolean')
        && Object.hasOwn(UMA,r.uma) && Object.hasOwn(LEVELS,r.level)
    return belongs(m,game,modeId) && text(m.id) && m.id && integer(m.date) && m.date < 8640000000000000
      && (modeId === undefined || ['legacy','partial'].every(key=>!(key in m) || typeof m[key] === 'boolean'))
      && ['single','east','south'].includes(r.length) && validRules
      && seats(m.names,count) && m.names.every(text)
      && Array.isArray(m.lineup) && (!m.lineup.length || validLineup(m.lineup, id => people.get(id), count))
      && seats(m.standings,count) && m.standings.every((p,i) => seat(p.id, count) && p.rank === i + 1
        && points(p.score) && Number.isFinite(p.points))
      && new Set(m.standings.map(p => p.id)).size === count
      && m.standings.reduce((s,p) => s + p.score,0) === (count === 3 ? 105000 : SCORE_PAIRS[r.points][0] * 4)
      && Array.isArray(m.hands) && m.hands.length && m.hands.every(h => validHand(h, count))
  }
  if (data.version !== (modeId === undefined ? 1 : 2) || data.game !== game || data.modeId !== modeId
      || !Array.isArray(data.matches) || !data.matches.every(valid)) invalid()
  return modeId === undefined ? data.matches : data.matches.map(m=>publicModeRecord(m,modeId))
}

// Keep the original database name for free play. Check and insert inside the same transaction
// so an overlapping tab, checkpoint replay or repeated import is harmless.
export function archive(game, modeId) {
  const scope = import.meta.env?.MODE === 'gallery' ? 'base-mahjong.demo.' : 'base-mahjong.'
  const database = scope + 'stats.' + game + (modeId === undefined ? '' : '.mode.' + modeId)
  const accepts = m => belongs(m, game, modeId)
  const memory = new Map()
  let db, pending = Promise.resolve()
  function transaction(records) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('matches', records ? 'readwrite' : 'readonly')
      const table = tx.objectStore('matches')
      let added = 0
      const query = records ? null : table.getAll()
      for (const m of records || []) {
        const found = table.getKey(m.id)
        found.onsuccess = () => {
          if (!found.result) { table.add(m); added++ }
        }
      }
      tx.oncomplete = () => resolve(query ? query.result : added)
      tx.onabort = () => reject(tx.error)
    })
  }
  async function connect() {
    if (!db) db = await new Promise((resolve,reject) => {
      const request = indexedDB.open(database, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('matches',{keyPath:'id'})
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return {
    save(m) {
      if (!accepts(m)) return false
      if (modeId !== undefined) m = publicModeRecord(m,modeId)
      memory.set(m.id,m)
      pending = pending.then(async () => {
        await connect()
        await transaction([m])
        memory.delete(m.id)
      }).catch(() => {}) // Keep unsaved results exportable for this session.
      return true
    },
    async read() {
      await pending
      try {
        await connect()
        const saved = (await transaction()).filter(accepts)
        return { matches: [...new Map([...saved.map(m => [m.id,m]), ...memory]).values()], temporary: !!memory.size }
      } catch { return { matches: [...memory.values()], temporary: true } }
    },
    async merge(matches, signal) {
      if (!matches.every(accepts)) invalid()
      await pending
      if (signal?.aborted) return false
      await connect()
      if (signal?.aborted) return false
      return transaction([...new Map(matches.map(m => [m.id,m])).values()])
    }
  }
}
