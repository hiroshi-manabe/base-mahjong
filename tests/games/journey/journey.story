; 星待線　朝凪行き
use "./ticket.js"

*start
js { progress.chapter ??= 1; }
; JavaScript 版の旅の途中からでも再開できる。
if progress.scene == "cleared" goto *cleared
if progress.scene == "ending" goto *ending
if progress.scene == "retry" goto *retry
if progress.chapter == 2 goto *dawn

*night
ticket station 終列車の切符
goal 一局戦で１位になり、切符を手に入れる
切符売り場はもう閉まっていた。卓を囲む三人が、朝凪行きの最後の一枚を差し出す。@
select "対局開始", *duel, "話す", *platform

*platform
ticket talk ホームの灯り
澪「あと十二分。列車を待つには長いけど、一局打つにはどうかしら」@
select "切符のこと", *ticket, "相手のこと", *players

*ticket
蛍「星の透かしが入ってるの。海から日が昇るときに、窓にかざしてみてね」@
goto *night

*players
朔「車掌は手が早い。売店の子は同じものを二つずつ集める。わしは……さあ、どうかな」@
goto *night

*next
js { progress.chapter = 2; progress.scene = 'station'; }
fade 350
*dawn
reveal rin
reveal gaku
recruit rin
ticket station 夜明けの車窓
goal 一局戦で１位になり、窓際の席に座る
食堂車で料理人の凛と写真家の岳に出会った。窓際の席をかけた一局が始まる。@
select "対局開始", *duel, "話す", *coffee

*coffee
ticket talk 食堂車にて
if progress.player == "rin" goto *traveller
凛「湊さん、珈琲をどうぞ。私、たまにはそっちから打ってみたいな。席を替わってくれますか？」@
select "卓に戻る", *return, "凛と交代", *swap

*traveller
湊「珈琲、ごちそうさま。凛さん、そろそろ席を戻そうか？」@
select "卓に戻る", *return, "湊と交代", *swap

*swap
js { progress.player = progress.player === 'rin' ? 'minato' : 'rin'; }
*return
if progress.scene == "retry" goto *dawnRetry
goto *dawn

*duel
match train
js {
  progress.rank = rank;
  progress.score = result.player.score;
  progress.handsPlayed = (progress.handsPlayed ?? 0) + result.hands.length;
}
if rank != 1 goto *retry
if progress.chapter == 2 goto *ending

*cleared
ticket cleared 星の切符
stamp 乗車済
改札の鋏が、切符に星の形を残した。車掌が手を振っている。朝凪まで、ひと晩の旅だ。@
select "次の駅へ", *next

*retry
if progress.chapter == 2 goto *dawnRetry
ticket retry 終列車の切符
goal 一局戦で１位になり、切符を手に入れる
朔「まだ発車のベルは鳴っていないよ」駅長が牌をまぜ始めた。@
select "再挑戦", *duel

*dawnRetry
ticket retry 夜明けの車窓
goal 一局戦で１位になり、窓際の席に座る
凛「朝日が昇るまで、もう一局どう？」食堂車に温かい珈琲の香りが満ちた。@
select "再挑戦", *duel, "話す", *coffee

*ending
unlock rin
unlock gaku
ticket ending 朝凪にて
stamp 旅の終わり
窓いっぱいに朝日が射し込む。切符の小さな星を透かすと、海の向こうに朝凪の町が見えた。@
select "もう一度旅に出る", *restart

*restart
dismiss rin
js {
  progress.chapter = 1;
  progress.scene = 'station';
  delete progress.player;
  delete progress.seats;
  delete progress.rank;
  delete progress.score;
}
goto *night

; 雀士一覧からの挑戦は章の進行を変えない。
*challenge
js { progress.chapter ??= 1; }
ticket station 一局勝負
向かいの席が空いている。物語をひと休みして、一局だけ打っていこう。@
select "対局開始", *versus

*versus
match rival
js {
  const rival = result.standings.find(p => p.characterId === params.characterId);
  progress.challenges ??= {};
  progress.challenges[rival.characterId] = { rank, score:result.player.score, rivalRank:rival.rank };
}
goto *challenge
