import { cpuFor, formatsFor, profileFor, policyIds } from './formats.js';
import { LEVELS } from '../engine/scoring.js';
import { rulesForMatch } from '../engine/rules.js';
import { seatPolicies } from '../engine/cpu-options.js';
import { validateScenario } from '../engine/scenario-options.js';
import { publicModeRecord } from '../statistics/mode-record.js';
import { seating } from './seating.js';
import { modeKey, modeRoster, freeRoster } from './roster.js';

const object = value => value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
export const matchFormats = Object.freeze(['single','east','south']);
const defaults = rulesForMatch();
const options = ['table','player','opponents','firstDealer','rules','format','strength','statistics','theme','attemptId','cpu','scenario','display'];

export function copyData(value) {
  // Refuse values that silently change or disappear on the next launch.
  if (!object(value)) throw Error('Expected an object');
  return JSON.parse(JSON.stringify(value, function (key,v) {
    if (this[key] !== v) throw Error('Unexpected JSON conversion');
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || Number.isFinite(v) ||
        Array.isArray(v) || object(v)) return v;
    throw Error('Expected JSON data');
  }));
}

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// Only explicitly authored information crosses from a mode to its table.
// Bound the serialized copy before putting it in every subsequent save.
function matchDisplay(display) {
  const copy = copyData(display);
  if (Object.keys(copy).some(k=>!['label','details','data'].includes(k)) ||
      ('label' in copy && (typeof copy.label !== 'string' || !copy.label.trim() || copy.label.length > 80)) ||
      ('details' in copy && (!copy.label || typeof copy.details !== 'string' || copy.details.length > 1000)) ||
      ('data' in copy && !object(copy.data)) ||
      new TextEncoder().encode(JSON.stringify(copy)).length > 4096)
    throw Error('Invalid match display');
  return copy;
}

export function tableIdentity(gameId, lineup, sanma, session) {
  const active = session?.active;
  return freeze({gameId, modeId:session?.id ?? null, entry:active?.entry ?? null,
    table:sanma ? 'sanma' : 'yonma', lineup:[...(lineup ?? [])],
    data:copyData(active?.display?.data ?? {})});
}

// The mode receives the same public outcomes as the statistics reader.
// The final screen, live state and recoverable wall stay with the host.
export function modeResult(record, modeId, attemptId) {
  const data = publicModeRecord(record,modeId);
  const standings = data.standings.map(p=>({...p,characterId:data.lineup[p.id]}));
  return restoreModeResult({ ...data, standings, status:'finished', attemptId, matchId:data.id });
}

// JSON checkpoints lose shared references and property descriptors.
export function restoreModeResult(result) {
  const player = result.standings.find(p=>p.id===0);
  if (!player) throw Error('Missing player in match result');
  return freeze({...result,player});
}

// Declarative tables are reusable. Give each play its own attempt ID and
// check the same options as a table launched by a JavaScript mode.
export function validateAuthoredMatch(game, spec, mode) {
  if (!object(spec) || Object.hasOwn(spec,'attemptId')) throw Error('Invalid match options');
  return planMatch(game,spec,()=>0,undefined,mode);
}

