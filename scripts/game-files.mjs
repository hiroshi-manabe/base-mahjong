// The browser, match worker, and Node tests start from the same checked files.
// Never discover a game from a URL, checkpoint or untrusted backup.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateTransitions } from '../src/games/transition-options.js';
import { validateUI } from '../src/games/ui-options.js';
import { strikeNames } from '../src/games/strike-options.js';
import { validateTable } from '../src/games/table-options.js';
import { validateThemeMaterial } from '../src/games/render-options.js';
import { playerAccess } from '../src/games/roster.js';
import { nameKeyboards } from '../src/games/name-keyboard.js';
import { assertScreens, isImage } from '../src/games/screens.js';
import { yakuClip } from '../src/yaku-voice.js';
import { rulesForMatch } from '../src/engine/rules.js';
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
  'table.stage': 'augment', 'table.phase': 'augment', 'table.renderer': 'augment',
  'result.settlement': 'replace', 'result.win': 'replace', 'result.final': 'replace',
  'table.riichi': 'replace', 'stats.screen': 'replace',
};
const top = new Set(['id', 'title', 'formatVersion', 'ui', 'label', 'design', 'mark', 'rosterTitle', 'screens','sounds','creditsTitle','nameInput',
  'players', 'art', 'scoreArt', 'transitions', 'themes', 'finishes', 'dialogue', 'music', 'speech', 'table', 'extensions', 'modes', 'disclosure', 'rules', 'themeOptions', 'cpuPolicies']);

