// After npm run build, verify the media shipped in dist/ with Chromium.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { roster } from '../src/games/tsukikage/roster.js';
import { lineClip, auditions } from '../src/games/tsukikage/speech.js';

// Check the bytes shipped to players, independently of which voices or
// rare hands a single match happens to exercise.
async function checkMedia(page) {
  const files = {};
  const poses = ['rest', 'riichi', 'call', 'win', 'yakuman'];
  for (const person of roster) {
    for (const pose of poses) {
      for (const [, kind, choices] of auditions(person, pose)) {
        for (const text of choices) {
          const { file, offset, duration } = lineClip(person.id, kind, text);
          (files[file] ??= []).push({ offset, duration, text });
        }
      }
    }
  }
  const pictures = roster.flatMap(({ id }) =>
    [...poses, 'face', 'happy', 'sad', 'standing'].map(pose => id + '-' + pose));
  const checked = await page.evaluate(async ({ files, pictures }) => {
    const context = new OfflineAudioContext(1, 1, 24000);
    let count = 0;
    for (const [file, clips] of Object.entries(files)) {
      const response = await fetch('audio/' + file + '.mp3');
      if (!response.ok) throw Error(response.status + ' ' + response.url);
      const audio = await context.decodeAudioData(await response.arrayBuffer());
      const samples = audio.getChannelData(0);
      for (const { offset, duration, text } of clips) {
        const end = duration ? offset + duration : audio.duration;
        if (end > audio.duration + .005 || !samples.subarray(offset * audio.sampleRate, end * audio.sampleRate)
          .some(sample => Math.abs(sample) > .05)) throw Error('Silent or incomplete ' + file + ' ' + text);
        count++;
      }
    }
    for (let i = 0; i < pictures.length; i += 6) {
      await Promise.all(pictures.slice(i, i + 6).map(async picture => {
        const image = new Image();
        image.src = 'art/tsukikage/' + picture + '.webp';
        await image.decode().catch(cause => { throw Error('Could not decode ' + image.src, { cause }); });
        if (picture.endsWith('-standing') && image.naturalHeight !== 2 * image.naturalWidth)
          throw Error('Standing artwork must fit a 1:2 frame: ' + picture);
        if (/-(happy|sad)$/.test(picture) && image.naturalHeight !== image.naturalWidth)
          throw Error('Reaction portrait must be square: ' + picture);
      }));
    }
    return count;
  }, { files, pictures });
  assert.equal(checked, 624);
  assert.equal(pictures.length, 144);
  console.log('chromium: decoded ' + checked + ' Tsukikage clips and ' + pictures.length + ' images');
}

const server = await preview({ base: '/base-mahjong/', preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    // Same document and relative paths as touch play, without booting a match.
    await page.goto(new URL('viewport.html', server.resolvedUrls.local[0]).href);
    await checkMedia(page);
  } finally { await browser.close(); }
} finally { await server.close(); }
