*start
茜「今夜の一番太鼓、誰がたたく？　この一局で決めようよ」@
select "一局打つ", *table, "タイトルに戻る", *exit

*table
match festival
if rank == 1 goto *drum
あなたは{{rank}}位。太鼓の音を合図に、軒先の提灯に明かりをともした。@
goto *exit

*drum
あなたは1位。ばちを振り下ろすと、川向こうからも太鼓の音が返ってきた。@

*exit
end
