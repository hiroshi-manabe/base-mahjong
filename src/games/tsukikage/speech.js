import { roster } from './roster.js';
import { scriptFor } from './dialogue-lines.js';
import { cues } from './cues.js';

const calls = ['チー', 'ポン', 'カン', 'リーチ', 'ロン', 'ツモ', 'テンパイ', 'ノーテン'];

// The declaration file is small and serves all eight formal calls plus
// the greeting. The longer conversation recording is optional.
export function voiceFile(id) {
  if (roster.some(person => person.id === id)) return 'tsukikage/voice/' + id;
}

export function lineClip(id, trigger, text) {
  const file = voiceFile(id);
  if (!file) return;
  if (trigger === 'greeting') return { file, offset: 8 };
  if (trigger === 'formal') {
    const offset = calls.indexOf(text);
    if (offset >= 0) return { file, offset, duration: offset < 6 ? .52 : 1 };
    return;
  }
  const script = scriptFor(id);
  if (trigger === 'idle' && script.familiar.includes(text)) trigger = 'familiar';
  const index = script[trigger]?.indexOf(text);
  const span = cues[id][trigger]?.[index];
  if (span) return { file: file + '-dialogue', offset: span[0] / 1000, duration: span[1] / 1000 };
}

// Let listeners find even the rarest clips without playing a specific hand.
export function auditions(person, pose) {
  const s = scriptFor(person.id);
  if (pose === 'rest') return [
    ['挨拶', 'greeting', [person.greeting]],
    ['雑談', 'idle', s.idle], ['顔なじみ', 'familiar', s.familiar],
    ['足踏み', 'stall', s.stall], ['ドラ切り', 'dora', s.dora], ['流局', 'formal', calls.slice(6)],
  ];
  const labels = { riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' };
  const selection = [[labels[pose], pose, s[pose]]];
  if (pose === 'call') selection.push(['発声', 'formal', calls.slice(0, 3)]);
  if (pose === 'riichi') selection.push(['発声', 'formal', calls.slice(3, 4)]);
  if (pose === 'win') selection.push(['発声', 'formal', calls.slice(4, 6)]);
  return selection;
}
