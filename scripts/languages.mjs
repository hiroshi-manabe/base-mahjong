import { builtins, messages } from '../src/i18n/catalog.js';
// A counter or suffix can disappear in translation. Buttons, announcements
// and other messages always need a readable label.
const optionalSuffixes = new Set(['家','枚','枚目','に切り替え']);
const object = data => data && typeof data === 'object' && !Array.isArray(data);
const isLocale = value => {
  try { return typeof value === 'string' && Intl.getCanonicalLocales(value)[0] === value; }
  catch { return false; }
};
export const variables = text => [...text.matchAll(/\{\{[\p{L}\p{M}\p{N}_.-]+\}\}|\{\w+\}/gu)].map(m=>m[0]).sort().join(',');
export function validateLanguages(game,fields,fail,validateGame) {
  const cfg = game.languages;
  fields(cfg,'languages',['default','source','detect','supported']);
  if (!object(cfg.supported) || !isLocale(cfg.default) || !Object.hasOwn(cfg.supported,cfg.default))
    fail('languages.default');
  if ('detect' in cfg && typeof cfg.detect !== 'boolean') fail('languages.detect');
  if ('source' in cfg && !isLocale(cfg.source)) fail('languages.source');
  const choices = ['profiles','story','dialogue','announcements','dialogueVoice','artwork'];
  const {languages,...base} = game;
  for (const [tag,entry] of Object.entries(cfg.supported)) {
    const at = 'languages.supported.'+tag;
    if (!isLocale(tag)) fail(at);
    fields(entry,at,['label','content','pack','speech','artworkSet','keyboard',...choices]);
    if (tag !== 'ja' && !builtins.includes(tag) && !entry.pack) fail(at+'.pack');
    if ('keyboard' in entry && typeof entry.keyboard !== 'boolean') fail(at+'.keyboard');
    if ('label' in entry && (typeof entry.label !== 'string' || !entry.label.trim() || /[<>&"\x00-\x1f]/.test(entry.label))) fail(at+'.label');
    for (const key of ['pack','content']) if (key in entry) {
      if (!object(entry[key])) fail(at+'.'+key);
      for (const [source,value] of Object.entries(entry[key])) {
        if (!source.trim() || Object.hasOwn(Object.prototype,source) || typeof value !== 'string' ||
            (!value.trim() && (key==='content' || !optionalSuffixes.has(source))) || /[<>\x00-\x08\x0b-\x1f]/.test(value) ||
            key==='pack' && /["&]/.test(value) || variables(source)!==variables(value)) fail(at+'.'+key+'.'+source);
      }
    }
    for (const key of choices) if (key in entry) {
      const chain = Array.isArray(entry[key]) ? entry[key] : [entry[key]];
      if (!chain.length || new Set(chain).size !== chain.length || chain.some((id,i) =>
        id === false ? i !== chain.length-1 || key==='profiles' :
        typeof id !== 'string' || id !== (cfg.source ?? 'ja') && !Object.hasOwn(cfg.supported,id))) fail(at+'.'+key);
    }
    const art = entry.artworkSet;
    if ('artworkSet' in entry) fields(art,at+'.artworkSet',['ui','screens','scoreArt','actionImages','announcementImages']);
    if (art || 'speech' in entry) {
      const {actionImages,announcementImages,...visuals} = art ?? {};
      const table = {...game.table};
      if (actionImages) table.actionImages = actionImages;
      if (announcementImages) table.announcementImages = announcementImages;
      validateGame({...base,...visuals,table,...('speech' in entry ? {speech:entry.speech} : {})});
    }
  }
}

export function languageMenu(g) {
  if (!g.languages) return;
  const {supported,...cfg} = g.languages;
  return {...cfg,supported:Object.fromEntries(Object.entries(supported).map(([tag,v]) => {
    const dictionary = {...messages(tag),...v.pack};
    const boot = ['ゲームを読み込み中…','読み込みに時間がかかっています。','ゲームを読み込めませんでした。','再読み込み']
      .map(key => dictionary[key] ?? key);
    return [tag,{title:v.content?.[g.title] ?? g.title,label:v.content?.[g.label] ?? g.label,boot}];
  }))};
}
