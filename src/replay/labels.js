import { escape } from '../html.js'
import { t, playerName } from '../i18n/index.js'
import { gameId } from '../games/catalog.js'

// Escape after substitution so imported player names cannot supply markup.
export const label = (key, values) => escape(t(key, values))
export const seatLabel = wind => t('{wind}家', {wind: t(wind)})

// Translate only the generated seat labels or known roster. Preserve names
// from other games, custom nicknames and all strings in the record itself.
export function displayNames(record) {
  const { names, lineup } = record
  const defaults = names.length === 3 ? ['あなた','下家','上家'] : ['あなた','下家','対面','上家']
  if (!lineup?.length && names.every((name,id) => name === defaults[id])) return names.map(name => t(name))
  if (!lineup?.length && names.every((name,id) => name === '席'+(id+1))) return names.map((_,id) => t('席{n}', {n:id+1}))
  if (record.gameId !== gameId) return names
  return names.map((name,id) => playerName({name,id,characterId:lineup?.[id]}))
}
