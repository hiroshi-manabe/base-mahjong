import { t, locale, number, authored } from '../i18n/index.js';
import { yakuClip } from '../yaku-voice.js';
import { validateAuthoredMatch } from './mode-session.js';
import { defaultNotation } from './notation.js';

export const doraNames = ['ドラ','赤ドラ','裏ドラ'];
const bonuses = sanma => sanma ? [...doraNames,'抜きドラ'] : doraNames;
const limits = { '満貫':8000, '跳満':12000, '倍満':16000, '三倍満':24000, '役満':32000 };
const families = { 'ダブル立直':'立直', '国士無双十三面':'国士無双', '四暗刻単騎':'四暗刻', '純正九蓮宝燈':'九蓮宝燈' };
const objectiveFields = {
  rank:['max'], noDealIn:[], nagashi:[], all:['conditions'], any:['conditions'],
  win:['method','open','riichi','from','yaku','minPoints','minHan','minLimit','minDora','doraTypes','maxTurn','count'],
};

const text = v => typeof v === 'string' && v.trim() && !/[\u0000-\u001f]/.test(v);
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(id)
  && !Object.hasOwn(Object.prototype,id);
const distinct = a => Array.isArray(a) && new Set(a).size === a.length;
const positive = n => Number.isSafeInteger(n) && n >= 1;
const fail = field => { throw Error('Invalid challenges.' + field); };
function fields(o, path, keys) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) fail(path);
  for (const k of Object.keys(o)) if (!keys.includes(k)) fail(path+'.'+k);
}

function validYaku(name) {
  if (!text(name) || /ドラ|幺/.test(name)) return false;
  return name === '役牌' || !!yakuClip({name});
}

function validateObjective(o, path, spec, depth = 0) {
  if (depth > 8 || typeof o?.type !== 'string' || !Object.hasOwn(objectiveFields,o.type)) fail(path+'.type');
  fields(o,path,['type','label',...objectiveFields[o.type]]);
  if ('label' in o && !text(o.label)) fail(path+'.label');
  if (o.type === 'all' || o.type === 'any') {
    if (!Array.isArray(o.conditions) || !o.conditions.length) fail(path+'.conditions');
    o.conditions.forEach((child,i)=>validateObjective(child,path+'.conditions.'+i,spec,depth+1));
  }
  if (o.type === 'rank' && (!positive(o.max) || o.max > (spec.sanma ? 3 : 4))) fail(path+'.max');
  if (o.type !== 'win') return;
  if ('method' in o && !['ron','tsumo'].includes(o.method)) fail(path+'.method');
  if ('from' in o && (o.method === 'tsumo' || !validId(o.from) || !spec.opponents?.includes(o.from))) fail(path+'.from');
  for (const key of ['open','riichi']) if (key in o && typeof o[key] !== 'boolean') fail(path+'.'+key);
  if (o.open && o.riichi) fail(path+'.riichi');
  for (const key of ['minPoints','minHan','maxTurn','count','minDora'])
    if (key in o && !positive(o[key])) fail(path+'.'+key);
  if ('minPoints' in o && o.minPoints % 100) fail(path+'.minPoints');
  if ('minLimit' in o && (typeof o.minLimit !== 'string' || !Object.hasOwn(limits,o.minLimit))) fail(path+'.minLimit');
  if ('doraTypes' in o && (!o.minDora || !distinct(o.doraTypes) || !o.doraTypes.length ||
      !o.doraTypes.every(name=>bonuses(spec.sanma).includes(name)))) fail(path+'.doraTypes');
  if ('yaku' in o && (!distinct(o.yaku) || !o.yaku.length || !o.yaku.every(validYaku) ||
      spec.sanma && o.yaku.includes('三色同順'))) fail(path+'.yaku');
}

export function unlocks(reward) {
  if (!reward || !('unlock' in reward)) return [];
  return Array.isArray(reward.unlock) ? reward.unlock : [reward.unlock];
}

