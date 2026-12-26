export const sceneNames = {
  title: 'タイトル', lastHand: 'オーラス', riichi: '立直', selfRiichi: '自家の立直', otherRiichi: '他家の立直', chase: '追いかけ立直',
  win: '自分の和了', limit: '自分の満貫以上', lose: '他家の和了', draw: '流局',
  first: '終局・首位', end: '終局・2〜4位',
};

export function musicSelection({ clips, loops, tracks }) {
  // Only accept ids belonging to this game's pool and this type of scene.
  // An absent or stale override always resolves to the scene's original piece.
  function sceneChoice(scene, choices) {
    const key = choices?.[scene];
    if (typeof key !== 'string') return scene;
    if (key === 'off') return key;
    const valid = Object.hasOwn(clips, scene)
      ? Object.hasOwn(clips, key)
      : Object.hasOwn(loops, key) || Object.hasOwn(tracks, key) || key === 'table';
    return valid ? key : scene;
  }

  function trackForScene(scene, selection, linked, choices) {
    if (scene === 'silent' || scene === 'result') return scene;
    if (!linked && scene === 'title') return 'off';
    const key = !linked || scene === 'table' ? 'table' : sceneChoice(scene, choices);
    return key === 'table' ? selection : key;
  }
  return { sceneChoice, trackForScene };
}

export function musicFor(game) {
  const gallery = import.meta.env?.MODE === 'gallery';
  const { clips = {}, loops = {}, tracks = {}, pickups = {}, title = {}, suite = {}, defaultTrack } = game.music || {};
  return {
    musicCache: (gallery ? 'base-mahjong-demo-' : 'base-mahjong-') + game.id + '-music-v1',
    // The pre-rename cache belonged to the original table, now Base.
    legacyMusicCache: !gallery && game.id === 'base' ? 'tsukikage-music-v1' : null,
    defaultTrack, title, suite, clips, loops, tracks,
    pickup: key => pickups[key] || 0,
    ...musicSelection({ clips, loops, tracks }),
  };
}
