import { footprint } from '../games/wall-projection.js';

// Read only the public stack mask and exposed dora. Keep the same run
// order as projectStack. The break and replacement draws are already
// reflected in the mask, independently of the direction of play.
export function wallTiles(felt, {wall}, {scale, T}) {
  if (!wall) return [];
  const layer = felt.parentElement.querySelector('.tiles-wall[data-projected]');
  if (!layer || !wall.unit) throw Error('Missing physical wall');
  const tiles = [];
  const U = wall.unit * scale;
  for (const run of layer.querySelectorAll('[data-run]')) {
    const seat = Number(run.dataset.run);
    for (const [index, stack] of Array.from(run.children).entries()) {
      if (stack.firstElementChild.hidden) continue;
      const [l,t,r,b] = footprint(seat, index, wall.aspect);
      const x = U * (l + r - 17 - wall.aspect) / 2;
      const y = wall.y * scale + U * (t + b) / 2;
      for (const level of [0,1]) {
        const node = stack.children[level];
        if (node.hidden) continue;
        const code = level ? node.dataset.indicator : undefined;
        tiles.push({kind:'wall',seat,slot:2*index+level+1,x,y,z:U*T*(level+.5),U,angle:-90*seat,
          tip:code ? 0 : 180, code:code ?? '_', concealed:!code});
      }
    }
  }
  return tiles;
}