export function planMatch(game, spec = {}, random = Math.random, access = freeRoster(game), mode) {
  if (!object(spec) || Object.keys(spec).some(k=>!options.includes(k))) throw Error('Invalid match options');
  const allowed = mode?.formats ?? formatsFor(game);
  const table = spec.table ?? (allowed.includes('yonma') ? 'yonma' : 'sanma');
  if (!allowed.includes(table) || !formatsFor(game).includes(table) || 'table' in spec && !spec.table)
    throw Error('Unsupported match table');
  const sanma = table === 'sanma';
  const count = sanma ? 3 : 4;
  const settings = cpuFor(game,sanma);
  const { opponents = Array(count-1).fill(null), rules = {}, statistics = 'separate',
    firstDealer = Math.floor(random()*count), theme = game.themes?.[0]?.[0] ?? '',
    attemptId = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') } = spec;
  if (!Array.isArray(opponents) || opponents.length !== count-1) throw Error('Wrong number of opponents');
  // Authored seats may include guests. Implicit seats must not introduce
  // a hidden character or a later chapter's opponent by accident.
  const pool = seating(game.players,id=>{
    const current = access(id);
    return {visibility:'visible', playable:spec.player === id || current.playable,
      opponent:opponents.includes(id) || current.opponent};
  });
  const player = spec.player === undefined ? pool.validSeats(null,count)[0] : spec.player;
  const seats = [player,...opponents];
  if (pool.validSeats(seats,count).some((id,i)=>id!==seats[i]))
    throw Error('Unknown character or duplicate opponent');
  if (!object(rules) || 'length' in rules || 'level' in rules) throw Error('Use format and strength');
  if ('strength' in spec && (!settings.strengthSelection || typeof spec.strength !== 'string' ||
      !Object.hasOwn(LEVELS,spec.strength))) throw Error('Invalid match strength');
  const length = 'format' in spec ? spec.format : (!sanma && game.rules?.length) || 'east';
  const level = spec.strength ?? settings.strength;
  if (sanma && ('scenario' in spec || Object.keys(rules).length)) throw Error('Unsupported sanma rules or scenario');
  const checked = sanma ? {sanma:true, length, ...(settings.strengthSelection && {level})}
    : rulesForMatch({...game.rules, ...rules, length, level});
  if (!matchFormats.includes(length) || Object.keys(rules).some(k=>!Object.hasOwn(defaults,k) ||
      typeof checked[k] !== typeof defaults[k] || checked[k] !== rules[k])) throw Error('Invalid match rules');
  if (!Number.isInteger(firstDealer) || firstDealer < 0 || firstDealer >= count) throw Error('Invalid dealer');
  if (theme !== '' && !game.themes?.some(([key])=>key===theme)) throw Error('Unknown theme');
  if (!['separate','none'].includes(statistics)) throw Error('Invalid statistics policy');
  if (typeof attemptId !== 'string' || !attemptId.trim() || attemptId.length > 128) throw Error('Invalid attempt ID');
  const lineup = pool.drawSeats(seats,random);
  const cpu = seatPolicies(lineup.slice(1).map(id=>profileFor(game,game.players.find(p=>p.id===id),sanma)),
    level,policyIds(game,sanma),spec.cpu,sanma);
  const scenario = 'scenario' in spec && copyData(validateScenario(spec.scenario,checked));
  return { attemptId, lineup, firstDealer, rules:checked, theme, statistics,
    ...(cpu && {cpu}), ...(scenario && {scenario}), ...('display' in spec && {display:matchDisplay(spec.display)}) };
}

const initial = () => ({version:1, progress:{}, active:null});
export function modeSession(game, mode, storage) {
  const key = modeKey(game,mode.id);
  let saved = storage.getItem(key);
  let data = saved === null ? initial() : JSON.parse(saved);
  function belongs(a, value, id) {
    return typeof id === 'string' && id.length > 0 && value?.gameId === game.id &&
      Array.isArray(value.lineup) && value.lineup.length === a.lineup.length && !!value.rules?.sanma === !!a.rules.sanma && value.lineup.every((v,i)=>v===a.lineup[i]) &&
      (!a.checkpoint || a.checkpoint.record?.id === id);
  }
  if (data?.version !== 1 || !object(data.progress)) throw Error('Unsupported mode save');
  const {roster,snapshot} = modeRoster(game,storage,mode.id,data.roster,saved !== null && !data.roster);
  if (data.active !== null) {
    const a = data.active;
    if (!object(a) || !mode.entries.includes(a.entry) || !object(a.params) || !Array.isArray(a.lineup) ||
        a.lineup.length !== (a.rules?.sanma ? 3 : 4) || a.lineup.includes(null) || !Array.isArray(a.log) || !object(a.rules) ||
        !Number.isInteger(a.firstDealer) || !a.attemptId || !a.statistics || a.confirmed && !a.final ||
        (a.checkpoint && !belongs(a,a.checkpoint,a.checkpoint.record?.id)) ||
        (a.final && (a.final.phase !== 'finished' || !belongs(a,a.final.record,a.final.record?.id))))
      throw Error('Invalid mode save');
    const {length:format,level:strength,sanma,...rules} = a.rules;
    const settings = cpuFor(game,sanma);
    if (!settings.strengthSelection && strength !== (sanma ? undefined : settings.strength))
      throw Error('Invalid saved strength');
    planMatch(game,{table:sanma ? 'sanma' : 'yonma',player:a.lineup[0],opponents:a.lineup.slice(1),format,
      ...(settings.strengthSelection && {strength}),rules,
      cpu:a.cpu,...('display' in a && {display:a.display}),...('scenario' in a && {scenario:a.scenario}),
      theme:a.theme,firstDealer:a.firstDealer,statistics:a.statistics,attemptId:a.attemptId},()=>0,roster.get,mode);
  }

  // A single write commits the next scene and consumes its result. A
  // failed write leaves the original result available for another try.
  function write(next) {
    if (storage.getItem(key) !== saved) throw Error('Stale mode session');
    const text = JSON.stringify(next);
    storage.setItem(key,text);
    saved = text;
    data = next;
  }
  function update(active) { write({...data,active}); }
  function withProgress(progress) {
    return {...data,progress:copyData(progress),roster:snapshot()};
  }
  return {
    id:mode.id, roster,
    get active() { return data.active; },
    get recent() { return data.recent; },
    read() { return copyData(data.progress); },
    save(progress) { write(withProgress(progress)); },
    begin(route, spec, progress = data.progress) {
      if (data.active) throw Error('Match already in progress');
      if (!mode.entries.includes(route.entry)) throw Error('Unknown entry');
      const plan = planMatch(game,spec,Math.random,roster.get,mode);
      if (plan.attemptId === data.receipt?.attemptId) throw Error('This attempt has already finished');
      // A script's continuation and its table must never be saved separately.
      write({...withProgress(progress),active:{...plan, entry:route.entry,
        params:copyData(route.params), log:[],checkpoint:null,final:null}});
    },
    checkpoint(checkpoint,log) {
      if (!checkpoint || !data.active || data.active.final ||
          !belongs(data.active,checkpoint,checkpoint.record?.id)) return false;
      update({...data.active,checkpoint,log:[...log]});
      return true;
    },
    finish(final,log) {
      const a = data.active;
      if (!a || a.final || final?.phase !== 'finished' || !belongs(a,final.record,final.record?.id)) return false;
      const recent = a.statistics === 'separate' ? publicModeRecord(final.record,mode.id) : data.recent;
      write({...data,recent,active:{...a,final,checkpoint:null,log:log ? [...log] : a.log}});
      return true;
    },
    confirm() {
      if (data.active?.final && !data.active.confirmed) update({...data.active,confirmed:true});
    },
    cancel(progress = data.progress) {
      if (!data.active || data.active.final) return false;
      // Drop a challenge's pending stage and its checkpoint together. Keep
      // previously earned grants, statistics and the last result receipt.
      write({...data,progress:copyData(progress),active:null});
      return true;
    },
    result() {
      const a = data.active;
      return a?.confirmed && a.final ? modeResult(a.final.record,mode.id,a.attemptId) : null;
    },
    applyResult(matchId, progress) {
      const a = data.active;
      if (!a?.confirmed || !a.final || a.final.record.id !== matchId) return false;
      write({...withProgress(progress),receipt:{matchId,attemptId:a.attemptId},active:null});
      return true;
    },
  };
}
