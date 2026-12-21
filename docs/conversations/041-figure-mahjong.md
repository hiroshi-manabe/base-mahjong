# 第41章　五十の世界を経て「フィギュア麻雀」へ

2026年12月21日（日本時間、発言時刻は不明）　·　[← 前章](040-cpu.md)　·　[会話の目次](README.md)　·　[次章 →](042-rare-cpu.md)

十六人の女の子は、どういう世界で麻雀を打つのか。最初は五案それぞれに人物や物語を用意したが、いったん一段落ずつの五十案に幅を広げた。それを読んだ開発者が、麻雀の得点に打ち方と所作の芸術点を加える「フィギュア麻雀」を考案した。295の調査中に296の補足があり、両方への返信を296に収録した。調査資料や企画書、試作画面は収録していない。

関連資料　[作品とテーマ](../mahjong-game-design.md#作品とテーマ)・[十六人から対局者を選ぶ](037-free-play.md#turn-271)・[月影の登場人物](../tsukikage.md)

<a name="turn-295"></a>

## 295　「萌え」系のグループを調べる

**開発者**

> ベース麻雀のプロジェクトに、「萌え」（ちょっと古いけど）の作品を追加しようと思っている。で、女の子を集めた既存のゲーム（麻雀に限らず）がそれぞれにどういうキャラ付け（外見・性格など）をしているか、どういう基準で集められたグループか（アイドル志望とか）、キャラ同士に関係性はあるか、その他もろもろ、「『萌え』系のグループとはどういうものか」について、網羅的に調べ、深い考察を加えてほしい。

<a name="turn-296"></a>

## 296　麻雀以外のゲームにも範囲を広げる

**開発者**

> 麻雀界？ に限らず、萌え系のゲームについて幅広く調べてほしい。すぐに思い浮かぶのはアイマスやウマ娘や艦これだけど、それらに限らず。

**Codex の回答要旨**　麻雀以外の35例を含む40例を調べた。人物同士の関係を通じた描き分けに着目し、十六人から四人を選ぶ全1,820通りで、自分の知り合いと同卓する割合を比べた。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I’ve completed the research, covering **40 case studies, including 35 outside mahjong**, with 222 distinct source links. The full report is written in Japanese.

##### Research report

**Open the complete, searchable report**

You can search by character name, game, personality, or relationship, and filter the case studies by how the groups are formed.

| Chapter | Subjects |
|---|---|
| 「萌え」と女性キャラクターの集団設計 | Overall analysis, character design, psychology, relationships |
| アイドルとバンド | アイマス, ラブライブ！, アイカツ！, プロセカ, バンドリ！ |
| 題材と来歴 | ウマ娘, 艦これ, アズールレーン, けものフレンズ, 駅メモ！, ハチナイ |
| 学校と日常 | ときメモ, ToHeart, シスプリ, FLOWERS, けいおん！, ごちうさ and others |
| 組織と対戦 | ヘブバン, ブルアカ, プリコネ, NIKKE, 東方, Helltaker and others |
| 麻雀への応用 | Five mahjong games, comparative calculations, original cast proposal |

##### The central finding

**「この子が好き」から「あの子といるときの、この子が好き」へ。**

The most interesting ensembles give players a reason to discover another character through someone they already like.

Several examples illustrate this particularly well.

- **Cinderella Girls** — Anzu would prefer to avoid working, yet becomes enthusiastic about forming a unit with Kirari. Their contrasting appearances make them immediately recognizable. Their relationship makes that contrast meaningful. [Official event](https://cinderella-library.idolmaster-official.jp/history/detail/?p=20161221_1)
- **BanG Dream!** — Afterglow's childhood friends form a band to stay together after a school class reassignment. Their friendship precedes their shared activity. [Official story](https://bang-dream.bushimo.jp/special/comic/)
- **Heaven Burns Red** — Six girls brought together by military service subsequently form their own band. The sequence runs in the opposite direction. [Official character profile](https://heaven-burns-red.com/character/31a/kayamori-ruka/)
- **Kantai Collection** — Akagi's reputation as a big eater developed partly through players experiencing her resource consumption. Gameplay itself contributed to characterization. [Developer interview](https://www.4gamer.net/games/205/G020591/20130911062/)
- **Doki Doki Literature Club Plus!** — Four girls receive six separate side stories, covering every possible pairing. This is especially relevant to a four-player game. [Creator's explanation](https://teamsalvato.com/news/announcing-doki-doki-literature-club-plus/)

##### What I would explore for ベース麻雀

My strongest recommendation is a cast of people who **regularly visit the same place for different personal reasons**, with smaller circles of friends and acquaintances crossing between them.

I also calculated all 1,820 possible four-person combinations of 月影's existing 16 characters. Under uniformly random selection, the current relationship structure gives the player's character a **37.1%** chance of meeting a designated acquaintance. An alternative structure with four close-knit groups and additional connections between groups raises that to **63.7%**, doubling the required personalized greeting lines.

As a concrete illustration, I developed an original four-woman radio production crew, including their appearances, voices, motivations, playing tendencies, six relationships and twelve personalized lines.

That setting remains a proposal. The research draws on official materials, artwork, creator interviews, audience responses and academic studies, with their limitations identified throughout. I haven't changed or published the game itself.

The following interactive comparison shows how different relationships reveal different sides of the same character.

</details>

<a name="turn-297"></a>

## 297　十六人が麻雀を打つ世界

**開発者**

> ここまで見た感じ、麻雀ゲームに16人の女の子を登場させるには「世界観」が必要なんじゃないかと思う。その世界では、麻雀は何か特別な位置付け（それによって就職先が変わるといった社会的なものや、麻雀で和了することによるエネルギーで魔法が使えるといった物理的なもの）であるとか。例えば、ドラえもんの中には、もしもボックスで、あやとりがメジャーな競技になる話があった。また、一見普通のゲームに世界観を設定した例としては、ブロック崩しのアルカノイドのストーリーなどがある。これらの例を頭の隅に置きつつ、かといってこれらに囚われすぎず、想像力の翼を羽ばたかせて、麻雀をする16人の女の子が集まる世界観をいくつか考えてほしい。もちろん、奇抜さが目的ではないので、麻雀が若者の間で流行っただけ世界とかも、それが魅力的と思えるのであれば、視野に入る。人類がこれまでフィクションでどういう世界観を構築してきたかを幅広く調べたうえで、萌え麻雀ゲームの世界観候補として自信の持てるものを、4〜6個程度提案してほしい。

**Codex の回答要旨**　四人が34種類の牌を一組ずつ持ち寄る『三十四枚の夏』など、五つの世界を提案した。それぞれに十六人の対局者を設定し、親しい二人組が一組もいない卓でも話が成立するかを試した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I developed **five independent worlds**, each with its own cast of sixteen girls, after researching 45 works and projects spanning mythology, literature, theatre, film, anime and games.

My first choice is **『三十四枚の夏』**. If you want mahjong itself to acquire supernatural significance, I would choose **『千点の花火』**.

##### The illustrated proposals

I prepared a seven-page Japanese booklet with an original illustration and opening scene for each world.

**Open the interactive Japanese edition**

The interactive edition includes all 80 character profiles, relationships, sample dialogue and a tool for trying different groups of four.

##### The five worlds

###### 1. 三十四枚の夏 — A summer of thirty-four tiles

In a seaside university town, a curious fashion catches on. Mahjong tiles are sold in individual sets containing one of each of the 34 tile types. Four people bringing their own cases make a complete set of 136.

Carrying your case outside your bag means anyone may invite you to play.

Sixteen students live in a small women's dormitory. Ui has always wanted to play with her senior, Ritsu, but gets invited only when somebody needs a fourth player.

One morning, Ritsu knocks on her door.

> 「あと一人ですか」
> 「今日は初から誘おうと思って」

After every game, the tiles are redistributed into four cases. Nobody knows which tiles originally belonged to whom.

**Why I like it:** The physical composition of mahjong tiles becomes a custom of friendship, invitation and parting.

###### 2. 千点の花火 — A thousand points of fireworks

In a canal town, winning a hand at one of four ancient floodgates produces magical fireworks.

Each yaku creates a different flower. Higher-scoring hands rise higher into the sky. A modest 1,000-point win blooms just above the water, visible only from boats beneath the bridges.

Sixteen young craftswomen operate the gates. One sister is famous for spectacular aerial displays. The other loves the tiny flowers that illuminate the faces of nearby spectators.

**Why I like it:** Even an inexpensive, ordinary winning hand creates something uniquely beautiful. The magic enriches the existing rules.

###### 3. 四枚の放課後 — Four photographs after school

A girls' school celebrates its centenary in 2051. Its commemorative album contains four photographs of the mahjong club, taken in 1976, 2001, 2026 and 2051.

The same table appears in every photograph. At night, the four tables become one.

Sixteen girls from four generations can play together. Among them are a mother and daughter, both seventeen years old, wearing the same star-shaped hairpin at different stages of its life.

**Why I like it:** An ordinary conversation between schoolmates can simultaneously be an extraordinary encounter between generations.

###### 4. 一打、添えて。 — Please enclose one discard

In a picturesque industrial port city, job applicants submit a mahjong hand record with their résumé. They circle one decision and explain it. Prospective employers reciprocate by sending a hand played by the applicant's future supervisor.

Sixteen women belong to a mutual-aid society for job seekers.

Two aspiring tram drivers discover they have submitted the very same hand. One discarded the three of characters. The other won on it. They are applying for the same vacancy.

**Why I like it:** Mahjong becomes a language through which people explain their judgment, ambitions and understanding of one another.

###### 5. 発売日未定の彼女たち — Release date undecided

A small game studio borrows sixteen characters from four cancelled games to test its new mahjong interface.

The testers become so attached to them that all sixteen remain in the finished product.

A demon queen spent eight years waiting for her climactic confrontation with the heroine. Her first spoken line in a released game is finally recorded.

> 「……ポン！」

**Why I like it:** Every character has an extraordinary reason to treasure an ordinary appearance in a mahjong game. It also permits tremendous variety in costumes, personalities and voice acting.

---

##### What the research suggested

[The Doraemon episode](https://www.tv-asahi.co.jp/doraemon_2017/story/0231/) changes what society values. [Arkanoid](https://www.arcadearchives.com/title/aca-409/) gives familiar gameplay a fictional purpose. In [The Joy Luck Club](https://www.arts.gov/initiatives/nea-big-read/joy-luck-club), inheriting a seat at a mahjong table carries an entire generation's emotional history.

The most important conclusion I reached is that **the scale of a fictional world and the significance of mahjong within it are independent**. A single dormitory can support a remarkably distinctive world.

I also examined all 1,820 possible four-person combinations for each proposed cast. With eight designated pairs, 1,120 combinations contain none of those pairs. The setting therefore needs to make even unfamiliar combinations interesting. Each proposal includes a scene testing precisely that condition.

- Full comparative research and 53 source links
- Five proposals and selection rationale
- Original illustrations and generation prompts — created with the built-in image generator

All five proposals assume the existing free-play format and standard mahjong rules. The illustrations are conceptual, and the character designs remain provisional. I verified the relevant scoring examples and tile combinations against the project's engine. No gameplay changes or deployment were made.

</details>

<a name="turn-298"></a>

## 298　一案にどれだけ書けば世界が伝わるか

**開発者**

> ちょっと考えたけど、この段階で個々のストーリーに投資するのは可能性の幅を狭めてしまう気がしてきた。今はブレインストーミングの段階として、あらゆるフィクションを参考にしつつ、大量のネタを作ってみたい。その前に、既存のゲームやフィクションの世界観を短いパラグラフにまとめて、最低限どのくらい必要かを探ってみてほしい。萌え麻雀ゲームの他、萌えゲーム、ソシャゲ、さらにはまどマギやシュタゲといったアニメなど。世界観の魅力で知られたメジャーなコンテンツに対してやってみてほしい。それらのパラグラフは日本語で。

**Codex の回答要旨**　麻雀ゲーム、アニメ、小説など60作品をそれぞれ3通りの長さで要約した。最初は一案20〜30字を目安に、もう一文で人間関係などを示せる場合に40〜60字まで広げると提案した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I examined **60 works** and wrote three Japanese descriptions of each, producing 180 examples in total.

- 9 mahjong games
- 11 bishōjo and character-focused games
- 13 social and live-service games
- 13 anime, including *Madoka Magica* and *STEINS;GATE*
- 14 other games, films and novels

Read the complete Japanese research, comparisons and sources

**My recommendation for brainstorming is 20–30 Japanese characters per idea.** Expand promising ideas to 40–60 characters when another sentence reveals an interesting consequence or relationship. These are editorial guidelines derived from the exercise, with no reader testing yet.

Even seven characters can suffice. 「[神様の通う湯屋](https://www.fbs.co.jp/journal/highlight/1988.html)」 already suggests a place, its clientele, occupations and countless possible encounters.

For the mahjong project, I would leave the sixteen characters, their histories and the overarching story entirely open during the first round of brainstorming.

</details>

**編集注**　この文字数では作品の前提だけが残り、世界の仕組みが抜ける場合があった。[299](#turn-299)で一作を長く書き直し、[300](#turn-300)で他の作品にも適用した。

<a name="turn-299"></a>

## 299　魔女化とエントロピーが抜けている

**開発者**

> まどマギだいぶ足りなくないかな。エントロピーとか魔女化とか、最低でもその辺を入れないと、肝心なところを取り逃がすと思う。ちょっとそのまどマギだけ書いてみて。

**Codex の回答要旨**　『魔法少女まどか☆マギカ』を180字で書き直した。契約の内容に加え、魔法少女が絶望して魔女になる瞬間のエネルギーを、願いをかなえる側が回収する理由まで含めた。

<details>
<summary>Codex の返信原文（日本語・英語）</summary>

###### 魔法少女まどか☆マギカ（180字）

少女はキュゥべえと契約し、どんな願いでも一つ叶えてもらう代わりに、魔法少女となって魔女と戦う。その魔女の正体は、かつて同じ契約を結び、絶望した魔法少女だ。少女の希望が絶望に転じ、魔女が生まれる瞬間、膨大なエネルギーが放たれる。宇宙から来たキュゥべえたちは、そのエネルギーを回収してエントロピーの増大に抗い、宇宙の寿命を延ばすために、少女たちの願いを叶えている。

[参考資料・第9話の設定](https://appmedia.jp/magireco/763056)／[Journal of Anime and Manga Studies](https://iopn.library.illinois.edu/journals/jams/article/download/231/399/1907#page=13)

The earlier 51-character version captured the premise but omitted the underlying logic of the world. That distinction matters considerably for our brainstorming exercise.

</details>

<a name="turn-300"></a>

## 300　結末や秘密も含めて書き直す

**開発者**

> うん、これくらいかな。じゃあ、他の作品も、ネタバレは気にせず、世界観の肝を取り逃がさないように書き直してみてほしい。必要な字数は作品によって違ってくると思う。

**Codex の回答要旨**　残り59作品も、世界の仕組みが分かるところまで書き直した。結末や後で判明する秘密を含め、長さは作品に応じて145〜313字になった。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

I rewrote the other **59 works in Japanese**, keeping the approved *Madoka Magica* paragraph unchanged. The new descriptions range from 145 to 313 characters, with no predetermined length limit. They include major revelations and endings wherever those explain the world's underlying logic.

Read all 60 revised paragraphs, comparisons and sources
Earlier short versions

One conclusion has changed considerably. **For our brainstorming, the stopping point should be when the distinctive logic of the world becomes apparent.** Sometimes that requires explaining an entire civilization. Sometimes it requires explaining why two girls are sisters.

For ongoing games and franchises with multiple adaptations, I identified the specific versions and story arcs covered. The research includes official materials and secondary accounts of later revelations.

</details>

<a name="turn-301"></a>

## 301　学園ものを選ぶとしても、広い可能性から選びたい

**開発者**

> ありがとう。ぼくの感覚では、二つのことがわかったと思う。麻雀ゲーは比較的奇抜な設定は少なく、その他のジャンルでは奇抜なものが多い。全ジャンルの縮小版が麻雀ゲームというわけではないようだ。麻雀ゲームに必要な世界観は、咲のようにありきたりなものでいいのかもしれない。ただ、ブレインストーミングとして、無難なものを含めて、仮に50個ぐらいの世界観を作ってもらうのはどうかなと思っている。その中では、既存の全ジャンルのフィクションを参考に、想像力を広げて、麻雀を世界観に組み込む。最終的に選ぶのは単純な学園ものかもしれないが、広い可能性から選びたい。どうかな。今回は作業しないでいい。

**Codex の回答要旨**　麻雀には対局者が集まる理由がすでにある。学校の部活のような設定も含めて五十案を出す段階では、実装のしやすさや十六人の配役を評価するのを後に回すことにした。

<details>
<summary>Codex の返信原文（英語）</summary>

I think 50 is a good number for this exercise.

Your observation about mahjong games is particularly interesting. There's probably a structural reason for it. **Mahjong already provides a complete reason for characters to interact, compete, and develop relationships.** Other genres often need to invent that mechanism as part of their worldbuilding.

For the eventual brainstorming, I'd suggest three principles.

- **Give ordinary settings equal consideration.** A school club, a neighborhood, or a contemporary youth subculture deserves as much imaginative effort as a civilization powered by mahjong.
- **Draw from the full breadth of fiction.** Science fiction, fantasy, mythology, dystopias, mysteries, workplace dramas, romantic comedies, and everyday life.
- **Separate invention from evaluation.** Allow all 50 ideas to develop without worrying too early about implementation, commercial appeal, or whether they accommodate exactly sixteen characters.

I'd also keep the paragraph length we established in the previous exercise, allowing each idea enough space to communicate its distinctive logic.

Ultimately, we might return to a perfectly conventional school setting. But choosing it after exploring 49 alternatives would give us considerably more confidence in that decision. And even discarded worlds might contribute individual ideas to the eventual winner.

No work started this time.

</details>

<a name="turn-302"></a>

## 302　五十の世界を一段落ずつ

**開発者**

> じゃあ、その方針で、萌え麻雀ゲームの世界観を50個ぐらい考えてみてほしい。ありきたりな学園ものから、麻雀ゲームではまずお目にかからないようなものまで、あらゆるジャンルのフィクションを参考に、幅広く。それぞれ、前回のまどマギのように、世界観の肝が伝わるだけの長さで、日本語のパラグラフにまとめてほしい。

**Codex の回答要旨**　先の五案に加えて、学校の部活から宇宙や神話まで五十案を書いた。最初は県大会の決勝卓を自分たちの部員で埋めたいという話、最後は国じゅうの揉め事を麻雀で決める世界で、勝敗に何の効力もない卓を囲む話だった。

<details>
<summary>Codex の返信原文（日本語）　·　一部資料は未収録</summary>

#### 麻雀をする十六人の女の子、五十の世界

十六人の女の子がいて、四人ずつ卓を囲む。同じ「ロン」のひと言で、寮の部屋割りが変わる夜もあれば、誰かの寿命が延びる夜もある。

前回の五案とは別に、**新たに50案を書き下ろしました。**

学園もの、日常系、アイドル、芸能、歴史もの、西部劇、社会風刺、民間伝承、ホラー、ファンタジー、魔法少女、ロボット、戦争、宇宙SF、神話、メタフィクションまで、幅広く発想を広げています。

前回のまどマギの要約を基準に、世界を成立させている仕組みや、その世界だからこそ生まれる感情まで、一案につき133〜247字の一段落に収めました。今回はあえて優劣をつけていません。

##### 全50篇をまとめて読む

- Markdown版・全50篇

PDF版は全12ページ。各章に五案ずつ収め、目次と巻末の題名一覧から各案に移動できます。

個人的には、奇抜な世界をいくつも考えたあとで、ありふれた世界に戻ってくることにも意味があると思っています。そんな気持ちで、最後の50番に『ただの麻雀』を置きました。

</details>

**編集注**　会話内で一篇ずつ読める画面、Markdown版、PDF版は未収録。

<a name="turn-303"></a>

## 303　開発者が考えた「フィギュア麻雀」

**開発者**

> ありがとう。いろいろ書いてくれたおかげで、ひとつの設定が思い浮かんだ。「フィギュア麻雀」というもの。競技者は、素の得点に加え、打ち方の芸術点と、所作の芸術点があり、それらの総合点で評価される。所作には表情やジェスチャーも含まれ、手が悪いのにいいふりをしたりするブラフなども評価の対象となる。有名競技者はその癖を分析され、また本人はそれを逆手に取ったりするといった心理線が繰り広げられる。登場人物はそれぞれ学校のフィギュア麻雀部に所属しているが、複数の学校にして制服を分けるか、彼女らの間に姉妹や親戚関係や幼馴染関係などを設定するかは未定。ここから膨らませていく感じ。返事は英語で。

**Codex の回答要旨**　三つの評価が競合する場合と、有名になるほど癖を読まれる難しさを考えた。皆が知っている笑い方をまねても、幼なじみだけには笑ったときの視線で見破られる例を挙げた。複数校の案も示したが、学校数と人物関係は未定。

<details>
<summary>Codex の返信原文（英語）</summary>

I think **Figure Mahjong** is a remarkably promising premise. It solves several of the problems we've been considering at once.

It gives mahjong a special place in the world without requiring much explanation. The analogy with figure skating makes the concept immediately understandable. It also gives the girls a reason to cultivate distinctive personalities, appearances, and mannerisms. Their individuality is part of their competitive ability.

What particularly interests me is that the three scoring components could sometimes work against one another.

| Component | What is evaluated |
|---|---|
| Mahjong score | The actual result of the game |
| Artistic merit of play | Creativity, elegance, audacity, unconventional decisions, and the construction of hands |
| Artistic merit of performance | Composure, expressiveness, gestures, deception, and psychological manipulation |

A girl might sacrifice an efficient route to victory for a spectacular hand. Another might deliberately cultivate an image of emotional vulnerability. A third might become famous for the extraordinary beauty of her complete lack of expression.

**Fame itself could become a competitive disadvantage.** Popular players have their matches recorded, analyzed, and discussed endlessly. A gesture that worked brilliantly last season may be useless this season. Conversely, a player can spend an entire season establishing a behavioral pattern that she intends to exploit at the national championship.

This also creates some wonderful possibilities for character relationships.

Imagine a girl who habitually covers her mouth and laughs when she receives a terrible starting hand. Everyone knows this from watching her matches. During a major tournament, she receives an exceptionally good hand, covers her mouth, and laughs. Two opponents are fooled. Her childhood friend isn't.

After the match, someone asks how she knew.

> “When she really finds something funny, she looks at me.”

That's the sort of interaction I would love to see emerge from this setting.

#### The schools

I'm inclined toward multiple schools, because they could have different philosophies of Figure Mahjong.

- **A prestigious traditional school** emphasizing graceful, restrained movements and immaculate technique.
- **A performing arts school** treating the table as a stage, with students trained in acting and dance.
- **A competitive powerhouse** approaching psychological warfare through statistics and systematic video analysis.
- **An ordinary public school** whose recently established club has yet to develop a recognizable style.

These are just possibilities. Relationships crossing school boundaries could be especially interesting because personal knowledge has genuine competitive value in this world.

#### What makes it particularly suitable for a moe game

For each of the sixteen girls, we could eventually establish four things.

- What she is actually like.
- What kind of player she wants people to believe she is.
- What other people believe about her.
- What she unconsciously reveals despite her best efforts.

The discrepancies between those four things could be an enormous source of charm.

And there's one especially attractive possibility for the game itself. Players who spend time watching their favorite characters might gradually learn to read them. Becoming attached to a character could genuinely make someone better at playing against her.

I would keep the precise scoring system, school affiliations, and family relationships open for now. The central premise is already strong enough to support considerable exploration.

</details>

<a name="turn-304"></a>

## 304　野球の相性と吹奏楽の練習から、競技のある世界を描く

**開発者**

> じゃあ、フィギュア麻雀をテーマにすることにしよう。じゃあ、まずは、その世界観を膨らませてみて。競技者同士の相性といった点では野球と、良い評価を得るために切磋琢磨するといった点では吹奏楽などと共通点があるかもしれない。今回は具体的なキャラクターは作らず、フィギュア麻雀のある世界を描写し、いろいろな競技者がどういった戦略で勝ちを目指しているか、どういうドラマが起こりうるか、等を考えてみてほしい。

**Codex の回答要旨**　苦手な選手と打つときにこそ最もよい演技ができる、という相性を考えた。昨年の大会の一局を課題にする練習、三方向から撮った映像で表情の伝わり方を比べる練習、十六人が日曜に集まる合同練習会などを提案した。

<details>
<summary>Codex の返信原文（英語）　·　一部資料は未収録</summary>

#### The World of Figure Mahjong

I think your analogies with baseball and wind ensembles lead to a particularly interesting characteristic of this sport.

**The opponent you have the greatest difficulty beating may also be the opponent who brings out your most beautiful performance.**

A player might spend an entire season hoping to encounter someone against whom she has a terrible record. The two of them understand each other so intimately that their matches develop a depth that neither can achieve with anyone else.

I've expanded the setting into a Japanese worldbuilding document of approximately 7,200 characters. Below are the principal ideas.

##### 1. A society in which Figure Mahjong exists

Ordinary mahjong continues to exist. Families play it at home, adults gather at mahjong parlors, and there are conventional professional competitions. Figure Mahjong has developed into a neighboring discipline with its own competitive tradition.

Its origins are generally attributed to televised mahjong.

When broadcasters began displaying the players' faces alongside their hands, audiences discovered something fascinating. Sometimes the most memorable moment of a match occurred several turns before anyone won. A barely perceptible change in expression could cause three opponents to reconsider their entire strategy.

Tournament organizers began awarding prizes for the most beautiful play and the most impressive performance. Eventually, a player who finished fourth but won both artistic awards became so popular that spectators traveled considerable distances to watch her play. Competitions combining all three elements gradually emerged.

Today, during championship season, bookstores display magazines devoted to Figure Mahjong. Opening one might reveal eight consecutive photographs of the same girl's face, accompanied by a quiz asking readers to identify the precise moment her hand improved.

Children imitate the gestures of famous competitors. School clubs recruit new members with demonstration matches. Enthusiasts debate the judging standards of different generations.

##### 2. What constitutes a beautiful game?

I would develop the three scoring components along these lines.

| Category | What the competition recognizes |
|---|---|
| Mahjong score | Results, consistency, and the ability to win |
| Artistic merit of play | Imagination, elegance, adaptability, courage, and the construction of hands |
| Artistic merit of performance | Expression, timing, composure, psychological influence, and individual style |

The distinction between the two artistic categories is important.

###### The beauty of play

Consider this hand.

> 一二三萬　一二三筒　二三索　六七八索　八八萬

The player is waiting for the 1 or 4 of bamboo. Unfortunately, all four copies of the 1 are already visible. Winning on the 4 would give her a relatively modest 1,000 points.

She draws the 4 of characters and discards the 1 of characters. Several turns later, she draws the 4 of dots and discards the 1 of dots.

> 二三四萬　二三四筒　二三索　六七八索　八八萬

She now has an opportunity to complete Sanshoku Doujun, Tanyao and Pinfu for 7,700 points.

Throughout the transformation, she has remained in tenpai, waiting for exactly the same tiles. She has effectively reconstructed a lost pattern one rank higher.

This might become a celebrated example of artistic play, studied by generations of students. Judges would also consider whether pursuing the transformation made sense under the circumstances. Sometimes taking the original 1,000 points immediately would deserve an equally magnificent evaluation.

###### The beauty of performance

A competitor might maintain the same perfectly composed expression throughout an entire match, only raising her eyes toward an opponent once.

That single glance could be the most memorable performance of the afternoon.

Another competitor might express her disappointment quite openly after dealing into an expensive hand. The audience watches her gradually regain her composure as she arranges her next starting hand.

A judge might write:

> “Your most beautiful moment came immediately after your opponent declared Ron.”

Should the recipient of such a comment be pleased? Should she practice reproducing those three seconds?

I can imagine considerable disagreement within the Figure Mahjong community about such questions.

##### 3. The baseball aspect — compatibility between competitors

I would make scouting an important part of the sport.

Every serious school maintains notebooks containing observations about rival players. These include statistical records, behavioral tendencies, photographs, annotated match recordings, and sometimes quite speculative theories.

Different strategies naturally give rise to difficult matchups.

| Competitive approach | Particularly effective against | Particularly vulnerable to |
|---|---|---|
| Frequent psychological bluffing | Cautious players who respect apparent danger | Fast players who finish before the bluff develops |
| Rapid, inexpensive wins | Players who need time to construct elaborate hands | Concealed, expensive hands |
| Elaborate hand construction | Opponents who allow long, quiet games | Aggressive callers |
| Complete emotional restraint | Players who depend heavily on reading expressions | Opponents who rely primarily on tile information |
| Deliberately cultivated habits | Opponents who have studied extensive footage | Newcomers unfamiliar with established reputations |
| Exceptional adaptability | Highly specialized, predictable competitors | Opponents who continually change their approach |

These would be tendencies, with plenty of room for exceptions.

###### Even the seating arrangement matters

Suppose an exceptionally talented caller encounters an opponent who is particularly good at withholding the tiles she needs.

If that opponent sits on her left, she may have a miserable afternoon. If the opponent sits on her right, the situation changes considerably, because Chi is available only from the player on the left.

The relationship persists throughout the match, even as the dealer rotates.

Consequently, the announcement of seating arrangements could itself become an exciting spectator event.

###### Four-player compatibility is even more interesting

A competitor might be extremely effective at frightening an ambitious hand-builder into abandoning her hand. Unfortunately, doing so repeatedly allows a third competitor to win inexpensive hands unopposed.

She succeeds in neutralizing her principal rival every time they meet, yet consistently finishes below her in the standings.

Her scouting notebook acquires a new entry.

> “I know how to make her fold. Who benefits when she does?”

That question has enormous potential for drama.

##### 4. The wind ensemble aspect — life inside the club

This is where I think the setting could become especially appealing as a school-based moe game.

###### The annual compulsory exercise

Every spring, the national federation selects a particularly interesting situation from the previous year's championship and distributes it to school clubs.

The recording stops at a crucial decision.

Students across the country reconstruct the position, exchange seats, try different interpretations, and compare their solutions. Some schools spend weeks on it. Others develop unconventional approaches that surprise everyone at the summer workshops.

Its role resembles that of a compulsory piece of music. The actual championship matches remain unpredictable.

###### Rehearsing expressions

Imagine an ordinary afternoon in the clubroom.

Outside the window, the wind ensemble is practicing the same eight measures over and over again. Inside, the mahjong club is repeating the same six turns.

Three cameras record the performer from the three opponents' positions. Before revealing anyone's concealed tiles, the club members write down their impressions.

> **Performer:** I wanted the player on my right to think she was already too late.
>
> **Right:** I thought the electric fan was blowing your hair into your eyes.
>
> **Opposite:** Definitely tenpai. I would fold.
>
> **Left:** Your usual bluff. I'd keep attacking.

The club subsequently discovers that an elegant movement of the fingers, perfectly visible from across the table, is almost entirely obscured by the performer's sleeve when viewed from the side.

Someone responsible for costumes is summoned. The sleeve is shortened by one centimeter.

###### Playing the opponent

Once tournament matchups have been announced, reserve members are assigned to reproduce the playing styles of rival schools.

Imitating someone's habitual movements might take a day. Learning what score differences make her unusually cautious, when she abandons an expensive hand, and which opponents make her nervous might take several weeks.

Eventually, the reserve who has spent a month imitating the opposing champion becomes capable of defeating her own school's representative.

This creates a rather difficult selection problem.

##### 5. The psychological cost of fame

There is an extraordinary contradiction at the heart of Figure Mahjong.

**The more highly a performance is praised, the more thoroughly it exposes the competitor's secrets.**

Consider a player who spends the spring tournament sighing whenever she receives a poor hand. Commentators notice it. Rival schools document it. Summer practice matches confirm its reliability.

During the autumn championship, with an exceptionally promising hand, she sighs exactly once.

She has spent half a year preparing that moment.

Unfortunately, her opponent is a recently promoted substitute who has never watched the spring tournament.

Or imagine winning the highest performance award at an invitational tournament. That evening, the winning performance is selected for a nationally broadcast instructional program. By the following morning, every rival school will possess a detailed explanation of how the deception worked.

The regional qualifiers begin in six days.

Some competitors might deliberately avoid revealing their finest techniques during preliminary rounds. Others might welcome exposure, confident in their ability to turn every newly discovered habit into another weapon.

##### 6. The kinds of drama this world could produce

Several possibilities particularly appeal to me.

###### Gold, but no national championship

Schools receive distinctions according to an artistic standard, while only a limited number can advance to the national competition.

A school wins its first gold award in twenty years. The students take dozens of photographs in front of the results board.

Ten minutes later, the list of schools advancing to nationals is posted. Their name is absent.

When they return to school, a congratulatory banner is already hanging above the entrance.

###### The rival who must survive

A competitor follows the results of another prefecture's tournament obsessively.

For an entire winter, she has developed a technique that she believes will work against the one opponent she has never defeated.

If that opponent loses in the regional qualifiers, the opportunity disappears.

She may be cheering more desperately than the rival's own teammates.

###### The declining prestige of a traditional school

A famous school has spent decades perfecting an exceptionally elegant and restrained style. Graduates can recognize its players simply by listening to the rhythm of the tiles from outside the clubroom.

The school's artistic evaluations remain excellent. Its competitive results are deteriorating.

Should the current students preserve the tradition, modernize it, or abandon it entirely?

###### The competitor who can no longer laugh naturally

After years of having every expression analyzed, some competitors become acutely conscious of their own behavior.

They begin to wonder whether an unguarded smile is genuinely spontaneous or something they have practiced so often that it has become indistinguishable from spontaneity.

This could give the setting a surprisingly intimate emotional dimension.

##### 7. Why the sixteen girls gather

For the time being, I would introduce a recurring joint practice session.

On Sundays without tournaments, a local sports center opens a small room containing four mahjong tables. Sixteen competitors gather there.

Some need opponents who have never seen their performances. Others need opponents who know their habits exceptionally well. Both kinds of practice are indispensable.

After a match, participants are allowed to reconstruct one particular moment and ask the others what they were thinking.

They are also perfectly entitled to answer:

> “I'll tell you after the championship.”

This provides a natural setting for any combination of four girls, regardless of how we eventually distribute them among schools or establish their personal relationships.

---

I would like to preserve one final thought as we develop this world.

In Figure Mahjong, all four competitors are also members of a temporary ensemble. A brilliant bluff gives someone else the opportunity to execute a brilliant counterbluff. An outstanding opponent can reveal aspects of a player's talent that nobody else has ever seen.

**Two girls might be bitter rivals, indispensable practice partners, and each other's favorite performers, all at the same time.**

That, to me, is the strongest foundation for the character relationships we will eventually create.

The full Japanese setting document includes additional scenes and competitive examples. I've also recorded your decision to adopt Figure Mahjong in the development archive. All proposed institutions and tournament customs remain provisional. No individual characters, school assignments, scoring weights, or game implementation have been established.

</details>

**編集注**　ここで開発者が作品の題材を決めた。返信で挙げた制度や練習風景は構想案である。ゲームへの実装や採点の配分はここでは決めていない。

---

[← 前章](040-cpu.md)　·　[会話の目次](README.md)　·　[次章 →](042-rare-cpu.md)
