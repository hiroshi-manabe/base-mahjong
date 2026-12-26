export const PLAYER_NAME_LIMIT = 8
// Even complex emoji must fit the statistics backup's UTF-16 budget.
export const PLAYER_NAME_UNITS = 80

const graphemes = Intl.Segmenter && new Intl.Segmenter('ja', { granularity: 'grapheme' })
const visible = /[\p{L}\p{N}\p{P}\p{S}]/u

export function cleanPlayerName(value) {
  if (typeof value !== 'string') return ''
  const text = value.replace(/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}\u00ad\u200b\u2060\ufeff]/gu, '')
    .trim().normalize('NFC')
  return visible.test(text) ? text : ''
}

// The on-screen keyboard must also see a trailing space while editing.
export function* nameCharacters(text) {
  if (!graphemes) yield* text // Older browsers still keep surrogate pairs together.
  else for (const {segment} of graphemes.segment(text)) yield segment
}

export function countPlayerName(value) {
  return Array.from(nameCharacters(cleanPlayerName(value))).length
}

// Store plain text. Escape it only at the point of insertion into HTML.
export function normalizePlayerName(value) {
  let name = '', count = 0
  for (const part of nameCharacters(cleanPlayerName(value))) {
    if (++count > PLAYER_NAME_LIMIT || name.length + part.length > PLAYER_NAME_UNITS) break
    name += part
  }
  return visible.test(name) ? name.trimEnd() : ''
}
