# 第65章　タイトルから対局を終えて戻るまでの配置と遷移

2026年12月28日（日本時間）　·　[← 前章](064-panel-outlines.md)　·　[会話の目次](README.md)　·　[次章 →](066-new-author-trials.md)

卓上での配置の検証を、作品を開いて対局し、結果を見て戻るまでの操作に広げた。差が残った12項目は、共通機能の不足、作品側での配置、測定方法の問題に分けた。設定を増やす前に、同じ縦横比で比べているかも確認した。

関連資料　[タイトルとメニュー](../game-screens.md)・[対局準備の配置](../game-setup-layout.md)・[画面遷移](../game-transitions.md)・[12領域の再測定](../research/level2-layout.md#対局前後の12領域の再測定)

<a name="turn-459"></a>

## 459　タイトルやメニューも部品ごとに形と位置を比べる

**開発者**

> ところで、タイトルとかメニューとかについても、ジオメトリを揃える方向でやることは可能かな。今回は作業しないでいい。

**Codex の回答要旨**　タイトル、対局条件、人物選択、設定、結果まで、基準画面で各部の輪郭を測る案を出した。画像と操作範囲を別々に配置し、一覧や画面遷移もレベル1で設定する。画面をまたいで同じ人物が残る場合は、切り替えの途中も位置や大きさ、移動経路を追う。

<details>
<summary>Codex の返信原文（英語）</summary>

Yes. In fact, title screens and menus should be **considerably easier to match geometrically than the mahjong table**.

They have fewer physical constraints, fewer dynamically changing elements, and no equivalent of accommodating 27 discards or four kans.

I would extend our existing methodology to cover the following.

| Screen | Geometry to benchmark |
|---|---|
| Title | Logo, character artwork, background composition, start button, secondary controls |
| Main menu | Navigation hierarchy, button dimensions, information panels, character placement |
| Match setup | Rule selection, seat arrangement, character selection, confirmation controls |
| Character selection | Portrait grids, selected character, statistics, scrolling regions |
| Settings | Tabs, rows, switches, dialogs, spacing |
| Results | Character portraits, scores, rankings, navigation buttons |
| Transitions | Entry and exit positions, movement paths, timing, overlapping layers |

###### Framework support

**Level 1** should ideally accommodate most of these through declarative configuration.

- Fixed reference resolution and proportional scaling
- Arbitrary positioning and dimensions
- Image-based buttons and labels
- Layering, clipping and rotation
- Repeating grids and scrollable regions
- Configurable transitions
- Separate visual and clickable regions

**Level 2** would handle unusual navigation, interactive compositions and animations specific to a particular work.

###### How I would evaluate it

I would use the same silhouette-based comparison approach, with independently designed artwork, and measure each component separately at the reference resolution.

One important addition would be **screen-to-screen geometric continuity**. For example, if a character remains visible while the menu changes, its position, scale and movement should be evaluated throughout the transition.

The previous five-prototype review exposed a weakness here. We had concentrated on the table, while character selection and settlement still depended heavily on the shared layouts.

I think the next logical project is to apply the same level of scrutiny to **the entire journey from launching the game to finishing a match and returning to the title screen**. That would give us a much better indication of whether Base Mahjong is genuinely flexible enough to support visually distinct works.

</details>

<a name="turn-460"></a>

## 460　タイトルから対局を終えて戻るまでを5作品で試す

**開発者**

> じゃあ、その方針で、さっきの5作品について、タイトル画面から対局を終えてタイトルに戻るまで、遷移も含めてジオメトリを揃えてみて。できるだけレベル1で対応して、必要に応じてフレームワーク側も拡張して。今回はまだ公開しないでいい。

**Codex の回答要旨**　複数ページのメニュー、人物選択、対局条件、精算や順位表示と画面遷移をレベル1で設定できるようにした。独自のJavaScriptを外した6対局を含む18対局でタイトルに戻れた。112領域中100領域で差が画面寸法の2％以内だった。対応する映像がない配置や遷移時間は推定した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the full title-to-match-to-title flow for all five prototypes, with the layout and transitions configurable at Level 1.

〔Five prototypes across six layouts〕

###### Preview

- Interactive geometry comparison — reference outlines, rendered regions, button positions and Level 1-only comparisons.
- Frame-by-frame transition viewer — 12 clips covering 2,531 captured frames.
- Measurements and remaining differences

###### Framework improvements

Level 1 now supports multi-page illustrated menus, independently positioned artwork and touch targets, character selection layouts, match conditions, in-game menu placement, and customizable settlement and ranking screens.

All **18 test matches** completed and returned to the title, including six runs without custom JavaScript extensions. All 684 unit tests passed.

Of 112 measurable reference regions, 100 matched within 2% of the screen dimensions. Some layouts and transition timings remain estimates because equivalent reference footage was unavailable.

Everything remains local. Nothing has been published.

</details>

編集注　対局中以外の計測図の例　[ゲームBのタイトル](../research/diagrams.md#b-title)・[ゲームCのメニュー](../research/diagrams.md#c-menu)・[ゲームDの対局準備](../research/diagrams.md#d-setup)・[ゲームIの最終順位](../research/diagrams.md#i-final)・[ゲームJの報酬](../research/diagrams.md#j-reward)。静止画だけの場面から所要時間は求めていない。

<a name="turn-461"></a>

## 461　差が残った12項目を分類し、共通機能を拡張する

**開発者**

> ありがとう。じゃあ、残りの12項目について、フレームワーク側で対応したほうがいいものと、作品側で頑張ればできるものを切り分けて、フレームワーク側の対応をお願い。

**Codex の回答要旨**　共通側の5項目には、装飾画像の切り抜き、ページ別のメニュー配置、戻るアイコンと操作範囲の寸法の個別指定で対応した。4項目は既存の作品設定で扱えた。3項目は梟の麻雀で縦横比の比べ方に問題があったため修正した。再測定で9項目が2％以内に収まり、タイトル画像2点と花便り麻雀のオフライン用のボタン列の高さに差が残った。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented three new **Level 1 layout options** and reviewed all 12 outstanding items.

Interactive comparison of all 12 items · Detailed findings

| Classification | Items | Resolution |
|---|---:|---|
| Framework | 5 | Decorative image clipping, per-page menu positioning, and independent Back icon and touch-target dimensions |
| Work-specific | 4 | Portrait placement and title artwork can use existing settings |
| Measurement issues | 3 | Corrected the aspect-ratio comparison for 梟の麻雀 |

Nine items now fall within the 2% comparison threshold under the documented measurement conditions. The remaining three concern two title graphics and 花便り麻雀’s shorter offline shortcut column.

The framework documentation and regression tests are updated. All 687 unit tests passed, along with the build and browser checks in Chromium, WebKit and Firefox.

**Everything remains local and unpublished.**

</details>

編集注　この時点ではローカルでの確認まで。共通機能はその後の[実装の変更](https://github.com/hiroshi-manabe/base-mahjong/commit/679e3ab)に含まれる。比較用の6作品は配布していない。

---

[← 前章](064-panel-outlines.md)　·　[会話の目次](README.md)　·　[次章 →](066-new-author-trials.md)
