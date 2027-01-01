// Only the presentation entry point installs a language. Workers, validators
// and standalone model tests operate on the original data throughout.
export let locale = 'ja';
let dictionary = {}, content = {}, stories = [], names = new Map();
let numeric = new Intl.NumberFormat('ja-JP');
export const number = value => numeric.format(value);
const lookup = (map, key) => map && Object.hasOwn(map, key) ? map[key] : undefined;
const fill = (value, args) => args && typeof value === 'string'
  ? value.replace(/\{(\w+)\}/g, (token,key) => lookup(args,key) ?? token) : value;
export function t(key, args) {
  return fill(lookup(dictionary,key) ?? key, args);
}
// The old brush font's 3 resembled ろ. Keep Chinese hand labels consistent
// with the guide, independently of honba and other numeric counters.
export function roundName({roundWind, handNumber}) {
  const han = /^(ja|zh)(-|$)/.test(locale);
  const n = han ? '一二三四'[handNumber - 1] ?? handNumber : handNumber;
  return t('{wind}{n}局', {wind:t(roundWind), n});
}
export function authored(key, args) {
  return fill(lookup(content,key) ?? key, args);
}
export function storyText(key) {
  for (const map of stories) {
    if (map === null) return key;
    const translation = lookup(map,key);
    if (translation !== undefined) return translation;
  }
  return key;
}
export function playerName(p) {
  if (!p) return '';
  if (p.id === 0) return p.name === 'あなた' ? t('あなた') : p.name;
  if (!p.characterId && ['旅人','紅狐','白鶴','夜梟'].includes(p.name)) return t(p.name);
  const pair = names.get(p.characterId);
  return pair && pair[0] === p.name ? pair[1] : p.name;
}
export const i18n = Object.freeze({ get locale() { return locale; }, t, number, content:authored });

