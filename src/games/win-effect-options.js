// Shared by the tile light and the optional winner portrait. Use the award
// before honba/deposits for numerical thresholds, not the player's delta.
export const validAudience = value => ['self', 'opponents', 'all'].includes(value);
export const validThreshold = value => ['always', 'mangan', 'yakuman'].includes(value)
  || (Number.isSafeInteger(value) && value > 0 && value % 100 === 0);

export function matchesAudience(audience = 'all', seat) {
  return audience === 'all' || (audience === 'self' ? seat === 0 : seat !== 0);
}

export function meetsThreshold(threshold = 'always', result, limit) {
  if (threshold === 'always') return true;
  if (threshold === 'mangan') return !!limit;
  if (threshold === 'yakuman') return !!result.yakuman || result.han >= 13;
  return result.points >= threshold;
}

const modes = ['auto', 'none', 'outline', 'halo', 'lightning', 'beam'];
const intensities = ['soft', 'medium', 'strong', 'value', 'situational'];
const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function validateWinEffects(effects, fields, fail) {
  if ('win' in effects) {
    const win = effects.win;
    const methods = ['ron', 'tsumo', 'chankan'];
    const style = [...methods, 'intensity', 'color'];
    function validateStyle(value, path, extra = []) {
      fields(value, path, [...style, ...extra]);
      for (const key of methods) {
        if (key in value && !modes.includes(value[key])) fail(path + '.' + key);
      }
      if ('intensity' in value && !intensities.includes(value.intensity)) fail(path + '.intensity');
      if ('color' in value && !validColor(value.color)) fail(path + '.color');
    }
    validateStyle(win, 'table.effects.win', ['threshold', 'audience', 'large', 'yakuman']);
    for (const grade of ['large','yakuman']) {
      if (grade in win) validateStyle(win[grade], 'table.effects.win.' + grade);
    }
    if ('threshold' in win && !validThreshold(win.threshold)) fail('table.effects.win.threshold');
    if ('audience' in win && !validAudience(win.audience)) fail('table.effects.win.audience');
  }
  if ('available' in effects) {
    const cue = effects.available;
    fields(cue, 'table.effects.available', ['glow', 'spotlight', 'color']);
    for (const key of ['glow', 'spotlight']) {
      if (key in cue && typeof cue[key] !== 'boolean') fail('table.effects.available.' + key);
    }
    if ('color' in cue && !validColor(cue.color)) fail('table.effects.available.color');
  }
}

export function winKind(result, previous) {
  if (result.loser == null) return 'tsumo';
  return previous?.type === 'kan' || result.yaku.some(y => y.name === '槍槓') ? 'chankan' : 'ron';
}

export function winLightOptions(config = {}, result, kind, limit, tier) {
  const yakuman = meetsThreshold('yakuman', result);
  if (limit || yakuman) config = { ...config, ...config.large, ...(yakuman && config.yakuman) };
  let effect = config[kind] ?? (kind === 'chankan' ? config.ron : undefined) ?? 'auto';
  if (effect !== 'none' && (!matchesAudience(config.audience, result.winner)
    || !meetsThreshold(config.threshold, result, limit))) effect = 'outline';
  if (config.intensity === 'value') tier = yakuman ? 2 : limit ? 1 : 0;
  else if (config.intensity && config.intensity !== 'situational') tier = intensities.indexOf(config.intensity);
  if (effect === 'auto') effect = kind !== 'tsumo' && tier > 0 ? 'lightning' : 'halo';
  return { effect, tier, color: config.color };
}
