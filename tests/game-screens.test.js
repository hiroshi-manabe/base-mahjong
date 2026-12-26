import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertScreens } from '../src/games/screens.js';

function artwork(edit = () => {}) {
  const screens = JSON.parse(readFileSync(new URL('./games/artwork/screens.json', import.meta.url)));
  edit(screens.title.landscape, screens);
  return { id:'artwork', screens };
}

test('screen templates can be selected independently', () => {
  assertScreens({ id: 'plain' });
  assertScreens({ screens:{title:{quick:'east'}} });
  assert.throws(() => assertScreens({screens:{title:{quick:'anything'}}}), /title.quick/);
  assert.throws(() => assertScreens(artwork((_,s) => { s.title.quick = 'east'; })), /title.quick/);
  assertScreens(artwork());
  assertScreens(artwork((_, screens) => {
    screens.setup = { template:'classic', caption:'name' };
    delete screens.title.portrait;
  }));
  assert.throws(() => assertScreens({screens:{setup:{template:'artwork'}}}), /setup.template/);
  assert.throws(() => assertScreens({screens:{book:{templat:'classic'}}}), /book.templat/);
  assert.throws(() => assertScreens({players:[{id:'a'}],screens:{title:{featured:['b']}}}), /title.featured/);
});

test('title regions require known commands, accessible labels, and a starting action', () => {
  const invalid = edit => assert.throws(() => assertScreens(artwork(edit)), /artwork.screens.title.landscape/);
  invalid(spec => { spec.controls.shift(); });
  invalid(spec => { spec.controls[0].command = 'discard'; });
  invalid(spec => { spec.controls[1].command = 'quick'; });
  invalid(spec => { spec.controls[1].format = 'single'; });
  invalid(spec => { Object.assign(spec.controls[1], { command:'quick', format:'custom' }); });
  assertScreens(artwork(spec => { Object.assign(spec.controls[1], { command:'quick', format:'south' }); }));
  invalid(spec => { spec.controls[1].command = 'choose'; });
  invalid(spec => { spec.controls[1].label = ' '; });
  invalid(spec => { spec.controls[0].onClick = 'go()'; });
  invalid(spec => { spec.controls[0].images.clicked = './button.svg'; });
  invalid(spec => { spec.background = 'https://example.com/artwork.svg'; });
  invalid(spec => { spec.background = '../outside.webp'; });
  invalid(spec => { spec.canvas[0] = 0; });
  invalid(spec => { spec.controls[0].rect = [1,1,50,-1]; });
  invalid(spec => { spec.controls[0].rect[0] = 1080; });
  invalid(spec => { spec.controls[0].rect[1] = 180; });
  assertScreens(artwork(spec => { spec.controls[0].rect[1] = 171; })); // Adjacent edges can touch.
});
