import './trip.css';

export default function trip({layer,entry,matches,progress}) {
  const saved = progress.read();
  if (matches.result) {
    saved.arrived = true;
    saved.trips = (saved.trips ?? 0) + 1;
    saved.rank = matches.result.player.rank;
    if (!progress.applyResult(matches.result.matchId,saved)) return;
  }
  const card = document.createElement('section');
  card.className = 'port-trip';
  const beacon = new Image();
  beacon.src = new URL('./beacon.svg',import.meta.url).href;
  beacon.alt = '';
  const title = document.createElement('h2');
  title.textContent = entry === 'harbor' ? '灯台の港' : '出航桟橋';
  const text = document.createElement('p');
  text.textContent = saved.arrived ? saved.trips+' 航海　前回 '+saved.rank+' 位' : '一局を終えて灯台の港に到着しよう。';
  layer.append(card);
  card.append(beacon,title,text);
  function button(label,act) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = act;
    card.append(b);
  }
  if (matches.suspended) {
    button('航海を再開',matches.resume);
    button('航海を破棄',()=>{
      if (confirm('この対局を破棄しますか？') && matches.abandon(saved)) start();
    });
  } else start();

  function start() {
    card.querySelectorAll('button').forEach(b=>b.remove());
    const number = (saved.trips ?? 0) + 1;
    button('出航する',()=>matches.play({
      format:'single', firstDealer:0, player:'sky', opponents:['sea','sand','wind'],
      display:{label:'第'+number+'航海',details:'一局を終えて帰港する',data:{number}},
    },saved));
  }
}
