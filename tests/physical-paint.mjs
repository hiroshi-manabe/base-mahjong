import { chromium, firefox, webkit } from 'playwright';
import { withGames } from './framework-server.mjs';

async function check() {
  const { createCompositor } = await import('/src/physical/compositor.js');
  const { planRelease, bounds, project } = await import('/src/physical/flight.js');
  const model = {
    W: 326, H: 288, U: 19, T: .72, A: 1.34, S: 3,
    camera: { cx: 163, cy: 139, pitch: 34, f: 680, stretchY: .9, zOrigin: 6.84 },
  };
  const { W, H, U } = model;
  const { zOrigin } = model.camera;
  const ctx = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const pixels = target => target.getImageData(0, 0, W, H).data;
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  function compare(a, b, label, allowFeltRounding = false) {
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      // Changing a compound path's bounds can change blur rounding on
      // distant felt by one alpha level in WebKit. Compare tile RGBA and
      // complete endpoint restorations exactly.
      if (allowFeltRounding && i % 4 === 3 && a[i - 3] + a[i - 2] + a[i - 1] === 0 &&
          Math.abs(a[i] - b[i]) === 1) continue;
      throw Error(label + ' at ' + [Math.floor(i / 4) % W, Math.floor(i / (4 * W))] +
        ' channel ' + i % 4 + ' (' + a[i] + ' vs ' + b[i] + ')');
    }
  }
  // Use an opaque red test mark. The live game draws dora badges in a
  // separate layer. The ink must survive a call and a sideways declaration.
  const marks = new Uint8ClampedArray(240 * 320 * 4);
  for (let i = 0; i < marks.length; i += 4) marks[i] = marks[i + 3] = 255;
  const paint = createCompositor(model, marks, ['m0']);
  const bare = createCompositor({ ...model, light: { shadow: 0 } }, marks, ['m0']);
  const frame = ctx(), reference = ctx();
  const seats = [0, 1, 2, 3];
  const place = (seat, left, down, opts) => {
    const a = -90 * seat, rad = a * Math.PI / 180;
    return {
      seat, code: 'z5', z: zOrigin, angle: a + .9,
      x: left * Math.cos(rad) - down * Math.sin(rad),
      y: left * Math.sin(rad) + down * Math.cos(rad), ...opts,
    };
  };
  const bank = seats.flatMap(seat => [
    place(seat, 0, 45),
    place(seat, 0, 72, { code: 'm0', muted: seat === 1, called: seat === 3,
      ...(seat === 2 && { sideways: true, angle: 90 }) }),
    place(seat, seat === 2 ? -24 : -21, 72), place(seat, 21, 45),
  ]);
  // Draw a standing rack, two levels of wall and one face at different
  // scales. Reversing their submission order must leave every sample intact.
  const stack = [
    { ...bank[0], x: 0, y: 0, U: 30, tip: 180, z: 30*model.T*.5 },
    { ...bank[0], x: 0, y: 0, U: 30, tip: 0, z: 30*model.T*1.5, code: 'm0' },
    { ...bank[0], x: -4, y: -32, U: 25, tip: -90, z: 25*model.A*.5, angle: -180 },
    { ...bank[0], x: 4, y: 34, angle: 0 },
  ];
  bare(reference,stack);
  const stacked = pixels(reference);
  const [px,py] = project(model,0,0,60*model.T).map(Math.floor);
  const center = (py*W+px)*4;
  assert(stacked[center] > 200 && stacked[center+1] < 10, 'upper indicator obscured');
  bare(reference,stack.toReversed());
  compare(pixels(reference),stacked,'Depth order across different tile units');
  paint(frame, bank);
  const settled = pixels(frame);
  bare(reference, bank);
  const control = pixels(reference);
  let shadow = 0, opaque = 0;
  for (let i = 0; i < control.length; i += 4) {
    if (control[i + 3] === 255) {
      // Include the painted rim and every opaque sample along seams.
      assert(settled[i] === control[i] && settled[i + 1] === control[i + 1] &&
        settled[i + 2] === control[i + 2], 'Cast shadow on a tile');
      opaque++;
    } else if (control[i + 3] === 0 && settled[i + 3] > 15) shadow++;
  }
  assert(opaque > 4000 && shadow > 1000, 'Missing tile bodies or felt shadows');
  assert(settled[3] === 0, 'The background must stay transparent');

  // Only pose values survive a state refresh. Use fresh objects on each
  // frame, then interrupt the flight before, during and after contact.
  for (const seat of seats) {
    const active = seat * 4 + 1, tile = bank[active];
    const source = place(seat, 0, 110, {tip:-90, z:U*model.A/2, code:tile.code, angle:-90*seat});
    const pose = planRelease(model, source, tile);
    assert(pose, 'Sample should fit at seat ' + seat);
    const [cx, cy] = project(model, tile.x, tile.y, 2 * zOrigin);
    const p = 4 * (Math.floor(cy) * W + Math.floor(cx));
    assert(settled[p] === [245, 203, 245, 248][seat] && settled[p + 1] === (seat === 3 ? 76 : 0),
      'Seat ' + seat + ' lost the red mark or its discard state');
    const extents = Array.from({ length: 21 }, (_, i) => bounds(model, pose(i / 20)));
    const pad = 52;
    const x = Math.floor(Math.min(...extents.map(b => b.x0))) - pad;
    const y = Math.floor(Math.min(...extents.map(b => b.y0))) - pad;
    const box = [x, y, Math.ceil(Math.max(...extents.map(b => b.x1))) + pad - x,
      Math.ceil(Math.max(...extents.map(b => b.y1))) + pad - y];
    const fresh = createCompositor(model, marks, ['m0']);
    const rest = bank.filter((_, i) => i !== active);
    // A lifted tile may obscure a more distant neighbour. Verify that
    // the moving rim never reaches an existing face closer to the camera.
    bare(reference, rest.filter(t => t.y > tile.y));
    const neighbours = pixels(reference);
    for (const t of [0, .05, .5, .75, .8, .85, .95, 1]) {
      const move = pose(t);
      paint(frame, bank.map(v => ({ ...v })), box, active, move);
      const output = pixels(frame);
      if (t === 0) {
        assert(output[p] < 60, 'Moving tile still visible at landing position');
        // The shadow must move onto exposed felt at release. A tile
        // drawn over a fixed shadow at the final position fails this.
        let displaced = 0;
        for (let i = 0; i < output.length; i += 4) {
          if (settled[i + 3] === 0 && !output[i] && output[i + 3] > 15) displaced++;
        }
        assert(displaced > 100, 'Missing airborne shadow on seat ' + seat);
      }
      for (let i = 0; i < output.length; i += 4) {
        if (neighbours[i + 3] === 255 && neighbours[i] > 220 && neighbours[i + 1] > 220)
          assert(output[i] === neighbours[i] && output[i + 1] === neighbours[i + 1],
            'Moving rim on the face of a neighbour at seat ' + seat + ', t=' + t);
      }
      // A full redraw of the same pose with no retained shadow must agree
      // with the partial update. Check untouched pixels outside the box too.
      fresh(reference, rest);
      fresh(reference, bank, undefined, active, move);
      compare(output, pixels(reference), 'Seat ' + seat + ', t=' + t, t < 1);
      if (t === .5 || t === .8 || t === 1) {
        paint(frame, bank, box);
        compare(pixels(frame), settled, 'Settled redraw after interruption at ' + t);
      }
    }
    paint(frame, rest, box);
    fresh(reference, rest);
    compare(pixels(frame), pixels(reference), 'Discard removal left a stale shadow', true);
    paint(frame, bank, box);
    compare(pixels(frame), settled, 'Restored discard differs from original');
  }
}

await withGames(async url => {
  for (const name of (process.env.BROWSERS || 'chromium,firefox,webkit').split(',')) {
    const browser = await ({ chromium, firefox, webkit })[name].launch();
    try {
      const page = await browser.newPage();
      await page.route('**/physical-test.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
      await page.goto(url + 'physical-test.html');
      await page.evaluate(check);
      console.log(name, 'physical discard compositor, seams, moving shadows and restoration passed');
    } finally {
      await browser.close();
    }
  }
});
