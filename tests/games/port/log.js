export default function log({match,hud,subscribe}) {
  if (match.modeId !== 'trip') return;
  let showLeader = false;
  subscribe(({players})=>{
    const leader = players.reduce((a,b)=>a.score >= b.score ? a : b);
    function paint() {
      hud.show({
        label:showLeader ? '首位　'+leader.name : '灯台まであと一局',
        details:'第'+match.data.number+'航海　'+players[0].name+'　'+players[0].score+'点',
        action:{label:showLeader ? '目標を表示' : '首位を表示',run(){
          showLeader = !showLeader;
          paint();
        }},
      });
    }
    paint();
  });
}
