import test from 'node:test';
import assert from 'node:assert/strict';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { createAlphabet } from '../src/games/ui-options.js';
import { iconRoles } from '../src/games/icon-roles.js';

const game = {
  formatVersion: 1, id: 'test', title: '卓',
  players: [...'abcd'].map(id => ({ id, name: id })),
  themes: [['sea', '海', 'blue', '#124451']],
  finishes: { blue: ['紺', '#123348'] },
};
const check = ui => validateGame({ ...game, ui });
const sheet = { image: './ui/digits.webp', characters: '01点𠮟', columns: 2, widths: { 1: .51 } };

test('label art, numeric counters, sprites and reading fonts are independent options', () => {
  check({ labels: { 開始: './start.svg' } });
  check({ fonts: { message: './text.woff', name: 'https://example.org/name.woff2' } });
  for (const mode of ['text','numbers','sprites']) check({ mode, sprites: sheet, names: 'sprites' });
  const { rows, alphabet } = createAlphabet(sheet);
  assert.equal(rows, 2);
  assert.deepEqual(alphabet.get('1'), { width: .51, position: '100% 0%' });
  assert.deepEqual(alphabet.get('𠮟'), { width: 1, position: '100% 100%' });
  assert.deepEqual(createAlphabet({ columns: 1, characters: '1' }).alphabet.get('1'), { width: .6, position: '0% 0%' });
});

test('icon roles accept independent symbols and button states, all local to the game', () => {
  const normal = './icons/gear.svg';
  check({ icons: { settings: normal, close: {button: normal}, soundOn: {
    mode: 'color', normal, pressed: './press.webp', selected: './on.png', disabled: './off.avif',
    button: {normal, pressed: './button.png'},
  } } });
  for (const icons of [
    [], null, {volume:normal}, {settings:null}, {settings:{}}, {settings:'./a/../gear.svg'},
    {close:{button:{selected:normal}}}, {close:{button:{normal,mode:'mask'}}},
    {settings:{normal,mode:'multi'}}, {soundOn:{pressed:normal}}, {close:{normal,button:null}},
    {settings:{normal,disabled:'https://example.org/gear.svg'}}, {settings:{button:'./icon.js'}},
    {settings:{normal,button:{normal,pressed:'../foreign.png'}}},
  ]) assert.throws(() => check({icons}), /invalid ui.icons/);
});

test('UI asset validation rejects unknown roles, invalid grids and nonlocal artwork', () => {
  for (const invalid of [
    { names: 'sprites' }, { mode: 'numbers' }, { mode: 'sprites' }, { mode: 'unknown' }, { names: true },
    { labels: [] }, { buttons: { 同卓: 'x.png' } }, { labels: { '': './start.svg' } }, { labels: { 東: 'https://example.org/a.png' } },
    { fonts: { body: './text.woff' } }, { labels: { 南: '../name.png' } }, { sprites: null },
    ...[{ characters: '' }, { characters: '00' }, { characters: '0 1' }, { columns: 0 }, { columns: 2.5 },
      { widths: { 0: -1 } }, { widths: { 2: 1 } }, { image: './a/../b.jpg' }, { image: './app.js' }]
      .map(change => ({ sprites: { ...sheet, ...change } })),
  ]) assert.throws(() => check(invalid), /invalid ui/);
});

test('the two UI packs cover scores and all cast members, and stay outside release assets', () => {
  const { games, assets } = readGames(true);
  const release = readGames();
  for (const id of ['slate','voltage']) {
    const { ui, players } = games[id];
    for (const ch of '0123456789,%.±−+親点' + players.map(p => p.name).join('')) assert(ui.sprites.characters.includes(ch), ch);
    assert.deepEqual(Object.keys(ui.icons).sort(), Object.values(iconRoles).sort());
    const icons = Object.values(ui.icons).flatMap(art => [
      typeof art === 'string' ? art : art.normal, ...Object.values(art.button ?? {}),
    ]);
    assert.equal(new Set(icons).size, 28);
    for (const path of [ui.sprites.image, ...Object.values(ui.labels ?? {}), ...Object.values(ui.buttons), ...Object.values(ui.fonts), ...icons]) {
      assert(path.startsWith('games/' + id + '/'));
      assert(assets.has(path));
      assert(!release.assets.has(path));
    }
  }
});