// Resolve prerequisites at build time. An earlier campaign can reference a
// later stage in the file as long as the dependency graph is acyclic.
export function validateChallenges(stages,game,mode) {
  if (!Array.isArray(stages) || !stages.length) fail('stages');
  const byId = new Map();
  for (const [i,s] of stages.entries()) {
    const path = String(i);
    fields(s,path,['id','title','description','match','objectives','clearCondition','requires','reward','repeatReward']);
    if (!validId(s.id) || byId.has(s.id)) fail(path+'.id');
    byId.set(s.id,s);
    if (!text(s.title)) fail(path+'.title');
    if ('description' in s && !text(s.description)) fail(path+'.description');
    if ('requires' in s && !distinct(s.requires)) fail(path+'.requires');
    for (const key of ['reward','repeatReward']) if (key in s) {
      const reward = s[key];
      const at = path+'.'+key;
      fields(reward,at,key === 'reward' ? ['unlock','points'] : ['points']);
      if (!Object.keys(reward).length || 'points' in reward && !positive(reward.points)) fail(at);
      const ids = unlocks(reward);
      if ('unlock' in reward && (!ids.length || !distinct(ids) ||
          !ids.every(id=>game.players.some(p=>p.id===id)))) fail(at+'.unlock');
    }
    if ('clearCondition' in s && !['first','any','all'].includes(s.clearCondition)) fail(path+'.clearCondition');
    if (!Array.isArray(s.objectives) || !s.objectives.length || s.objectives.length > 5) fail(path+'.objectives');
    let plan;
    try { plan = validateAuthoredMatch(game,'match' in s ? s.match : {},mode); }
    catch (e) { fail(path+'.match ('+e.message+')'); }
    s.objectives.forEach((o,j)=>validateObjective(o,path+'.objectives.'+j,{...s.match,sanma:plan.rules.sanma}));
  }
  const done = new Set(), visiting = new Set();
  function visit(id) {
    if (done.has(id)) return;
    if (!byId.has(id) || visiting.has(id)) fail('requires.'+id);
    visiting.add(id);
    for (const prerequisite of byId.get(id).requires ?? []) visit(prerequisite);
    visiting.delete(id);
    done.add(id);
  }
  stages.forEach(s=>visit(s.id));
}

export function hasYaku(rows, name) {
  if (name === '役牌') return rows.some(y=>/^(役牌|場風|自風) /.test(y.name));
  if (name.startsWith('ダブ') && name.length === 3)
    return ['場風 ','自風 '].every(prefix=>rows.some(y=>y.name === prefix + name.at(-1)));
  return rows.some(y=>y.name === name || families[y.name] === name);
}

// The human's id stays 0 through changes of dealer. Test every condition
// against one and the same win, including the second winner in a double ron.
function matchesWin(o, h, w, result) {
  if (w.winner !== 0 || (o.method && o.method !== (w.loser === null ? 'tsumo' : 'ron'))) return false;
  if (o.from && result.lineup[w.loser] !== o.from) return false;
  if ('open' in o && h.open !== o.open || 'riichi' in o && Boolean(h.riichi) !== o.riichi) return false;
  if (w.turn > o.maxTurn || w.points < o.minPoints || w.han < o.minHan) return false;
  if (o.minLimit) {
    const tsumoLoss = result.rules?.sanma && w.loser === null;
    const factor = h.wind === '東' ? (tsumoLoss ? 1 : 1.5) : (tsumoLoss ? .75 : 1);
    if (w.points < limits[o.minLimit] * factor) return false;
  }
  if (o.yaku && !o.yaku.every(name=>hasYaku(w.yaku,name))) return false;
  if (o.minDora) {
    const types = o.doraTypes ?? bonuses(result.rules?.sanma);
    const n = w.yaku.reduce((n,y)=>types.includes(y.name) ? n + y.han : n,0);
    if (n < o.minDora) return false;
  }
  return true;
}

export function evaluateObjective(o,result) {
  switch(o.type) {
    case 'rank': return result.player.rank <= o.max;
    case 'noDealIn': return !result.partial && result.hands.length > 0 &&
      !result.hands.some(h=>h.wins.some(w=>w.loser === 0));
    case 'nagashi': return result.hands.some(h=>h.nagashi);
    case 'all': return o.conditions.every(child=>evaluateObjective(child,result));
    case 'any': return o.conditions.some(child=>evaluateObjective(child,result));
    case 'win': return result.hands.filter(h=>h.wins.some(w=>matchesWin(o,h,w,result))).length >= (o.count ?? 1);
    default: throw Error('Unknown challenge objective');
  }
}

