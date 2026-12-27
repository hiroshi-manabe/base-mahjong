import test from 'node:test';
import assert from 'node:assert/strict';
import { compileParts } from '../scripts/table-parts.mjs';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { configureTable } from '../src/games/table-layout.js';

const {games, assets} = readGames(true);
test('the registry resolves a local stylesheet and its images before play', () => {
  const {table} = games.artwork;
  assert.equal(table.parts, './parts.css');
  assert.match(table.compiledParts,/url\("games\/artwork\/indigo.svg"\)/);
  assert(assets.has('games/artwork/indigo.svg'));
  assert(!assets.has('games/artwork/parts.css'));
  assert.equal(games['plain-table'].table.compiledParts,undefined);
  for (const parts of ['../other.css','./outside/../file.css','https://test/style.css','x.css','./board.js',null,[]]) {
    assert.throws(()=>validateGame({id:'demo',title:'卓',formatVersion:1,players:games.artwork.players,table:{parts}}),/table.parts/);
  }
});

test('parts scope each arm, keep seat and meter state on their owner, and resolve public variables', () => {
  const css = compileParts(`
    portrait:far:powered, name:self { --part-ink: #124; color:var(--part-ink); }
    table:avatar(c) { background: url(./art/c.webp) }
    scoreWind:left:dealer::after { content:"" }
    action:win, action:pass:hover { border: 1px solid blue }
    fill { width:var(--power) }
    credit::before { content:creditUnit() }
    @media (min-width: 640px) and (orientation: landscape) { indicators { --tile-width:28px } }
  `,file=>'games/demo/'+file.slice(2));
  assert.equal(css.match(/#table\[data-parts\]/g).length,9);
  assert.match(css,/\.seat-2:has\(\.badge-meter i\) \.portrait/);
  assert.match(css,/\.seat-0 \.seat-name/);
  assert.match(css,/\.seat-3 \.wind\.dealer::after/);
  assert.match(css,/data-avatar="c"/);
  assert.match(css,/games\/demo\/art\/c\.webp/);
  assert.match(css,/var\(--charge\)/);
  assert.match(css,/content:attr\(data-unit\)/);
  assert.match(css,/--tile-w:28px/);
});

test('an invalid part cannot silently target other markup or load arbitrary sheets', () => {
  for (const selector of ['#rack','.nameplate','badge .portrait','button','portrait + name',
    'score:sideways','score::unknown','name:has(button)','name,body','unknown',
    'die:far','menu:menu','table:avatar(b[a])','constructor','name:self:self']) {
    assert.throws(()=>compileParts(selector+' { color:red }'),undefined,selector);
  }
  for (const css of ['@import "remote.css";','@media screen { score { color:red } }',
    'badge { & img {display:none} }','table { --work-hand:1px }','points { font-size:var(--private) }',
    'action { background:url(//cdn.x/y.png) }','table { background:url(../x.webp) }',
    'tray {background:url("games/test/x.png")}','slot {background:image-set("x.webp" 1x)}',
    'tray {background:url(./local.png), url(https://host/b.png)}','score {content:attr(title)}',
    'name { color:red; --part-escape:{ x:y } }']) {
    assert.throws(()=>compileParts(css,path=>path),undefined,css);
  }
});

test('remounting and delayed cleanup cannot leak or remove another session’s artwork', () => {
  const active = new Set(), sheets = new Set();
  const table = {
    ownerDocument:{head:{append:sheet=>sheets.add(sheet)},createElement(){return {remove(){sheets.delete(this)}}}},
    style:{setProperty(){},removeProperty(){}},
    setAttribute(name){active.add(name)}, removeAttribute(name){active.delete(name)},toggleAttribute(){},
  };
  const first = new AbortController(), second = new AbortController();
  configureTable(table,{compiledParts:'first'},first.signal);
  configureTable(table,{compiledParts:'second'},second.signal);
  first.abort();
  assert.deepEqual([...sheets].map(s=>s.textContent),['second']);
  assert(active.has('data-parts'));
  second.abort();
  assert(!active.has('data-parts'));
  assert.equal(sheets.size,0);
});
