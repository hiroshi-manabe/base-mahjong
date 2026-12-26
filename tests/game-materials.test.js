import assert from 'node:assert/strict';
import test from 'node:test';
import { readGames, validateGame } from '../scripts/game-files.mjs';
import { resolveMaterial, resolveRendering } from '../src/games/render-options.js';

const game = {
  id: 'test', title: '卓', formatVersion: 1,
  players: [...'abcd'].map(id => ({ id, name: id })),
  themes: [['sea', '海', 'blue', '#124451']],
  finishes: { blue: ['紺', '#123348'] },
};
const check = material => validateGame({ ...game, table: { rendering: { material } } });
const theme = material => validateGame({ ...game, themeOptions: { sea: { material } } });

test('games can replace individual marks or all 37, including the white dragon and three red fives', () => {
  const codes = 'm0123456789 p0123456789 s0123456789 z1234567'.split(' ')
    .flatMap(([suit, ...digits]) => digits.map(d => suit + d));
  const markings = Object.fromEntries(codes.map(code => [code, './ink/' + code + '.svg']));
  check({ markings, faceTexture: './face.png', backTexture: './back.webp', faceGloss: 0, backGloss: 2 });
  theme({ markings: { z5: null, p1: './p1.svg' }, faceTexture: null, backTexture: null });
  const material = resolveRendering({ material: { gloss: .8, markings } }).material;
  assert.equal(Object.keys(material.markings).length, 37);
  markings.p0 = './changed.png';
  assert.equal(material.markings.p0, './ink/p0.svg');
  assert.ok(Object.isFrozen(material.markings));
});

test('a theme can independently inherit, override or restore each material image', () => {
  const base = {
    markings: { m5: './m5.svg', z5: './white.png', s0: './s0.svg' },
    faceTexture: './marble.jpg', backTexture: './bamboo.avif', gloss: .85, backGloss: 1.5,
  };
  const override = {
    markings: { m0: './m0.png', m5: './m5.png', z5: null },
    faceTexture: null, backTexture: './tide.svg', faceGloss: 0,
  };
  check(base);
  theme(override);
  const active = resolveMaterial(base, override);
  assert.deepEqual(active.markings, { m5: './m5.png', m0: './m0.png', s0: './s0.svg' });
  assert.equal(active.backTexture, './tide.svg');
  assert.equal(active.faceTexture, undefined);
  assert.equal(active.faceGloss, 0);
  assert.equal(active.backGloss, 1.5);
  assert.equal(active.gloss, .85);
  assert.ok(Object.isFrozen(active) && Object.isFrozen(active.markings));
  assert.equal(resolveMaterial(base).markings.z5, './white.png');
  assert.deepEqual(resolveMaterial({ markings: { z5: './white.png' } }, { markings: { z5: null } }), resolveMaterial());
});

test('only game-local images and known tile codes are accepted at both levels', () => {
  const paths = ['art/face.png', 'games/other/back.png', '../face.png', './a/../face.png', './.a.svg', './a..svg', './a.js',
    'https://example.org/image.png', 'data:image/png,x', './a.png?x', './a.svg#icon', 0, false, {}];
  for (const invalid of [
    { markings: [] }, { markings: null }, { faceGloss: -1 }, { backGloss: 2.01 }, { faceGloss: '1' },
    { backGloss: null }, { backGloss: Infinity }, { texture: './back.svg' },
    ...['z0','z8','m10','x1','m5*','back','constructor','__proto__'].map(code => ({ markings: { [code]: './a.png' } })),
    ...paths.flatMap(path => [{ faceTexture: path }, { backTexture: path }, { markings: { p2: path } }]),
  ]) {
    assert.throws(() => check(invalid), /invalid table\.rendering\.material/);
    assert.throws(() => theme(invalid), /invalid themeOptions\.sea\.material/);
  }
  for (const invalid of [{ faceTexture: null }, { backTexture: null }, { markings: { p2: null } }])
    assert.throws(() => check(invalid), /invalid table\.rendering\.material/);
  for (const invalid of [{ gloss: 1 }, { back: '#ffffff' }, { endRound: .13 }])
    assert.throws(() => theme(invalid), /invalid themeOptions\.sea\.material/);
});

test('the shell theme registers its textures and marks only in the framework catalog', () => {
  const { games, assets } = readGames(true);
  const release = readGames();
  const { faceTexture, backTexture, markings } = games.slate.themeOptions.shell.material;
  for (const [path, name] of [[faceTexture,'pearl'], [backTexture,'tide'], [markings.p1,'p1'], [markings.p0,'p0']]) {
    assert.equal(path, 'games/slate/tiles/' + name + '.svg');
    assert.ok(assets.has(path));
    assert.ok(!release.assets.has(path));
  }
});
