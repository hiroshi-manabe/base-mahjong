import { glide } from '../discard-origin.js';
import { pose, revealTime, steps, views } from '../reveal-geometry.js';

const directions = [[0,1],[1,0],[0,-1],[-1,0]];
const angles = [0,-90,180,90];

export function handFrame(seat, phase, progress, tileX, tileY, tileWidth, angle = 0, side) {
  const [dx,dy] = directions[seat];
  const reach = phase === 'reach';
  const out = reach ? glide(1-progress) : phase === 'release' ? glide(progress) : 0;
  const distance = out * (reach ? 4 : 6);
  const sign = side === 'left' ? -1 : 1;
  const spread = sign * (distance * .32 + out * (1-out));
  return {
    phase, progress, tileX, tileY, tileWidth,
    x:tileX + (dx*distance + dy*spread)*tileWidth,
    y:tileY + (dy*distance - dx*spread)*tileWidth,
    angle:angles[seat] + angle + sign*7*out,
    opacity:1-glide((out-.4)/.6),
    ...(side && {side}),
  };
}

// The DOM lists groups newest first. An added kan can upgrade
// any earlier pon. The only new target then is the fourth, stacked tile.
export function meldIndex(melds, tile) {
  if (tile) {
    const normal = code => code.replace('0','5');
    const i = melds.findIndex(m => m.added && normal(m.tiles.at(-1)) === normal(tile));
    if (i >= 0) return melds.length - i - 1;
  }
  return 0;
}

function contactNodes(table, data, state) {
  const { seat, player, action } = data;
  const rack = table.querySelector(seat ? '.opponent-hand.seat-' + seat : '#rack .rack-pieces');
  if (!rack) return [];
  if (action === 'meld') {
    // While the sanma referee awaits claims, the provisional ankan
    // tile lives by the North counter, and kakan sits on the old pon.
    const pending = state.pending;
    if (pending?.type === 'kan' && pending.player === player) {
      const target = pending.kind === 'ankan'
        ? table.querySelector(`.nuki-row[data-player="${player}"] .kan-pending`)
        : rack.querySelector('.kan-pending');
      return target ? [target] : [];
    }
    const i = meldIndex(state.players[player].melds, state.event.tile);
    const group = rack.querySelectorAll('.meld')[i];
    const added = group?.querySelector('.stacked-kan > :last-child > .mj-tile');
    return added ? [added] : [...group?.querySelectorAll('.meld-piece > .mj-tile') ?? []];
  }
  const row = rack.querySelector(seat ? '.concealed' : '.hand');
  if (action === 'draw') {
    const drawn = row?.querySelector(seat ? ':scope.draw-pending > :last-child > .tile-crown' : '.drawn > .mj-tile');
    return drawn ? [drawn] : [];
  }
  if (!row || row.classList.contains('laid-hand')) return [];
  // Keep the separated tsumo tile out of the span between the wrists.
  const slots = [...row.children];
  if (row.classList.contains('draw-pending') || slots.at(-1)?.classList.contains('drawn')) slots.pop();
  return slots.map(slot => slot.querySelector(seat ? '.tile-crown' : '.mj-tile'));
}

// Measure painted surfaces after the physical projection, never the
// horizontal flex container of a side rack. Points are table-local.
export function handTargets(table, data, state) {
  const nodes = contactNodes(table,data,state);
  if (!nodes.length || nodes.some(n=>!n)) return;
  const first = nodes[0].getBoundingClientRect();
  const last = nodes.at(-1).getBoundingClientRect();
  if (!first.width || !last.width) return;
  const {seat,action} = data;
  const root = table.getBoundingClientRect();
  const cx = r => r.left + r.width/2 - root.left;
  const cy = r => r.top + r.height/2 - root.top;
  const single = action === 'draw' || action === 'meld';
  const width = action === 'meld' ? Math.min(first.width,first.height) : seat%2 ? first.height : first.width;
  const x = (cx(first)+cx(last))/2, y = (cy(first)+cy(last))/2;
  if (single) return [{x,y,width,side:'right'}];
  // On a very short row, bracket the tiles with the inside fingers.
  // Never shrink a character's hands according to the number of melds.
  const length = Math.hypot(cx(last)-cx(first),cy(last)-cy(first));
  const [dx,dy] = directions[seat];
  const gap = Math.max(length*.29,width*2.1);
  const ux = length ? (cx(last)-cx(first))/length : dy;
  const uy = length ? (cy(last)-cy(first))/length : -dx;
  return [-1,1].map(sign => ({
    x:x+sign*gap*ux, y:y+sign*gap*uy, width, side:sign<0?'left':'right',
  }));
}

// Use the same 24 angular samples as the physical rack. A fingertip
// follows a point on the upper half of the tile as it turns. The crown
// and camera are already included in the measured standing anchor.
const duration = revealTime(steps);
export function turnOffset(seat, down, progress, desktop) {
  let i = 0;
  while (i < steps && revealTime(i+1) <= duration*progress) i++;
  const view = views[(desktop ? 3 : 0) + (seat === 0 ? 0 : seat === 2 ? 1 : 2)];
  const p = pose(view,down,i);
  const start = pose(view,down,0);
  const h = p.length*.36;
  const height = p.cz - start.cz + h*(p.c-1);
  const travel = p.center-start.center - h*p.s*p.y + h*(p.c-1)*p.z;
  const [dx,dy] = directions[seat];
  return [dx*travel,dy*travel - p.lift*height];
}

export function gestureFrames(data, targets, phase, progress, angle, desktop) {
  const { seat, action } = data;
  const t = phase === 'reach' ? 0 : phase === 'release' ? 1 : progress;
  const [dx,dy] = directions[seat];
  // Settle the hand over the already placed group. The tiles themselves
  // keep their reserved coordinates, even beside a second kan.
  const shift = action === 'meld' ? -.55*(1-glide(t)) : 0;
  const [ox,oy] = targets.length === 2 ? turnOffset(seat,action==='noten',t,desktop) : [dy*shift,-dx*shift];
  return targets.map(({x,y,width,side}) =>
    handFrame(seat,phase,progress,x+ox*width,y+oy*width,width,angle,side));
}
