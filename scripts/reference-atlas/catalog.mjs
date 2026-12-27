import {readFileSync} from 'node:fs';
import {makeScenes} from './model.mjs';

const load = file => readFileSync(new URL(file,import.meta.url),'utf8');
const json = file => JSON.parse(load(file+'.json'));

export const scenes = makeScenes({
  screens:json('screens'), tables:json('tables'), motion:json('motion'),
  details:{A:json('../level2-study/refA'),C:json('../level2-study/refC')},
});
export const clips = json('frames');

// The two Markdown indexes are the editable originals. Do not put original
// product names, external URLs or a mapping to them in the distribution.
function rows(file) {
  return load('../../docs/research/'+file+'.md').split('\n')
    .filter(line=>line.startsWith('| <a name=')).map(line=>{
      const [first,second,third,last]=line.slice(2,-2).split(' | ');
      const id=first.split('</a>')[1];
      const links=[...last.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(([,name,path])=>[name,path]);
      return [id,second,third,links];
    });
}
export const games = rows('games').map(([game,kind,summary,links])=>({
  id:game.replace('ゲーム',''),kind,summary,links,
}));
export const sources = rows('sources').map(([id,works,label,links])=>({
  id,games:[...works.matchAll(/ゲーム([A-Z]+)/g)].map(m=>m[1]),label,links,
}));

const gamesBySource = new Map(sources.map(s => [s.id.toLowerCase(), s.games]));
const codes = new Set(games.map(g => g.id));

// Index both speakers and the sources of generic links like "the rulebook".
// A code is a whole identifier. Game A must not also match Game AA.
export function subjectCodes(markdown) {
  const result = new Set();
  for (const [, id] of markdown.matchAll(/(?:ゲーム|\bGame )([A-Z]+)(?![a-zA-Z])/g))
    if (codes.has(id)) result.add(id);
  for (const [, source] of markdown.matchAll(/sources\.md#(s\d+)/g))
    for (const id of gamesBySource.get(source) || []) result.add(id);
  return [...result].sort((a,b) => a.length-b.length || a.localeCompare(b));
}
