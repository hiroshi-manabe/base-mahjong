# 第56章　試作14作品の点検とベースの物語

2026年12月26日（日本時間）　·　[← 前章](055-missions-and-powers.md)　·　[会話の目次](README.md)　·　[次章 →](057-player-identity.md)

試作で機能を確かめられても、そのまま遊ぶ人に出せるとは限らない。操作の大きさや課題の達成条件を点検し、5作品をデモに選んだ。続いて、ベースでも同じ物語と解放の仕組みを使って「17番目の雀士」を作った。

関連資料　[デモの構成](../demo-gallery.md)・[5作品を試す](https://hiroshi-manabe.github.io/base-mahjong/demo/)・[ベースの物語の試験](../../tests/base-story.mjs)

<a name="turn-400"></a>

## 400　公開前に14作品の操作と課題の成立条件を点検する

**開発者**

> さて、そろそろ公開を見据えて動いていきたい。現在のローカルデモが総合的に見て問題のないものであるか、あるなら修正で対応が可能かか確認して。

**Codex の回答要旨**　星待麻雀の守備課題では、相手の雀頭が白だと36回試しても一度もロンできなかった。試しに七筒に替えると、3種の待ちを保ったまま全36回ロンできた。保存先の競合や小さな操作部品も見つかり、公開用のデモを選んで保存先を分ける案を示した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

##### Overall assessment

**The framework is ready for release preparation. All the issues I found are fixable without a major redesign.** I would make several corrections before publishing the demos themselves.

I also prepared a visual review covering all 14 titles, with desktop and smartphone screenshots of the title screen, player selection and opening hand.

Open the interactive demo review — 84 screenshots

##### Issues found

| Priority | Issue | Proposed correction |
|---|---|---|
| High | 星待麻雀 challenge 02 teaches defense against a hand that cannot legally win by ron. | Change the opponent’s pair from 白白 to 七筒七筒. |
| High | Hosting the demos alongside the public games allows them to access the same saved matches and overwrite the selected title. | Give demos a separate storage namespace. |
| Medium | Challenge 01 can lose its intended behavior when the custom CPU fails to load. | Provide a deterministic practice fallback. |
| Medium | A suspended challenge prevents selecting another challenge. | Add a confirmed abandonment option that preserves earned progress. |
| Medium | 碧岸 and 雷閃 have very small smartphone controls, approximately 16–19 CSS pixels. | Enlarge touch targets or explicitly present them as fixed-resolution demonstrations. |
| Low | The image-based interfaces in 碧岸 and 雷閃 fall back to ordinary text for two title names. | Regenerate the character atlases and extend coverage tests. |
| Low | Some browser tests intermittently fail when an unexpected call opportunity or 九種九牌 occurs. | Use deterministic opening deals for those tests. |

The challenge 02 correction was particularly straightforward. I tested it in an isolated copy.

| Opponent’s pair | Successful ron attempts |
|---|---:|
| Current 白白 | 0/36 |
| Proposed 七筒七筒 | 36/36 |

All three intended waits were preserved.

##### Verification results

- **462/462 unit tests passed.**
- Both production and framework builds succeeded.
- All 14 titles passed opening-hand, reload, resume and discard checks in Chromium and mobile WebKit, including reruns.
- All six tested saves from the previous release resumed correctly.
- All 349 declared local assets were present.
- The additional browser suites passed after rerunning the intermittent story-mode test.

Mobile verification used browser simulation. Physical iPhone and iPad testing remains outstanding.

##### Recommended publication structure

I recommend keeping three distinct categories.

- **Main site** — ベース麻雀 and 月影麻雀.
- **Public demonstration gallery** — 星待麻雀, 碧岸麻雀, 雷閃麻雀 and selected smaller examples, each explaining which framework capabilities it demonstrates.
- **Developer examples** — the complete collection of experimental titles and comparison tools in the source repository.

The existing production build already distinguishes the first category. A public gallery needs its own build configuration, storage isolation and license packaging.

I also found 593 untracked generated files under `output/`, including drafts and local diagnostic material. These should be excluded before staging a release. I found no embedded third-party reference screenshots in the intended demo sources, although this was a technical asset review, not formal legal clearance.

**My recommendation is to proceed with the corrections and prepare a curated public demo gallery.** The framework has reached a point where showing developers what it can do would be valuable.

No repository changes were made, and nothing was published.

</details>

<a name="turn-401"></a>

## 401　デモ5作品をまとめて本編と保存先を分ける

**開発者**

> じゃあ、その方針で、見つかった問題の修正と公開用のデモギャラリーの作成をお願い。今回はまだ公開しないでいい。

**Codex の回答要旨**　星待、碧岸、雷閃、彩光、藍の卓に実装の解説と設定例を添え、対局の保存、設定、成績を本編と分けた。点検で見つけた7件に加え、最終順位が表示されないことがある不具合も修正した。この時点では実機確認と公開は行っていなかった。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented the fixes and created the public demo gallery. **Everything remains local and unpublished.**

Open the playable gallery · Implementation notes

Desktop preview · Mobile preview

###### Gallery

| Demo | Demonstrates |
|---|---|
| 星待麻雀 | Story progression, challenges and unlockable characters |
| 碧岸麻雀 | Physical tile walls and perspective |
| 雷閃麻雀 | Commentary and custom effects |
| 彩光麻雀 | Configurable effects and playing assistance |
| 藍の卓 | Image-based interfaces |

Each includes implementation notes and actual configuration excerpts.

###### Fixes

All seven issues identified in the review have been addressed. I also fixed an additional race condition that could prevent the final standings from appearing.

The gallery has separate saves, settings and statistics. Base and 月影 retain their existing behavior.

###### Verification

- **470/470 unit tests passed.**
- Clean installation and combined build passed.
- Chromium and WebKit passed the gallery, gameplay, save isolation and recovery checks.
- Desktop and simulated mobile layouts were visually reviewed.

Physical-device testing remains outstanding. The existing GitHub Pages release configuration is unchanged.

</details>

<a name="turn-402"></a>

## 402　ベース麻雀に全3章の「17番目の雀士」を提案する

**開発者**

> あと、ベース麻雀でも簡単なストーリーモードとキャラのアンロックぐらいは入れてもいいかもしれない。

**Codex の回答要旨**　従来の16人は最初から選べるままにして、第2章で2位以内に入ると速攻型の17、第3章の東風戦で優勝すると逆転を狙う18を解放する案を示した。設定とシナリオだけで完結させ、雀士一覧に解放条件を示す想定だった。

<details>
<summary>Codex の返信原文（英語）</summary>

I think that would fit Base Mahjong’s role as a reference implementation particularly well.

I'd keep the story deliberately simple and preserve all 16 existing characters as immediately playable.

###### Proposed story — 「17番目の雀士」

| Chapter | Content | Reward |
|---|---|---|
| 第一章　いつもの卓 | A single-hand match against familiar players | Introduction of 17 |
| 第二章　挑戦者 | Finish in the top two against 17 | Unlock 17 |
| 第三章　最後の一席 | Win an East-only match featuring 18 | Unlock 18 |

Both additional characters would retain Base’s neutral numbered appearance.

- **17 — 速攻特化**. Aggressive calling and rapid wins.
- **18 — 逆転志向**. Prioritizes valuable hands and opportunities to overturn the standings.

I'd also include short conversations, expressions that reflect match results, chapter selection, retries and persistent unlocks. Locked characters would appear as silhouettes in 雀士一覧, with their unlock conditions visible.

###### Implementation approach

The existing framework already supports most of this through the [story scripting system](../game-scripting.md).

I would aim to implement the entire story with static definitions and `.story` files. If necessary, I'd extend Level 1 to support named match configurations without custom JavaScript.

That would give us three useful reference examples.

| Game | Purpose |
|---|---|
| ベース | Standard features, including a minimal complete story |
| 月影 | A cohesive, character-driven presentation |
| 星待 | More advanced scripting, custom CPU behavior and challenges |

The main benefit is that developers could see a complete example of character progression directly in Base Mahjong, while retaining its intentionally neutral identity.

I haven't made any changes yet.

</details>

<a name="turn-403"></a>

## 403　「17番目の雀士」を共通の仕組みで実装する

**開発者**

> じゃあ、それをお願い。見た目は同じような感じでいい。

**Codex の回答要旨**　1局を終えると第2章へ進み、以後は順位に応じて17と18を解放する物語を、作品固有のJavaScriptを使わずに実装した。進行の保存、再挑戦、成績の分離に対応し、解放条件と小画面での表示も確認した。

<details>
<summary>Codex の返信原文（英語）　·　ローカル資料は未収録</summary>

Implemented **「17番目の雀士」**, a three-chapter story for Base Mahjong.

Play the local build and select 「物語　17番目の雀士」.

| Chapter | Objective | Reward |
|---|---|---|
| 第一章　いつもの卓 | Complete one hand | Chapter 2 |
| 第二章　挑戦者 | Finish in the top two | 17 · 速攻特化 |
| 第三章　最後の一席 | Win an East-only match | 18 · 逆転志向 |

Both newcomers retain the familiar numbered appearance, with individual poses, CPU personalities and dialogue. All original 16 characters remain available.

〔Chapter 2 preview〕

Mobile preview · Locked roster · Completed story

The story uses the shared framework and a [plain-text script](../../src/games/base/number-17.story), with no game-specific JavaScript. Progress, retries, permanent unlocks and separate statistics are supported.

All 477 unit tests passed. Browser tests also verified save recovery, unlock conditions and compact-screen layouts.

**Kept local and unpublished**, alongside the gallery changes.

</details>

編集注　[ベースの台本「17番目の雀士」](../../src/games/base/number-17.story)で、対局の結果を受けて次の章に進む部分を確認できる。

---

[← 前章](055-missions-and-powers.md)　·　[会話の目次](README.md)　·　[次章 →](057-player-identity.md)