// A game may offer text for a language without offering the same recording.
// Each list is traversed in order. Never substitute an unrelated language.
function candidates(spec, fallback) {
  const list = [spec ?? fallback].flat();
  const end = list.indexOf(false);
  return end < 0 ? list : list.slice(0,end);
}
function translatedFields(obj, fields, translate = authored) {
  if (!obj) return obj;
  const result = {...obj};
  for (const field of fields) if (typeof obj[field] === 'string') result[field] = translate(obj[field]);
  return result;
}
export function localizeGame(source, tag, pack = {}) {
  const languages = source.languages;
  const supported = languages?.supported ?? {};
  locale = Object.hasOwn(supported,tag) ? tag : languages?.default ?? 'ja';
  numeric = new Intl.NumberFormat(locale);
  const entry = supported[locale] ?? {};
  const original = languages?.source ?? 'ja';
  dictionary = { ...pack, ...entry.pack };
  content = entry.content ?? {};
  names = new Map();
  stories = [];
  if (!languages || original === 'ja' && locale === original && !Object.keys(entry).length) return source;

  const textSources = field => candidates(entry[field],locale).map(id =>
    id === original ? null : supported[id]?.content ?? {});
  const profiles = textSources('profiles');
  const from = maps => key => {
    for (const map of maps) {
      if (!map) return key;
      if (Object.hasOwn(map,key)) return map[key];
    }
  };
  const profile = key => from(profiles)(key) ?? key;
  const dialogue = from(textSources('dialogue'));
  stories = textSources('story');
  const game = translatedFields(source,['label','title','creditsTitle','rosterTitle']);
  game.players = source.players.map(person => {
    const p = translatedFields(person,['name','tableName','reading','role','story','style','description'],profile);
    names.set(p.id,[person.name, p.name]);
    if (p.greeting) p.greeting = dialogue(p.greeting);
    if (p.availability) p.availability = translatedFields(p.availability,['hint'],profile);
    if (p.profiles) p.profiles = Object.fromEntries(Object.entries(p.profiles).map(([id,v]) =>
      [id,translatedFields(v,['style','description'],profile)]));
    return p;
  });
  if (source.credits) game.credits = source.credits.map(c => translatedFields(c,['label','text']));
  if (source.finishes) game.finishes = Object.fromEntries(Object.entries(source.finishes).map(([id,[name,color]]) => [id,[authored(name),color]]));
  if (source.themes) game.themes = source.themes.map(([id,name,...rest]) => [id,authored(name),...rest]);
  if (source.screens) game.screens = Object.fromEntries(Object.entries(source.screens).map(([id,v]) =>
    [id,translatedFields(v,['subtitle','bookSubtitle','heading'])]));
  if (source.music) {
    const music = game.music = { ...source.music };
    for (const key of ['loops','clips']) if (music[key]) music[key] = Object.fromEntries(Object.entries(music[key])
      .map(([id,[start,length,gain,label]])=>[id,[start,length,gain,authored(label)]]));
    if (music.credits) music.credits = music.credits.map(c => translatedFields(c,['category','title','note']));
    music.tracks = Object.fromEntries(Object.entries(music.tracks).map(([id,v])=>[id,translatedFields(v,['label'])]));
  }
  const story = from(textSources('story'));
  // A hidden mode can still have earned permanent roster grants.
  if (source.modes) game.grantModeIds = source.modes.map(m=>m.id);
  if (source.modes) game.modes = source.modes.filter(m => !m.module?.endsWith('.story') || textSources('story').length)
    .map(m => {
      const translate = m.module?.endsWith('.story') ? key => story(key) ?? key : authored;
      const mode = translatedFields(m,['label'],translate);
      if (m.links) mode.links = m.links.map(link => translatedFields(link,['label'],translate));
      if (m.titleStatus) mode.titleStatus = {...m.titleStatus,states:m.titleStatus.states.map(s=>translatedFields(s,['label'],translate))};
      return mode;
    });
  if (locale !== original) {
    delete game.notation;
    if (!entry.keyboard) game.nameInput = {mode:'native'};
  }
  // Translations are looked up at display time. The original cue sheet,
  // including the position of every variant, stays intact.
  const audio = key => candidates(entry[key],locale).map(id =>
    id === original ? source.speech : supported[id]?.speech).find(Boolean);
  const calls = audio('announcements'), lines = audio('dialogueVoice');
  game.languageAudio = {calls,lines, japanese:calls === source.speech && !!calls && original === 'ja'};
  game.speech = calls || lines ? {...(calls || lines), recording:lines?.recording} : undefined;
  if (source.dialogue) {
    const scripts = {};
    for (const [id, groups] of Object.entries(source.dialogue.lines ?? {})) {
      const lines = {};
      for (const [kind, variants] of Object.entries(groups)) {
        const available = variants.filter(line => dialogue(line) !== undefined);
        if (available.length) lines[kind] = available;
      }
      if (Object.keys(lines).length) scripts[id] = lines;
    }
    const familiar = Object.fromEntries(Object.entries(source.dialogue.familiar ?? {}).map(([id, group]) =>
      [id,Object.fromEntries(Object.entries(group).filter(([,line]) => dialogue(line) !== undefined))]));
    game.dialogue = Object.keys(scripts).length ? {lines:scripts,familiar} : undefined;
    game.sourceDialogue = source.dialogue;
    game.caption = line => dialogue(line) ?? line;
  }
  // Text-bearing images are opt-in in a translated view. Untranslated
  // pictures (portraits, tile faces, scenery, icons) keep their original IDs.
  const art = candidates(entry.artwork,locale).map(id => id === original ? source :
    supported[id]?.artworkSet).find(Boolean);
  if (art !== source) {
    const {icons,fonts} = source.ui ?? {};
    game.ui = art?.ui ?? (icons || fonts ? {icons,fonts} : undefined);
    if (source.scoreArt) game.scoreArt = {layout:source.scoreArt.layout,frames:source.scoreArt.frames};
    if (art?.scoreArt) game.scoreArt = art.scoreArt;
    game.table = {...source.table, actionImages:art?.actionImages, announcementImages:art?.announcementImages};
    if (art?.screens) game.screens = art.screens;
    else if (game.screens?.title?.template === 'artwork') {
      // Baked-in writing and hotspots cannot safely be relabelled in place.
      game.screens.title = {template:'classic'};
    }
  }
  return game;
}
