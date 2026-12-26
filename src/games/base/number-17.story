; One shared bookmark. Replaying an earlier chapter preserves all later clears.
*start
if progress.met17 == true goto *menu
goto *first

*first
hide 17
hide 18
chapter "第一章" "いつもの卓" "一局戦　順位不問"
show 02 center
02「01、ちょっとこの受付簿、見てよ。十六人で満員のはずなのに、下にもう一行あるよ」@
02「十七番。もう名前まで書いてある。……あ、後ろで待ってる人かな？」@
あなたは01。いつもの四人で一局打ってから、席を交代することにした。@
select "一局打つ", *regulars, "タイトルへ", *leave

*regulars
match regulars
set met17 true
chapter "第一章" "いつもの卓" "達成　第二章が開きました"
hide 02
show 17 center
17「お疲れさま！　次、入っていい？　受付が待ちきれなくて、自分で線を引いちゃった」@
17「01は残ってよ。さっきから、きみの手の内が気になっててさ」@
select "第二章へ", *second, "章を選ぶ", *menu

*second
hide 02
hide 18
chapter "第二章" "挑戦者" "一局戦　2位以内で17を解放"
show 17 center
17「千点だって、先にアガればこっちのもの。さあ、もうサイコロ振っていい？」@
select "一局打つ", *challenger, "章を選ぶ", *menu

*challenger
face 17 normal
match challenger
if rank <= 2 goto *caught
face 17 happy
17「01は{{rank}}位か。もう一局どう？　今ならまだ席、空いてるよ！」@
select "もう一度打つ", *challenger, "章を選ぶ", *menu

*caught
face 17 sad
if progress.cleared2 == true goto *again17
unlock 17
set cleared2 true
chapter "第二章" "挑戦者" "達成　17がフリー対局に参加"
17「{{rank}}位かあ。やっぱり、きみを一局で帰すのは惜しいな……」@
face 17 happy
17「次からは、ぼくの席も取っておいてね！」@
フリー対局で17を自分の席にも相手の席にも選べるようになった。@
select "第三章へ", *third, "章を選ぶ", *menu

*again17
face 17 happy
17「今回も{{rank}}位で通過だね。次の卓、もう始めちゃおうよ」@
select "第三章へ", *third, "章を選ぶ", *menu

*third
hide 02
hide 17
chapter "第三章" "最後の一席" "東風戦　1位で18を解放"
show 18 center
18「受付簿にもう一行、足してもらいました。私も一緒にいいですか」@
18「早いのは17に任せます。最後の一局で、まとめて取り返すのが好きなんです」@
select "東風戦を打つ", *finale, "章を選ぶ", *menu

*finale
face 18 normal
match finale
if rank == 1 goto *winner
face 18 happy
18「今回は{{rank}}位ですね。終盤の点差を見て、次はどんな手を作りますか？」@
select "もう一度打つ", *finale, "章を選ぶ", *menu

*winner
face 18 sad
if progress.cleared3 == true goto *again18
unlock 18
set cleared3 true
chapter "第三章" "最後の一席" "達成　18がフリー対局に参加"
18「参りました。最後まで、ひっくり返す手を探していたんですけどね」@
face 18 happy
18「明日の受付簿、私が作っておきましょう。何人分の線を引けばいいですか？」@
hide 18
show 17 center
face 17 happy
17「十九人分！　ほら、また一人、後ろで見てるよ」@
フリー対局で18も選べるようになった。これで十八人。受付簿には、空欄がひとつ。@
select "タイトルへ", *leave, "章を選ぶ", *menu

*again18
face 18 happy
18「またトップですね。次の受付簿にも、二人の名前を書いておきます」@
select "タイトルへ", *leave, "章を選ぶ", *menu

*menu
hide 02
hide 17
hide 18
chapter "物語" "17番目の雀士"
if progress.cleared3 == true goto *all
if progress.cleared2 == true goto *three
show 17 center
第二章で2位以内に入ると、17がフリー対局に参加する。@
select "第一章　いつもの卓", *first, "第二章　挑戦者", *second

*three
show 18 center
第三章の東風戦でトップを取ると、18がフリー対局に参加する。@
select "第一章　いつもの卓", *first, "第二章　挑戦者", *second, "第三章　最後の一席", *third

*all
show 17 left
show 18 right
全三章クリア。17と18は、フリー対局でも一緒に打てる。@
select "第一章　いつもの卓", *first, "第二章　挑戦者", *second, "第三章　最後の一席", *third

*leave
end
