# Project instructions

Respond in English unless the user explicitly requests another language.

## Completing changes

For requested implementation changes to this game, update the relevant documentation and tests, review the diff, and publish the verified change to GitHub and GitHub Pages by default. Confirm the deployment and check the live site. Respect requests to stop at investigation, a preview, or a local change. Keep unrelated work and unreviewed material out of the release.

### Check test scope before publication

Before pushing a release, preview the [Pages test plan](README.md#testing-a-change) for the exact commit against the last successful `pages.yml` push to `main`. Run this after committing and repeat if the release changes. Using `--head HEAD` excludes unrelated working files.

```sh
base=$(gh api 'repos/{owner}/{repo}/actions/workflows/pages.yml/runs?branch=main&event=push&status=success&per_page=1' --jq '.workflow_runs[0].head_sha // empty')
npm run test:plan -- --base "$base" --head HEAD
```

Review the changed paths, selection reason, jobs, browsers and checks. Investigate unexpected omissions or a full run caused by an unclassified input. Add a narrow rule and [regression tests](tests/test-plan.test.js) only when the consumers are known. Retain full coverage for shared code, the selector itself, unknown inputs and missing or divergent history. If the repository variable `TEST_PLAN_AUDIT` is true, append `--audit`. Compare the resulting plan with the Actions summary after pushing.

For [Pages jobs and retries](README.md#pages-jobs-and-retries), keep every suite that reads `dist/` in `site`. Check that a full plan assigns each game suite once across `site`, `formats`, `controls` and `flow` and includes all three layout jobs. Inspect failures before retrying. For transient failures on an unchanged commit, rerun only failed jobs while the Pages artifact is available. A correction requires a new pre-push review.

## 3D reference for physical animation

Use a [3D reference](docs/mahjong-game-design.md#疑似3dの基準となる3dモデル) when developing or revising pseudo-3D tile motion. Establish contact points, scale, camera, lighting and timing in 3D first. Inspect the motion from the playing angle and a diagnostic side view. Share pose and projection calculations with the browser where practical. Compare synchronized renders at normal and reduced speed, including adjacent frames at both endpoints, contact, changes of direction and occlusion. Document deliberate deviations for clearance, readability or performance and add regression checks. Keep offline rendering out of the game runtime.

## Point transfers

Keep [table points in units of 100](docs/mahjong-game-design.md#点棒の単位と総点) for every payment, including split liability and honba. At each settled step, the four balances plus 1,000 points per unclaimed riichi stick must equal four times the configured starting score. Count each deposit once, including across multiple ron and final settlement. Ranking points and uma are separate. Run `node --test tests/pao.test.js tests/settlement.test.js`.

Use the [liability recorded for each yakuman](docs/mahjong-game-design.md#責任払いの表示) to identify the responsible player. Keep that role separate from the discarder and preserve it in a combined ron result. Check the payment labels and portraits in both games with `node tests/win-show.mjs`.

## Table layout

For a [reference-based layout study](docs/game-viewport.md#基準画面を先に決める), first compare the playable region at the source aspect ratio and documented size. Measure tile geometry and animation anchors in the same scene before testing uniform scaling and additional layouts. Label estimated dimensions and unobserved timings. For responsive browser games, also inspect how the same hand changes across viewport sizes.

### Visual fidelity reviews

Track functional support, visual fidelity to the reference and consistency between builds separately. Passing a control, collision, scaling or extension-removal test says nothing about how closely the result resembles the source. A known discrepancy stays open until corrected and rechecked or explicitly accepted with a reason. Mark missing evidence and mismatched scenes as unverified.

- Inventory each visible part on both sides, including controls, rails, score panels, individual readouts, portraits, gauges, hands, melds, rivers, indicators and action choices. Record missing and extra parts. Compare equivalent states and identify differences in tile counts, available actions, mode, crop and scale before interpreting measurements.
- Compare the painted surfaces at native size with side-by-side silhouettes, a registered overlay and enlarged crops of individual parts. Inspect both the outer shape and the arrangement inside it. Check position, dimensions, corners, edge angles, contour overlap and localized errors. A matching center or bounding rectangle can hide a wrong projection. Verify the masks against screenshots, including clipping, occlusion and nested transforms. Keep hit areas, layout wrappers and measured paint distinct. Label hand traces and estimates. Never substitute the intended coordinates for measured output.
- Review the whole flow from title, selection and setup through entry, play, menus, resume, result, settlement and return where applicable. For transitions compare the trigger, successive screens, onset, key frames, end pose, input availability and timing relative to the same event. Check adjacent frames for flashes, jumps, obstruction or premature input. Check controls before any automatic scrolling, then follow the pointer or touch path to the target and verify the result. Track each seat separately and compare the same tiles before and after a draw or discard. A still supports a layout observation only. Label timings from the local build separately from observations of the reference.
- Report discrepancies per part and scene with linked evidence, impact, uncertainty and a reproducible check. Reinspect outliers and unresolved items at the next pass. Do not let an aggregate score or an overall thumbnail stand in for that review. Keep third-party material out of distributed artifacts unless cleared for redistribution.

### Table and tile checks

Keep the [wall clear of hands, melds, rivers and extracted North tiles](docs/mahjong-game-design.md#山牌と手牌の間隔と対局再開) at every seat, including a pending North claim. Reserve the space before the first draw. Recompute the projection when the table or its wall is replaced even if its dimensions have not changed. Saving to the title and resuming in the same tab must preserve the renderer, projection and stack positions without a resize. Run `node tests/sanma-wall-layout.mjs` and `node tests/game-formats.mjs` for both player counts.

Keep Base and Tsukikage on [strict clearance](docs/mahjong-game-design.md#作品別の配置と例外の指定). Only an explicit [work-level policy](docs/game-geometry.md#通常時と例外時の扱い) may relax a named pair for late discards or an extra kan. Check both sides of the threshold, including paint order, decorations and fallback after renderer loss, with `node --test tests/geometry-*.test.js tests/physical-overflow.test.js` and `node tests/game-geometry.mjs`.

Keep [cast shadows on the felt](docs/mahjong-game-design.md#河の牌面と卓上の影). Tiles at the same elevation must not cast shadows on one another's faces. Retain the shading of rounded edges. Run `node tests/river-shadows.mjs` to compare the painted seams and exposed felt at all four seats, and `node tests/river-motion.mjs` to verify that the shadow follows a moving discard.

Keep [discard faces and bodies together](docs/mahjong-game-design.md#打牌中の牌面と本体の同期) in every painted frame. Show exactly one tile through the upright-to-laid transition. Run the live Chromium capture in `node tests/river-motion.mjs` with default animation settings. Paused animations and matching DOM coordinates can miss drift between composited layers.

Preserve [tile visibility throughout motion and highlights](docs/mahjong-game-design.md#打牌中と和了時の河の描画順). A rear tile’s lower rim must never cover a nearer tile’s face, including during discard, riichi, and ron. A drawn tile must clear exposed melds throughout its animation. Check intermediate frames on all four seats with `node tests/river-motion.mjs` and `node tests/kan-layout.mjs` in addition to the settled state.

Keep [tile bodies physically separate throughout every animation](docs/mahjong-game-design.md#動作中の牌同士の干渉). Surfaces may touch. Check the swept path as well as both endpoints. Distinguish projected occlusion from penetration, and check both independently. On both side racks, keep the departing tile between its original neighbours in paint order until it clears the row. Inspect pickup with the optional hand hidden. Lift clear of standing tiles before crossing the rack or refilling the slot. Keep moving through lift and approach. Check velocity and acceleration on both sides of each join. Check short and long throws for a straight carry in the table plane. Start descending before horizontal motion ends. On a standard 300 ms throw, reach the landing axis at 279.375 ms, still moving down with one thickness of clearance. Keep the remaining drop vertical and play one impact at contact. Verify the swept path against hands, melds, walls and discards, including a call pause and final slide. Check the far seat’s fifth discard and the side seat’s inner kan with `node tests/river-motion.mjs` and `node --test tests/physical-flight.test.js`.

Match [discard origins](docs/mahjong-game-design.md#手出しとツモ切り) to the preceding visible hand in both renderers. At every seat, tsumogiri leaves the actual draw slot and the other tiles stay put, including on a riichi declaration and automatic discards after riichi. A player's tedashi leaves the exact selected slot, even with identical copies and manual sorting. For opponents, apply the work’s `table.opponentTedashi` policy only to standing tiles, excluding the draw and melds. Default to replayable `random` using public information. Use the sorted slot only for explicit `actual`, or the middle slot for `center`. For tedashi, hold the remaining tiles in their original slots through lift-off, then switch directly to the sorted row without sliding. Check frame zero, the rack switch, calls and replacement draws with `node tests/discard-origin.mjs` and `node --test tests/discard-origin.test.js tests/physical-flight.test.js tests/engine-pacing.test.js tests/sanma-bridge.test.js`.

Check the [optional hand animations](docs/game-discard-hand.md) in both renderers with `node tests/discard-hands.mjs`. Keep draw, discard, meld, win, tenpai and noten independent at both authoring levels. Base and Tsukikage leave all six disabled. Check the draw slot, the newly placed meld and the two grips on a turning row. Keep concealed tile identities out of painter data. On discards keep the grip on the moving tile and use the same impact clock for all seats. Check the uncovered pickup with the overlay off as well.

Read [each river](docs/mahjong-game-design.md#牌の寸法と各段の開始位置) from its owner's seat. Never add a tile to the left of earlier discards in the same row or put a continuation block to the left of the existing river. Start a new row at the same leading edge as the rows above it, including after a sideways declaration. Row ends may differ. Reserve [27 discards per seat](docs/mahjong-game-design.md#四人打ちで1人が捨てる牌の最大枚数), including called tiles, before the first discard. Check the order through 27 in `node tests/river-stability.mjs`. On the portrait SE, verify the nine-tile fourth row for the player and opposite seat and the three-by-three block to each side player's right.

On layouts with parallel rivers, keep [adjacent discard faces touching](docs/mahjong-game-design.md#河の牌の間隔) within each row and between regular rows. Check all seats, including sideways riichi tiles, with `node tests/river-stability.mjs`. Treat the opponent-to-discard width ratio as a visual target and preserve readability on small screens.

Preserve the current hand, pending actions and tile selection when switching [orientation or fullscreen](docs/mahjong-game-design.md#スマートフォンの縦横表示と全画面). Reserve physical safe areas before rotating. Check both ends of the hand and all four scores with physical touches in `node tests/orientation.mjs` after building. Check native fullscreen, refusal and game-only rotation separately.

Keep the [table projection consistent](docs/mahjong-game-design.md#卓全体の投影の切り替え) during resizing. Switch the side hands and melds, rivers, score panel, riichi sticks and wooden rails together. Parallel rivers require parallel side racks. Verify the rendered rows on both sides while resizing the same hand with `node tests/desktop-layout.mjs`.

On the [perspective desktop layout](docs/mahjong-game-design.md#デスクトップの遠近感と河の間隔), keep the side racks and rivers converging toward the same end of the table. Leave visible felt between neighboring players' rivers at all four corners of the score display. Allow only slight, deterministic variation in the positions and angles of ordinary discards. Keep the row origins aligned in the table plane and riichi tiles exactly sideways. Check the projected tile bodies including rims through 27 discards with `node tests/desktop-layout.mjs` and compare each placed tile across turns with `node tests/river-stability.mjs`.

On the perspective table, [show the side walls facing the centre](docs/mahjong-game-design.md#卓上の位置による牌の側面と点数表示の傾き) continuously along the left and right rivers. Check painted edges at both pixel densities. Keep the score panel and riichi sticks aligned with the table and verify that all four scores can still open the corresponding rivers.

Use [one backing color per theme or override](docs/mahjong-game-design.md#デスクトップの河と副露牌の縁) throughout a set, including the exposed band of face-up tiles. Check the standing hand's top edge at the start of tenpai and noten reveals. On the perspective table, compare the three opponents' projected meld thickness with a discard at table centre using the same nominal short edge. Check the visible wall as a fraction of the painted tile height on the far rack, both upright and sideways. Run `node tests/meld-layout.mjs`, `node tests/meld-shadows.mjs` and `node tests/river-shadows.mjs`.

Regenerate the general tile sheets with `node scripts/render-tiles.mjs` and the perspective river sheet with `node scripts/render-river.mjs` when changing the material or projection. Check the Natural placement, projected bodies and paint order with `node --test tests/river-*.test.js`. Keep the variation confined to ordinary perspective discards. Keep the [winning tile glow](docs/mahjong-game-design.md#和了演出の視点) attached to the projected outline including the bamboo band. Run `node tests/win-show.mjs` to check both ends of the row.

Match the first animation frame to the preceding pose and the last frame to the settled pose. Compare position, size, visible edges and ink at all four seats, including the portrait touch layout.

At an exhaustive draw, [rotate each tile about its center](docs/mahjong-game-design.md#流局時に牌を倒す支点). Adjust the center height to keep the rounded body touching the felt. Tip the top toward the table center for tenpai and toward its owner for noten. Reconcile rack positions, camera framing and clearance during rotation only. Keep existing melds fixed. Use 24 angular steps over 265 ms, preserving the first 165 ms of the 220 ms motion and stretching its last 55 ms to 100 ms. Check contact, timing and the absence of slides before and after the turn at all four seats with `node --test tests/reveal.test.js` and `node tests/meld-layout.mjs`. When changing the geometry, regenerate the blank reveal sheet with `node scripts/render-reveal.mjs` and the side view with `node scripts/rack-study/reveal-center.mjs`.

Keep [tile dimensions stable during play](docs/mahjong-game-design.md#対局中の牌の大きさ) for a given viewport, seat and tile orientation. Reserve the draw slot and spacing in advance. When changing the layout, check the rendered tiles before, during and after a draw with `node tests/table-layout.mjs`.

Use [one tile size for the three opponents](docs/mahjong-game-design.md#他家三席の寸法の比較) before projection. Compare width, length and thickness across seats. Keep the player’s larger touch targets independent.

Keep [apparent opponent tile thickness](docs/mahjong-game-design.md#画面寸法による副露牌の見かけの厚み) consistent across viewport sizes. Check the projected lift relative to the face height for matching orientations in straight and diagonal racks with `node tests/meld-layout.mjs`. Reserve space for long rows before choosing the tile size.

At each opponent seat, [match the size of laid hand tiles and melds](docs/mahjong-game-design.md#倒した手牌と副露牌の寸法) for both tenpai and noten. Account for sideways calls before projection. Keep melds at their playing size through the reveal. The player’s hand retains its larger playing width throughout the turn, even with melds. Check both outcomes at intermediate frames with `node tests/meld-layout.mjs`.

At a fixed viewport, [keep each placed meld tile in position](docs/mahjong-game-design.md#副露牌の位置) for all four seats, including the player. Anchor melds from the caller's right. Check each tile's screen coordinates through subsequent calls, draws, discards, and tenpai and noten reveals with `node tests/kan-layout.mjs`. Adding a fourth tile to a pon must leave the original three in place. Allow for a direct kan behind a narrower concealed kan before placing the first group.

Keep [exposed tile faces visible](docs/mahjong-game-design.md#副露牌の描画順) within and between melds. Cast the rack's shadow on the felt without darkening adjacent faces. Check all four seats with `node tests/meld-layout.mjs` and `node tests/meld-shadows.mjs`, including the angled racks and revealed hands.

Keep [tile bodies inside their visible frames](docs/mahjong-game-design.md#卓と手牌欄の枠). Check the projected edges, including the rims of discards, against the inner edge and rounded corners of the felt and player rack with `node tests/table-layout.mjs`. Allow room for the frame before positioning tiles.

With one red five per suit, [keep the red five face up in a concealed kan](docs/mahjong-game-design.md#暗槓の赤五の位置). Only the outer two tiles may be hidden. Check all four input positions, suits, seats and display modes in `node tests/meld-layout.mjs`.

Keep [direct and added kans distinguishable](docs/mahjong-game-design.md#大明槓と加槓が混在する場合) after the call animation, in the discard viewer and in results. At all four seats a direct kan has four tiles in one row with the called tile sideways, a concealed kan has four in one row with the ends face down, and an added kan has two stacked sideways tiles. Where an opponent's rack cannot fit four full direct kans, place the second direct or concealed kan as a whole group toward the river behind the first. Keep the remaining groups in the main row. Leave space for any pon to become an added kan. Reserve the projected depth before placing the rivers. Check with `node tests/kan-layout.mjs`, `node tests/seat-positions.mjs` and `node tests/win-show.mjs`.

The [two-tier layout](docs/mahjong-game-design.md#二段配置と副露の順序) may show the same arrangement for different call orders. Inferring the full sequence from tile positions is optional. The discard viewer shows the order in which the groups were formed.

## Localized typography

Keep [each loading label in a consistent typeface for its language](docs/mahjong-game-design.md#読み込み中の書体の統一) from first paint through the title and table. A heading and a status line can use different faces. Within each label, avoid mixing Japanese and Chinese glyphs because a font covers only part of the text. Use local fonts before any modules or web fonts load. After building, run `node tests/loading.mjs` for both games. Check the actual painted glyphs, including slow, error and retry messages, the table title and worker startup.

## Opponent dialogue

Preserve these four [dialogue invariants](docs/mahjong-game-design.md#対局者のセリフ) in both games, including every alternative, fallback and voice cue.

- Match the speaker’s available choices. After their riichi, exclude hand development, changed waits and voluntary discard decisions. Track other players’ riichi separately.
- Attribute the current tile to its actual source. Only a fresh claim can thank a supplier. An added kan uses the caller’s own fourth tile even though the original pon retains its supplier.
- Use public observations alone. Neither wording, timing nor silence may reveal concealed hands, intentions or unclaimed options.
- Require every line to fit the table rules, player count and confirmed state. Check indicator bonuses separately from red fives. Wait for resolution before reacting to a discard, kan or extracted North.

Keep optional speech off the human seat even with a shared avatar. Give each discard and its resolution at most one remark. Keep formal announcements and gameplay independent of it. Run `node --test tests/dialogue.test.js tests/dialogue-wording.test.js tests/tsukikage.test.js`, then after a build run `node tests/dialogue.mjs`, `node tests/tsukikage.mjs` and `node tests/tsukikage-media.mjs`. Check both the subtitle and the actual speaker and recording offset.

## Maintaining the mahjong design guide

When development, playtesting, or research reveals a lesson that other mahjong game developers could use, update [the Japanese design guide](docs/mahjong-game-design.md) in the same change. Keep the link near the top of [README.md](README.md) working.

- Write the guide in Japanese for game developers. Use descriptive headings and a matter-of-fact technical style. Describe the situation a player encountered, explain the design choice and its tradeoffs, and give a way to reproduce or verify it.
- Revise the relevant section when a decision changes. Preserve useful failed approaches and link to the test, saved hand, comparison images, or source that supports the lesson.
- Distinguish the rules of this table, observed behavior, and design preferences. Label measurements with their conditions. Keep routine changes out of the guide.

## Maintaining the comparison research

When a comparison with another game informs a design decision, add or revise the relevant Japanese note in [docs/research](docs/research/README.md) in the same change. Update the research index and link the decision to the relevant section of the design guide. Keep the index accessible from the project README.

- Organize notes by question. Use the headings 調査目的, 各製品の実装, 比較と考察, ベース麻雀での採用方針, and 参考資料・調査日. Keep the prose factual and technical.
- Use [stable codes](docs/research/games.md) for games studied solely for comparison, for example ゲームA in Japanese and Game A in English. Keep platform, version, mode and dates when known. Cite the [source number](docs/research/sources.md) beside each observation, with page or timestamp when available. Distinguish live play, settings, replays and explanatory diagrams. Identify direct observations, vendor statements, secondary reports and inferences separately.
- Credit 電脳麻将 (Majiang) and open-source projects whose code we directly use by name and link to the original sources. Distinguish the application from its libraries, particularly majiang-core and majiang-ai, and attribute versions to the right component. Keep the game-m anchor, earlier search terms and existing source numbers working. Review each link individually. Other games discussed on the same hosts still use codes. Apply the same media policy to every comparison.
- Record what was adopted, which alternatives remain open, and how to check the resulting behavior. Preserve the conditions of earlier measurements. Mark missing evidence and distinguish the original observation date from later verification.
- Keep the private lookup, original media and raw study files outside the repository and all build inputs. Check the private register before assigning a code. Never renumber old entries or reuse retired codes. Reserve new codes in the register, describe the work's genre and relevant features in the public index, and link each source back to its uses. Preserve necessary credits for libraries, authors and assets, and citations to competition rules.
- Apply this convention across the archive, research, study tools, filenames, fixtures, comments, generated pages and metadata. Replace identifying character, event and vendor labels with functional descriptions. Keep observation conditions, design tradeoffs, unresolved differences and the chronology of the decisions. Never infer an unobserved transition or invent a measurement.
- Publish comparison screenshots and recordings only as [annotated geometry](scripts/reference-atlas/README.md). Represent people and text by their occupied regions and label each role, including seat and action where established. Keep annotations separable from the measured silhouettes and wireframes. Preserve timing samples and distinguish sampled motion from a still. Inspect both the diagrams and their source records for names, URLs, pixels, private data and identifiers. Only use project media cleared for redistribution. Run `node scripts/reference-atlas/plates.mjs`, `node --test tests/references.test.js`, `npm run build` and `node tests/references.mjs`.

## Maintaining the conversation archive

Only include exchanges from the main Base Mahjong development thread. Confirm the source thread against the last published exchanges before collecting any new material. Use that same thread for every request and reply, including gap recovery. A shared working directory, repository, topic or date does not establish that two conversations belong together. Keep separate threads and any exchanges the user asks to omit out of the archive. If the source is uncertain, leave the material out pending verification.

At a significant release or design decision, prepare a chapter for the [development conversation archive](docs/conversations/README.md) when the discussion explains how the project reached that point. Group related exchanges in chronological order.

Select public material by subject, including in the middle of a turn.

- Record discussions about the framework and individual games. Include local trials when they explain how a reference observation, a failed comparison or a player's report led to a change. Identify what was measured, what remained unverified, and which part belonged to the framework or the game. Distinguish prototypes from shipped features.
- Leave out conversations about collecting, recovering, editing, anonymizing, reviewing or publishing the archive, and about the instructions for doing that work. Omit routine status and release coordination. Keep these exchanges out of summaries, headings, editorial notes, search metadata and linked materials as well. Do not create an entry or gap notice for an intentional omission.
- For mixed turns, retain the substantive exchange in context and mark excerpts where needed. Preserve technical discussions of measurement methods such as silhouettes or wireframes. Keep editorial housekeeping separate. State the reference notation as a standing convention, without narrating its introduction or inventing earlier statements.

- Follow the archive’s editing policy. Apply the same comparison codes and upstream credits to both speakers, summaries, captions and headings. Indicate standardized references in affected replies. Preserve the rest of the developer’s wording, informal exchanges, disagreements, failed attempts and changes of direction. Include Japanese summaries and the original completed replies in collapsible sections. Mark missing evidence for exchanges selected for publication.
- Link relevant commits, project screenshots, design guidance and comparison notes. Preserve earlier mistakes and add an editorial note linking to the later correction.
- Continue the chapter numbers and `turn-NNN` anchors from the last published entry. Keep existing links stable. Update the index, dates, counts and adjacent chapter links.
- Review the text, links, images and metadata before publication. Exclude raw logs, private details, credentials, local paths, internal instructions and tool output. Use only media cleared for redistribution.
- Edit the Markdown source. Run `npm run build` and check the new entries, search, links and images in the generated reader. Publish only the reviewed material when authorized.

### Recovering original replies

1. Use the Codex app’s `read_thread` on the verified main thread, even when the visible history contains only the developer’s messages. Pass the same `threadId`, `includeOutputs: false` and `maxOutputCharsPerItem: 20000` on every call. Scan with `turnLimit: 10` and `itemLimit: 1`. Follow `page.nextCursor` as `cursor` from newest to oldest through the period being archived. Recheck any pending reply at the end of the previous chapter.
2. For each relevant turn, keep the initial items and follow its `nextItemCursor` as `itemCursor` with `itemLimit: 100` until exhausted. Verify the returned `turnId` and prepend each older batch. A turn’s last item can be a tool event. Match `userMessage` text, surrounding exchanges and dates in Japan time to the archive entries. Thread positions and `turn-NNN` numbers can differ.
3. For a `completed` turn, take the last `agentMessage` with `phase: "final_answer"` in chronological order. Preserve its `text` in the original language under `返信原文`. If several requests share one reply, include and count it once under the last request and link earlier entries to it, as in [181–188](docs/conversations/028-river-contacts.md#turn-181).
4. Compare the edited reply with the source, allowing only the [archive’s editorial changes](docs/conversations/README.md#収録と編集の方針). Flag unavailable, interrupted or truncated replies for later review. Never reconstruct their wording from summaries or commits. Treat missing previews separately and retain verified text. Keep thread identifiers, cursors and raw exports out of the repository.
