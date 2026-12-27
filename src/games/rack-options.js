// Logical CSS pixels. Tracks describe the whole rack, including the reserve
// used when a hand has no possible call or no status message.
const limits = {
  gap:[0,64], handLimit:[12,220], actionHeight:[24,192], actionGap:[0,64],
  actionInset:[0,640], actionOffset:[-320,320], confirmWidth:[32,480],
  confirmHeight:[24,192], confirmFont:[10,68], statusFont:[10,48],
  badgeHeight:[24,256], portraitSize:[16,240], nameFont:[10,48],
  headerInset:[0,300], statusInset:[0,300],
};

export function validateRack(rack, fields, fail) {
  const keys = [...Object.keys(limits), 'rows', 'padding', 'actionAlign'];
  function validate(input, path, root) {
    fields(input, path, root ? [...keys, 'portrait', 'landscape'] : keys);
    for (const [key,[min,max]] of Object.entries(limits)) {
      if (!(key in input)) continue;
      const value = input[key];
      if (!Number.isInteger(value) || value < min || value > max) fail(path + '.' + key);
    }
    if ('padding' in input && (!Array.isArray(input.padding) || input.padding.length !== 4 ||
        input.padding.some(n => !Number.isInteger(n) || n < 0 || n > 640))) fail(path + '.padding');
    if ('actionAlign' in input && !['start','center','end'].includes(input.actionAlign)) fail(path + '.actionAlign');
    if ('rows' in input) {
      const rows = input.rows;
      if (!Array.isArray(rows) || ![2,3].includes(rows.length)) fail(path + '.rows');
      const required = new Set(rows.length === 3 ? ['hand','actions','status'] : ['hand','bar']);
      for (const [i,row] of rows.entries()) {
        const field = path + '.rows.' + i;
        fields(row, field, ['role','height']);
        if (!required.delete(row.role)) fail(field + '.role');
        if (!Number.isInteger(row.height) || row.height < 24 || row.height > 640) fail(field + '.height');
      }
    }
  }
  validate(rack, 'table.rack', true);
  for (const key of ['portrait','landscape'])
    if (key in rack) validate(rack[key], 'table.rack.' + key, false);
}

export function rackFor(rack = {}, portrait) {
  const { portrait: tall, landscape: wide, ...base } = rack;
  return { ...base, ...(portrait ? tall : wide) };
}
