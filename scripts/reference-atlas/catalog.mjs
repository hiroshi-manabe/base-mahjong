import {readFileSync} from 'node:fs';
import {makeScenes} from './model.mjs';

const load = file => readFileSync(new URL(file,import.meta.url),'utf8');
const json = file => JSON.parse(load(file+'.json'));

export const scenes = makeScenes({
  screens:json('screens'), tables:json('tables'), motion:json('motion'),
  details:{A:json('../level2-study/refA'),C:json('../level2-study/refC')},
});
export const clips = json('frames');

// IDs come from permanent anchors, independently of the displayed attribution.
// Only explicitly credited upstream projects have linked titles in the indexes.
function title(cell) {
  const match=cell.match(/^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/);
  return match ? {label:match[1],original:match[2]} : {label:cell};
}
function rows(file) {
  return load('../../docs/research/'+file+'.md').split('\n')
    .filter(line=>line.startsWith('| <a name=')).map(line=>{
      const [first,second,third,last]=line.slice(2,-2).split(' | ');
      const [,id,value]=first.match(/^<a name="(?:game-)?([a-z0-9]+)"><\/a>(.+)$/);
      const links=[...last.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(([,name,path])=>[name,path]);
      return [id.toUpperCase(),value,second,third,links];
    });
}
export const games = rows('games').map(([id,name,kind,summary,links])=>({
  id,...title(name),kind,summary,links,
}));
export const sources = rows('sources').map(([id,number,works,label,links])=>{
  if (id!==number) throw new Error('Source anchor does not match '+number);
  const subjects=[...works.matchAll(/games\.md#game-([a-z]+)/g)].map(m=>m[1].toUpperCase());
  return {id,games:subjects,...title(label),links};
});
export const namedSubjects = Object.fromEntries(games.filter(g=>g.original).map(g=>[
  g.id, [g.label,...(g.id==='M'?['Majiang','電脳麻將']:[])],
]));

const gamesBySource = new Map(sources.map(s => [s.id.toLowerCase(), s.games]));
const codes = new Set(games.map(g => g.id));

// Index both speakers and the sources of generic links like "the rulebook".
// A code is a whole identifier. Game A must not also match Game AA.
export function subjectCodes(markdown) {
  const result = new Set();
  for (const [, id] of markdown.matchAll(/(?:ゲーム|\bGame )([A-Z]+)(?![a-zA-Z])/g))
    if (codes.has(id)) result.add(id);
  // Includes package-only references such as @kobalab/majiang-core.
  if (/電脳麻[将將]|\bmajiang\b/i.test(markdown)) result.add('M');
  for (const [, source] of markdown.matchAll(/sources\.md#(s\d+)/g))
    for (const id of gamesBySource.get(source) || []) result.add(id);
  return [...result].sort((a,b) => a.length-b.length || a.localeCompare(b));
}
