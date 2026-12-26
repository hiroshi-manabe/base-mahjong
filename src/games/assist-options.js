export function validateAssists(value, fields, fail) {
  fields(value, 'table.assists', ['scoreGaps', 'touchMatch', 'safeTiles']);
  if ('scoreGaps' in value && !['off', 'self', 'leader', 'both'].includes(value.scoreGaps))
    fail('table.assists.scoreGaps');
  for (const name of ['touchMatch', 'safeTiles'])
    if (name in value && typeof value[name] !== 'boolean') fail('table.assists.' + name);
}