export function evaluateChallenge(stage,result) {
  const stars = stage.objectives.map(o=>evaluateObjective(o,result));
  const clear = stage.clearCondition === 'all' ? stars.every(Boolean)
    : stage.clearCondition === 'any' ? stars.some(Boolean) : stars[0];
  return {clear,stars};
}

export function stageAvailable(stage,records) {
  return (stage.requires ?? []).every(id=>records[id]?.clear);
}

// A pending result is consumed once, in the same storage write as the stars,
// the character grant and the summary needed to restore the results screen.
export function challengeProgress(stages,{matches,progress,roster}) {
  const saved = progress.read();
  const stage = stages.find(s=>s.id===saved.pending);
  if ((matches.suspended || matches.result) && !stage) throw Error('Missing challenge stage');
  const result = matches.result;
  if (!result) return saved;
  const previous = saved.records?.[stage.id];
  const outcome = evaluateChallenge(stage,result);
  const first = outcome.clear && !previous?.clear;
  const reward = outcome.clear ? first ? stage.reward : stage.repeatReward : null;
  // A full balance must not block the result receipt or character grants.
  const balance = saved.points ?? 0;
  if (!Number.isSafeInteger(balance) || balance < 0) throw Error('Invalid challenge points');
  const earned = Math.min(reward?.points ?? 0, Number.MAX_SAFE_INTEGER - balance);
  const points = balance + earned;
  for (const id of unlocks(reward)) roster.unlock(id);
  const record = {
    attempts:(previous?.attempts ?? 0)+1,
    clear:outcome.clear || !!previous?.clear,
    stars:outcome.stars.map((earned,i)=>earned || !!previous?.stars[i]),
  };
  const next = {
    ...(points && {points}),
    records:{...saved.records,[stage.id]:record},
    recent:{id:stage.id,first,...(earned && {earned}),...outcome,rank:result.player.rank,score:result.player.score},
  };
  if (!progress.applyResult(result.matchId,next)) throw Error('Could not apply challenge result');
  return next;
}

// The table recap and stage preview share the same description.
const criterion = { first:'最初の目標でクリア', any:'いずれかの目標でクリア', all:'同じ対局ですべて達成するとクリア' };
export function clearLabel(stage) {
  return t(stage.objectives.length === 1 ? 'クリア条件' : criterion[stage.clearCondition ?? 'first']);
}

export function objectiveLabel(o,players = [],sanma = false,notation = locale==='ja' ? defaultNotation : {text:t,yaku:t}) {
  if (o.label) return authored(o.label);
  switch (o.type) {
    case 'rank': return o.max === 1 ? t('1位で終える') : t('{n}位以内に入る',{n:o.max});
    case 'noDealIn': return t('一度も放銃しない');
    case 'nagashi': return notation.text('流し満貫を成立させる');
    case 'all':
    case 'any': return o.conditions.map(child=>'（'+objectiveLabel(child,players,sanma,notation)+'）').join(' '+t(o.type==='any'?'または':'かつ')+' ');
  }
  const parts = (o.yaku ?? []).map(notation.yaku);
  if ('open' in o) parts.push(t(o.open ? '副露あり' : '門前'));
  if ('riichi' in o) parts.push(notation.text(o.riichi ? '立直あり' : '立直なし'));
  if (o.minLimit) parts.push(t('{limit}以上',{limit:t(o.minLimit)}));
  if (o.minPoints) parts.push(t('{n}点以上',{n:number(o.minPoints)}));
  if (o.minHan) parts.push(locale==='ja' ? o.minHan+notation.text('翻以上') : t('{n}翻以上',{n:o.minHan}));
  if (o.minDora) parts.push(t('{types} 計{n}以上',{types:(o.doraTypes ?? bonuses(sanma)).map(notation.yaku).join('＋'),n:o.minDora}));
  if (o.maxTurn) parts.push(t('{n}巡以内',{n:o.maxTurn}));
  const kind = o.method === 'tsumo' ? 'ツモ和了' : o.method === 'ron' || o.from ? 'ロン和了' : '和了';
  const goal = o.from ? t('{name}から{kind}',{name:players.find(p=>p.id===o.from)?.name ?? o.from,kind:notation.text(kind)})
    : notation.text(kind);
  return [...parts,o.count>1?t('{goal}を{n}回',{goal,n:o.count}):goal].join('・');
}
