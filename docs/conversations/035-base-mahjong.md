# 第35章　リファレンス実装の範囲とベース麻雀への改名

2026年12月20日（日本時間）　·　[← 前章](034-backs.md)　·　[会話の目次](README.md)　·　[次章 →](036-reveal-center.md)

対戦相手を選べるフリー対局の検討から、他の開発者が実装の参考にする場合にどこまでの機能が必要かという話になった。プロジェクト名を「ベース麻雀」（Base Mahjong）に変え、従来の卓や登場人物を含む外観に「月影」（Tsukikage）というテーマ名を残すことにした。

関連資料　[改名前のREADME](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/README.md)・[ベース麻雀の概要](../../README.md)・[設計と検証](../mahjong-game-design.md)・[比較調査](../research/README.md)

<a name="turn-237"></a>

## 237　リファレンス実装とフリー対局

**開発者**

> ところで、このプロジェクトは、直接このゲームのプレイヤーを獲得するというよりも、麻雀のリファレンス実装という性格にする方向を考えている。そのうえで、そのリファレンス実装の中に、フリー対局モード（16〜32程度のキャラクターとランダム・あるいは選んで対局する）やキャラクターごとの打ち方の癖とか、そのあたりはスコープに入ると思うかな。

**編集注**　237〜243は返信原文を確認できなかったため、開発者の発言を順に収録した。

<a name="turn-238"></a>

## 238　他のゲームの対戦相手と打ち方

**開発者**

> じゃあ、まずは他の麻雀ゲームで、フリー対局とか、キャラクターごとの打ち方の癖とかをどういうふうにしているか調べてみて。

<a name="turn-239"></a>

## 239　実装例として公開している先例

**開発者**

> ところで、現状で、うちみたいなリファレンス実装という方向性でやっているところはないかな。

<a name="turn-240"></a>

## 240　電脳麻将との関係

**開発者**

> 実際のところ、このプロジェクトは電脳麻将のいい感じのUI付きという感じとして位置づけてもいいと思うんだよね。本家はそういう態度を歓迎しそうかな。

**編集注**　本作は電脳麻将の `@kobalab/majiang-core` と `@kobalab/majiang-ai` を利用した独立のプロジェクトである。[対局の進行](../../src/engine/match.js)や[副露を含む待ち牌の判定](../../src/engine/core.js)には本作固有の処理がある。

<a name="turn-241"></a>

## 241　プロジェクト名に「月影」を残すか

**開発者**

> そういう感じにするとなると、将来的には「月影」というアイデンティティーも余計になってくるかもしれないな。「電脳」的なニュートラルなブランディングがいいかもしれない。

<a name="turn-242"></a>

## 242　「月影」をテーマ名にする案

**開発者**

> なるほど、月影はテーマ名として残すというのはいいアイデアだね。じゃあ、プロジェクト名のほうをもう少しいろいろ考えてみてくれるかな。

<a name="turn-243"></a>

## 243　ベース麻雀という候補

**開発者**

> ベース麻雀とかはどうかな。

<a name="turn-244"></a>

## 244　既存のゲームやプロジェクトとの名前の重複

**開発者**

> じゃあ、ベース麻雀（Base Mahjong）で、既存のゲームとかプロジェクトと名前がかぶらないか調べてみて。

**Codex の回答要旨**　調べた範囲で同名のゲームやプロジェクトは見つからなかった。英語の検索ではリーチ麻雀だと分かる説明を添える案を示した。商標の調査は含んでいない。

<details>
<summary>Codex の返信原文（英語）</summary>

I found **no existing game or software project with the exact name ベース麻雀 (Base Mahjong)**. I think we can proceed with it.

### Search results

| Platform | Result |
|---|---|
| Apple App Store (Japan, US and others) | No exact match |
| Google Play (Japan and US) | No exact match |
| Steam | No matches |
| itch.io, Vector, Freem!, unityroom | No exact match found |
| GitHub, GitLab | No exact repository name |
| npm, PyPI, crates.io | `base-mahjong` is unlisted |
| Your GitHub account | `hiroshi-manabe/base-mahjong` is unused |

I also checked spelling variations including ベースマージャン, ベース麻将, BASE麻雀 and BaseMahjong.

### Similar names

- [mahjong_base](https://github.com/jaegernaut/mahjong_base) — A JavaScript mahjong implementation supporting Chinese Classical and Cantonese rules. Probably the closest match.
- [Basic Mahjong](https://www.solitaire.org/basic-mahjong/) — A mahjong solitaire game.
- [Base Mahjong Rules](https://freemahjongplay.com/american-mahjong-rules/base-rules/) — A rules explanation using the phrase descriptively.

None of these seems particularly concerning for our project.

### My recommendation

| Purpose | Name |
|---|---|
| Japanese name | ベース麻雀 |
| English name | Base Mahjong |
| Repository | `base-mahjong` |
| Default theme | 月影 (Tsukikage) |
| English subtitle | A Reference Implementation of Riichi Mahjong |

The only meaningful drawback is that *Base Mahjong* is somewhat generic in English, which could affect search visibility. Including *Riichi Mahjong* in the subtitle and repository description should help.

Given the project's intended role as a reference implementation, I think the name is particularly appropriate.

This was a public naming search. Formal trademark clearance remains outside its scope.

</details>

<a name="turn-245"></a>

## 245　改名と今回の実装範囲

**開発者**

> じゃあ、ベース麻雀（Base Mahjong）に改名して、月影はテーマ名として残そうか。フリー対局のためのキャラクター作りとかは将来の課題として、現状は月影は唯一のテーマということにして。実装の参考にするための文書も、差し障りのない範囲で更新して。リポジトリ名もbase-mahjongに変更して、公開までお願い。

**編集注**　この章は改名の依頼までを収録した。改名時点でテーマは「月影」の1種類。フリー対局用のキャラクター追加や打ち方の変更は今回の対象から外した。[改名前のタイトル画面](https://github.com/hiroshi-manabe/base-mahjong/blob/3c48d9a97999848dabc5084d529662cd3a038455/docs/title.webp)と[改名後のタイトル画面](../title.webp)を参照。

---

[← 前章](034-backs.md)　·　[会話の目次](README.md)　·　[次章 →](036-reveal-center.md)
