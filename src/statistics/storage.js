import { SCORE_PAIRS, LEVELS, UMA, TARGETS } from '../engine/scoring.js'

const integer = n => Number.isSafeInteger(n) && n >= 0
const seat = n => integer(n) && n < 4
const text = s => typeof s === 'string' && s.length <= 80
const points = n => Number.isSafeInteger(n) && n % 100 === 0
const four = a => Array.isArray(a) && a.length === 4

function validWin(w) {
  return seat(w.winner) && (w.loser === null || seat(w.loser) && w.loser !== w.winner)
    && points(w.points) && points(w.loss) && integer(w.han) && integer(w.yakuman)
    && Array.isArray(w.yaku) && w.yaku.every(y => text(y.name) && integer(y.han)
      && integer(y.yakuman) && (y.liable == null || seat(y.liable)))
    && (w.winner !== 0 || integer(w.turn) && text(w.code) && /^[mpsz0-9,+=-]+$/.test(w.code))
}

export function validHand(h) {
  return h && text(h.round) && text(h.wind) && text(h.draw) && integer(h.honba)
    && integer(h.riichi) && [h.tenpai,h.open,h.nagashi].every(v => typeof v === 'boolean')
    && points(h.delta) && Array.isArray(h.wins) && h.wins.length <= 2 && h.wins.every(validWin)
}

export function parseBackup(raw, game, ids) {
  const data = JSON.parse(raw)
  const valid = m => {
    const r = m.rules
    return m.gameId === game && text(m.id) && m.id && integer(m.date) && m.date < 8640000000000000
      && ['single','east','south'].includes(r.length)
      && [r.points,r.uma,r.level].every(text) && Object.hasOwn(SCORE_PAIRS,r.points)
      && TARGETS.includes(r.target)
      && ['redFives','openTanyao','ippatsu','uraDora','doubleRon','kiriage','bustEnd','agariYame','tenpaiRenchan','extension']
        .every(key => typeof r[key] === 'boolean')
      && Object.hasOwn(UMA,r.uma) && Object.hasOwn(LEVELS,r.level)
      && four(m.names) && m.names.every(text)
      && Array.isArray(m.lineup) && (!m.lineup.length || four(m.lineup) && m.lineup.every(id => ids.includes(id)))
      && four(m.standings) && m.standings.every((p,i) => seat(p.id) && p.rank === i + 1
        && points(p.score) && Number.isFinite(p.points))
      && new Set(m.standings.map(p => p.id)).size === 4
      && m.standings.reduce((s,p) => s + p.score,0) === SCORE_PAIRS[r.points][0] * 4
      && Array.isArray(m.hands) && m.hands.length && m.hands.every(validHand)
  }
  if (data.version !== 1 || data.game !== game || !Array.isArray(data.matches) || !data.matches.every(valid))
    throw Error('Invalid statistics backup')
  return data.matches
}

// One object store per work. Check and insert inside the same transaction
// so an overlapping tab, checkpoint replay or repeated import is harmless.
export function archive(game) {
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
      const request = indexedDB.open('base-mahjong.stats.' + game, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('matches',{keyPath:'id'})
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return {
    save(m) {
      memory.set(m.id,m)
      pending = pending.then(async () => {
        await connect()
        await transaction([m])
        memory.delete(m.id)
      }).catch(() => {}) // Keep unsaved results exportable for this session.
    },
    async read() {
      await pending
      try {
        await connect()
        const saved = await transaction()
        return { matches: [...new Map([...saved.map(m => [m.id,m]), ...memory]).values()], temporary: !!memory.size }
      } catch { return { matches: [...memory.values()], temporary: true } }
    },
    async merge(matches) {
      await pending
      await connect()
      return transaction([...new Map(matches.map(m => [m.id,m])).values()])
    }
  }
}
