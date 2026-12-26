import { rulesForMatch } from '../engine/rules.js'

// A mode may read its completed matches. Copy only the public fields from
// the statistics record, including on import and during in-memory fallback.
const ruleKeys = [...Object.keys(rulesForMatch()),'sanma']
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
