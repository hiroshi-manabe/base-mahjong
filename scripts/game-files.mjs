import { compileParts } from './table-parts.mjs';
// The browser, match worker, and Node tests start from the same checked files.
// Never discover a game from a URL, checkpoint or untrusted backup.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateTransitions } from '../src/games/transition-options.js';
import { validateUI } from '../src/games/ui-options.js';
import { strikeNames } from '../src/games/strike-options.js';
import { validateResultFrames } from '../src/games/result-frames.js';
import { validateTable } from '../src/games/table-options.js';
import { handEffectTargets } from '../src/games/discard-hand-options.js';
import { validateThemeMaterial } from '../src/games/render-options.js';
import { playerAccess } from '../src/games/roster.js';
import { dialogueKinds, voicePath } from '../src/games/speech.js';
import { characterChoices, yakuNames, termNames } from '../src/games/notation.js';
import { nameKeyboards } from '../src/games/name-keyboard.js';
import { assertScreens, isImage } from '../src/games/screens.js';
import { yakuClip } from '../src/yaku-voice.js';
import { rulesForMatch } from '../src/engine/rules.js';
import { capabilities, cpuFor, formatsFor, policyIds, supportsPolicy } from '../src/games/formats.js';
import { LEVELS } from '../src/engine/scoring.js';
import { builtIns, validCPU } from '../src/engine/cpu-options.js';
import { validateChallenges } from '../src/games/challenges.js';
import { matchFormats, validateAuthoredMatch } from '../src/games/mode-session.js';

