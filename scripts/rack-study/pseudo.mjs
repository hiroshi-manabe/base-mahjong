import { chromium, webkit } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { paint } from './paint.mjs';

const output = resolve(process.argv[2] || 'test-results/rack-study');
const file = name => join(output, name);
const data = JSON.parse(readFileSync(file('sprites.json')));
const svg = readFileSync(new URL('../../public/tiles/faces.svg', import.meta.url), 'utf8');
const faces = Object.fromEntries(
  [...svg.matchAll(/<symbol id="([mpsz]\d)"[^>]*>([\s\S]*?)<\/symbol>/g)].map(([, code, body]) => [
    code,
    body.match(/data:image\/webp;base64,[^"]+/)?.[0],
  ]),
);
for (const { pieces } of data.tables)
  for (const { code } of pieces)
    assert(code === '_' || code === 'z5' || faces[code], 'Missing engraving ' + code);
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url()));
  // Keep an inspectable, unbundled copy of the actual mock renderer.
  const demo = readFileSync(new URL('./board.html', import.meta.url), 'utf8')
    .replace('@@PAINT@@', paint.toString())
    .replace('@@CELLS@@', JSON.stringify(data))
    .replace('@@MARKS@@', JSON.stringify(faces));
  writeFileSync(file('board.html'), demo);
  for (const { key, pieces } of data.tables) {
    const url = pathToFileURL(file('board.html'));
    url.searchParams.set('preset', key);
    await page.goto(url.href);
    await page.waitForFunction(() => document.body.dataset.painted === 'yes');
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('[data-id]').count(), pieces.length);
    const name = key + (engine === webkit ? '-webkit' : '-pseudo');
    await page.screenshot({ path: file(name + '.png') });
    execFileSync('magick', [file(name + '.png'), '-resize', '1152x', file(name + '-small.png')]);
    console.log(name, pieces.length, 'tile bodies');
  }
} finally {
  await browser.close();
}
