# ベース麻雀 · Base Mahjong

**[ブラウザで遊ぶ / Play](https://hiroshi-manabe.github.io/base-mahjong/)**　·　**[5作品のデモを見る / Explore demos](https://hiroshi-manabe.github.io/base-mahjong/demo/)**　·　**[自分の麻雀ゲームを作る / Create a game](docs/first-game.md)**

ベース麻雀（Base Mahjong）は、ブラウザで遊べる四人打ち・三人打ちリーチ麻雀のリファレンス実装で、独自の作品を作るためのフレームワークでもあります。[電脳麻将](https://github.com/kobalab/Majiang)でも使われている [@kobalab/majiang-core](https://github.com/kobalab/majiang-core) と [@kobalab/majiang-ai](https://github.com/kobalab/majiang-ai)を基盤に、[点数状況を考慮するCPU](docs/base-cpu.md)、画面と操作、音声、演出を実装しています。二人または三人のCPUと対局でき、アカウント登録は不要です。

**初めて作品を作る方へ**　[v1.7.1 のソース一式（ZIP）](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/tags/v1.7.1.zip)と[同じ版の手順](https://github.com/hiroshi-manabe/base-mahjong/blob/v1.7.1/docs/first-game.md)で、一局戦の順位によって結末が変わる物語を作れます。[収録内容と更新時の注意](docs/framework-release.md)

[リーチ麻雀ゲームの設計と検証](docs/mahjong-game-design.md) · [麻雀ゲームの比較調査](docs/research/README.md) · [比較資料室](https://hiroshi-manabe.github.io/base-mahjong/references/) · [開発者と Codex の対話](docs/conversations/README.md)

タイトルで「ベース」と「月影」を切り替えられます。どちらも地球儀から日本語・英語・中国語（簡体字・繁体字）・韓国語を選べます。録音は日本語です。フリー対局では、初めは自分専用のアバター（ベースは「00」、月影は「旅の客」）を使います。どちらの作品も16人の雀士から対戦相手を指定したり、抽選したりできます。自分のアバターも雀士の中から選べます。

**三人打ち**では二〜八萬を使わず、チーはできません。北を引いたら、手に残す、捨てる、「北抜き」で抜いて補充する、のいずれかを選べます。鳴無でも北抜きとロンは可能です。「ベース」「月影」の三人打ちでは、どの対戦相手も共通の打ち方を使います。成績は対局人数で切り替えられます。[三人打ちのルール](docs/sanma-rules.md)

**牌譜**では、「ベース」「月影」のフリー対局を一手ずつ確認し、選んだ席から一局を打ち直せます。タイトルの「牌譜」から三人打ちと四人打ちの例題を試せます。[「牌山」](docs/replay.md#牌山と残り枚数を調べる)では実際のツモと鳴きがない場合の順序を比較し、残り枚数を調べられます。「局面を作る」で配牌や点数、手順と練習目標を指定できます。対局中の「局面を保存」は通常の中断データと別に残ります。[使い方・ファイル形式・作品設定](docs/replay.md)・[既存の牌譜機能の調査](docs/research/replay.md)

**プレイヤー名**は「環境設定」またはフリー対局の自分の席にある「名前変更」から、8文字まで入力できます。日本語では文字盤でかな・カナ・英字・数字・記号・漢字を選ぶか、「直接入力」で端末のキーボードを使います。他言語では端末のキーボードで入力します。空欄で保存すると「あなた」に戻ります。同じブラウザで作品ごとに保存し、次に始める対局から使います。中断した対局と過去の成績には当時の名前が残ります。成績を書き出すと、その名前も含まれます。[作品ごとの設定方法](docs/game-screens.md#アバターと名前入力)

| 作品 | 対局者 | 卓のテーマ |
| --- | --- | --- |
| [ベース](https://hiroshi-manabe.github.io/base-mahjong/?game=base) | [01〜16と物語で加わる17・18](docs/base-cpu.md) | 若竹・青海・墨・紫苑 |
| [月影](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage) | [湖畔の宿に集まる紅狐・旅人・白鶴・夜梟ほか12人](docs/tsukikage.md) | 月夜・紅葉・藤波・雪明り |

自分のアバターと同じ雀士とも対戦できます。例えば「月影」で[自分と対面に紅狐を選べます](docs/tsukikage-avatar-room.webp)。対戦相手どうしは別の雀士です。打ち方のタイプやグラフはCPU用で、自分の席には付きません。

両作品のフリー対局で席を選び、対局者を押すと、立ち絵と「通常」「うれしい」「悲しい」の肖像を確認できます。立ち絵を押すと拡大します。[点棒移動](docs/tsukikage-reactions.webp)では、和了した人、放銃した人、責任払いをした人の表情が変わります。

「ベース」のタイトルから**物語「17番目の雀士」**を選ぶと、01の席で全三章を遊べます。第一章は一局戦を終えると次に進みます。第二章の一局戦で2位以内に入ると速攻型の17、第三章の東風戦で1位になると逆転を狙う18を、フリー対局の自分の席にも相手の席にも選べます。再挑戦と章の選び直しができます。物語の続きと成績はフリー対局とは別に同じブラウザに保存されます。

「ベース」のタイトル下部にある「雀士一覧」から、解放条件や各人の立ち絵・表情・打ち方と、立直・鳴き・和了・役満の絵を確認できます。セリフは場面ごとに選んで読めます。「同卓成績」では、その人と対戦したときの自分の成績を表示します。一覧で人物を切り替えても配席は変わりません。

「月影」の[雀士帖](docs/tsukikage-portraits.webp)では、人物ごとに立直・鳴き・和了・役満の絵を見たり、セリフを選んで声を聴いたりできます。対局中にセリフを話すのは対戦相手だけです。自分が選んだ人物も、立直やロンなどの発声をします。

![月影麻雀のタイトルと作品の切り替え](docs/tsukikage-title.webp)

最初は「ベース」が開きます。次回は同じブラウザで最後に開いた作品に戻ります。作品ごとに中断局・成績・設定を保存します。旧版「月影麻雀」の中断局は「ベース」から当時の対局者で再開できます。[改名の経緯](docs/conversations/035-base-mahjong.md)・[ベースのタイトル](docs/base-title.webp)

## 実装を参照するには

開発版の `main` では `npm run check-game -- 作品ID` で[自分の作品を検査](docs/first-game.md#自分の作品を検査する)できます。台本と素材の検査に続き、その作品だけをビルドし、対応する対局人数ごとに打牌と再開を確認します。

[一局戦と二つの結末](docs/first-game.md)では、作品定義と台本を書き換えて、他の作品を含まない配信用サイトを作れます。JavaScript で卓上の表示や順位の保存を変える場合は[灯台の卓の拡張例](docs/game-author-example.md)を参照してください。

[デモギャラリー](https://hiroshi-manabe.github.io/base-mahjong/demo/)で星待麻雀、碧岸麻雀、雷閃麻雀、彩光麻雀、藍の卓を試せます。各作品の「実装を見る」から、対応する設定の抜粋を確認できます。プレイヤー名、中断局、成績は本編と分けて保存します。[収録作品とローカルでの起動方法](docs/demo-gallery.md)

[設計ガイド](docs/mahjong-game-design.md#実装を参照する際の注意点)では、対局中に起きた問題、採用した処理、検証方法を項目ごとに説明しています。過去の比較画像や開発記録には当時の名称が残っています。

| 調べたいこと | 実装と確認方法 |
| --- | --- |
| 作品の構成と公開 | [三人打ち・四人打ちの選択](docs/game-formats.md)・[雀士別の打ち方とグラフ](docs/game-profiles.md)・[思考エンジンの差し替え](docs/game-cpu.md)・[作品の単独配信と作品選択欄](docs/game-deployment.md) |
| 新しい作品を作る | [最小の作品と追加手順](docs/game-customization.md)・[画面の設定](docs/game-screens.md)・[多言語対応](docs/game-languages.md)・[用字と役名](docs/game-notation.md)・[UI画像と書体](docs/game-ui.md)・[画面遷移と配牌](docs/game-transitions.md)・[部分的な JavaScript 拡張](docs/game-extension-api.md)・[実装計画と検証結果](docs/game-customization-plan.md)。`npm run dev -- --mode framework` で検証用の作品も選べます。 |
| 宣言・和了・精算の演出を選ぶ | [レベル1の設定と試し再生](docs/game-effects.md)・[ツモ・打牌・副露・倒牌時の手](docs/game-discard-hand.md)・[点差と同牌の確認](docs/game-assists.md)・[彩光麻雀の設定例](tests/games/atelier/game.json) |
| 物語や大会から対局を呼び出す | [独自モードの登録と再開](docs/game-modes.md)・[台本と JavaScript の併用](docs/game-scripting.md)・[ベースの三章の台本](src/games/base/number-17.story)・[星待麻雀の二章の台本](tests/games/journey/journey.story)を参照してください。検証用の作品「星待麻雀」は上記の開発サーバーで `?game=journey` を指定すると開けます。 |
| 課題対局や練習問題を作る | [課題・星・解放](docs/game-challenges.md)・[配牌、ツモ、手牌公開、交換](docs/game-scenario.md)・[対戦相手の思考エンジン](docs/game-cpu.md)。星待麻雀の「課題対局」で[5つの設定例](tests/games/journey/stations.json)を試せます。 |
| 物語で仲間を増やす | [雀士の登場と解放](docs/game-modes.md#雀士の登場と解放)・[台本での操作](docs/game-scripting.md#仲間とフリー対局の解放)。星待麻雀の第二章で一時的な交代と、クリア後のフリー対局への追加を確認できます。 |
| 作品とテーマ | [作品別の画面](src/games/current.js)、[人物と打ち方](docs/base-cpu.md)、[卓布と牌背](src/games/themes.js)、[場面ごとの選曲](docs/base-music.md)を参照してください。 |
| ルールとCPUの動作 | [卓の設定](src/engine/rules.js)、[精算と延長の条件](src/engine/scoring.js)、[対局の進行](src/engine/match.js)、[待ち牌の判定](src/engine/core.js)、[CPUの探索と対戦結果](docs/base-cpu.md)を参照してください。 |
| 三人打ち | [卓と抜き北の表示](docs/research/sanma-ui.md)・ [対局の進め方と動作確認](docs/sanma-rules.md#エンジンの使い方)・[三人打ちのルールと検証局面](docs/sanma-rules.md)・[北抜き、支払いと終局条件の比較](docs/research/sanma-rules.md) |
| 対局と画面の同期 | [画面からの操作](src/main.js)と[ワーカーとの通信](src/engine/index.js)を追うと、宣言や演出の完了後に対局を進める手順が分かります。[タイミングのテスト](tests/table-pacing.mjs)で確認できます。 |
| 手牌・副露・河の配置 | [卓の描画](src/table.js)と[画面寸法ごとのテスト](tests/table-layout.mjs)、[河の位置のテスト](tests/river-stability.mjs)を照合できます。 |

## 卓に着く

1. タイトルで作品を選び、「フリー対局」を押し、「四人打ち」「三人打ち」のどちらかを選びます。
2. ひと局だけなら「一局戦」、東場を一巡するなら「東風戦」、東場と南場を打つなら「半荘戦」を選びます。四人打ちでは赤ドラなどの取り決めを「卓のルール」で変更できます。
3. [対局者の欄](docs/base-avatar-room.webp)で自分の席を押すと、[アバターの選択画面](docs/base-personal-avatar.png)が開きます。四人打ちの相手の席では打ち方の説明とグラフを確認できます。既にほかの相手の席にいる雀士を選ぶと、その二人を入れ替えられます。
4. 相手を先に抽選したいときは「シャッフル」を押します。「ランダム」のままにした席は対局開始時に決まります。
5. 「対局開始」を押すと、[開局画面](docs/base-intro.webp)に東家から順に対局者が並びます。起家は抽選です。

![対局者の一覧と08の立ち絵、表情、打ち方](docs/base-portraits.webp)

四人打ちの鳴き・打点・守備・立直・速さのグラフは、CPUの判断に使う傾向を5段階で示します。対局中も相手の名札を押すと確認できます。

四人打ちの「CPUの強さ」で、相手3人の強さを「入門」「標準」「強い」から選べます。初期設定は「標準」です。「強い」では、有効牌を引いた後の打牌や、誰から和了すれば順位が上がるかも検討します。全段階で、各自の手牌と公開情報だけを使います。対局速度は別に設定できます。[点差によって鳴きを変える例](docs/base-cpu.md#同じ手牌で選択が変わる例)・[CPU同士の対戦成績](docs/base-cpu.md#対戦成績)

「ベース」と「月影」の宣言の声は[人物ごとに決まります](docs/game-customization.md#人物と宣言音声の対応)。席を替えても同じ声で、聞こえる方向はその人の席に合わせます。「ベース」では4種類の声を複数の人物で共有します。雀士一覧で人物と場面を選び、リーチなどの発声を選ぶと試聴できます。

両作品とも、ドラのポン、追いかけ立直、暗槓・加槓・大明槓などで[場面ごとのセリフ](docs/mahjong-game-design.md#対局者のセリフ)を使います。自分がドラをポンしたときは、捨てた相手が反応します。対局中は話した人の名札の近くに半透明の吹き出しが出ます。自分の席でも鳴き・立直・和了の発声や演出はあります。「環境設定」で「他家のセリフ」と日本語の発声を別々に切り替えられます。「月影」では「セリフの音声」だけを切ると、吹き出しと宣言の声を残せます。

回線が遅いときは、ゲームの読み込み、配牌、保存した局面の復元がどこまで進んだかを画面で確認できます。卓の準備が長引いたら「タイトルに戻る」を選べます。

対局中に「卓上メニュー」から「保存してタイトルへ」を選ぶと、その卓を中断できます。ページを閉じた後も、同じブラウザのタイトルに対局形式・局・本場が表示され、「つづきから」で戻れます。「新しくフリー対局」では、中断中の卓を残したまま他の形式を見比べられます。

旧版をブックマークしている場合は、[新しい公開先](https://hiroshi-manabe.github.io/base-mahjong/)に変更してください。同じブラウザの同じプロファイルに残っている対局と設定はそのまま使えます。

終局後は成績画面から次の卓を選べます。タイトルの「成績」から、総合成績・詳細成績・成績推移・役別記録・対局履歴を開けます。「前回の成績」もここから確認できます。対局形式・CPUの強さ・同卓者・直近の件数で絞り込めます。

成績は作品別にこのブラウザに保存します。端末を替えるときは各作品の「成績の保存・復元」でファイルを書き出し、移行先の同じ作品で読み込んでください。登録済みの対局は重複しません。導入前に終了した対局は集計対象外です。[集計方法](docs/mahjong-game-design.md#対局成績の集計単位)

## 遊び方

![ベース麻雀の対局画面](docs/base-play.webp)

[縦画面での手牌と河を見る](docs/base-mobile.webp)

タッチ端末では、タイトルの「横画面」か対局中の回転ボタンを押すと、端末の向きをロックしたまま横持ちで遊べます。もう一度押すと自動に戻ります。「環境設定」と「卓上メニュー」の「画面の向き」では縦画面も選べます。上下が逆になったときは「反転」を押してください。向きを変えても打牌の選択や鳴きの判断はそのままです。

横画面では小さな画面でも原則としてデスクトップと同じ遠近感で卓を表示します。奥の牌が読みにくいときは、縦画面にすると真上から見た配置で遊べます。

iPhone でアドレスバーを消して遊ぶ場合は、Safari の共有メニューから「ホーム画面に追加」を選び、「Webアプリとして開く」があればオンにして、追加したアイコンから起動します。Safari とホーム画面のアプリは対局や設定を別々に保存するため、対局開始前に追加することをおすすめします。[縦横表示と全画面の仕組み](docs/mahjong-game-design.md#スマートフォンの縦横表示と全画面)

- 打ちたい牌をクリックします。タッチ操作の初期設定では、1回目で選択し、同じ牌をもう一度タップすると打牌します。「環境設定」の「打牌方法」で、すぐに打牌する操作や、選択後に「打牌」ボタンで確定する操作も選べます。
- 鳴き・立直・和了が可能なときは、手牌の近くにボタンが表示されます。複数の鳴き方があるときは牌の組み合わせを、立直のときは宣言牌を選びます。
- 卓の上の「鳴有」を押すと「鳴無」になり、チー・ポン・大明槓を見送ります。ロンやツモは引き続き選べます。「自動和了」を入れると和了を自動で宣言します。
- 白・發・中や自風・場風だけを鳴きたいときは、卓上メニューで「鳴有を役牌だけにする」を入れます。卓のスイッチで「役鳴」と「鳴無」を切り替えられます。
- 「役一覧」には翻数、門前条件、食い下がり、牌姿の例を収録しています。「遊び方」ではフリテンや食い替えも確認できます。
- 卓の中央に全員の持ち点と残り枚数を表示します。ドラ表示牌は四人打ちでは左上、三人打ちでは上中央です。表示牌を押すと「表示牌 四筒 → ドラ 五筒」のように、槓ドラも含めて一組ずつ確認できます。手牌・副露・河のドラは金色に光ります。赤ドラや槓ドラを含め、1枚で2翻以上になる牌は少し強く光ります。
- 河、他家の手牌・副露、または各席の点数を押すと、その人の副露と捨て牌を拡大できます。一覧では鳴かれた牌も含めて打牌順に並びます。卓上の河は、捨てた人から見て左から右へ6枚ずつ3段に並びます。19枚目からは、同じ位置で段を送るか、右側の区画に続けます。牌の大きさと置き場は配牌時に決まります。
- ツモ切りでは、どの席でも引いた牌がそのまま河に移動します。自分の手出しでは選んだ牌が動きます。「ベース」と「月影」では、他家が手出しするたびに、ツモ牌を除く手牌の中から[打牌の位置をランダムに選びます](docs/research/discard-cues.md)。
- 遠近感のある卓では、左右の手牌と河、中央の点数表示が奥に向かって狭まります。[捨て牌や対面の副露牌](docs/design/desktop-tile-sides.webp)は、卓上の位置によって見える側面が変わります。各家の河の間に余白を取り、通常の捨て牌だけ[位置と向きをわずかにずらしています](docs/mahjong-game-design.md#デスクトップの遠近感と河の間隔)。立直の宣言牌は各段に対して直角です。平行表示の河や副露牌は整列させています。[画面の比較と配置の考え方](docs/research/desktop-perspective.md)
- 大明槓はどの席でも4枚一列で、鳴いた牌だけが横向きです。暗槓は両端の2枚を伏せ、加槓はポンの横牌にもう1枚を横向きに重ねます。他家の手元が狭い場合は、大明槓と暗槓のうち2組目を、1組目の奥（河側）に4枚まとめて置きます。[配置の比較と採用理由](docs/research/mobile-kan.md#ベース麻雀での採用方針)
- 初期設定では、鳴かれた牌は卓上の河から消えます。「環境設定」で「鳴かれた牌を河に残す」をオンにすると、水色の牌に青い三角が付きます。「ツモ切りを暗く表示」もオンにすると、鳴かれたツモ切り牌は[三角の付いた濃い水色](docs/design/called-shading.png)になります。
- 卓の拡大ボタンで操作欄を小さくし、対応するブラウザでは全画面に切り替えます。キーボードでは Tab で手牌へ移り、左右キーで牌を選び、Enter で打牌します。

## 卓の音

打牌には、本物の麻雀牌がコルク板に当たったときの録音を使いました。一打ごとに三つの音を使い分け、ツモと配牌には小さく柔らかい音を当てています。[録音とライセンス](third_party/audio.md)

対局BGMの標準は両作品ともPeriTuneの「Oboro」です。「ベース」ではKevin MacLeodの「Airport Lounge」、「月影」ではPeriTuneの「Shizima」「Sakuya3」も選べます。着席・再開時に選択曲を一曲分読み込んでから開局するので、再生中の通信は不要です。回線が遅いときは、読み込み画面でBGMを切って始めることもできます。

「環境設定」の「場面ごとの選曲」で、タイトル・オーラス・立直・追いかけ立直・和了・流局・終局の曲を個別に試聴して変更できます。[曲の一覧と初期設定](docs/base-music.md)

標準の選曲で「場面に合わせてBGMを変更」がオンのときは、最初の操作後にタイトルや卓選びで「Shizima3」のピアノが流れます。オーラスは「Oboro2」、立直が成立すると「Amenoshita3」が流れます。二人目が立直すると、拍を保ったまま同じ曲の別の部分に移ります。音を切っていても、卓の縁と中央の点数表示はオーラスで金色、立直で青、追いかけ立直で朱色に変わります。和了・流局で対局曲が止まり、役の読み上げを終えたときや最終順位が出たときに短い曲が流れます。場面別の音源を取得できなかった場合は、選択した対局曲だけで進みます。[使用曲とライセンス](third_party/music.md)

## 立直と和了

リーチの演出中は宣言牌が見える位置に肖像が出ます。演出が終わってから鳴きやロンを選べます。宣言牌がロンされなければ、1,000点を引いて立直棒を置きます。チー・ポン・カンでは、鳴いた席の近くに発声を表示します。卓上メニューを開いている間や別のタブに移ったときは対局の進行が止まります。

「環境設定」の「演出を短くする」で開局や立直などの演出を短縮できます。CPUの打牌速度は卓上メニューの「対局速度」で別に変更できます。

ロンは河の放銃牌や北抜きの宣言牌、槍槓は槓の宣言牌、ツモは引いた牌の位置が光ります。満貫以上や一発などではロンに稲妻、ツモに二重の光輪が加わります。「演出を短くする」か端末の視差効果を減らす設定が有効な場合は、牌の縁だけを短く強調します。続いて[ロン・ツモの発声時に和了手を大きく表示](docs/base-kan-tsumo.webp)します。卓上より厚みのある牌を使い、役の読み上げが終わるまで同じ角度で表示します。「結果へ」を押すと、[翻・符・点数と点棒移動](docs/base-kan-score.webp)をすぐに確認できます。「もう一度」で役を聞き直し、「次へ」で対局を進めます。ダブロンは二人目の和了画面で合計の点棒移動と一人目の役を確認できます。

大三元・大四喜の責任払いでは、点棒移動の画面で該当する人の名前に「包」の印が付きます。対象の役満と、ロンの場合は放銃した人も確認できます。「遊び方」→「点数・流局」→「包（責任払い）」では、対象外のケースも説明しています。[責任払いの条件と計算例](docs/mahjong-game-design.md#責任払いの表示)

![01の立直と卓上の牌](docs/base-riichi.webp)

![役満時の演出と和了手](docs/base-yakuman-tsumo.webp)

## 卓のルール

「向聴数・待ち牌を表示」が有効なとき、切るとテンパイする牌に印が付きます。牌にカーソルを合わせるか、キーボードでフォーカスするか、タッチで選択すると、待ち牌と自分から見て残っている枚数を確認できます。即打牌のタッチ設定では長押しで確認します。鳴いた手にも対応し、残り0枚の待ちやフリテンも表示します。

自分の手牌・副露・暗槓で同じ牌を4枚使っている場合、5枚目は待ちに含めません。ほかに待ちがなければノーテンです。河や他家の副露などに待ち牌がすべて見えている場合は、残り0枚でもテンパイです。[判定例と競技規定](docs/research/fifth-tile.md)

「待ち牌ごとの点数を表示」では、ロンとツモの点数を待ち牌ごとに比較できます。ツモは子と親が払う点数の順に表示し、親のツモは「オール」、責任払いがあるツモは合計で示します。赤五は通常の五と分け、残り枚数は手牌・副露・河・ドラ表示牌から数えます。テンパイ後は手牌の上の「待ち」を押すと再確認できます。

リーチを選ぶと立直・ダブル立直を反映し、取り消すと宣言前の点数に戻ります。点数は表ドラ・槓ドラ・赤ドラを含む目安です。一発・裏ドラ・海底など局面次第で加わる分と、本場・供託は含みません。環境設定で点数だけを非表示にできます。

### 三人打ち

初期設定は東風戦、35,000点持ち、40,000点返し、順位ウマは +20・0・−20。ツモ損ありで、チーはできません。荒牌流局では東・南・西の順にテンパイ、ノーテンを発声します。一萬を表示すると九萬、九萬を表示すると一萬がドラです。[北抜き、槓、流局、延長を含む固定ルール](docs/sanma-rules.md)を両作品で使います。

[ベースの縦画面](docs/sanma-base.png)では抜いた北を枚数で示し、[月影の横画面](docs/sanma-tsukikage.png)のように広い卓では実際の枚数を並べます。表示方法はどちらの作品も卓の広さで決まります。

### 四人打ちの卓設定

初期設定は東風戦、25,000点持ち、30,000点返し、順位ウマ10・20。現物・筋の食い替えを禁止します。和了時には手牌、役と翻、符、ドラ表示牌、得点の移動を表示します。

「卓のルール」で対局形式ごとに持ち点・返し点の組み合わせと順位ウマを変更できます。オカとウマを合わせた各順位の加算分も確認できます。例えば初期設定は1位から +40、+10、−10、−20 です。点数設定の「Mリーグ式」などは精算項目だけを切り替えます。同点の順位はどの設定でも起家からの順で決めます。[点数設定の比較](docs/research/match-points.md)

| 対局形式 | 連荘の初期設定 | 延長の初期設定 |
| --- | --- | --- |
| 一局戦 | なし | なし |
| 東風戦 | アガリ連荘（荒牌流局なら親が聴牌でも親流れ） | なし |
| 半荘戦 | テンパイ連荘（荒牌流局で親が聴牌なら連荘） | 西入あり |

「卓のルール」で東風戦と半荘戦それぞれの連荘方式、延長の有無、終局点（初期値30,000点）を変更できます。どちらも親の和了と途中流局は連荘です。延長ありの場合、オーラスで親が流れ、残り供託を加える前の首位が終局点未満なら次の場に進みます。延長は誰かが終局点に達した局で終了し、東風戦は南四局、半荘戦は西四局が上限です。中断した対局は開始時のルールとCPUで再開します。[連荘・延長条件の比較](docs/research/round-rules.md)

荒牌流局では東・南・西・北の順に「テンパイ」「ノーテン」を発声し、テンパイの手牌は元の席で表向きに、ノーテンの手牌は裏向きに倒します。副露と暗槓はそのままです。発声中の席を明るくし、テンパイは金色、ノーテンは水色の文字で精算まで残します。全員の宣言がそろうと、席ごとに点棒の増減と精算前後の点数を表示します。「手牌・精算」ではテンパイ者の手牌を、ヒントが有効ならその待ち牌も確認できます。他家が和了したときは、リーチ者も自分の手牌を伏せます。[旧版の荒牌流局の精算画面](docs/draw.webp)・[日本プロ麻雀協会競技規定 第17条・第34〜35条](https://npm2001.com/about/regulations/)

赤五各1枚、喰いタン、ダブロン、一発、裏ドラ、切り上げ満貫を個別に切り替えられます。飛び終了とオーラスの和了止め・聴牌止めも卓ごとに設定できます。ダブロンありでは三家和は流局、ダブロンなしでは頭ハネです。一局戦は流局でもその一局で終了します。

## 参考にした麻雀ゲーム

[比較調査の一覧](docs/research/README.md)から、各作品で確認した動作、参照した資料、ベース麻雀での採用理由を項目別に確認できます。[鳴かれた捨て牌の扱い](docs/research/called-discards.md)では、対局中の河、打牌履歴、解説用の牌図を区別しています。

比較調査と開発記録では、比較のみに使った作品を共通の記号で示します。電脳麻将と、コードを直接利用したオープンソースのプロジェクトは実名で記載します。[比較資料室](https://hiroshi-manabe.github.io/base-mahjong/references/)では、注釈、シルエット、輪郭・寸法を切り替え、時系列の資料をコマ送りで確認できます。[作品別の特徴](docs/research/games.md)、[資料番号の索引](docs/research/sources.md)、[注釈付きの計測図](docs/research/diagrams.md)から、調べた画面と実装での判断をたどれます。

鳴き設定について、ゲームC、ゲームB、電脳麻将の操作を比較しました。鳴無と役鳴で見送る牌の範囲、ロンが重なったときの扱いをまとめています。[鳴き設定の比較と操作](docs/call-controls.md)

牌画、鳴いた牌の向き、河の固定配置、山とドラの見せ方は[牌と卓の比較](docs/tiles-and-table.md)にまとめました。

牌の遠近感、河の見やすさ、役名と音声のタイミングについては、公式の対局・和了画面を比較し、旧版からの牌サイズの変化を測りました。[対局卓と和了演出の比較](docs/table-presentation.md)

タイトルから対局までの手順、練習卓の選び方、中断した局への戻り方を、各作品の公式ガイドや掲載画面から比較しました。[商用・アーケード作品の調査](docs/research-commercial.md)・[ブラウザ・家庭用などの調査](docs/research-other.md)

## Development

On `main`, run `npm run check-game -- GAME_ID` to [check your own game](docs/first-game.md#自分の作品を検査する). It compiles the registered stories, checks declared assets, builds the game on its own and verifies a discard and reload for each supported player count. Use `--source` for the first two checks.

Start with the [v1.7.1 source ZIP](https://github.com/hiroshi-manabe/base-mahjong/archive/refs/tags/v1.7.1.zip) and the [matching first-game walkthrough](https://github.com/hiroshi-manabe/base-mahjong/blob/v1.7.1/docs/first-game.md) (Japanese). The [sample](examples/first-game/lantern/) uses a game definition and a story script to branch on the final rank. See [release and upgrade notes](docs/framework-release.md) before updating an existing game.

Base Mahjong is an independent, playable reference implementation of three- and four-player riichi mahjong built on [@kobalab/majiang-core](https://github.com/kobalab/majiang-core) and [@kobalab/majiang-ai](https://github.com/kobalab/majiang-ai). Choose [Base](https://hiroshi-manabe.github.io/base-mahjong/?game=base) for 16 starting players and two more you can unlock in the three-chapter story, or [Tsukikage](https://hiroshi-manabe.github.io/base-mahjong/?game=tsukikage) for 16 illustrated characters at a lakeside inn. Each game has its own title, seating screen, roster, dialogue, four table themes, music selection and saved match. On the Tsukikage title screen, open **雀士帖** to compare playing styles and listen to each character’s voice.

Use the globe on the title screen to choose Japanese, English, Simplified Chinese, Traditional Chinese or Korean. Recordings are in Japanese. Authors can [add a language and choose which subtitles and audio to use](docs/game-languages.md).

The [loading screen](index.html) selects a game by URL or the last title opened, and the [catalog](src/games/catalog.js) supplies its name and storage keys. The interface and worker use the same [roster selection](src/games/players.js). See [Tsukikage](docs/tsukikage.md), the [design guide](docs/mahjong-game-design.md) and [comparative research](docs/research/README.md) in Japanese.

Both games offer [local replays and position editing](docs/replay.md) for three and four players. Open **牌譜** on the title screen, select a recorded match or an example, and choose **この席で打つ** at a decision to practice that hand. Use **牌山** to compare recorded draws with the order without further calls and check live tile counts. Practice leaves suspended matches and statistics intact. JSON exports can include the entire wall and every concealed hand.

The game opens on the title screen. Choosing a format and taking a seat starts the rules engine and two or three CPU players in a Web Worker. The interface, tile graphics, voices and illustrations are served as static files. Resuming a match reconstructs the saved wall and replays accepted choices from local browser storage to the last decision.

Choose **フリー対局 → 三人打ち** in either game to play [sanma](docs/sanma-rules.md). Choose **北抜き** to take a replacement tile, or keep or discard North. The two opponents share a fixed playing policy. The statistics screen separates three-player and four-player results.

Authors can offer [three players, four players, or both](docs/game-formats.md). Each format has its own [CPU policy](docs/game-cpu.md), [character profiles](docs/game-profiles.md) and strength controls. A [deployment configuration](docs/game-deployment.md) selects the included games, branding and whether players can switch games.

Select **CPUの強さ** in four-player free play for Beginner (入門), Standard (標準, the default) or Strong (強い). Each [CPU](src/engine/cpu/player.js) sees its own hand and public information. It uses the table's scoring settings to weigh hand value, risk and likely final placement. The [paired match runner](scripts/cpu-league.mjs) swaps the policies across seats on identical starting walls. Run `npm run benchmark:cpu -- strong normal 32 0 east 0 2` for a short comparison. See the [evaluation and limitations](docs/base-cpu.md) before interpreting small differences.

On touch devices the rotation button switches between landscape and automatic orientation during play. The table menu also offers portrait and a 180° flip. The [display controller](src/display.js) can rotate the game inside the available area when fullscreen or orientation lock is unavailable. Launching the [web app](public/manifest.webmanifest) from the iPhone Home Screen removes the Safari toolbar. Its saves and preferences are separate from the browser tab. Run `node tests/orientation.mjs` after building to check rotation, hit testing and installation assets. Regenerate icons with `node scripts/render-app-icons.mjs` after changing the app mark.

The GitHub Pages path changed to [`/base-mahjong/`](https://hiroshi-manabe.github.io/base-mahjong/). Base retains the historical `tsukikage.v1.` keys, including earlier four-player Tsukikage saves. The new Tsukikage uses `base-mahjong.tsukikage.v1.`.

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm run preview
```

[Play the five examples](https://hiroshi-manabe.github.io/base-mahjong/demo/) or [run them locally](docs/demo-gallery.md) with `npm run build:site` followed by `npm run preview:gallery`. The gallery lives under `/demo/` and keeps its own saves. The default `npm run build` still includes only Base and Tsukikage.

For end-to-end play, refresh recovery, scoring, and touch controls in Chromium, Firefox, and WebKit:

```sh
npx playwright install chromium firefox webkit
npm run test:browser
```

Set `BROWSERS=webkit` to select one engine for local browser tests. The full local run also includes the Chromium-only [Tsukikage media check](tests/tsukikage-media.mjs) when Chromium is enabled. To check a deployed build, run `SMOKE_URL=https://hiroshi-manabe.github.io/base-mahjong/ node tests/game-smoke.mjs`. It plays a Strong turn and reloads a version 2 checkpoint in both games in an isolated browser context.

### Testing a change

```sh
npm run test:plan
npm run test:changed
npm run test:plan -- --base a798dd4 --head fcee854 --audit
```

The [selector](scripts/test-plan.mjs) compares the working tree with the local `origin/main` ref by default. It includes staged, unstaged and untracked files. Fetch first if that ref is out of date, or pass `--base HEAD^` to include the last commit. The third example replays the cloth URL fix and shows which checks a full audit would ordinarily skip. Only the preview command accepts `--head`.

Before pushing, [preview the committed release](AGENTS.md#check-test-scope-before-publication) with `--base` set to the last successful Pages push and `--head HEAD`. This includes any earlier failed pushes and excludes local drafts. Review the jobs, browsers and checks against the diff.

`test:changed` runs all Node tests, builds the game and conversation reader and runs the selected suites with the Pages browser settings. Pass `--audit` after `--` to run every release check. Local `BROWSERS` and `SMOKE_URL` overrides do not change release coverage. For the complete local browser sweep use `npm run test:browser`.

The [Pages workflow](.github/workflows/pages.yml) compares each push to the last successful push to main. The `site` job always runs the Node tests and builds the complete site. Ordinary documentation changes skip browser installation. Research and conversation reader content, scripts and tests select the [offline reader checks](tests/references.mjs) in Chromium and WebKit and a short Chromium smoke check for both games. This includes images under `docs/`, since the archive can embed them from any subdirectory. Mixed changes combine the relevant suites.

Game changes include the two-game smoke check. CPU changes include [seeded Strong replays](tests/cpu-browser.mjs) comparing each move, score and placement in Node and three browser engines. The [CPU experiments](scripts/cpu-lab/README.md) separately compare calling and passing on identical walls.

### Pages jobs and retries

Shared rendering, dependencies, workflow changes, unknown paths, missing or divergent history and engraved tile candidates trigger all seven verification jobs. The [test plan](scripts/test-plan.mjs) lists the suites and browsers for each job. Up to ten selected game suites run together on `site` to limit setup time. Larger selections use the groups below and omit empty groups. Layout jobs remain independent at any size.

| Job | Checks |
| --- | --- |
| `site` | Node tests, production build, all suites that read `dist/`, gallery, readers, media and release checks |
| `formats` | Player counts, game modes, story and CPU policy |
| `controls` | Discard origins, input, table controls, geometry and physical rendering |
| `flow` | Screen transitions, results, assists and effects |
| `kans`, `rivers`, `table` | Three layout groups, each covering Chromium, Firefox and WebKit |

Only `site` uploads the Pages artifact. The other jobs work from the checkout. Each layout job runs up to two browser processes with separate Vite caches and keeps resize sequences intact. Reproduce a group locally with `node scripts/check-layout.mjs kans`, `node scripts/check-layout.mjs rivers` or `node scripts/check-layout.mjs table`.

If a job fails, the other jobs finish and deployment stays blocked. For a transient failure on the same commit, use **Re-run failed jobs** or `gh run rerun RUN_ID --failed`. GitHub [reruns dependent jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) and preserves the other results. If the [Pages artifact](.github/workflows/pages.yml) has expired (one day by default with `actions/upload-pages-artifact@v4`), rerun the full workflow. A code fix starts a fresh plan against the last successful push. Every selected job must pass before deployment.

The Actions summary shows the plan and suite timings. The first rollout and pushes with the repository variable `TEST_PLAN_AUDIT=true` report proposed skips while running everything. Manual runs also run all checks. A weekly full run on Monday at 04:17 UTC verifies the default branch without deploying. When adding a browser test, register it in the [game inventory](scripts/test-plan.mjs) or the [layout groups](scripts/check-layout.mjs) and update the [selection tests](tests/test-plan.test.js).

## 牌画

手牌や河、ドラ表示牌、和了画面には、[麻雀牌 SVG](https://github.com/hiroshi-manabe/mahjong-tiles) の標準の彫りあり版（`engraved/`）から絵柄を取り込んでいます。リンク先でポッチなしの赤五を含む全37種の原画を見られます。[牌画の MIT ライセンス](third_party/mahjong-tiles-LICENSE.txt)

牌の本体はゲーム側で描き、背の色はテーマや設定に合わせています。丸みや側面は立体で描いた画像と比較して調整しました。[対面の副露](docs/mahjong-game-design.md#デスクトップの河と副露牌の縁)と[和了牌の光](docs/mahjong-game-design.md#和了演出の視点)に比較画像があります。

[牌画の自動更新](https://github.com/hiroshi-manabe/base-mahjong/actions/workflows/sync-tiles.yml)は6時間ごとに変更を確認します。更新時には手牌と河のサイズで新旧を並べた比較画像を保存し、描画と対局のテストに合格した版を公開します。画像の形式が変わった場合や、牌の欠落などが見つかった場合は公開を止めます。[採用中の版と手動更新の手順](third_party/tiles.md)

## 発声辞典

リーチ麻雀のゲーム内発声を集めた関連データベースです。役名や対局中の発声を、かな読み・発音・アクセントとともに収録しています。[リーチ麻雀 発声辞典](https://github.com/hiroshi-manabe/riichi-voice-lexicon)

## Credits

- Base Mahjong uses two libraries from Satoshi Kobayashi’s [電脳麻将 (Majiang)](https://github.com/kobalab/Majiang) project, [majiang-core](https://github.com/kobalab/majiang-core) and [majiang-ai](https://github.com/kobalab/majiang-ai). [Dependency notices](third_party/notices.md)
- Strong uses a small local model fitted to choices from our simulations with [haor/Mortal-S42](https://huggingface.co/haor/Mortal-S42). The browser uses only our [search and fitted coefficients](src/engine/cpu). See the [training and evaluation procedure](scripts/cpu-lab/README.md).
- The engraved tile markings come from Hiroshi Manabe’s [Japanese Mahjong Tiles](https://github.com/hiroshi-manabe/mahjong-tiles) under the [MIT License](third_party/mahjong-tiles-LICENSE.txt). [Tile credits and import instructions](third_party/tiles.md)
- The four voice recordings shared by Base characters, the Tsukikage cast and the Japanese yaku announcer use **VOICEVOX Nemo**. The audio files have separate usage and redistribution terms. [Audio credits and terms](third_party/audio.md)
- Music uses “Oboro”, “Shizima”, “Sakuya3”, “Shizima3”, “Amenoshita3”, “Oboro2” and “Win2” by PeriTune and “Airport Lounge” by Kevin MacLeod under CC BY 4.0. [Music credits and sources](third_party/music.md)
- The numbered avatars use SVG. Each of four original action illustrations is paired with the selected player’s number. Tsukikage has five illustrations for each guest. [Artwork details](docs/artwork.md) · [Tsukikage art prompts](docs/tsukikage-art.md)
- Some table controls use Yuji Syuku. Round, call and scoring banners use Kaisei Tokumin ExtraBold for Japanese, Barlow Black for English and the corresponding Noto Serif Black for Simplified Chinese, Traditional Chinese and Korean. Source Sans 3 supplies the digits and Noto Serif TC supplies Japanese 么. [Font sources and licenses](third_party/notices.md#display-typeface)
- The [reference atlas](https://hiroshi-manabe.github.io/base-mahjong/references/) lets you switch between annotations, silhouettes and measured outlines, and step through recorded sequences. The [game index](docs/research/games.md) connects research notes and archived conversations to [annotated diagrams](docs/research/diagrams.md). We credit 電脳麻将 and the open-source projects whose code we use by name. Games studied solely for comparison have stable codes.
- Rule and interface references included [Game A’s manual](docs/research/sources.md#s002), [Majiang’s configurable rules](docs/research/sources.md#s003), and the [Japan Professional Mahjong Association’s competition regulations](https://npm2001.com/about/regulations/).

The original game code is available under the [MIT License](LICENSE).