export const root = fileURLToPath(new URL('../', import.meta.url));
const safeId = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const safePath = /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*$/;
const plain = v => typeof v === 'string' && v.trim() && !/[<>"'&\u0000-\u001f]/.test(v);
const targets = {
  'screen.transition': 'augment',
  'win.yaku': 'augment',
  'win.yakuman.opening': 'augment', 'table.discard': 'observe', 'table.tools': 'augment',
  'table.stage': 'augment', 'table.phase': 'augment', 'table.renderer': 'augment', 'table.geometry': 'replace',
  ...Object.fromEntries(handEffectTargets.map(target => [target,'augment'])),
  'result.settlement': 'replace', 'result.win': 'replace', 'result.final': 'replace',
  'table.riichi': 'replace', 'table.waitPreview': 'replace', 'replay.panel': 'augment', 'stats.screen': 'replace', 'profile.chart': 'replace',
};
import { validateLanguages } from './languages.mjs';
const top = new Set(['languages','replay', 'switcher', 'id', 'title', 'formatVersion', 'formats', 'ui', 'label', 'design', 'mark', 'rosterTitle', 'screens','sounds','creditsTitle','credits','nameInput',
  'players', 'art', 'scoreArt', 'transitions', 'themes', 'finishes', 'dialogue', 'music', 'speech', 'table', 'extensions', 'modes', 'disclosure', 'rules', 'themeOptions', 'cpuPolicies', 'notation']);

const validId = id => typeof id === 'string' && safeId.test(id) && !Object.hasOwn(Object.prototype,id);
const validModule = (path, story = false) => typeof path === 'string' && path.startsWith('./') &&
  safePath.test(path.slice(2)) && (/\.m?js$/.test(path) || story && path.endsWith('.story'));
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const playerText = ['name','tableName','role','reading','description','style','story','greeting'];

export function validateGame(g, folder = g?.id) {
  const fail = key => { throw Error(`Game ${folder}: invalid ${key}`); };
  if (!object(g)) fail('game.json');
  function fields(value, key, names) {
    if (!object(value)) fail(key);
    for (const name of Object.keys(value)) if (!names.includes(name)) fail(key+'.'+name);
  }
  for (const key of Object.keys(g)) if (!top.has(key)) fail(key);
  for (const key of ['art','sounds','speech','rules','table','themeOptions','music','dialogue','finishes']) {
    if (key in g && !object(g[key])) fail(key);
  }
  if (g.formatVersion !== 1) fail('formatVersion');
  if (!validId(g.id) || g.id !== folder) fail('id');
  if (!plain(g.title)) fail('title');
  if ('switcher' in g && typeof g.switcher !== 'boolean') fail('switcher');
  if ('languages' in g) validateLanguages(g,fields,fail,validateGame);
  if ('notation' in g) {
    const dictionaries = { characters: characterChoices, yaku: yakuNames, terms: termNames };
    fields(g.notation, 'notation', Object.keys(dictionaries));
    for (const [group, overrides] of Object.entries(g.notation)) {
      fields(overrides, 'notation.' + group, Object.keys(dictionaries[group]));
      for (const [key, value] of Object.entries(overrides)) {
        if (group === 'characters' ? !characterChoices[key].includes(value) : !plain(value))
          fail('notation.' + group + '.' + key);
      }
    }
  }
  if ('replay' in g) {
    const r = g.replay;
    const flags = ['enabled','reveal','takeover','editor','exchange','wall','practiceWall'];
    fields(r,'replay',[...flags,'wallLayout','speeds','position','defaultView','limit','density','screen']);
    for (const flag of flags) if (flag in r && typeof r[flag] !== 'boolean') fail('replay.'+flag);
    if ('wallLayout' in r && !['panel','split'].includes(r.wallLayout)) fail('replay.wallLayout');
    if ('speeds' in r && (!Array.isArray(r.speeds) || !r.speeds.length || r.speeds.length > 8 ||
        new Set(r.speeds).size !== r.speeds.length || r.speeds.some(n=>!Number.isFinite(n) || n<.25 || n>8))) fail('replay.speeds');
    if ('limit' in r && (!Number.isInteger(r.limit) || r.limit<1 || r.limit>200)) fail('replay.limit');
    if ('density' in r && !['normal','compact'].includes(r.density)) fail('replay.density');
    if ('screen' in r && !['study','table'].includes(r.screen)) fail('replay.screen');
    if ('position' in r && !['top','bottom'].includes(r.position)) fail('replay.position');
    if ('defaultView' in r && !['seat','all'].includes(r.defaultView)) fail('replay.defaultView');
  }
  if ('nameInput' in g) {
    fields(g.nameInput,'nameInput',['mode','layout','kanji']);
    const { mode, layout, kanji } = g.nameInput;
    if (!['grid','native','hybrid'].includes(mode)) fail('nameInput.mode');
    if (layout !== undefined && (typeof layout !== 'string' || !Object.hasOwn(nameKeyboards,layout))) fail('nameInput.layout');
    if (kanji !== undefined && (typeof kanji !== 'string' || !/^\p{Script=Han}{0,50}$/u.test(kanji) ||
        new Set(kanji).size !== [...kanji].length)) fail('nameInput.kanji');
  }
  for (const k of ['label','rosterTitle','creditsTitle']) if (k in g && !plain(g[k])) fail(k);
  if ('credits' in g) {
    if (!Array.isArray(g.credits)) fail('credits');
    for (const [i,row] of g.credits.entries()) {
      const path = 'credits.'+i;
      fields(row,path,['label','text','url']);
      for (const key of ['label','text']) {
        if (typeof row[key] !== 'string' || !row[key].trim() || /[<>\u0000-\u001f]/.test(row[key])) fail(path+'.'+key);
      }
      if ('url' in row) {
        const url = row.url;
        if (typeof url !== 'string' || /[\s<>]/.test(url)) fail(path+'.url');
        if (url.startsWith('third_party/') && safePath.test(url)) continue;
        if (!url.startsWith('https://') || !URL.canParse(url) || new URL(url).username || new URL(url).password) fail(path+'.url');
      }
    }
  }
  if ('design' in g && !['classic','illustrated'].includes(g.design)) fail('design');
  if ('disclosure' in g && g.disclosure !== 'standard') fail('disclosure');
  if ('cpuPolicies' in g && !Array.isArray(g.cpuPolicies)) fail('cpuPolicies');
  if ('formats' in g) {
    fields(g.formats,'formats',['yonma','sanma']);
    if (!Object.keys(g.formats).length) fail('formats');
  }
  const enabled = formatsFor(g);
  function formatList(names, path, available) {
    if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length ||
        !names.every(name=>available.includes(name))) fail(path);
  }
  const flags = ['characterStyles','strengthSelection'];
  const policies = [];
  for (const [i,p] of (g.cpuPolicies ?? []).entries()) {
    const path = `cpuPolicies[${i}]`;
    fields(p,path,['id','module','fallback','formats',...flags]);
    if ('formats' in p) formatList(p.formats,path+'.formats',['yonma','sanma']);
    for (const flag of flags) if (flag in p && typeof p[flag] !== 'boolean') fail(path+'.'+flag);
    if (!validId(p.id) || policies.includes(p.id) || builtIns.includes(p.id)) fail(`cpuPolicies[${i}].id`);
    if (!validModule(p.module)) fail(`cpuPolicies[${i}].module`);
    if ('fallback' in p && !['default','tsumogiri'].includes(p.fallback)) fail(`cpuPolicies[${i}].fallback`);
    policies.push(p.id);
  }
  for (const [name,format] of Object.entries(g.formats ?? {})) {
    const sanma = name === 'sanma';
    const path = 'formats.'+name;
    fields(format,path,['cpu']);
    if (!('cpu' in format)) continue;
    fields(format.cpu,path+'.cpu',['engine','axes','strength',...flags]);
    const cpu = cpuFor(g,sanma);
    if (!supportsPolicy(g,cpu.engine,sanma)) fail(path+'.cpu.engine');
    const available = capabilities(g,cpu.engine);
    for (const flag of flags) if (typeof cpu[flag] !== 'boolean' || cpu[flag] && !available[flag])
      fail(path+'.cpu.'+flag);
    if ('strength' in format.cpu && (!available.strengthSelection || typeof cpu.strength !== 'string' ||
        !Object.hasOwn(LEVELS,cpu.strength))) fail(path+'.cpu.strength');
    if ('axes' in format.cpu && (!cpu.characterStyles || !Array.isArray(cpu.axes) ||
        !cpu.axes.length || cpu.axes.length > 8 || !cpu.axes.every(plain) ||
        new Set(cpu.axes).size !== cpu.axes.length || cpu.engine === 'default' && cpu.axes.length !== 5))
      fail(path+'.cpu.axes');
  }
  if ('mark' in g && (typeof g.mark !== 'string' || !safePath.test(g.mark.replace(/^\.\//,'')))) fail('mark');
  if (g.sounds) {
    fields(g.sounds,'sounds',strikeNames);
    for (const [id,path] of Object.entries(g.sounds))
      if (typeof path !== 'string' || !safePath.test(path.replace(/^\.\//,'')) || !/\.(mp3|wav)$/.test(path)) fail('sounds.'+id);
  }
  const minimum = enabled.includes('yonma') ? 3 : 2;
  if (!Array.isArray(g.players) || g.players.length < minimum) fail('players (not enough opponents)');
  const people = new Set();
  for (const [i,p] of g.players.entries()) {
    if (!p || !validId(p.id) || people.has(p.id)) fail(`players[${i}].id`);
    fields(p,`players[${i}]`,['id','stats','tactic','availability','cpu','profiles','avatarOnly',...playerText]);
    if ('avatarOnly' in p && typeof p.avatarOnly !== 'boolean') fail(`players[${i}].avatarOnly`);
    if (p.avatarOnly && (p.availability?.opponent === true ||
        ['cpu','style','tactic','stats','greeting','profiles'].some(key => key in p) ||
        g.dialogue?.lines?.[p.id] || g.dialogue?.familiar?.[p.id])) fail(`players[${i}].avatarOnly`);
    if ('cpu' in p && !validCPU(p.cpu,policyIds(g))) fail(`players[${i}].cpu`);
    if ('profiles' in p) fields(p.profiles,`players[${i}].profiles`,enabled);
    for (const [name,profile] of Object.entries(p.profiles ?? {})) {
      const path = `players[${i}].profiles.${name}`;
      fields(profile,path,['style','description','stats','tactic','cpu']);
      const sanma = name === 'sanma';
      const cpu = cpuFor(g,sanma);
      if ('cpu' in profile && !validCPU(profile.cpu,policyIds(g,sanma),sanma)) fail(path+'.cpu');
      const engine = profile.cpu?.engine ?? (sanma ? undefined : p.cpu?.engine) ?? cpu.engine;
      const available = capabilities(g,engine);
      if (profile.cpu?.strength && !available.strengthSelection) fail(path+'.cpu.strength');
      if ((!cpu.characterStyles || !available.characterStyles) && Object.keys(profile).some(key=>key!=='cpu')) fail(path);
      for (const k of ['style','description']) if (k in profile && !plain(profile[k])) fail(path+'.'+k);
      if ('stats' in profile && (!Array.isArray(profile.stats) || profile.stats.length !== cpu.axes.length ||
          !profile.stats.every(n => Number.isInteger(n) && n >= 1 && n <= 5))) fail(path+'.stats');
      if ('tactic' in profile && !['dora','pairs','honors','wait','flush'].includes(profile.tactic)) fail(path+'.tactic');
    }
    if ('availability' in p) {
      const key = `players[${i}].availability`;
      const a = p.availability;
      fields(a,key,['visibility','playable','opponent','hint']);
      if ('visibility' in a && !['visible','silhouette','hidden'].includes(a.visibility)) fail(key+'.visibility');
      if ('hint' in a && !plain(a.hint)) fail(key+'.hint');
      for (const role of ['playable','opponent']) if (role in a && typeof a[role] !== 'boolean') fail(key+'.'+role);
    }
    people.add(p.id);
    if (!plain(p.name)) fail(`players[${i}].name`);
    for (const key of playerText) if (key in p && !(key === 'description' && p[key] === '') && !plain(p[key])) fail(`players[${i}].${key}`);
    if ('stats' in p && (!Array.isArray(p.stats) || p.stats.length !== 5 ||
      !p.stats.every(v => Number.isInteger(v) && v >= 1 && v <= 5))) fail(`players[${i}].stats`);
    if ('tactic' in p && !['dora','pairs','honors','wait','flush'].includes(p.tactic)) fail(`players[${i}].tactic`);
  }
  const initial = g.players.map(p=>playerAccess(p));
  const opponents = initial.filter(p=>p.opponent).length;
  if (opponents < minimum || !initial.some(p=>p.playable))
    fail('players (availability must allow an avatar and enough distinct opponents)');
  if (g.speech) {
    const {voices,ids,recording} = g.speech;
    fields(g.speech,'speech',['voices','ids','recording']);
    if (!plain(voices) || !voices.includes('{id}')) fail('speech.voices');
    if (ids !== undefined) {
      fields(ids,'speech.ids',[...people]);
      for (const [id,alias] of Object.entries(ids)) if (!validId(alias)) fail('speech.ids.'+id);
    }
    if (recording !== undefined && !object(recording?.cues)) fail('speech.recording');
  }
  if (g.art) {
    fields(g.art,'art',['numbered','numberedVariants','portraits','standing','result','ids']);
    const { numbered, numberedVariants } = g.art;
    function numberedPoses(poses, key, defaults) {
      if (!object(poses)) fail(key);
      for (const [pose,scene] of Object.entries(poses)) {
        if (defaults && !Object.hasOwn(defaults,pose)) fail(key+'.'+pose);
        if (!Array.isArray(scene) || scene.length !== 7 || typeof scene[0] !== 'string' ||
            !scene[0].startsWith('./') || !safePath.test(scene[0].slice(2)) || !/\.webp$/i.test(scene[0]) ||
            !scene.slice(1).every(Number.isFinite) || scene[1] <= 0 || scene[2] <= 0 || scene[5] <= 0)
          fail(key+'.'+pose);
      }
    }
    if ('numbered' in g.art) {
      if (g.art.portraits) fail('art.numbered');
      numberedPoses(numbered,'art.numbered');
    }
    if ('numberedVariants' in g.art) {
      if (!numbered || !object(numberedVariants)) fail('art.numberedVariants');
      const assigned = new Set();
      for (const [id,variant] of Object.entries(numberedVariants)) {
        const key = 'art.numberedVariants.'+id;
        if (!validId(id)) fail(key);
        fields(variant,key,['players','poses','silhouette']);
        if ('silhouette' in variant && variant.silhouette !== 'slim') fail(key+'.silhouette');
        if (!Array.isArray(variant.players) || !variant.players.length) fail(key+'.players');
        for (const [i,player] of variant.players.entries()) {
          if (!people.has(player) || assigned.has(player)) fail(key+'.players['+i+']');
          assigned.add(player);
        }
        numberedPoses(variant.poses,key+'.poses',numbered);
        if (!Object.keys(variant.poses).length) fail(key+'.poses');
      }
    }
    for (const [id,alias] of Object.entries(g.art.ids || {}))
      if (!people.has(id) || !validId(alias)) fail('art.ids.'+id);
    for (const key of ['portraits','standing','result'])
      if (key in g.art && !plain(g.art[key])) fail('art.'+key);
  }
  if (g.table) validateTable(g.table, fields, fail, people);
  if ('transitions' in g) validateTransitions(g.transitions, fields, fail);
  if ('scoreArt' in g) {
    const types = ['ドラ','赤ドラ','裏ドラ'];
    fields(g.scoreArt,'scoreArt',['yaku','limits','dora','layout','frames']);
    if ('frames' in g.scoreArt) validateResultFrames(g.scoreArt.frames, fail);
    if ('layout' in g.scoreArt && !['classic','panel','header'].includes(g.scoreArt.layout)) fail('scoreArt.layout');
    function labels(map, key, accepts) {
      if (!object(map)) fail(key);
      for (const [name,path] of Object.entries(map))
        if (!accepts(name) || !isImage(path) || !path.startsWith('./') || !safePath.test(path.slice(2)))
          fail(key+'.'+name);
    }
    if ('yaku' in g.scoreArt) labels(g.scoreArt.yaku,'scoreArt.yaku', name =>
      types.includes(name) || (!/ドラ |幺/.test(name) && yakuClip({ name })));
    if ('limits' in g.scoreArt) labels(g.scoreArt.limits,'scoreArt.limits', name =>
      /^(和了|満貫|跳満|倍満|三倍満|数え役満|([二三四五六七八九]倍)?役満)$/.test(name));
    if ('dora' in g.scoreArt) {
      fields(g.scoreArt.dora,'scoreArt.dora',types);
      for (const [name,counts] of Object.entries(g.scoreArt.dora))
        labels(counts,'scoreArt.dora.'+name, count => /^[1-9]\d?$/.test(count) && Number(count) <= (name === '赤ドラ' ? 3 : 20));
    }
  }
  if ('ui' in g) validateUI(g.ui, fields, fail);
  if ('modes' in g && !Array.isArray(g.modes)) fail('modes');
  const modeIds = new Set();
  for (const [i,m] of (g.modes || []).entries()) {
    const path = `modes[${i}]`;
    fields(m,path,['id','label','apiVersion','module','entries','links','challenges','matches','formats','allowAbandon','titleStatus','chapterStyle','backgrounds']);
    if ('formats' in m) formatList(m.formats,path+'.formats',enabled);
    if (!validId(m.id) || modeIds.has(m.id)) fail(path+'.id');
    modeIds.add(m.id);
    if (!plain(m.label)) fail(path+'.label');
    if (m.apiVersion !== 1) fail(path+'.apiVersion');
    if ('challenges' in m) {
      if ('module' in m) fail(path+'.module');
      try { validateChallenges(m.challenges,g,m); }
      catch (error) { fail(path+'.challenges ('+error.message+')'); }
    } else if (!validModule(m.module,true)) fail(path+'.module');
    if ('chapterStyle' in m) {
      const style = m.chapterStyle, at = path+'.chapterStyle';
      if (!m.module?.endsWith('.story')) fail(at);
      fields(style,at,['tone','headingPanel','circle']);
      if ('tone' in style && !['light','dark'].includes(style.tone)) fail(at+'.tone');
      for (const key of ['headingPanel','circle'])
        if (key in style && typeof style[key] !== 'boolean') fail(at+'.'+key);
    }
    if ('backgrounds' in m) {
      const at = path+'.backgrounds';
      if (!m.module?.endsWith('.story') || !object(m.backgrounds)) fail(at);
      for (const [key,file] of Object.entries(m.backgrounds))
        if (!validId(key) || !isImage(file)) fail(at+'.'+key);
    }
    if ('matches' in m) {
      if (!m.module?.endsWith('.story') || !object(m.matches)) fail(path+'.matches');
      for (const [name,spec] of Object.entries(m.matches)) {
        const at = path+'.matches.'+name;
        if (!validId(name) || matchFormats.includes(name)) fail(at);
        try { validateAuthoredMatch(g,spec,m); }
        catch (error) { fail(at+' ('+error.message+')'); }
      }
    }
    if (!Array.isArray(m.entries) || !m.entries.length || !m.entries.every(validId) ||
        new Set(m.entries).size !== m.entries.length) fail(path+'.entries');
    if ('allowAbandon' in m && (typeof m.allowAbandon !== 'boolean' || m.challenges || m.module.endsWith('.story')))
      fail(path+'.allowAbandon');
    if ('titleStatus' in m) {
      const status = m.titleStatus;
      const key = path+'.titleStatus';
      fields(status,key,['entry','key','states']);
      if (!m.entries.includes(status.entry) || typeof status.key !== 'string' ||
          !/^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(status.key) || Object.hasOwn(Object.prototype,status.key) ||
          !Array.isArray(status.states) || !status.states.length) fail(key);
      const seen = new Set();
      for (const row of status.states) {
        fields(row,key,['value','label','image','entry']);
        if (!(plain(row.value) || Number.isSafeInteger(row.value) || typeof row.value === 'boolean') ||
            seen.has(row.value) || !plain(row.label) || row.label.length > 32 ||
            ('image' in row && !isImage(row.image)) || ('entry' in row && !m.entries.includes(row.entry))) fail(key);
        seen.add(row.value);
      }
    }
    if ('links' in m && !Array.isArray(m.links)) fail(path+'.links');
    const seen = new Set();
    for (const [index,link] of (m.links || []).entries()) {
      const at = path+`.links[${index}]`;
      fields(link,at,['screen','entry','label']);
      if (!['title','book','final'].includes(link.screen)) fail(at+'.screen');
      if (!m.entries.includes(link.entry)) fail(at+'.entry');
      if ('label' in link && !plain(link.label)) fail(at+'.label');
      const key = link.screen+':'+link.entry;
      if (seen.has(key)) fail(at);
      seen.add(key);
    }
  }
  assertScreens(g);
  if (g.rules) {
    const checked = rulesForMatch(g.rules);
    const defaults = rulesForMatch();
    for (const [k,v] of Object.entries(g.rules))
      if (!Object.hasOwn(defaults,k) || typeof defaults[k] !== typeof v || checked[k] !== v ||
          k === 'length' && !['single','east','south'].includes(v)) fail('rules.'+k);
  }
  const used = new Set();
  if ('extensions' in g && !Array.isArray(g.extensions)) fail('extensions');
  for (const [i,e] of (g.extensions || []).entries()) {
    fields(e,`extensions[${i}]`,['id','apiVersion','target','mode','module']);
    if (!validId(e.id) || used.has(e.id)) fail(`extensions[${i}].id`);
    const mode = typeof e.target === 'string' && Object.hasOwn(targets,e.target) ? targets[e.target] : undefined;
    if (e.apiVersion !== 1 || !mode || mode !== e.mode)
      fail(`extensions[${i}] target, mode or apiVersion`);
    if (e.target === 'table.geometry' && g.table?.rendering?.mode !== 'physical') fail('table.geometry requires table.rendering.mode: physical');
    if (e.target === 'table.renderer' && g.table?.rendering?.mode !== 'physical') fail('table.renderer requires table.rendering.mode: physical');
    if (e.target === 'table.renderer' || handEffectTargets.includes(e.target)) {
      if (used.has(e.target)) fail('duplicate '+e.target);
      used.add(e.target);
    }
    if (e.mode === 'replace' && used.has(e.target)) fail(`duplicate replacement ${e.target}`);
    if (e.mode === 'replace') used.add(e.target);
    if (!validModule(e.module)) fail(`extensions[${i}].module`);
    used.add(e.id);
  }
  if ('themes' in g || g.finishes) {
    if (!Array.isArray(g.themes) || !g.themes.length) fail('themes');
    const keys = new Set();
    for (const row of g.themes) {
      if (!Array.isArray(row) || row.length < 4 || row.length > 5 ||
          row.length === 5 && (!plain(row[4]) || !/\.(svg|webp|png|jpe?g|avif)$/i.test(row[4]))) fail('themes');
      const [id,label,back,cloth] = row;
      if (keys.has(id) || !validId(id) || !plain(label) || !Object.hasOwn(g.finishes || {},back)
        || !plain(cloth) || /[;{}]|url\s*\(/i.test(cloth)) fail('themes.'+id);
      keys.add(id);
    }
    for (const [key,row] of Object.entries(g.finishes))
      if (!validId(key) || !Array.isArray(row) || !plain(row[0]) || !/^#[0-9a-f]{6}$/i.test(row[1])) fail('finishes.'+key);
  }
  for (const [key, options] of Object.entries(g.themeOptions || {})) {
    fields(options,'themeOptions.'+key,['standing','music','accent','material']);
    if ('material' in options) validateThemeMaterial(options.material,'themeOptions.'+key+'.material',fields,fail);
    if (!g.themes?.some(theme=>theme[0]===key) ||
        (options.music && !Object.hasOwn(g.music?.tracks || {},options.music)) ||
        (options.accent && !/^#[0-9a-f]{6}$/i.test(options.accent))) fail('themeOptions.'+key);
  }
  if (g.music) {
    fields(g.music,'music',['tracks','defaultTrack','title','suite','loops','clips','pickups','credits']);
    const {tracks, defaultTrack} = g.music;
    if (!object(tracks) || !validId(defaultTrack) || !Object.hasOwn(tracks,defaultTrack)) fail('music.defaultTrack');
    const scenes = {loops:['title','lastHand','riichi','selfRiichi','otherRiichi','chase'],clips:['win','lose','limit','first','end','draw']};
    for (const [type,names] of Object.entries(scenes)) {
      if (!(type in g.music)) continue;
      fields(g.music[type],'music.'+type,names);
      for (const [name,cue] of Object.entries(g.music[type])) {
        const key = 'music.'+type+'.'+name;
        const pack = name === 'title' ? 'title' : 'suite';
        if (!plain(g.music[pack]?.file) || !Array.isArray(cue) || cue.length !== 4) fail(key);
        const [start,length,gain,label] = cue;
        if (!Number.isFinite(start) || start < 0 || !Number.isFinite(gain) || gain < 0 || gain > 1 ||
            !plain(label) || (!(name === 'title' && length === null) && !(Number.isFinite(length) && length > 0)))
          fail(key);
      }
    }
    if (g.music.pickups) {
      fields(g.music.pickups,'music.pickups',Object.keys(g.music.loops || {}));
      for (const [key,pickup] of Object.entries(g.music.pickups))
        if (!Number.isFinite(pickup) || pickup < 0) fail('music.pickups.'+key);
    }
    for (const [id,track] of Object.entries(tracks))
      if (!validId(id) || ['table','off','silent','result',...scenes.loops,...scenes.clips].includes(id) || !plain(track?.file) || !plain(track.label)
        || !Number.isFinite(track.gain) || track.gain < 0 || track.gain > 1) fail('music.tracks.'+id);
    if ('credits' in g.music && !Array.isArray(g.music.credits)) fail('music.credits');
    for (const [i,credit] of (g.music.credits || []).entries()) {
      const path = 'music.credits.'+i;
      fields(credit,path,['category','title','artist','url','license','licenseUrl','note']);
      for (const field of ['category','title','artist','license']) if (!plain(credit[field])) fail(path+'.'+field);
      for (const [key,text] of Object.entries(credit)) {
        if (key === 'url' || key === 'licenseUrl') {
          if (typeof text !== 'string' || !URL.canParse(text) || new URL(text).protocol !== 'https:') fail(path+'.'+key);
        } else if (!plain(text)) fail(path+'.'+key);
      }
    }
  }
  if (g.dialogue) fields(g.dialogue,'dialogue',['lines','familiar']);
  for (const [id,script] of Object.entries(g.dialogue?.lines || {})) {
    if (!people.has(id)) fail('dialogue.lines.'+id);
    fields(script,'dialogue.lines.'+id,dialogueKinds);
    for (const [event,lines] of Object.entries(script)) if (!Array.isArray(lines) || !lines.length || !lines.every(plain))
      fail(`dialogue.lines.${id}.${event}`);
  }
  for (const [id,greetings] of Object.entries(g.dialogue?.familiar || {})) {
    if (!people.has(id) || !object(greetings)) fail('dialogue.familiar.'+id);
    for (const [other,line] of Object.entries(greetings))
      if (!people.has(other) || !plain(line)) fail('dialogue.familiar.'+id+'.'+other);
  }
}

function definition(file, assets, includePublic) {
  const dir = dirname(file);
  const id = basename(dir);
  const read = path => JSON.parse(readFileSync(path, 'utf8'));
  const g = read(file);
  function local(path) {
    if (!path.startsWith('./') || !safePath.test(path.slice(2))) throw Error(`${id}: invalid local path ${path}`);
    return join(dir,path);
  }
  for (const key of ['players','screens','ui','dialogue','credits','music','art','scoreArt','transitions','themes','finishes','modes']) {
    if (typeof g[key] === 'string') g[key] = read(local(g[key]));
  }
  for (const key of ['sprites','icons']) {
    if (typeof g.ui?.[key] === 'string') g.ui[key] = read(local(g.ui[key]));
  }
  if (typeof g.speech?.recording === 'string') g.speech.recording = read(local(g.speech.recording));
  if (Array.isArray(g.modes)) for (const mode of g.modes) {
    if (typeof mode?.challenges === 'string') mode.challenges = read(local(mode.challenges));
  }
  for (const entry of Object.values(g.languages?.supported ?? {})) {
    for (const key of ['content','pack','artworkSet','speech'])
      if (typeof entry?.[key] === 'string') entry[key] = read(local(entry[key]));
    if (typeof entry?.speech?.recording === 'string') entry.speech.recording = read(local(entry.speech.recording));
  }
  validateGame(g,id);
  function asset(value, audio = false) {
    const rel = value.startsWith('./');
    const name = rel ? 'games/'+id+'/'+value.slice(2) : value;
    if (!safePath.test(name)) throw Error(`${id}: invalid asset ${value}`);
    const out = (audio ? 'audio/' : '') + name;
    const path = rel ? local(value) : join(root,'public',out);
    if (!existsSync(path) || !statSync(path).isFile()) throw Error(`${id}: missing asset ${value}`);
    if (rel || includePublic) assets.set(out, path);
    return name;
  }
  function images(data) {
    if (typeof data === 'string' && /\.(?:svg|webp|png|jpe?g|avif)$/i.test(data)) return asset(data);
    if (data && typeof data === 'object') for (const key of Object.keys(data)) data[key] = images(data[key]);
    return data;
  }
  for (const mode of g.modes ?? []) {
    images(mode.backgrounds);
    for (const status of mode.titleStatus?.states ?? [])
      if (status.image) status.image = asset(status.image);
  }
  g.mark = asset((g.mark || 'base').replace(/\.svg$/,'')+'.svg').slice(0,-4);
  for (const [key,path] of Object.entries(g.sounds || {})) g.sounds[key] = asset(path,true);
  const variants = Object.values(g.languages?.supported ?? {});
  const artwork = variants.map(v=>v.artworkSet).filter(Boolean);
  for (const {screens,scoreArt,actionImages,announcementImages} of artwork) {
    images(screens); images(scoreArt); images(actionImages); images(announcementImages);
  }
  for (const ui of [g.ui,...artwork.map(v=>v.ui)].filter(Boolean)) {
    const { buttons, labels, sprites, fonts } = ui;
    images(ui.icons);
    if (sprites) sprites.image = asset(sprites.image);
    for (const group of [labels,buttons])
      for (const [key,file] of Object.entries(group ?? {})) group[key] = asset(file);
    for (const [role, file] of Object.entries(fonts ?? {}))
      if (file.startsWith('./')) fonts[role] = asset(file);
  }
  images(g.screens);
  images(g.scoreArt);
  images(g.transitions);
  images(g.table?.actionImages);
  images(g.table?.announcementImages);
  images(g.table?.effects);
  images(g.themes);
  images(g.table?.skin?.images);
  if (g.table?.parts) {
    const css = readFileSync(local(g.table.parts),'utf8');
    try {
      g.table.compiledParts = compileParts(css, asset);
    } catch (error) {
      throw Error(id+' '+g.table.parts+': '+error.message, { cause:error });
    }
  }
  images(g.table?.rendering?.material);
  if (g.art?.result) g.art.result = asset(g.art.result);
  if (g.art?.numbered) {
    // Embed each pose once in the game module, shared by its whole player group.
    const variants = Object.values(g.art.numberedVariants ?? {});
    for (const poses of [g.art.numbered,...variants.map(v=>v.poses)]) {
      for (const scene of Object.values(poses))
        scene[0] = 'data:image/webp;base64,'+readFileSync(local(scene[0])).toString('base64');
    }
  }
  for (const {id:person} of g.players) {
    for (const field of ['portraits','standing']) {
      const path = g.art?.[field];
      if (!path) continue;
      const poses = field === 'portraits' ? ['face','happy','sad','rest','riichi','call','win','yakuman'] : ['standing'];
      for (const pose of poses) asset(path.replace('{id}',g.art.ids?.[person] || person).replace('{pose}',pose));
    }
    for (const speech of [g.speech,...variants.map(v=>v.speech)].filter(Boolean)) {
      const path = voicePath(speech,person);
      asset(path+'.mp3',true);
      if (speech.recording?.cues?.[person]) asset(path+'-dialogue.mp3',true);
    }
  }
  for (const field of ['portraits','standing']) if (g.art?.[field]?.startsWith('./'))
    g.art[field]='games/'+id+'/'+g.art[field].slice(2);
  for (const option of Object.values(g.themeOptions || {})) {
    images(option.material);
    if (option.standing) {
      for (const {id:person} of g.players) asset(option.standing.replace('{id}',g.art?.ids?.[person] || person));
      if (option.standing.startsWith('./')) option.standing = 'games/'+id+'/'+option.standing.slice(2);
    }
  }
  for (const speech of [g.speech,...variants.map(v=>v.speech)])
    if (speech?.voices?.startsWith('./')) speech.voices='games/'+id+'/'+speech.voices.slice(2);
  if (g.music) {
    for (const entry of [g.music.title,g.music.suite,...Object.values(g.music.tracks).flatMap(t=>[t,t.preview])].filter(Boolean)) {
      const file = entry.file = asset(entry.file,true);
      const bytes = statSync(assets.get('audio/'+file) || join(root,'public/audio',file)).size;
      if (entry.bytes != null && entry.bytes !== bytes) throw Error(`${id}: unexpected size for ${file}`);
      entry.bytes = bytes;
    }
  }
  for (const e of [...(g.extensions ?? []), ...(g.modes ?? []), ...(g.cpuPolicies ?? [])]) {
    if (e.challenges) continue;
    const path = local(e.module);
    if (!existsSync(path) || !statSync(path).isFile()) throw Error(`${id}: missing module ${e.module}`);
  }
  if (!g.formats) g.players = g.players.map(p=>p.avatarOnly ? p : {stats:[3,3,3,3,3],style:'標準',description:'',...p});
  return { label:g.title, rosterTitle:'雀士一覧', design:'classic', screens:{},table:{}, ...g,
    prefix:id==='base'?'tsukikage.v1.':`base-mahjong.${id}.v1.` };
}

export function readGames(testGames = false) {
  return readDefinitions(testGames ? ['src/games','tests/games'] : ['src/games']);
}

// Filtering after discovery would also emit assets from private test games.
export function readGallery(ids) {
  if (!Array.isArray(ids) || !ids.length) throw Error('Empty gallery');
  return readDefinitions(['tests/games'], { ids, demo:true, includePublic:true });
}

// Restrict discovery before parsing definitions or importing any author modules.
// For a curated release Vite does not copy public/ wholesale. Include exactly
// the public assets requested by these games in addition to their local files.
export function readPublishedGames(ids) {
  if (!Array.isArray(ids) || !ids.length) throw Error('Empty deployment games');
  return readDefinitions(['src/games'], { ids, includePublic:true });
}

export function readDefinitions(dirs, { ids, demo, includePublic } = {}) {
  const games = {}, files = {}, assets = new Map();
  for (const dir of dirs) {
    for (const folder of ids ?? readdirSync(join(root,dir))) {
      if (ids && !validId(folder)) throw Error((demo ? 'Invalid demo id ' : 'Invalid game id ')+folder);
      const file = resolve(root,dir,folder,'game.json');
      if (!existsSync(file)) {
        if (ids) throw Error('Unknown game '+folder);
        continue;
      }
      if (Object.hasOwn(games,folder)) throw Error('Duplicate game '+folder);
      games[folder] = definition(file,assets,includePublic);
      if (demo) games[folder].prefix = 'base-mahjong.demo.'+folder+'.v1.';
      files[folder] = file;
    }
  }
  return {games,files,assets};
}
