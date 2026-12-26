// node scripts/level2-study/solid-reference.mjs scene.json output.png [side.png]
// node scripts/level2-study/solid-reference.mjs scene.json atlas.png --atlas
// Requires C++17 and ImageMagick 7. Use DRAFT=1 for a quick layout check.
// All positions are solid centres in world pixels. The felt is z=0, toward
// the player is +y, pitch is measured from overhead and yaw is clockwise.
// Standing tiles accept lean in degrees toward the table centre. Supply
// their final centre height after allowing for the rounded bottom edge.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dimensions } from '../rack-study/plan.mjs';

const args = process.argv.slice(2);
const atlas = args.includes('--atlas');
const [source, target, side] = args.filter(arg => arg !== '--atlas');
if (!target || (atlas && (side || !/\.png$/i.test(target))))
  throw Error('Expected scene.json output.png [side.png | --atlas]');
const metadata = target.replace(/\.png$/i, '.json');
if (atlas && resolve(metadata) === resolve(source)) throw Error('Choose an atlas name distinct from the scene');
const scene = JSON.parse(readFileSync(source, 'utf8'));
const { width, height, camera, unit, finish, tiles } = scene;
const { cx, cy, f, pitch } = camera;
const { aspect, thickness, roll, corner, drop = roll, backRoll = roll, backDrop = drop } = {...dimensions, ...scene.dimensions};
const { endRoll = roll, endDrop = drop } = scene.dimensions ?? {};
const inset = scene.insetSections === true;
const polish = scene.polish ?? 0;
const sampleScale = scene.sampleScale ?? 1;
const sideBounds = scene.sideBounds ?? [0,0];
if (!Array.isArray(sideBounds) || sideBounds.length !== 2 || !sideBounds.every(Number.isFinite)
    || (scene.sideBounds && sideBounds[1] <= sideBounds[0])) throw Error('Invalid side camera bounds');
if (!Number.isFinite(sampleScale) || sampleScale <= 0 || (atlas && sampleScale !== 1))
  throw Error('Invalid camera sample scale');
if (!Number.isFinite(polish) || polish < 0 || polish > 1) throw Error('Invalid polish');
if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= 8192) ||
    ![aspect,thickness,roll,corner,drop,backRoll,backDrop,endRoll,endDrop].every(n => Number.isFinite(n) && n > 0) ||
    corner < Math.max(roll,backRoll) || 2 * corner >= Math.min(1,aspect) ||
    2 * Math.max(drop,backDrop,endDrop) >= thickness ||
    (inset ? roll>=corner || endRoll+corner-roll>=aspect/2
           : (endRoll!==roll || endDrop!==drop) && Math.max(roll,endRoll)>=corner) ||
    ![cx, cy, f, pitch, unit].every(Number.isFinite) || unit <= 0 || f <= 0 || pitch < 0 || pitch >= 90 ||
    !/^#[a-f\d]{6}$/i.test(finish) || !Array.isArray(tiles) || !tiles.length || tiles.length > 320)
  throw Error('Invalid scene dimensions, camera, finish or tile count');
const rgb = finish.slice(1).match(/../g).map(value => parseInt(value, 16));
const svg = atlas ? '' : readFileSync(new URL('../../public/tiles/faces.svg', import.meta.url), 'utf8');
const faces = new Map([...svg.matchAll(/<symbol id="([mpsz]\d)"[^>]*>([\s\S]*?)<\/symbol>/g)]
  .map(([, code, body]) => [code, body.match(/data:image\/webp;base64,([^"]+)/)?.[1]]));
const codes = atlas ? [] : [...new Set(tiles.map(t => t.code).filter(c => c !== '_' && c !== 'z5'))];
const rows = tiles.map(({ x, y, z, angle, pose, code, lean = 0 }, i) => {
  const index = ['up', 'standing', 'down'].indexOf(pose);
  if (index < 0 || ![x, y, z, angle, lean].every(Number.isFinite) || (lean && pose !== 'standing') ||
      (!atlas && code !== '_' && code !== 'z5' && !faces.get(code)))
    throw Error('Invalid tile at index ' + i);
  return [x, y, z, angle, index, codes.indexOf(code), lean];
});

// Reuse the same renderer across all scenes and shape variants. Publish
// the compiled binary atomically if several workers start together.
function renderer() {
  const cxx = process.env.CXX || 'c++';
  const flags = ['-std=c++17', '-O3', '-pthread'];
  const sources = ['solid-reference.cpp', '../rack-study/trace.cpp', '../rack-study/light.h']
    .map(path => fileURLToPath(new URL(path, import.meta.url)));
  const hash = createHash('sha256').update(JSON.stringify([process.platform,process.arch,cxx,flags]));
  for (const source of sources) hash.update(readFileSync(source));
  const cache = fileURLToPath(new URL('../../node_modules/.cache/solid-reference/', import.meta.url));
  const bin = join(cache,hash.digest('hex'));
  if (!existsSync(bin)) {
    mkdirSync(cache,{recursive:true});
    const work = mkdtempSync(join(cache,'compile-'));
    try {
      const tmp = join(work,'render');
      execFileSync(cxx,[...flags,sources[0],'-o',tmp]);
      renameSync(tmp,bin);
    } finally { rmSync(work,{recursive:true,force:true}); }
  }
  return bin;
}

const dir = mkdtempSync(join(tmpdir(), 'solid-reference-'));
try {
  const marks = codes.map(code => {
    const filename = code + '.webp';
    writeFileSync(join(dir, filename), Buffer.from(faces.get(code), 'base64'));
    return filename;
  });
  if (marks.length) execFileSync('magick',
    [...marks, '-resize', '240x320!', '-append', '-depth', '8', 'rgba:marks.raw'], { cwd: dir });
  const bin = renderer();
  const samples = process.env.DRAFT === '1' ? [1, 3] : [3, 8];
  function draw(file, h, args) {
    const input = [width, h, ...samples, aspect, thickness, roll, corner, drop, backRoll, backDrop, endRoll, endDrop, Number(inset), polish, cx, cy, f, pitch,
      unit, sampleScale, ...sideBounds, ...rgb, codes.length, rows.length, ...rows.flat()].join(' ');
    const output = execFileSync(bin, args, { cwd: dir, input, encoding:'utf8' });
    mkdirSync(dirname(file), { recursive: true });
    let size = width + 'x' + h;
    if (atlas) {
      const [[w,h], ...cells] = output.trim().split('\n').map(line => line.split(' ').map(Number));
      if (cells.length !== tiles.length) throw Error('Incomplete atlas');
      size = w + 'x' + h;
      const entries = cells.map(([x,y,sx,sy,w,h]) => ({x,y,sx,sy,w,h}));
      writeFileSync(metadata,JSON.stringify({width:w,height:h,tiles:entries})+'\n');
    }
    execFileSync('magick', ['-size', size, '-depth', '8', 'rgba:render.rgba',
      'PNG32:' + resolve(file)], { cwd: dir });
  }
  draw(target, height, atlas ? ['atlas'] : []);
  if (side) draw(side, Math.max(1, Math.round(width / 4)), ['side']);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
