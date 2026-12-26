// Opt in individual demonstrations. The development catalog can also contain
// incomplete or diagnostic games which must never follow these into the site.
export const entries = {
  journey: {
    kind:'物語と課題対局',
    about:'朝凪行きの終列車。最後の一枚の切符を懸けて、駅に集まった三人と卓を囲みます。',
    hint:'「物語」で二章の旅を始めるか、「課題対局」で全五問から一つ選びます。最初の課題で三色同順を完成させると、凛をフリー対局に迎えられます。',
    note:'物語の進行は台本、対局者の交代は JavaScript で指定しています。課題対局は配牌、ツモ順、対戦相手、達成条件を設定ファイルに記述します。',
    file:'stations.json',
    sample:stages => stages.find(s=>s.id==='crossing'),
  },
  slate: {
    kind:'山牌と視点',
    about:'四辺の山から牌が減っていく卓。下の「点差」で、ほかの三人との点差を確認できます。',
    hint:'「すぐ打つ」で一局戦へ。手前の山と奥の山の大きさ、ドラ表示牌の位置、打牌が進んだときの山の残り方を見比べてください。',
    note:'山、手牌、河を同じ視点から描きます。卓の配置とカメラを設定し、点差パネルは scores.js で追加しています。',
    file:'game.json',
    sample:({table:t})=>({table:{resolution:t.resolution,wall:t.wall,wallOptions:t.wallOptions,rendering:{camera:t.rendering.camera}}}),
  },
  voltage: {
    kind:'実況と演出',
    about:'実況が流れる横長の卓。立直や和了のたびに、光とカットインが対局を彩ります。',
    hint:'対局中は右上の実況欄に注目してください。ロンとツモでは異なる光の演出が入ります。',
    note:'和了の光は設定で選び、打牌の周りの光は arc.js で描画します。対局の進行と得点計算は共通です。',
    file:'game.json',
    sample:({table,extensions})=>({table:{effects:table.effects},extensions:extensions.filter(e=>e.target==='table.renderer')}),
  },
  atelier: {
    kind:'打牌の補助',
    about:'手牌と同じ牌や、立直に対する安全牌を卓上に表示。ドラが増えるときの演出も変わります。',
    hint:'手牌を選んで同じ牌の強調を確認できます。満貫以上のロンには落雷、ツモには光の輪が現れます。役満には専用の設定があります。',
    note:'打牌の補助、和了の種類や打点に応じた演出、立直棒の画像と動きは、すべて静的な設定です。',
    file:'game.json',
    sample:({table})=>({table:{assists:table.assists,effects:{win:table.effects.win,stick:table.effects.stick}}}),
  },
  artwork: {
    kind:'画像で作るタイトル',
    about:'藍染めを思わせるタイトル画面。縦と横で背景が切り替わり、ボタンの配置も変わります。',
    hint:'タイトルでウィンドウの縦横比を変えてみてください。対局を中断すると「つづきから」の見た目が変わります。',
    note:'背景の原寸に合わせてボタンの位置と大きさを指定します。ボタンは通常時と押したときの画像を持ち、キーボードでも選べます。',
    file:'screens.json',
    sample:({title})=>({title:{template:title.template,portrait:title.portrait}}),
  },
};
