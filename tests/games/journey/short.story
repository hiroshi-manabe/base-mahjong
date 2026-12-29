; A minimal alternative to journey.story. No JavaScript or artwork required.
*start
show mio left
澪「終列車が来るまで、一局どう？」@
select "卓につく", *table, "列車を待つ", *train

*table
match single
if rank == 1 goto *win
澪「惜しかったね。次の駅でもう一局？」@
goto *finish

*win
face mio happy
澪「おめでとう。窓側の席、空いてるよ」@
goto *finish

*train
chapter "第一章" "終列車" "夜の駅で列車を待つ"
bg station
face mio happy
澪「ほら、向こうの橋に明かりが見えるよ」@

*finish
hide mio
朝凪行きの列車がホームに入ってきた。@
end
