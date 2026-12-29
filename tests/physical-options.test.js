import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { validateGame } from '../scripts/game-files.mjs';
import { createRenderHooks } from '../src/games/render-hooks.js';
import { resolveRendering } from '../src/games/render-options.js';

const game = {
  id: 'test', title: '卓', formatVersion: 1,
  players: ['a', 'b', 'c', 'd'].map(id => ({ id, name: id })),
};
const entry = { id: 'trail', apiVersion: 1, target: 'table.renderer', mode: 'augment', module: './trail.js' };
const check = (rendering, extensions = []) => validateGame({ ...game, table: { rendering }, extensions });
const settings = () => Object.freeze({ title: game.title });
const discard = { seq: 7, player: 2, tile: 'm0', riichi: false, durationMs: 165 };
const frame = { progress: .5, x: 14, y: 28, width: 40, height: 60 };

test('classic remains the default and partial physical declarations inherit each setting', () => {
  const defaults = resolveRendering();
  assert.equal(defaults.mode, 'classic');
  check(defaults);
  const custom = { mode: 'physical', camera: { pitch: 40.084 }, material: { back: '#AbC321' } };
  check(custom);
  const options = resolveRendering(custom);
  custom.camera.pitch = 30;
  assert.deepEqual(options.camera, { pitch: 40.084, focal: 1, verticalScale: 1 });
  assert.deepEqual(options.motion, { duration: 300, lift: .3 });
  check({ mode:'physical', motion:{callPause:true} });
  assert.throws(()=>check({mode:'physical',motion:{callPause:'true'}}),/callPause/);
  assert.equal(options.material.back, '#AbC321');
  assert.equal(options.material.sideRound, .06);
  assert.equal(options.material.endRound, .08);
  assert.equal(defaults.material.back, null);
  assert.equal(defaults.handTilt, 38);
  assert.equal(defaults.handView, 'solid');
  assert.throws(() => { options.light.shadow = 0; });
  assert.throws(() => { options.placement = 'aligned'; });
});

test('the front-only player rack is independent of the table camera and layout', () => {
  for (const mode of ['classic', 'physical']) {
    const config = { mode, handView: 'face', handTilt: 14 };
    check(config);
    const settings = resolveRendering(config);
    assert.equal(settings.handView, 'face');
    assert.equal(settings.handTilt, 14);
    assert.deepEqual(settings.camera, resolveRendering().camera);
  }
  for (const handView of ['flat', true, null]) assert.throws(() => check({ handView }));
});

test('the physical renderer has bounded geometry, color, sampling and motion settings', () => {
  check({ mode: 'physical', placement: 'aligned', handTilt: 0, samples: 2, maxWidth: 320,
    camera: { pitch: 15, focal: .7 }, tile: { aspect: 1.25, thickness: .55 },
    light: { brightness: .65, shadow: 0 }, motion: { duration: 80, lift: .05 },
    material: { gloss: 0, ivory: '#fffaf0', sideRound: .02, endRound: .02 } });
  check({ mode: 'physical', placement: 'natural', handTilt: 55, samples: 3, maxWidth: 2048,
    camera: { pitch: 42, focal: 2 }, tile: { aspect: 1.45, thickness: .8 },
    light: { brightness: 1.4, shadow: 1.5 }, motion: { duration: 300, lift: .45 },
    material: { gloss: 2, back: null, sideRound: .1, endRound: .14 } });
  for (const config of [
    null, [], { mode: 'unknown' }, { placement: 'random' }, { camera: [] }, { camera: null },
    { camera: { yaw: 90 } }, { camera: { pitch: 14 } }, { camera: { focal: Infinity } },
    { camera: { verticalScale: .79 } }, { camera: { verticalScale: 1.01 } },
    { handTilt: -1 }, { handTilt: 55.1 }, { handTilt: '38' },
    { maxWidth: 2049 }, { maxWidth: 350.5 }, { samples: '3' }, { samples: 4 },
    { tile: { aspect: 0 } }, { tile: { thickness: '0.55' } },
    { material: { back: 'red' } }, { material: { ivory: null } }, { material: { gloss: -1 } },
    { material: { back: ['#ffffff'] } }, { material: { endRound: .15 } }, { material: { sideRound: .11 } },
    { light: { shadow: true } }, { light: { brightness: NaN } },
    { motion: { duration: 90.5 } }, { motion: { duration: 301 } }, { motion: { lift: 1 } },
  ]) assert.throws(() => check(config), /invalid table\.rendering/);
});

