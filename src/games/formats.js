// Also used in the match worker and by the build-time validator. No DOM,
// catalog import or policy modules belong in this file.
export const defaultAxes = ['鳴き', '打点', '守備', '立直', '速さ'];
const formatName = sanma => sanma ? 'sanma' : 'yonma';
const standard = sanma => sanma ? 'sanma-default' : 'default';

export function formatsFor(game, modeId) {
  const formats = Object.keys(game?.formats ?? { yonma: {} });
  if (modeId == null) return formats;
  const mode = game?.modes?.find(m => m.id === modeId);
  // Legacy callers can run unregistered four-player test matches.
  if (!mode) return formats.filter(f => f === 'yonma');
  return mode.formats ?? formats;
}

export const supportsFormat = (game, sanma, modeId) =>
  formatsFor(game, modeId).includes(formatName(sanma));
export const policyIds = (game, sanma = false) => (game.cpuPolicies ?? [])
  .filter(p => (p.formats ?? ['yonma']).includes(formatName(sanma))).map(p => p.id);
export const supportsPolicy = (game, engine, sanma = false) =>
  engine === standard(sanma) || !sanma && engine === 'stock' || policyIds(game,sanma).includes(engine);

export function capabilities(game, engine) {
  const policy = game.cpuPolicies?.find(p => p.id === engine);
  const variable = engine === 'default' || !!policy;
  return {
    characterStyles: policy?.characterStyles ?? variable,
    strengthSelection: policy?.strengthSelection ?? variable,
  };
}

export function cpuFor(game, sanma = false) {
  const cpu = game.formats?.[formatName(sanma)]?.cpu ?? {};
  const engine = cpu.engine ?? standard(sanma);
  return {
    ...capabilities(game,engine), strength: (!sanma && game.rules?.level) || 'normal',
    axes: defaultAxes, engine, ...cpu,
  };
}

// Top-level fields are the original yonma schema. A three-player profile
// never inherits a claim about chi, a tactic or an engine from that schema.
export function profileFor(game, person, sanma = false, override) {
  if (!person) return;
  const cpu = cpuFor(game,sanma);
  const { style, description, stats, tactic, cpu: original, profiles, ...identity } = person;
  const own = { ...(!sanma && {style,description,stats,tactic,cpu:original}),
    ...profiles?.[formatName(sanma)] };
  const engine = override?.engine ?? own.cpu?.engine ?? cpu.engine;
  const strength = override?.strength ?? own.cpu?.strength;
  const characterStyles = override?.characterStyles !== false && !person.avatarOnly &&
    cpu.characterStyles && capabilities(game,engine).characterStyles &&
    (engine !== 'default' || cpu.axes.length === defaultAxes.length);
  const policy = { ...((engine !== standard(sanma) || engine !== cpu.engine) && {engine}), ...(strength && {strength}) };
  const result = { ...identity, characterStyles, cpu: Object.keys(policy).length ? policy : undefined };
  if (characterStyles) {
    result.style = own.style;
    result.description = own.description;
    result.tactic = own.tactic;
    if (own.stats && cpu.axes.length === own.stats.length) result.stats = own.stats;
  }
  return result;
}

export function sharedStrategy(game, sanma = false) {
  const base = cpuFor(game,sanma);
  const players = game.players.filter(p => !p.avatarOnly).map(p => profileFor(game,p,sanma));
  if (players.some(p => p.characterStyles)) return false;
  const types = players.map(p => [p.cpu?.engine ?? base.engine,
    p.cpu?.strength ?? (base.strengthSelection ? 'selected' : base.strength)].join(':'));
  return new Set(types).size === 1;
}

// Only include format configuration and policy capabilities in the referee.
// The main thread retains scripts, artwork, voices and registered module paths.
export const formatDefinition = ({ id, formats, rules, cpuPolicies, modes }) => ({
  id, formats, rules, cpuPolicies: cpuPolicies?.map(({ module, ...policy }) => policy),
  modes: modes?.map(({ id, formats }) => ({ id, formats })),
});
