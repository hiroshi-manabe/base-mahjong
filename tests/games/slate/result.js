import './result.css';

// The public rows already include the last transfer, deposits, tie-breaks
// and placement bonuses. Compare adjacent balances without reranking them.
export default function present({ data, layer, renderDefault }) {
  layer.className = 'inlet-report';
  if (data.kind !== 'final') {
    const self = data.seats.find(s => s.id === 0);
    layer.dataset.balance = self.delta > 0 ? 'up' : self.delta < 0 ? 'down' : 'flat';
    layer.append(renderDefault());
    return;
  }
  const self = data.standings.find(s => s.id === 0);
  const other = data.standings.find(s => s.rank === (self.rank === 1 ? 2 : self.rank - 1));
  const board = document.createElement('section');
  board.className = 'inlet-list';
  board.innerHTML = `<header class="score-final-title">
      <h3>対局結果</h3><p>あなたの順位 <b></b></p>
    </header>
    <table class="standings"><thead><tr><th>順位</th><th>対局者</th><th>持ち点</th><th>成績</th></tr></thead><tbody></tbody></table>
    <footer><span></span><b></b></footer>`;
  board.querySelector('header b').textContent = self.rank + ' 位';
  board.querySelector('footer span').textContent = other.rank + '位との点差';
  board.querySelector('footer b').textContent =
    Math.abs(self.score - other.score).toLocaleString('ja-JP') + ' 点';
  for (const { id, rank, name, score, points } of data.standings) {
    const row = board.querySelector('tbody').insertRow();
    row.dataset.seat = id;
    row.dataset.sign = Math.sign(points);
    for (const value of [rank + ' 位', name, score.toLocaleString('ja-JP'), (points > 0 ? '+' : '') + points.toFixed(1)]) {
      row.insertCell().textContent = value;
    }
  }
  layer.append(board);
}