test('a physical game can register one renderer augmentation', () => {
  const physical = { mode: 'physical' };
  check(physical, [entry]);
  assert.throws(() => check(physical, [entry, { ...entry, id: 'other' }]), /duplicate table.renderer/);
  assert.throws(() => check(physical, [{ ...entry, mode: 'replace' }]), /target, mode/);
  assert.throws(() => check({}, [entry]), /requires table.rendering.mode/);
  assert.throws(() => validateGame({ ...game, extensions: [entry] }), /requires table.rendering.mode/);
});

function canvas() {
  const stack = [];
  return {
    canvas: { width: 100, height: 80 }, opacity: .5, cleared: [],
    save() { stack.push(this.opacity); },
    restore() { this.opacity = stack.pop(); },
    beginPath() {}, resetTransform() {},
    clearRect(...bounds) { this.cleared.push(bounds); },
  };
}

test('hooks commit between discards, expose public fields and stop with the table', async () => {
  let finish, observed, sampled, stopped = false;
  const owner = new AbortController();
  const load = () => ({ default: async ({ register, signal, settings }) => {
    assert.equal(settings.title, game.title);
    signal.addEventListener('abort', () => { stopped = true; });
    register(data => {
      observed = data;
      if (data.riichi) return;
      return {
        ease: t => .5 * t,
        paint(ctx, values) { ctx.opacity = 1; sampled = values; },
      };
    });
    await new Promise(resolve => { finish = resolve; });
  } });
  const start = createRenderHooks([{ ...entry, load }], owner.signal, settings);
  await flush();
  assert.equal(start(discard), undefined);
  finish();
  await flush();
  assert.equal(observed, undefined);
  assert.equal(start({ ...discard, riichi: true }), undefined);
  const hooks = start({ ...discard, drawn: 's2', actions: ['chi'], hand: ['z1'] });
  assert.deepEqual(observed, discard);
  assert.ok(Object.isFrozen(observed));
  assert.deepEqual([0, .5, 1].map(hooks.ease), [0, .25, 1]);
  const ctx = canvas();
  assert.equal(hooks.paint(ctx, { ...frame, draws: ['m2'] }), true);
  assert.deepEqual(sampled, frame);
  assert.ok(Object.isFrozen(sampled));
  assert.equal(ctx.opacity, .5);
  owner.abort();
  assert.ok(stopped);
  assert.equal(start(discard), undefined);
  assert.equal(hooks.paint(ctx, frame), false);
  assert.equal(hooks.ease(.5), .5);
});

test('an aborted startup and a duplicate factory cannot install a renderer', async t => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const owner = new AbortController();
  let release;
  const loading = new Promise(resolve => { release = resolve; });
  const late = createRenderHooks([{ ...entry, load: () => loading }], owner.signal, settings);
  const load = () => ({ default({ register }) {
    register(() => ({ ease: t => t }));
    register(() => ({ paint() {} }));
  } });
  const invalid = createRenderHooks([{ ...entry, load }], owner.signal, settings);
  await flush();
  assert.equal(invalid(discard), undefined);
  owner.abort();
  let invoked = false;
  release({ default: () => { invoked = true; } });
  await flush();
  assert.equal(late(discard), undefined);
  assert.equal(invoked, false);
  assert.equal(warnings.mock.calls.length, 1);
});

test('invalid hooks disable their module without delaying or changing the standard flight', async t => {
  const warnings = t.mock.method(console, 'warn', () => {});
  const secret = 'hidden state';
  const badPaint = [
    () => ({ paint: ctx => { ctx.save(); ctx.opacity = 0; throw Error(secret); } }),
    () => ({ paint: async ctx => { await flush(); ctx.opacity = 0; } }),
  ];
  const invalid = [
    () => { throw Error(secret); },
    async () => { throw Error(secret); },
    () => ({ ease: 1 }),
    () => ({ ease: () => 2 }),
    () => ({ ease: () => NaN }),
    () => ({ ease: async () => { throw Error(secret); } }),
    ...badPaint,
  ];
  for (const factory of invalid) {
    const owner = new AbortController();
    const load = () => ({ default: ({ register }) => register(factory) });
    const start = createRenderHooks([{ ...entry, load }], owner.signal, settings);
    await flush();
    const hooks = start(discard);
    const ctx = canvas();
    if (hooks) {
      assert.equal(hooks.ease(.5), .5);
      assert.equal(hooks.paint(ctx, frame), false);
    }
    assert.equal(start(discard), undefined);
    await flush();
    assert.equal(ctx.opacity, .5);
    if (badPaint.includes(factory)) assert.deepEqual(ctx.cleared, [[0, 0, 100, 80]]);
    owner.abort();
  }
  assert.equal(warnings.mock.calls.length, invalid.length);
  for (const call of warnings.mock.calls) assert.ok(!call.arguments.join(' ').includes(secret));
});
