import './result.css';

// Keep the public award and the viewer's net change separate. The latter
// can include multiple ron payments, honba, and unclaimed deposits.
export default function present({ data, layer, renderDefault }) {
  layer.className = 'surge-result';
  const final = data.kind === 'final';
  const self = (final ? data.standings : data.seats).find(s => s.id === 0);
  const balance = final ? self.points : self.delta;
  layer.dataset.shift = Math.sign(balance);
  if (data.kind !== 'draw') {
    const ribbon = document.createElement('div');
    ribbon.className = 'surge-change';
    const label = document.createElement('span');
    const value = document.createElement('b');
    label.textContent = final ? 'あなたの成績' : 'あなたの収支';
    const sign = balance > 0 ? '+' : balance === 0 ? '±' : '';
    value.textContent = sign + (final ? balance.toFixed(1) + ' pt' : balance.toLocaleString('ja-JP') + ' 点');
    ribbon.append(label, value);
    layer.append(ribbon);
  }
  if (final) {
    for (const { id, rank, points } of data.standings) {
      layer.style.setProperty('--rank-' + id, rank);
      layer.style.setProperty('--value-' + id, points < 0 ? '#91d9ff' : points > 0 ? '#ffe779' : '#e5eeff');
    }
  }
  layer.append(renderDefault());
}
