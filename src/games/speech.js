export function speechFor({players: roster, dialogue, speech}) {
  const {lines = {}, familiar = {}} = dialogue || {};
  const {cues = {}, scriptHash} = speech?.recording || {};
  const scriptFor = id => ({ ...lines[id], familiar:Object.values(familiar[id] || {}) });
  // A shared avatar should not double the chance of greeting that character.
  const tableGreetings = (id,players) => [...new Set(players.map(p => p?.characterId))]
    .map(other => familiar[id]?.[other]).filter(Boolean);
  const calls = ['チー', 'ポン', 'カン', 'リーチ', 'ロン', 'ツモ', 'テンパイ', 'ノーテン'];

  // Player-only voices stop after the eight calls. Guests append a greeting
  // to the same file and can also have a separate conversation recording.
  function voiceFile(id) {
    if (roster.some(person => person.id === id)) return speech?.voices?.replace('{id}',id);
  }

  function lineClip(id, trigger, text) {
    const file = voiceFile(id);
    if (!file) return;
    if (trigger === 'greeting' && roster.find(p => p.id === id)?.greeting) return { file, offset: 8 };
    if (trigger === 'formal') {
      const offset = calls.indexOf(text);
      if (offset >= 0) return { file, offset, duration: offset < 6 ? .52 : 1 };
      return;
    }
    const script = scriptFor(id);
    if (trigger === 'idle' && script.familiar.includes(text)) trigger = 'familiar';
    const index = script[trigger]?.indexOf(text);
    const span = cues[id]?.[trigger]?.[index];
    if (span) return { file: file + '-dialogue', offset: span[0] / 1000, duration: span[1] / 1000 };
  }

  // Let listeners find even the rarest clips without playing a specific hand.
  function auditions(person, pose) {
    const s = scriptFor(person.id);
    if (pose === 'rest') return [
      ['挨拶', 'greeting', person.greeting ? [person.greeting] : []],
      ['雑談', 'idle', s.idle], ['顔なじみ', 'familiar', s.familiar],
      ['足踏み', 'stall', s.stall], ...(s.repeat ? [['同牌の連打', 'repeat', s.repeat]] : []), ['ドラ切り', 'dora', s.dora], ['流局', 'formal', calls.slice(6)],
    ].filter(([, , list]) => list?.length);
    const labels = { riichi: '立直', call: '鳴き', win: '和了', yakuman: '役満' };
    const selection = s[pose]?.length ? [[labels[pose], pose, s[pose]]] : [];
    if (pose === 'call') selection.push(['発声', 'formal', calls.slice(0, 3)]);
    if (pose === 'riichi') selection.push(['発声', 'formal', calls.slice(3, 4)]);
    if (pose === 'win') selection.push(['発声', 'formal', calls.slice(4, 6)]);
    return selection;
  }
  return { voiceFile,lineClip,auditions,lines,familiar,cues,scriptHash,scriptFor,tableGreetings };
}
