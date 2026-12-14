# 第13章　会話を記録に残す提案

2026年12月14日（日本時間）　·　[← 前章](012-seat-identity.md)　·　[会話の目次](README.md)　·　[次章 →](014-opponent-tiles.md)

設計上の結論や比較資料に加えて、提案が変わった経緯をどのように残すかを話し合った。

関連資料　[設計ガイド](../mahjong-game-design.md)・[比較調査](../research/README.md)

<a name="turn-108"></a>

## 108　開発中の会話をどう残すか

**開発者**

> ところで、リポジトリの中にCodex会話ログを含めようと思うんだけど、どうかな。

**Codex の回答要旨**　設計ガイド、比較調査、開発中の対話を分けて残す案を示した。発言の順序や言い回しを保ち、個人情報、ローカルのパス、作業用の出力を省く方針とした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think it’s a good idea. This project is interesting both as a mahjong game and as a record of developing a game collaboratively with AI.

The conversations contain things that are difficult to reconstruct from the source code or design guide alone.

- How subjective impressions became concrete design requirements.
- How comparisons with commercial games influenced decisions.
- Failed experiments, rejected proposals, and changes of direction.
- Cases where human observation caught problems that automated tests missed.
- How the division of responsibility between the developer and Codex evolved.

**I’d preserve the original Japanese dialogue as much as possible**, including your informal remarks and disagreements. That's arguably the most interesting part.

**Suggested repository structure**

```text
docs/
  mahjong-game-design.md
  research/
  conversations/
    README.md
    001-initial-development.md
    002-tiles-and-rendering.md
    003-voices-and-pronunciation.md
    004-visual-effects.md
    005-table-layout.md
    ...
```

Each chapter could include the conversation, relevant screenshots, and links to resulting commits.

**Before publishing**

I would remove credentials, personal information, absolute local paths, unrelated conversations, and internal tool instructions. Third-party screenshots should be handled separately. Large tool outputs could be collapsed or omitted.

I would also distinguish the three kinds of documentation clearly.

| Documentation | Purpose |
|---|---|
| Design guide | What we learned |
| Research notes | What we investigated |
| Conversation logs | How we arrived at those decisions |

My recommendation is to publish a **lightly edited transcript**, retaining the conversational character and chronology. A polished retrospective would lose much of what makes this development history distinctive.

</details>

<a name="turn-109"></a>

## 109　この記録の作成依頼

**開発者**

> じゃあ、その方針で、この会話のログを最初からまとめてみて。

*編集注　この依頼までを初版の記録の範囲とした。以後の記録の公開と更新手順に関するやり取りは省き、[次章](014-opponent-tiles.md#turn-110)から卓の表示の話に戻る。*

関連する変更　[開発記録の初版と検索画面](https://github.com/hiroshi-manabe/tsukikage-mahjong/commit/b5a097ef707572d8667837990be8e84723919e17)

---

[← 前章](012-seat-identity.md)　·　[会話の目次](README.md)　·　[次章 →](014-opponent-tiles.md)
