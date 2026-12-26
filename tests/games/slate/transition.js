// A bearing ring marks the dealer around the roster, then resolves into a
// pair of fine waterlines flanking the hand number. No game controls here.
export default function inlet({ layer, data, durationMs }) {
  if (data.part !== 'hold' || data.name === 'deal') return;
  const seating = data.name === 'seats';
  const dealer = data.players.find(p => p.wind === '東').id;
  const art = document.createElementNS('http://www.w3.org/2000/svg','svg');
  art.setAttribute('viewBox','0 0 800 600');
  art.style.cssText = 'display:block;width:100%;height:100%;fill:none;stroke:#83dfd4';
  if (seating) {
    const marks = Array.from({length:60},(_,i) =>
      `<path d="M0 129v${i%5 ? 4 : 9}" transform="rotate(${i*6})"/>`).join('');
    art.innerHTML = `<g transform="translate(400 270) scale(.58)" opacity=".72">
      <circle r="137" stroke-dasharray="2 5"/><circle r="115" stroke-opacity=".7"/>
      <g>${marks}</g><path transform="rotate(${-90*dealer})" d="M-8 113 0 102 8 113Z" fill="#ffd882" stroke="none"/>
      </g>`;
    const ring = art.querySelector('g g');
    ring.style.transformOrigin = '0 0';
    ring.animate([{transform:'rotate(-70deg)'},{transform:'rotate(0)'}],
      { duration:durationMs*.74, easing:'cubic-bezier(.17,.74,.3,1)' });
  } else {
    art.innerHTML = `<path d="M48 300H200m400 0h152M97 306h103m400 0h103"/>
      <path fill="#96f0db" d="m213 300 5-5 5 5-5 5z M577 300l5-5 5 5-5 5z"/>`;
  }
  layer.append(art);
  art.animate([{opacity:0},{opacity:1}],{ duration:durationMs*.26 });
}
