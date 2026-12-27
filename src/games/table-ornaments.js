// Cosmetic dice are deterministic on reload. They consume no game RNG
// and have no influence on the order of the wall or its first draw.
const pips = [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
export function tableDice({ roundWind, handNumber, honba }) {
  const n = (handNumber || 1) + (honba || 0) + Math.max(0,'東南西北'.indexOf(roundWind));
  const die = dots => '<i>' + Array.from({length:9},(_,i) =>
    dots.includes(i) ? '<b></b>' : '<span></span>').join('') + '</i>';
  return '<div class="hub-dice" aria-hidden="true">' + die(pips[(n+2)%6]) + die(pips[(2*n+3)%6]) + '</div>';
}

export function meterData(state, player, mode) {
  const charge = mode === 'power' && state.scenario?.charges?.[player.id];
  const power = charge && charge.capacity > 0;
  const label = power ? '能力残量 ' + charge.balance + ' / ' + charge.capacity : '';
  const bar = power ? `<i style="--charge:${100*charge.balance/charge.capacity}%;--unit:${100/charge.capacity}%"><b></b></i>` : '';
  return {
    label,
    html: `<span class="badge-meter"><small>${power ? 'POW' : '点'}</small>${bar}<strong>${power ? charge.balance + '/' + charge.capacity : player.score.toLocaleString('ja-JP')}</strong></span>`,
  };
}
