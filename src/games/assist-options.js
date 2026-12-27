export const discardModes = {
  immediate: 'すぐに打牌',
  repeat: '同じ牌をもう一度押す',
  button: '選んで「打牌」を押す',
};

const isMode = value => typeof value === 'string' && Object.hasOwn(discardModes, value);

export function discardMode(prefs, assists, coarse) {
  if (isMode(prefs.discard)) return prefs.discard;
  // Honour the two-way switch saved by earlier versions.
  if (typeof prefs.confirm === 'boolean') return prefs.confirm ? 'repeat' : 'immediate';
  return assists?.discard ?? (coarse ? 'repeat' : 'immediate');
}

export function validateAssists(value, fields, fail) {
  const switches = ['touchMatch', 'safeTiles', 'autoTsumogiri', 'manualSort', 'autoplay', 'tenpaiAuto', 'showCalledDiscards'];
  fields(value, 'table.assists', ['discard', 'scoreGaps', ...switches]);
  if ('discard' in value && !isMode(value.discard)) fail('table.assists.discard');
  if ('scoreGaps' in value && !['off', 'self', 'leader', 'both'].includes(value.scoreGaps))
    fail('table.assists.scoreGaps');
  for (const name of switches)
    if (name in value && typeof value[name] !== 'boolean') fail('table.assists.' + name);
}