const validId = id => typeof id === 'string' && safeId.test(id) && !Object.hasOwn(Object.prototype,id);
const validModule = (path, story = false) => typeof path === 'string' && path.startsWith('./') &&
  safePath.test(path.slice(2)) && (/\.m?js$/.test(path) || story && path.endsWith('.story'));
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const playerText = ['name','role','reading','description','style','story','greeting'];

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
  if ('nameInput' in g) {
    fields(g.nameInput,'nameInput',['mode','layout','kanji']);
    const { mode, layout, kanji } = g.nameInput;
    if (!['grid','native','hybrid'].includes(mode)) fail('nameInput.mode');
    if (layout !== undefined && (typeof layout !== 'string' || !Object.hasOwn(nameKeyboards,layout))) fail('nameInput.layout');
    if (kanji !== undefined && (typeof kanji !== 'string' || !/^\p{Script=Han}{0,50}$/u.test(kanji) ||
        new Set(kanji).size !== [...kanji].length)) fail('nameInput.kanji');
  }
  for (const k of ['label','rosterTitle','creditsTitle']) if (k in g && !plain(g[k])) fail(k);
  if ('design' in g && !['classic','illustrated'].includes(g.design)) fail('design');
  if ('disclosure' in g && g.disclosure !== 'standard') fail('disclosure');
  if ('cpuPolicies' in g && !Array.isArray(g.cpuPolicies)) fail('cpuPolicies');
  const policies = [];
  for (const [i,p] of (g.cpuPolicies ?? []).entries()) {
    fields(p,`cpuPolicies[${i}]`,['id','module','fallback']);
    if (!validId(p.id) || policies.includes(p.id) || builtIns.includes(p.id)) fail(`cpuPolicies[${i}].id`);
    if (!validModule(p.module)) fail(`cpuPolicies[${i}].module`);
    if ('fallback' in p && !['default','tsumogiri'].includes(p.fallback)) fail(`cpuPolicies[${i}].fallback`);
    policies.push(p.id);
  }
  if ('mark' in g && (typeof g.mark !== 'string' || !safePath.test(g.mark.replace(/^\.\//,'')))) fail('mark');
  if (g.sounds) {
    fields(g.sounds,'sounds',strikeNames);
    for (const [id,path] of Object.entries(g.sounds))
      if (typeof path !== 'string' || !safePath.test(path.replace(/^\.\//,'')) || !/\.(mp3|wav)$/.test(path)) fail('sounds.'+id);
  }
  if (g.speech) {
    const {seats,voices,recording} = g.speech;
    fields(g.speech,'speech',['seats','voices','recording']);
    if (seats === true ? voices !== undefined || recording !== undefined
      : seats !== undefined || !plain(voices) || !voices.includes('{id}')) fail('speech');
    if (recording !== undefined && !object(recording?.cues)) fail('speech.recording');
  }
  if (!Array.isArray(g.players) || g.players.length < 3) fail('players (three distinct opponents required)');
  const people = new Set();
  for (const [i,p] of g.players.entries()) {
    if (!p || !validId(p.id) || people.has(p.id)) fail(`players[${i}].id`);
    fields(p,`players[${i}]`,['id','stats','tactic','availability','cpu','avatarOnly',...playerText]);
    if ('avatarOnly' in p && typeof p.avatarOnly !== 'boolean') fail(`players[${i}].avatarOnly`);
    if (p.avatarOnly && (p.availability?.opponent === true ||
        ['cpu','style','tactic','stats','greeting'].some(key => key in p) ||
        g.dialogue?.lines?.[p.id] || g.dialogue?.familiar?.[p.id])) fail(`players[${i}].avatarOnly`);
    if ('cpu' in p && !validCPU(p.cpu,policies)) fail(`players[${i}].cpu`);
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
  if (opponents < 3 || !initial.some(p=>p.playable))
    fail('players (availability must allow an avatar and three distinct opponents)');
  if (g.art) {
    fields(g.art,'art',['numbered','portraits','standing','result','ids']);
    if (g.art.numbered && g.art.portraits) fail('art.numbered');
    for (const [id,alias] of Object.entries(g.art.ids || {}))
      if (!people.has(id) || !validId(alias)) fail('art.ids.'+id);
    for (const key of ['portraits','standing','result'])
      if (key in g.art && !plain(g.art[key])) fail('art.'+key);
  }
  if (g.table) validateTable(g.table, fields, fail);
  if ('transitions' in g) validateTransitions(g.transitions, fields, fail);
  if ('scoreArt' in g) {
    const types = ['ドラ','赤ドラ','裏ドラ'];
    fields(g.scoreArt,'scoreArt',['yaku','limits','dora','layout']);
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
    fields(m,path,['id','label','apiVersion','module','entries','links','challenges','matches']);
    if (!validId(m.id) || modeIds.has(m.id)) fail(path+'.id');
    modeIds.add(m.id);
    if (!plain(m.label)) fail(path+'.label');
    if (m.apiVersion !== 1) fail(path+'.apiVersion');
    if ('challenges' in m) {
      if ('module' in m) fail(path+'.module');
      try { validateChallenges(m.challenges,g); }
      catch (error) { fail(path+'.challenges ('+error.message+')'); }
    } else if (!validModule(m.module,true)) fail(path+'.module');
    if ('matches' in m) {
      if (!m.module?.endsWith('.story') || !object(m.matches)) fail(path+'.matches');
      for (const [name,spec] of Object.entries(m.matches)) {
        const at = path+'.matches.'+name;
        if (!validId(name) || matchFormats.includes(name)) fail(at);
        try { validateAuthoredMatch(g,spec); }
        catch (error) { fail(at+' ('+error.message+')'); }
      }
    }
    if (!Array.isArray(m.entries) || !m.entries.length || !m.entries.every(validId) ||
        new Set(m.entries).size !== m.entries.length) fail(path+'.entries');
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
    const mode = Object.hasOwn(targets,e.target) ? targets[e.target] : undefined;
    if (e.apiVersion !== 1 || !mode || mode !== e.mode)
      fail(`extensions[${i}] target, mode or apiVersion`);
    if (e.target === 'table.renderer') {
      if (g.table?.rendering?.mode !== 'physical') fail('table.renderer requires table.rendering.mode: physical');
      if (used.has(e.target)) fail('duplicate table.renderer');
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
    fields(script,'dialogue.lines.'+id,['idle','dora','riichi','win','yakuman','call','stall','repeat']);
    for (const [event,lines] of Object.entries(script)) if (!Array.isArray(lines) || !lines.length || !lines.every(plain))
      fail(`dialogue.lines.${id}.${event}`);
  }
  for (const [id,greetings] of Object.entries(g.dialogue?.familiar || {})) {
    if (!people.has(id) || !object(greetings)) fail('dialogue.familiar.'+id);
    for (const [other,line] of Object.entries(greetings))
      if (!people.has(other) || !plain(line)) fail('dialogue.familiar.'+id+'.'+other);
  }
}

function definition(file, assets) {
  const dir = dirname(file);
  const id = basename(dir);
  const read = path => JSON.parse(readFileSync(path, 'utf8'));
  const g = read(file);
  function local(path) {
    if (!path.startsWith('./') || !safePath.test(path.slice(2))) throw Error(`${id}: invalid local path ${path}`);
    return join(dir,path);
  }
  for (const key of ['players','screens','ui','dialogue','music','art','scoreArt','transitions','themes','finishes','modes']) {
    if (typeof g[key] === 'string') g[key] = read(local(g[key]));
  }
  for (const key of ['sprites','icons']) {
    if (typeof g.ui?.[key] === 'string') g.ui[key] = read(local(g.ui[key]));
  }
  if (typeof g.speech?.recording === 'string') g.speech.recording = read(local(g.speech.recording));
  if (Array.isArray(g.modes)) for (const mode of g.modes) {
    if (typeof mode?.challenges === 'string') mode.challenges = read(local(mode.challenges));
  }
  validateGame(g,id);
  function asset(value, audio = false) {
    const rel = value.startsWith('./');
    const name = rel ? 'games/'+id+'/'+value.slice(2) : value;
    if (!safePath.test(name)) throw Error(`${id}: invalid asset ${value}`);
    const out = (audio ? 'audio/' : '') + name;
    const path = rel ? local(value) : join(root,'public',out);
    if (!existsSync(path) || !statSync(path).isFile()) throw Error(`${id}: missing asset ${value}`);
    if (rel) assets.set(out, path);
    return name;
  }
  function images(data) {
    if (typeof data === 'string' && /\.(?:svg|webp|png|jpe?g|avif)$/i.test(data)) return asset(data);
    if (data && typeof data === 'object') for (const key of Object.keys(data)) data[key] = images(data[key]);
    return data;
  }
  g.mark = asset((g.mark || 'base').replace(/\.svg$/,'')+'.svg').slice(0,-4);
  for (const [key,path] of Object.entries(g.sounds || {})) g.sounds[key] = asset(path,true);
  if (g.ui) {
    const { buttons, labels, sprites, fonts } = g.ui;
    images(g.ui.icons);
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
  images(g.table?.rendering?.material);
  if (g.art?.result) g.art.result = asset(g.art.result);
  if (g.art?.numbered) for (const [pose,scene] of Object.entries(g.art.numbered)) {
    if (!Array.isArray(scene) || !/\.webp$/i.test(scene[0]) || scene.length !== 7 ||
        !scene.slice(1).every(Number.isFinite) || scene[1] <= 0 || scene[2] <= 0 || scene[5] <= 0)
      throw Error(id+': invalid numbered pose '+pose);
    const src = local(scene[0]);
    scene[0] = 'data:image/webp;base64,'+readFileSync(src).toString('base64');
  }
  for (const {id:person} of g.players) {
    for (const field of ['portraits','standing']) {
      const path = g.art?.[field];
      if (!path) continue;
      const poses = field === 'portraits' ? ['face','happy','sad','rest','riichi','call','win','yakuman'] : ['standing'];
      for (const pose of poses) asset(path.replace('{id}',g.art.ids?.[person] || person).replace('{pose}',pose));
    }
    if (g.speech?.voices) {
      const path = g.speech.voices.replace('{id}',person);
      asset(path+'.mp3',true);
      if (g.speech.recording?.cues?.[person]) asset(path+'-dialogue.mp3',true);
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
  if (g.speech?.voices?.startsWith('./')) g.speech.voices='games/'+id+'/'+g.speech.voices.slice(2);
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
  g.players = g.players.map(p=>p.avatarOnly ? p : {stats:[3,3,3,3,3],style:'標準',description:'',...p});
  return { label:g.title, rosterTitle:'雀士一覧', design:'classic', screens:{},table:{}, ...g,
    prefix:id==='base'?'tsukikage.v1.':`base-mahjong.${id}.v1.` };
}

export function readGames(testGames = false) {
  return readDefinitions(testGames ? ['src/games','tests/games'] : ['src/games']);
}

// Filtering after discovery would also emit assets from private test games.
export function readGallery(ids) {
  if (!Array.isArray(ids) || !ids.length) throw Error('Empty gallery');
  return readDefinitions(['tests/games'],ids);
}

function readDefinitions(dirs, galleryIds) {
  const games = {}, files = {}, assets = new Map();
  for (const dir of dirs) {
    for (const folder of galleryIds ?? readdirSync(join(root,dir))) {
      if (galleryIds && !validId(folder)) throw Error('Invalid demo id '+folder);
      const file = resolve(root,dir,folder,'game.json');
      if (!galleryIds && !existsSync(file)) continue;
      if (Object.hasOwn(games,folder)) throw Error('Duplicate game '+folder);
      games[folder] = definition(file,assets);
      if (galleryIds) games[folder].prefix = 'base-mahjong.demo.'+folder+'.v1.';
      files[folder] = file;
    }
  }
  return {games,files,assets};
}
