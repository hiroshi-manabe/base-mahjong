// Offline recording session. Requires a local VOICEVOX Nemo 0.26 engine
// and ffmpeg on PATH. No synthesis or network speech service in the client.
// Start the engine with --host 127.0.0.1 --port 50237. Run from repo root.
// Pass --avatars-only to remake the declaration-only voices independently.
// Pass --dialogue-only if the cast, declarations and greetings are unchanged.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import roster from '../src/games/tsukikage/players.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import dialogue from '../src/games/tsukikage/dialogue.json' with { type: 'json' };
import { speechFor } from '../src/games/speech.js';
const { scriptFor } = speechFor({ players: roster, dialogue });

// Voice library, pitch (octaves), speed, expression, vocal tract scale.
// Cast follows the character, including a human using this appearance.
const cast = {
  wayfarer:   [10000,  .031, 1.02, 1.02, 1.032],
  fox:        [10005,  .000, 1.00, 1.09, 1.000],
  traveler:   [10001, -.017,  .99,  .97, 1.000],
  crane:      [10007,  .000,  .96,  .96, 1.000],
  owl:        [10000,  .000,  .95,  .94, 1.000],
  rabbit:     [10006,  .041, 1.15, 1.24, 1.032],
  wolf:       [10000, -.033, 1.10,  .85,  .953],
  tanuki:     [10002,  .015, 1.07, 1.26, 1.037],
  calico:     [10008, -.010, 1.01, 1.16,  .987],
  stag:       [10001, -.045,  .91, 1.10,  .947],
  kingfisher: [10004,  .018, 1.12, 1.11, 1.018],
  bear:       [10002, -.064, 1.00, 1.18,  .930],
  ayano:      [10003,  .025,  .99, 1.08, 1.017],
  otter:      [10001,  .054, 1.12, 1.25, 1.052],
  raven:      [10002, -.024,  .96, 1.00,  .996],
  kotone:     [10006, -.041,  .98, 1.02,  .970],
  snow:       [10003, -.027,  .95,  .82,  .979],
};
// Kana and downsteps from Riichi Voice Lexicon. Write the long vowel
// explicitly, as required by the engine's accent_phrases kana endpoint.
const calls = ["チ'イ", "ポ'ン", "カ'ン", "リ'イチ", "ロ'ン", "ツ'モ", "テ'ンパイ", "ノ'オテン"];
// Context-sensitive words from the printed captions. In particular a
// fishing float is ウキ and the pause in the crane's dance is マ.
const readings = new Map([
  ...roster.map(person => [person.name, person.reading]),
  ['明朝は', 'みょうちょうわ'], ['夜道', 'よみち'], ['紐', 'ひも'],
  ['柄は', 'がらは'], ['売り物', 'うりもの'], ['商売上手', 'しょうばいじょうず'],
  ['河', 'カワ'], ['点棒', 'テンボー'], ['一宿', 'イッシュク'],
  ['鈴の音', 'すずのね'], ['行灯', 'あんどん'], ['道が開けた', 'みちがひらけた'],
  ['ここからは一本道だ', 'ここからはイッポンミチだ'], ['間も舞', 'まも舞'],
  ['ひとっ走り', 'ひとっぱしり'],
  ['大商い', 'おおあきない'], ['は後や', 'はあとや'], ['の札', 'のふだ'],
  ['一声', 'ひとこえ'], ['一音', 'イチオン'],
  ['魚影', 'ぎょえい'], ['一息', 'ひといき'], ['一生ぶん', 'いっしょうぶん'],
  ['水面', 'みなも'], ['櫂', 'かい'], ['舵', 'かじ'], ['名品', 'めいひん'],
  ['今宵', 'こよい'], ['一晩', 'ひとばん'], ['灯が', 'あかりが'],
  ['眩しい', 'まぶしい'], ['弾けた', 'はじけた'], ['大鍋', 'おおなべ'],
  ['浮き', 'うき'], ['いい引き', 'いいひき'], ['竿', 'さお'],
  ['その杯、いい品', 'そのさかずき、いいしな'], ['弦', 'げん'],
  ['座布団、十枚', 'ざぶとん、じゅうまい'], ['ひと舞い', 'ひとまい'],
  ['この牌', 'このパイ'], ['同じ牌', 'おなじパイ'], ['速い奴', 'はやいやつ'],
  ['懐かれ', 'なつかれ'], ['柄が', 'がらが'], ['焼き栗', 'やきぐり'],
  ['完品', 'かんぴん'], ['一品', 'ひとしな'],
]);
function spoken(text) {
  let line = text.replaceAll('……', '。');
  for (const [from, to] of readings) line = line.replaceAll(from, to);
  return line;
}
const path = 'public/audio/tsukikage/voice';
const scratch = 'test-results/moon/voice';
mkdirSync(path, { recursive: true });
mkdirSync(scratch, { recursive: true });
const rate = 24000;
const cues = {};
const log = [];
async function engine(action, params, body) {
  const res = await fetch('http://127.0.0.1:50237/' + action + '?' + new URLSearchParams(params), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw Error(await res.text());
  return action === 'synthesis' ? Buffer.from(await res.arrayBuffer()) : res.json();
}
function ffmpeg(input, options) {
  const proc = spawnSync('ffmpeg', ['-v','error','-y',...options], {input, maxBuffer: 8000000});
  if (proc.status !== 0) throw Error(proc.error || String(proc.stderr));
  return proc.stdout;
}

async function record(id, kind, text, index) {
  const [speaker, pitch, speed, expression, scale] = cast[id];
  const formal = kind === 'formal';
  const greeting = kind === 'greeting';
  // Some voices nasalize a word-initial リ. Synthesize the same tap
  // between vowels, then discard the lead-in just before the consonant.
  const leadIn = formal && index === 3 && speaker === 10001;
  // Only a North tile being extracted is read as the tile name ペー.
  const entry = formal ? text : spoken(kind === 'north' ? text.replaceAll('北', 'ペー') : text);
  const q = await engine('audio_query', {speaker, text: formal ? 'リーチ' : entry});
  if (formal) {
    q.accent_phrases = await engine('accent_phrases', { speaker, text: entry, is_kana: true });
    // A nasal after the nucleus can otherwise sound like a flat tenpai.
    const [a, b] = q.accent_phrases[0].moras;
    if (b.pitch) b.pitch = Math.min(b.pitch, a.pitch - (index === 6 ? .18 : .11));
    // Keep the initial tap and long vowel audible in the short riichi
    // slot. Several voices otherwise pronounce it like the number one.
    if (index === 3) {
      const last = q.accent_phrases[0].moras[2];
      const strong = ['wolf', 'bear', 'calico'].includes(id);
      a.consonant_length = leadIn ? .079 : strong ? .082 : .069;
      a.vowel_length = leadIn ? .098 : strong ? .092 : .105;
      a.pitch += leadIn ? .13 : strong ? .21 : .11;
      b.vowel_length = .111;
      b.pitch = a.pitch - .12;
      last.consonant_length = leadIn ? .11 : strong ? .115 : .10;
      last.vowel_length = leadIn ? .069 : strong ? .073 : .068;
      if (leadIn) {
        q.accent_phrases[0].moras.unshift({text: 'ア', vowel: 'a', vowel_length: .098, pitch: a.pitch - .06});
        q.accent_phrases[0].accent = 2;
      }
    }
    q.kana = entry;
  }
  log.push([id, kind, index, text, q.kana].join('\t'));
  q.prePhonemeLength = formal ? .045 : .07;
  q.postPhonemeLength = formal ? .025 : .055;
  q.pauseLengthScale = .73;
  q.pitchScale = pitch + (kind === 'yakuman' ? .035 : kind === 'stall' ? -.021 : 0);
  q.intonationScale = expression * (kind === 'yakuman' || formal ? 1.09 : 1);
  q.speedScale = speed / scale * (formal ? 1.06 : greeting ? .98 : 1.06);
  const limit = formal ? (index < 6 ? .493 : .83) : greeting ? 4.2 : 2.4;
  const samples = Math.floor(limit * rate);
  let pcm;
  for (let i = 0; i < 3; i++) {
    const wav = await engine('synthesis', {speaker, enable_interrogative_upspeak: !formal && text.endsWith('？')}, q);
    pcm = ffmpeg(wav, ['-i','pipe:0','-af','asetrate=' + Math.round(rate * scale) + ',aresample=' + rate, '-f','s16le','pipe:1']);
    if (leadIn) {
      const cut = Math.ceil(rate * .183 / (q.speedScale * scale));
      pcm = Buffer.concat([Buffer.alloc(2 * 720), pcm.subarray(2 * cut)]);
      // Fade the join over 4 ms without losing the release of the tap.
      for (let j = 0; j < 96; j++) {
        const start = 2 * (720 + j);
        pcm.writeInt16LE(Math.round(pcm.readInt16LE(start) * j / 96), start);
      }
    }
    if (pcm.length <= samples * 2) break;
    q.speedScale *= pcm.length / (samples * 2) * 1.04;
  }
  if (pcm.length > samples * 2) throw Error('Line too long: ' + [id, kind, text]);
  // Match the established calls while allowing headroom for MP3 overshoot.
  const wave = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  let peak = 1, power = 0, count = 0;
  for (const v of wave) {
    peak = Math.max(peak, Math.abs(v));
    if (Math.abs(v) > 90) { power += v*v; count++; }
  }
  if (count < 1200) throw Error('Silent clip: ' + [id, kind, text]);
  const gain = Math.min(27500 / peak, (formal ? 4400 : 3700) / Math.sqrt(power / count));
  for (let k = 0; k < wave.length; k++) wave[k] = Math.round(wave[k] * gain);
  return pcm;
}
function save(id, chunks) {
  ffmpeg(Buffer.concat(chunks), ['-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
    '-map_metadata','-1','-codec:a','libmp3lame','-b:a','64k',path+'/'+id+'.mp3']);
}
const checksum = createHash('sha256');
const avatarsOnly = process.argv.includes('--avatars-only');
const dialogueOnly = process.argv.includes('--dialogue-only');
if (avatarsOnly && dialogueOnly) throw Error('Choose --avatars-only or --dialogue-only');
for (const { id, greeting, avatarOnly } of roster) {
  if (avatarsOnly && !avatarOnly) continue;
  if (!dialogueOnly) {
    const callsAndVoice = [];
    for (const [i, call] of calls.entries()) {
      const clip = await record(id, 'formal', call, i);
      callsAndVoice.push(clip, Buffer.alloc(rate * 2 - clip.length));
    }
    if (!avatarOnly) callsAndVoice.push(await record(id, 'greeting', greeting, 0));
    save(id, callsAndVoice);
  }
  if (avatarOnly) continue;
  const script = scriptFor(id);
  checksum.update(JSON.stringify([id, greeting, script]));
  let cursor = 0;
  const parts = [];
  cues[id] = {};
  for (const [kind, variants] of Object.entries(script)) {
    const timings = cues[id][kind] = [];
    for (const [n, line] of variants.entries()) {
      const clip = await record(id, kind, line, n);
      const length = Math.ceil(clip.length / 48);
      timings.push([cursor, length]);
      const gap = 100;
      parts.push(clip, Buffer.alloc((length + gap) * 48 - clip.length));
      cursor += length + gap;
    }
  }
  save(id+'-dialogue', parts);
  console.log(id, cursor, 'ms of table lines');
}
if (!avatarsOnly) writeFileSync('src/games/tsukikage/cues.json',
  JSON.stringify({ cues, scriptHash: checksum.digest('hex') }, null, 2) + '\n');
const readingFile = avatarsOnly ? 'avatar-readings' : dialogueOnly ? 'dialogue-readings' : 'readings';
writeFileSync(scratch + '/' + readingFile + '.tsv', log.join('\n')+'\n');
