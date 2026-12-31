# 参照作品と特徴

[調査一覧](README.md)　·　[資料番号と参照箇所](sources.md)　·　[画面の計測図](diagrams.md)　·　[開発記録の編集方針](../conversations/README.md#収録と編集の方針)

比較調査と開発記録では、比較のためだけに調べた作品には共通の記号を使う。ゲームA と Game A は同じ対象を示す。原則としてシリーズの記号を固定し、機種・版・モードの差は本文に残した。番号や並び順に評価の意味はない。比較中の左右や試作案を表す A、B などは別の記号である。

各行はその作品を調べた理由と観察範囲を示す。調査した全機能を採用したわけではない。採用・見送りの判断は各調査の「ベース麻雀での採用方針」や開発時のやり取りに記載した。「対話」の数字は発言番号を表す。名称調査にだけ登場した作品、麻雀以外の参照例も含む。

[電脳麻将](#game-m)と、コードを直接利用するオープンソースのプロジェクトは実名と出典を示す。比較だけに使った作品は、同じ[資料番号](sources.md)から観察記録をたどれるようにし、名称と取得先の対応表は掲載しない。作者や素材のクレジット、競技規定の出典は明記する。

| 作品 | 形式・環境 | 参照した特徴と着眼点 | 調査・開発記録の例 |
| --- | --- | --- | --- |
| <a name="game-a"></a>ゲームA | ブラウザ・PCの対戦／牌譜 | 山が残る遠近卓で牌の寸法、接する縁、打牌の前後関係を測定。牌譜で河の3段目の延長と大明槓4組を検証し、通常時の余白と例外時の重なりを分けて考えた。牌譜の山と待ちの対応版を確認した。 | [チーとポンに使う手牌の選択](call-selection.md) · [対話506](../conversations/075-call-selection.md#turn-506) · [牌譜で見るツモ順と山の残り枚数](replay-wall.md) · [牌譜で一打を指定し、その局面から打ち直す](replay.md) · [計測図](diagrams.md#game-a) · [デスクトップの遠近感と河の間隔](desktop-perspective.md) · [卓枠の見せ方と表示領域](table-rails.md) · [長い河、大明槓4組と山牌の配置](long-rivers-and-walls.md) · [局の開始と延長条件](round-rules.md) · [対局成績の範囲と分母](statistics.md) · [対話171](../conversations/027-tile-sides.md#turn-171) |
| <a name="game-b"></a>ゲームB | キャラクターのいるオンライン卓 | 四席の河に小さな回転差がある。段と席ごとに測り、遠近表示でのばらつきの目安にした。友人戦への入口や三人打ちの空席、人物演出も比較した。牌譜では配牌とツモ山の読み方を調べた。 | [ツモ・副露・倒牌で手を出す場面](hand-actions.md) · [牌譜で見るツモ順と山の残り枚数](replay-wall.md) · [計測図](diagrams.md#game-b) · [デスクトップの遠近感と河の間隔](desktop-perspective.md) · [作品別の卓の寸法と演出の位置](level2-layout.md) · [ドラの重複とドラ切り](dora-effects.md) · [対局中と局終了時のキャラクター画像](player-portraits.md) · [三人打ちの空席と抜き北の表示](sanma-ui.md) · [対話317](../conversations/044-river-renderer.md#turn-317) · [対話486](../conversations/071-hand-actions.md#turn-486) · [対話487](../conversations/071-hand-actions.md#turn-487) |
| <a name="game-c"></a>ゲームC | アーケード・PC・モバイルの対戦 | 操作支援の切替、和了可能の予告、発声後の光、席順を保った点棒移動を区別した。対局開始からの経過時間も測定した。牌譜でのツモ予定牌と残り牌数の示し方を調べた。 | [ツモ・副露・倒牌で手を出す場面](hand-actions.md) · [牌譜で見るツモ順と山の残り枚数](replay-wall.md) · [計測図](diagrams.md#game-c) · [タイトル、着席、配牌、精算の画面遷移と所要時間](game-transitions.md) · [作品別の卓の寸法と演出の位置](level2-layout.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [打牌前の待ち牌と和了点の表示](wait-previews.md) · [対局成績の範囲と分母](statistics.md) · [対話290](../conversations/040-cpu.md#turn-290) · [対話486](../conversations/071-hand-actions.md#turn-486) · [対話487](../conversations/071-hand-actions.md#turn-487) |
| <a name="game-d"></a>ゲームD | スマートフォン・タブレットの対局 | 四家の持ち点を卓の中央に集め、鳴きと和了の操作を大きく出す。手牌と河の面積配分、強さと打ち筋の区別、指定役などの課題を検討した。 | [計測図](diagrams.md#game-d) · [卓の配置と表示領域](table-layout.md) · [デスクトップの遠近感と河の間隔](desktop-perspective.md) · [フリー対局の選択画面と作品内のテーマ](free-play.md) · [四人打ちの課題対局と特殊能力](mahjong-powers.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [対話166](../conversations/026-desktop-perspective.md#turn-166) |
| <a name="game-e"></a>ゲームE | アーケード・モバイルの対戦 | 和了時の雷や音、局面別の曲と、同牌の強調や成績表示を比較した。CPUの判断材料を自分の手牌と公開情報に限る説明も参照した。 | [場面別のBGMと発声・効果音](music-and-sound.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [対局成績の範囲と分母](statistics.md) · [三人打ちの北抜き、支払いと終局条件](sanma-rules.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [対話276](../conversations/038-dialogue-and-orientation.md#turn-276) |
| <a name="game-f"></a>ゲームF | キャラクターのいるオンライン卓 | 人物と捨て牌の配置、倒牌時の移動量、鳴きやドラに反応する音声を比較した。発声と文字を同時に確認できるかを分けて記録した。 | [ツモ・副露・倒牌で手を出す場面](hand-actions.md) · [デスクトップの遠近感と河の間隔](desktop-perspective.md) · [荒牌流局で手牌を倒す動き](draw-reveal-motion.md) · [ドラの重複とドラ切り](dora-effects.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [対話166](../conversations/026-desktop-perspective.md#turn-166) · [対話486](../conversations/071-hand-actions.md#turn-486) · [対話487](../conversations/071-hand-actions.md#turn-487) |
| <a name="game-g"></a>ゲームG | 人物演出を重視するアーケード対戦 | 卓の脇に出る人物、画面を横切る演出、対局者同士の掛け合いを比較した。平常時と和了時での牌の厚みの見え方も調べた。 | [対局中と局終了時のキャラクター画像](player-portraits.md) · [対局者のセリフを入れる場面](character-dialogue.md) · [和了演出での牌の厚み](winning-tile-depth.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [対話250](../conversations/037-free-play.md#turn-250) |
| <a name="game-h"></a>ゲームH | 実卓の所作を取り入れたオンライン対戦 | ツモ切りと手出しの区別、河の不ぞろいな置き方、手牌と副露の寸法を比較した。卓の表示方式とルール設定も調べた。 | [チーとポンに使う手牌の選択](call-selection.md) · [対話506](../conversations/075-call-selection.md#turn-506) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [対局中と局終了時のキャラクター画像](player-portraits.md) · [立直に必要な持ち点と飛び終了](riichi-points.md) · [三人打ちの北抜き、支払いと終局条件](sanma-rules.md) · [対話049](../conversations/006-table-layout.md#turn-049) |
| <a name="game-i"></a>ゲームI | 特殊能力のある家庭用・PCの四人卓 | 卓の輪郭、中央の台形、手牌枠、四席の肖像と能力の残量表示を部品ごとに測定。外接矩形だけでは隠れる形の違いを確認した。 | [チーとポンに使う手牌の選択](call-selection.md) · [対話506](../conversations/075-call-selection.md#turn-506) · [計測図](diagrams.md#game-i) · [作品別の卓の寸法と演出の位置](level2-layout.md) · [四人打ちの課題対局と特殊能力](mahjong-powers.md) · [対局中と局終了時のキャラクター画像](player-portraits.md) · [フリー対局の選択画面と作品内のテーマ](free-play.md) · [鳴かれた捨て牌の表示](called-discards.md) · [対話330](../conversations/045-character-reactions.md#turn-330) |
| <a name="game-j"></a>ゲームJ | モバイルの対局・イベント戦 | 縦長の対局画面と横長の選択画面を個別に測定。画面ごとに異なる基準寸法と操作位置を扱った。 | [計測図](diagrams.md#game-j) · [作品別の卓の寸法と演出の位置](level2-layout.md) · [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-k"></a>ゲームK | PC・モバイルの対戦 | 対局中の人物と発声、打ち筋の表示、成績や点数設定を比較。PC版とモバイル版で観察できた範囲を区別した。 | [ツモ・副露・倒牌で手を出す場面](hand-actions.md) · [対局者のセリフを入れる場面](character-dialogue.md) · [対局成績の範囲と分母](statistics.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [対局中の座席、名前、自風の対応](seat-identity.md) · [対話338](../conversations/047-statistics.md#turn-338) · [対話487](../conversations/071-hand-actions.md#turn-487) |
| <a name="game-l"></a>ゲームL | オンラインRPG内の麻雀 | 対局に入る手順、ツモ切りと鳴かれた牌の印、流局時の聴牌表示を比較。版ごとに表示と発声の確認範囲が異なる。 | [手出しとツモ切りの区別](discard-cues.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [卓の配置と表示領域](table-layout.md) · [鳴かれた捨て牌の表示](called-discards.md) · [対話102](../conversations/012-seat-identity.md#turn-102) |
| <a name="game-m"></a>[電脳麻将](https://github.com/kobalab/Majiang) | ブラウザ対局（Majiang） | ベース麻雀は電脳麻将と同じ majiang-core と majiang-ai を使用する。アプリの開始手順、鳴かれた牌の表示、手牌と副露の縮尺、編集中の牌譜を再生する手順を調べた。 | [牌譜で一打を指定し、その局面から打ち直す](replay.md) · [鳴かれた捨て牌の表示](called-discards.md) · [CPUの局収支、最終順位と公開情報の使い分け](cpu-decisions.md) · [手牌の大きさと副露の配置](hand-and-meld-size.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [局の開始と延長条件](round-rules.md) · [対話240](../conversations/035-base-mahjong.md#turn-240) |
| <a name="game-n"></a>ゲームN | 家庭用麻雀シリーズ | 現在の親と起家を別の印で示す例。CPUの性格や人物選択、立直操作を機種別に比較した。 | [対話238](../conversations/035-base-mahjong.md#turn-238) · [対話045](../conversations/006-table-layout.md#turn-045) |
| <a name="game-o"></a>ゲームO | 出演者を選べるモバイル対戦 | 対局者に伴う音声と卓・立直棒の装飾を別に選ぶ例。流局の発声、手牌の開示、精算を映像で比較した。 | [麻雀ゲームの演出・操作支援とレベル1の設定範囲](level1-effects.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [商用リーチ麻雀ゲームのタイトル・対局選択](../research-commercial.md) · [対話154](../conversations/024-presentation-effects.md#turn-154) · [対話276](../conversations/038-dialogue-and-orientation.md#turn-276) |
| <a name="game-p"></a>ゲームP | Windows用のCPU対局 | 打ち筋から対戦相手を選ぶ。打牌候補ごとに待ち・枚数・役と点数を確かめる手順を比較した。 | [チーとポンに使う手牌の選択](call-selection.md) · [対話506](../conversations/075-call-selection.md#turn-506) · [打牌前の待ち牌と和了点の表示](wait-previews.md) · [鳴かれた捨て牌の表示](called-discards.md) · [対話238](../conversations/035-base-mahjong.md#turn-238) · [対話082](../conversations/009-tile-geometry.md#turn-082) |
| <a name="game-q"></a>ゲームQ | 歴史上の人物と打つ旧作シリーズ | 人物の顔の横に雑談を吹き出しで出し、表情を変える。名前の登録操作も別の移植版で確認した。 | [対局者のセリフを入れる場面](character-dialogue.md) · [対局中と局終了時のキャラクター画像](player-portraits.md) · [フリー対局の選択画面と作品内のテーマ](free-play.md) · [対話275](../conversations/038-dialogue-and-orientation.md#turn-275) · [対話250](../conversations/037-free-play.md#turn-250) |
| <a name="game-r"></a>ゲームR | 人物と対戦するモバイル作品 | 半透明の発言欄を各席の近くに出す。発言中に河が見える範囲と、和了時の表情の変化を調べた。 | [対局者のセリフを入れる場面](character-dialogue.md) · [対局中と局終了時のキャラクター画像](player-portraits.md) · [対話276](../conversations/038-dialogue-and-orientation.md#turn-276) · [対話275](../conversations/038-dialogue-and-orientation.md#turn-275) |
| <a name="game-s"></a>ゲームS | CPUと対戦するアプリ | CPUの強さとルールをタイトルの設定に置く。成績の区分、風牌と三元牌の役名の扱いも比較した。 | [対局成績の範囲と分母](statistics.md) · [役牌の表示と読み上げ](yaku-voices.md) · [タイトル、着席、配牌、精算の画面遷移と所要時間](game-transitions.md) · [麻雀ゲームの入口を比べる](../research-other.md) · [対話338](../conversations/047-statistics.md#turn-338) |
| <a name="game-t"></a>ゲームT | ブラウザの立体卓 | ブラウザの幅を変えると卓外の余白や他家の見える範囲が変わる。同じ局で木枠と手牌の位置を測った。 | [卓枠の見せ方と表示領域](table-rails.md) · [鳴かれた捨て牌の表示](called-discards.md) · [タイトル、着席、配牌、精算の画面遷移と所要時間](game-transitions.md) · [対話206](../conversations/031-table-rails.md#turn-206) · [対話090](../conversations/011-rules-and-rendering.md#turn-090) |
| <a name="game-u"></a>ゲームU | ブラウザの対局 | CPUを選んで対局できる。対戦相手の抽選やCPU同士の対局を、打ち筋の検証に利用する方法を検討した。 | [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [狭い画面での大明槓と加槓の表示](mobile-kan.md) · [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-v"></a>ゲームV | ブラウザの対局 | 縦持ち用の配置があり、対局中に向きを変えても同じ局を続けられる。 | [スマートフォンの縦横表示と全画面](mobile-orientation.md) · [対話285](../conversations/038-dialogue-and-orientation.md#turn-285) |
| <a name="game-w"></a>ゲームW | オンライン対戦 | 対局者名と肖像を別々に設定する。名前の長さと延長戦の条件を比較した。 | [チーとポンに使う手牌の選択](call-selection.md) · [対話506](../conversations/075-call-selection.md#turn-506) · [対話011](../conversations/002-tiles-and-rounds.md#turn-011) · [対話012](../conversations/002-tiles-and-rounds.md#turn-012) |
| <a name="game-x"></a>ゲームX | 縦画面で遊べる対戦 | 縦長の卓の四隅に名札を置き、自分と左右の席を区別する。 | [対局中の座席、名前、自風の対応](seat-identity.md) · [対話104](../conversations/012-seat-identity.md#turn-104) |
| <a name="game-y"></a>ゲームY | ブラウザの対局 | 自分の外見を変更でき、選んだ人物をCPU候補から外す。外見の重複を許すかの判断材料にした。 | [対話165](../conversations/026-desktop-perspective.md#turn-165) · [対話272](../conversations/038-dialogue-and-orientation.md#turn-272) |
| <a name="game-z"></a>ゲームZ | モバイル対戦 | 相手の肖像を卓の左右中段、自分を手前左に置く。発言と席の対応を比較した。 | [対局中の座席、名前、自風の対応](seat-identity.md) · [対話276](../conversations/038-dialogue-and-orientation.md#turn-276) |
| <a name="game-aa"></a>ゲームAA | 日本式麻雀を遊べる対戦 | 長考、他家の立直、ドラ切り、残り10枚などに一部の人物が反応する。 | [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) · [麻雀ゲームの入口を比べる](../research-other.md) · [対話035](../conversations/004-lexicon.md#turn-035) |
| <a name="game-ab"></a>ゲームAB | モバイル対戦 | CPUの練習卓に中断から復帰でき、成績を端末内に保存する。牌譜で配牌後の山全体を表示する。 | [牌譜で見るツモ順と山の残り枚数](replay-wall.md) · [商用リーチ麻雀ゲームのタイトル・対局選択](../research-commercial.md) |
| <a name="game-ac"></a>ゲームAC | 家庭用のボードゲーム集 | 遊ぶ人数を先に指定し、選べる種目を絞る。短い説明映像と音楽も比較した。 | [麻雀ゲームの入口を比べる](../research-other.md) · [対話018](../conversations/003-mobile-and-draws.md#turn-018) |
| <a name="game-ad"></a>ゲームAD | 家庭用のキャラクター麻雀シリーズ | 指定順位や役を条件とする課題対局に会話を組み合わせる。能力の使用と同じ人物での対戦も比較した。 | [四人打ちの課題対局と特殊能力](mahjong-powers.md) · [対話273](../conversations/038-dialogue-and-orientation.md#turn-273) |
| <a name="game-ae"></a>ゲームAE | ブラウザの対局 | 対局順位に応じて次の面へ進み、仲間を増やす。山の順序に働く補助を調査した。 | [四人打ちの課題対局と特殊能力](mahjong-powers.md) |
| <a name="game-af"></a>ゲームAF | 携帯ゲーム機の対局 | 聴牌から始める配牌、一発ツモの補助、ロン無効や強制流局の違いを比較した。 | [四人打ちの課題対局と特殊能力](mahjong-powers.md) |
| <a name="game-ag"></a>ゲームAG | モバイルRPG内の麻雀 | 大明槓と小明槓で選択時の表示を「カン」に統一する。宣言後の形は未確認。 | [狭い画面での大明槓と加槓の表示](mobile-kan.md) |
| <a name="game-ah"></a>ゲームAH | PCの四人打ち | 順子系の役、ドラの保持、守備の優先などでCPUの打ち方を変える。 | [フリー対局の選択画面と作品内のテーマ](free-play.md) · [CPUの打ち筋の区別と対局時の情報](cpu-styles.md) |
| <a name="game-aj"></a>ゲームAJ | CPUとのフリー対局 | CPUの打ち方と対戦相手の手牌を見ながら観察する設定を比較した。 | [CPUの打ち筋の区別と対局時の情報](cpu-styles.md) · [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-ak"></a>ゲームAK | CPUとのフリー対局 | 複数の人物から対戦相手を指定する方法と抽選を併用する。 | [フリー対局の選択画面と作品内のテーマ](free-play.md) |
| <a name="game-al"></a>ゲームAL | ブラウザの対局 | 卓の上の相手3人の表情と声が、立直・和了・放銃・流局で変わる。 | [対局中と局終了時のキャラクター画像](player-portraits.md) · [対話330](../conversations/045-character-reactions.md#turn-330) |
| <a name="game-am"></a>ゲームAM | スマートフォンの四人打ち | 相手の和了で喜ぶ全身像、放銃で悔しがる表情を出す。 | [対局中と局終了時のキャラクター画像](player-portraits.md) · [対話330](../conversations/045-character-reactions.md#turn-330) |
| <a name="game-an"></a>ゲームAN | ブラウザの麻雀 | 16人の立ち絵があり、局の進行に応じて表情が変わる。 | [対局中と局終了時のキャラクター画像](player-portraits.md) · [対話330](../conversations/045-character-reactions.md#turn-330) |
| <a name="game-ao"></a>ゲームAO | 縦画面のスマートフォン対局 | 手牌の下に四家の顔・名前・順位・点数を横一列でまとめる。 | [対局中の座席、名前、自風の対応](seat-identity.md) |
| <a name="game-ap"></a>ゲームAP | 麻雀の対局サービス | 東風戦の連荘条件を比較した。アガリ連荘の採用例。 | [局の開始と延長条件](round-rules.md) · [対話151](../conversations/023-round-rules.md#turn-151) |
| <a name="game-aq"></a>ゲームAQ | モバイル麻雀 | 鳴かれた牌を残す設定とツモ切りの表示を別項目で扱う。 | [鳴かれた捨て牌の表示](called-discards.md) · [対話090](../conversations/011-rules-and-rendering.md#turn-090) · [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-ar"></a>ゲームAR | 公開手牌での練習 | 他家の手牌を公開し、手出しの位置も見せて押し引きを練習する。 | [手出しとツモ切りの区別](discard-cues.md) |
| <a name="game-as"></a>ゲームAS | CPUを編集できる対局 | CPUごとに打ち方の傾向を選び、編集できる。 | [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-at"></a>ゲームAT | 家庭用のフリー対局 | フリー対局の強さ指定と、多数の相手が登場するリーグを分ける。 | [対話238](../conversations/035-base-mahjong.md#turn-238) |
| <a name="game-av"></a>ゲームAV | 麻雀の対局サービス | 東風戦と半荘戦の両方で延長なしとする例。 | [局の開始と延長条件](round-rules.md) · [対話152](../conversations/023-round-rules.md#turn-152) |
| <a name="game-aw"></a>ゲームAW | 麻雀練習アプリ | 自動回転、縦固定、横固定の3通りを選べる。 | [対話285](../conversations/038-dialogue-and-orientation.md#turn-285) |
| <a name="game-ax"></a>ゲームAX | 四人打ちの対局 | 発声時に一時的に中央の点数欄を使い、発言者を示しながら河を見せる。 | [対話276](../conversations/038-dialogue-and-orientation.md#turn-276) |
| <a name="game-ay"></a>ゲームAY | 麻雀の対局サービス | 自分の見た目と声の変更を考える際に参照。三元牌と風牌の役名のまとめ方も比較した。 | [対話024](../conversations/003-mobile-and-draws.md#turn-024) · [対話042](../conversations/005-listening.md#turn-042) |
| <a name="game-az"></a>ゲームAZ | 家庭用の旧作 | 曲目をタイトル、対局開始、配牌、和了、流局、対局終了に分けている。 | [場面別のBGMと発声・効果音](music-and-sound.md) · [荒牌流局の発声と文字表示、対局中の演出](presentation-effects.md) |
| <a name="game-ba"></a>ゲームBA | キャラクター麻雀 | CPUごとに手作りや判断に偏りを持たせる。起家と現在の親の区別、雑談の見せ方も比較した。 | [対話238](../conversations/035-base-mahjong.md#turn-238) · [対話045](../conversations/006-table-layout.md#turn-045) |
| <a name="game-bb"></a>ゲームBB | 雀荘を舞台にしたシミュレーション | 雀荘での行動を含む例として、四人打ち・三人打ちの共通機能で扱う範囲を検討した。 | [対話342](../conversations/048-customization.md#turn-342) |
| <a name="game-bc"></a>ゲームBC | 公開されている対局実装 | CPUの強さと打ち筋を分けて指定する。他の開発者が参照できる実装の例。 | [対話239](../conversations/035-base-mahjong.md#turn-239) |
| <a name="game-bd"></a>ゲームBD | ルール拡張を重視した実装 | ルールを拡張できる。槓の重ね方と、手牌の拡大を副露に適用しない例を確認した。 | [狭い画面での大明槓と加槓の表示](mobile-kan.md) · [対話239](../conversations/035-base-mahjong.md#turn-239) |
| <a name="game-be"></a>ゲームBE | 公開されている対局実装 | 複数環境でのルール実装と描画の実演を比較した。 | [対話239](../conversations/035-base-mahjong.md#turn-239) |
| <a name="game-bf"></a>ゲームBF | 教育用の実装 | 実装過程やアルゴリズムを教材として公開する方法を比較した。 | [対話239](../conversations/035-base-mahjong.md#turn-239) |
| <a name="game-bg"></a>ゲームBG | 牌を使うソリティア | 名称の調査で確認した一人用パズル。リーチ麻雀の比較対象とは分けた。 | [対話244](../conversations/035-base-mahjong.md#turn-244) |
| <a name="game-bh"></a>ゲームBH | ボードゲームのデジタル版 | 対局中の発声や打牌音に重ねる音楽の方向性を考える際に参照した。 | [対話018](../conversations/003-mobile-and-draws.md#turn-018) |
| <a name="game-bi"></a>ゲームBI | 点数計算ツール | 待ち牌ごとの点数を複数の条件に分けて表示する。 | [対話082](../conversations/009-tile-geometry.md#turn-082) |
| <a name="game-bj"></a>ゲームBJ | モバイル麻雀 | 大明槓と加槓で操作名を変え、加槓では元の横牌の上に追加牌を重ねる。 | [狭い画面での大明槓と加槓の表示](mobile-kan.md) |
| <a name="game-bk"></a>ゲームBK | 中国式麻雀のプログラム | 名称の調査で確認した異なるルールの麻雀実装。 | [対話244](../conversations/035-base-mahjong.md#turn-244) |
| <a name="game-bl"></a>ゲームBL | ブラウザゲーム集 | 端末を縦に固定したまま、ゲーム画面を横向きにするボタンを設ける。 | [対話285](../conversations/038-dialogue-and-orientation.md#turn-285) |
| <a name="game-bm"></a>ゲームBM | Switchの一人用対局 | 三人打ちと四人打ちの切り替え。 | [対話413](../conversations/058-sanma-engine.md#turn-413) |
| <a name="game-bn"></a>ゲームBN | 三人打ち専用アプリ | オフラインCPUの強さ指定。 | [対話413](../conversations/058-sanma-engine.md#turn-413) |
| <a name="game-bo"></a>ゲームBO | 三人打ちの公開実装 | 局進行・牌数検査の分離。 | [対話414](../conversations/058-sanma-engine.md#turn-414) · [対話415](../conversations/058-sanma-engine.md#turn-415) |
| <a name="game-bp"></a>ゲームBP | 三人打ちと四人打ちの公開実装 | 対局エンジンと表示の分離。 | [対話414](../conversations/058-sanma-engine.md#turn-414) · [対話415](../conversations/058-sanma-engine.md#turn-415) |
| <a name="game-bq"></a>ゲームBQ | 三人打ちの公開実装 | 牌山の構成と三人打ちのルール。 | [対話414](../conversations/058-sanma-engine.md#turn-414) · [対話415](../conversations/058-sanma-engine.md#turn-415) |
| <a name="game-br"></a>ゲームBR | 特殊ルールのモバイル麻雀 | 他家の手牌の開示や引く牌の偏り、牌の交換を調査した。 | [対話398](../conversations/055-missions-and-powers.md#turn-398) |
| <a name="game-bs"></a>ゲームBS | 家庭用の対局 | 危険牌の察知、ツモへの補正、二対二の対局を比較した。 | [対話398](../conversations/055-missions-and-powers.md#turn-398) |
| <a name="game-bt"></a>ゲームBT | イカサマを扱う麻雀 | イカサマの成否や他家の不正を見破る仕組みを比較した。 | [対話398](../conversations/055-missions-and-powers.md#turn-398) |
| <a name="game-bu"></a>ゲームBU | 家庭用機の対局 | 画面上の文字盤で名前を登録する。 | [対話408](../conversations/057-player-identity.md#turn-408) |
| <a name="game-bv"></a>ゲームBV | 携帯用機の冒険ゲーム | タッチ操作で文字種別のタブを切り替える。 | [対話408](../conversations/057-player-identity.md#turn-408) |
| <a name="game-bw"></a>ゲームBW | オンラインRPG | キャラクターの命名とチャットで入力手段が異なる。 | [対話408](../conversations/057-player-identity.md#turn-408) |
| <a name="game-bx"></a>ゲームBX | 歴史上の人物が登場する携帯用機の麻雀 | 対局相手となる人物とプレイヤーの役割を分けて扱う。 | [対話410](../conversations/057-player-identity.md#turn-410) |
| <a name="game-by"></a>ゲームBY | 物語とフリー対局を持つ麻雀 | 主人公が決まっている物語と対戦相手を選ぶ対局を比較した。 | [対話410](../conversations/057-player-identity.md#turn-410) |
| <a name="game-bz"></a>ゲームBZ | 二人打ちの麻雀 | 四人打ちの能力対局との違いを検討する際に対象外とした。 | [対話398](../conversations/055-missions-and-powers.md#turn-398) |

## 比較用の試作

試作名はベース麻雀側の識別子。外部作品の別名ではない。ゲームAの卓・山・牌譜画面は碧岸麻雀や入江三麻、ゲームCの案内・操作・演出は雷閃麻雀や星峰杯で個別に検証した。ほかにゲームBと花便り麻雀、ゲームDと梟の麻雀、ゲームIと灯守麻雀、ゲームJと狐火麻雀の組合せで画面部品の配置を比較した。参照した場面だけを扱い、試作独自の進行や未観測の遷移は参照作品の仕様に数えない。

## 記録を追加する場合

既存の作品記号と資料番号を再利用する。新しい対象には未使用の記号を付け、削除や並べ替えによる再採番を避ける。画面資料は、確認した範囲を示す図と役割・動きの注記に変換する。名称や画像の復元を前提にせず、対象の形式・確認条件・観察結果・実装での判断を本文に記載する。
