# Project instructions

Respond in English unless the user explicitly requests another language.

## Table layout

Keep [tile dimensions stable during play](docs/mahjong-game-design.md#対局中の牌の大きさ) for a given viewport, seat and tile orientation. Reserve the draw slot and spacing in advance. When changing the layout, check the rendered tiles before, during and after a draw with `node tests/table-layout.mjs`.

Keep [exposed tile faces visible](docs/mahjong-game-design.md#副露牌の描画順) within and between melds. When changing tile rendering or stacking order, run `node tests/meld-layout.mjs` to check all four seats.

## Maintaining the mahjong design guide

When development, playtesting, or research reveals a lesson that other mahjong game developers could use, update [the Japanese design guide](docs/mahjong-game-design.md) in the same change. Keep the link near the top of [README.md](README.md) working.

- Write the guide in Japanese for game developers. Use descriptive headings and a matter-of-fact technical style. Describe the situation a player encountered, explain the design choice and its tradeoffs, and give a way to reproduce or verify it.
- Revise the relevant section when a decision changes. Preserve useful failed approaches and link to the test, saved hand, comparison images, or source that supports the lesson.
- Distinguish the rules of this table, observed behavior, and design preferences. Label measurements with their conditions. Keep routine changes out of the guide.

## Maintaining the comparison research

When a comparison with another game informs a design decision, add or revise the relevant Japanese note in [docs/research](docs/research/README.md) in the same change. Update the research index and link the decision to the relevant section of the design guide. Keep the index accessible from the project README.

- Organize notes by question. Use the headings 調査目的, 各製品の実装, 比較と考察, 月影麻雀での採用方針, and 参考資料・調査日. Keep the prose factual and technical.
- Name the product and identify the platform, version, mode and date when known. Cite the source beside each observation, including a timestamp for video. Distinguish live play, settings, replays and explanatory diagrams. Identify direct observations, vendor statements, secondary reports and inferences separately.
- Record what was adopted, which alternatives remain open, and how to check the resulting behavior. Preserve the conditions of earlier measurements. Mark missing evidence and distinguish the original observation date from later verification.
- Link to original third-party material. Only include media cleared for redistribution. Keep private logs, local paths and personal data out of published notes.
