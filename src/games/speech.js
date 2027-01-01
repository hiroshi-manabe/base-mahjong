// The same optional slots drive Level 1 validation and both character books.
// Greetings, familiar pairs and formal calls are supplied separately.
const groups = {
  rest: { idle: '雑談', stall: '連続ツモ切り', repeat: '同牌の連打', dora: 'ドラの手出し',
    drawnDora: 'ドラのツモ切り', lockedDora: '立直後のドラ切り', kanDora: '槓ドラが乗ったとき' },
  call: { call: '鳴き', doraPon: 'ドラポン', doraTaken: 'ドラをポンされたとき', redPon: '赤五を含むポン',
    daiminkan: '大明槓', ankan: '暗槓', kakan: '加槓', north: '北抜きが3枚以上' },
  riichi: { riichi: '立直', chase: '追いかけ立直', chased: '追いかけられたとき' },
  win: { win: '和了' },
  yakuman: { yakuman: '役満' },
};
export const dialogueKinds = Object.values(groups).flatMap(group => Object.keys(group));

// Asset discovery, the character book and the table resolve the same recording.
// The roster ID still selects the character's own script and cue sheet.
export function voicePath(speech, id) {
  const recording = speech?.ids && Object.hasOwn(speech.ids, id) ? speech.ids[id] : id;
  return speech?.voices?.replace('{id}', recording);
}

export function speechFor({players: roster, dialogue, speech, sourceDialogue, languageAudio}) {
  const {lines = {}, familiar = {}} = dialogue || {};
  const callsAudio = languageAudio ? languageAudio.calls : speech;
  const lineAudio = languageAudio ? languageAudio.lines : speech;
  const {cues = {}, scriptHash} = lineAudio?.recording || {};
  const sourceScript = id => sourceDialogue ? {...sourceDialogue.lines?.[id], familiar:Object.values(sourceDialogue.familiar?.[id] ?? {})} : scriptFor(id);
  const scriptFor = id => ({ ...lines[id], familiar:Object.values(familiar[id] || {}) });
  // A shared avatar should not double the chance of greeting that character.
  const tableGreetings = (id,players) => [...new Set(players.map(p => p?.characterId))]
    .map(other => familiar[id]?.[other]).filter(Boolean);
  const calls = ['チー', 'ポン', 'カン', 'リーチ', 'ロン', 'ツモ', 'テンパイ', 'ノーテン'];

  // Player-only voices stop after the eight calls. Guests append a greeting
  // to the same file and can also have a separate conversation recording.
  function voiceFile(id) {
    if (roster.some(person => person.id === id)) return voicePath(callsAudio,id);
  }

  const dialogueFile = id => voicePath(lineAudio,id);

  function lineClip(id, trigger, text) {
    const file = trigger === 'formal' ? voiceFile(id) : dialogueFile(id);
    if (!file) return;
    if (trigger === 'greeting' && roster.find(p => p.id === id)?.greeting) return { file, offset: 8 };
    if (trigger === 'formal') {
      const offset = calls.indexOf(text);
      if (offset >= 0) return { file, offset, duration: offset < 6 ? .52 : 1 };
      return;
    }
    const script = sourceScript(id);
    if (trigger === 'idle' && script.familiar.includes(text)) trigger = 'familiar';
    const index = script[trigger]?.indexOf(text);
    const span = cues[id]?.[trigger]?.[index];
    if (span) return { file: file + '-dialogue', offset: span[0] / 1000, duration: span[1] / 1000 };
  }

  // Let listeners find even the rarest clips without playing a specific hand.
  function auditions(person, pose) {
    const s = scriptFor(person.id);
    const selection = Object.entries(groups[pose] || {})
      .filter(([kind]) => s[kind]?.length)
      .map(([kind, label]) => [label, kind, s[kind]]);
    if (pose === 'rest' && s.familiar.length) selection.push(['顔なじみ', 'familiar', s.familiar]);
    if (pose === 'rest' && person.greeting && lineAudio?.voices) selection.unshift(['挨拶', 'greeting', [person.greeting]]);
    if (!callsAudio?.voices) return selection;
    if (pose === 'rest') {
      selection.push(['流局', 'formal', calls.slice(6)]);
    }
    if (pose === 'call') selection.push(['発声', 'formal', calls.slice(0, 3)]);
    if (pose === 'riichi') selection.push(['発声', 'formal', calls.slice(3, 4)]);
    if (pose === 'win') selection.push(['発声', 'formal', calls.slice(4, 6)]);
    return selection;
  }
  return { voiceFile,dialogueFile,lineClip,auditions,lines,familiar,cues,scriptHash,scriptFor,tableGreetings };
}
