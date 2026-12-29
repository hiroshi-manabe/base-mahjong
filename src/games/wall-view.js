import { projectStack } from './wall-projection.js';
import { indicator } from './wall.js';

// The projected SVG fallback uses the B2 face and wall tones at the
// centre of a tile. Keep the bamboo wash tied to the chosen finish.
const paint = `<svg aria-hidden="true" width="0" height="0" class="wall-paint"><defs>

  <linearGradient id="wall-back" x1="0" y1="1" x2="0" y2="0">
    <stop stop-color="color-mix(in srgb, var(--wall-finish), #24190f 30%)"/>
    <stop offset=".07" stop-color="color-mix(in srgb, var(--wall-finish), #65472f 12%)"/>
    <stop offset=".48" stop-color="color-mix(in srgb, var(--wall-finish), #fff5e8 6%)"/>
    <stop offset=".80" stop-color="color-mix(in srgb, var(--wall-finish), #fff4e1 17%)"/>
    <stop offset=".96" stop-color="color-mix(in srgb, var(--wall-finish), #fff5e8 9%)"/>
    <stop offset="1" stop-color="color-mix(in srgb, var(--wall-finish), #362115 18%)"/>
  </linearGradient>
  <linearGradient id="wall-right" href="#wall-back" x1="0" y1=".53" x2="1" y2=".47"/>
  <linearGradient id="wall-left" href="#wall-back" x1="1" y1=".53" x2="0" y2=".47"/>
  <linearGradient id="wall-front" x2="0" y2="1">
    <stop stop-color="#989b8e"/><stop offset=".65" stop-color="#8a8e83"/><stop offset="1" stop-color="#82867c"/>
  </linearGradient>
  <linearGradient id="wall-ivory" x2=".4" y2="1">
    <stop stop-color="#e5e5d9"/><stop offset=".6" stop-color="#e0e1d2"/><stop offset="1" stop-color="#d9dacb"/>
  </linearGradient>
</defs></svg>`;

// Trim each corner along the two incident edges, retaining the common
// boundary between tiles. The bevel belongs to this body alone.
function path(points, radius) {
  const xy = (p, q) => {
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const k = Math.min(.45, radius / Math.hypot(dx,dy));
    return (p[0] + k * dx).toFixed(2) + ',' + (p[1] + k * dy).toFixed(2);
  };
  return points.map((p,i) => (i ? 'L' : 'M') + xy(p,points[(i+3)%4]) + 'Q' + p[0].toFixed(2) +
    ',' + p[1].toFixed(2) + ' ' + xy(p,points[(i+1)%4])).join('') + 'Z';
}

function face(top, base, a, b, side, radius) {
  const band = [a,b].map(i => top[i].map((v,j) => v + (base[i][j] - v) * .31));
  return `<path fill="${side ? '#787b70' : 'url(#wall-front)'}" d="${path([top[a],top[b],base[b],base[a]],radius)}"/>
    <path class="wall-band" d="${path([top[a],top[b],band[1],band[0]],radius*.5)}"/>`;
}

// The ceiling reflection follows the rounded long shoulder. On a side
// run it breaks at the transverse seams, not across every short edge.
function glint(top, seat, radius) {
  const [a,b,c,d] = seat === 1 ? [0,3,1,2] : seat === 3 ? [1,2,0,3] : [3,2,0,1];
  const inset = (i,j,k) => top[i].map((v,t) =>
    v + (top[j][t] - v)*.095 + (top[k][t] - v)*.045).join(',');
  return '<polyline class="wall-glint" points="' + inset(a,b,c) + ' ' + inset(b,a,d) +
    '" stroke-width="' + radius*.42 + '"/>';
}

// Map the engraving into the tile's local axes, including indicators
// on a side run when the author moves the break.
function capArt(top, seat, lower) {
  const [a,b,c,d] = top.map((_,i) => top[(4-seat+i)%4]);
  const axis = (i,j,k,l,n) => i.map((v,t) => (v-j[t]+k[t]-l[t])/(2*n)).join(' ');
  const matrix = [axis(b,a,c,d,120),axis(d,a,c,b,160),...a].join(' ');
  const transform = 'transform="matrix(' + matrix + ')"';
  return '<rect class="wall-film" ' + transform + ' x="4" y="5" width="112" height="150" rx="9"/>' +
    (lower ? '' : '<use ' + transform + ' width="120" height="160"/>');
}

function body({w,h,layers}, z, left, seat) {
  const top = layers[z], base = layers[z+1];
  const radius = Math.min(w,h) * .09;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    ${face(top,base,3,2,false,radius)}
    ${face(top,base,left?1:0,left?2:3,true,radius*.72)}
    <path class="wall-cap" d="${path(top,radius)}"/>
    ${capArt(top,seat,z)}
    ${glint(top,seat,radius)}
  </svg>`;
}

const cache = new WeakMap();
export function projectWall(wall, plane) {
  const runs = [...wall.querySelectorAll('[data-run]')];
  if (!plane && !cache.has(wall)) return;
  const key = plane && [plane.point(0,0,0), plane.point(0,17,2), plane.point(17,17,0)].join();
  if (plane && cache.get(wall) === key) return;
  if (plane) {
    cache.set(wall,key);
    if (!wall.hasAttribute('data-projected')) wall.insertAdjacentHTML('beforeend', paint);
  } else {
    cache.delete(wall);
    wall.querySelector('.wall-paint').remove();
  }
  wall.toggleAttribute('data-projected', !!plane);
  const origins = runs.map(el => {
    const style = getComputedStyle(el);
    return [parseFloat(style.left),parseFloat(style.top)];
  });
  runs.forEach((run,seat) => {
    for (const [i,pair] of [...run.children].entries()) {
      const box = plane && projectStack(plane,seat,i);
      pair.style.cssText = box ? `left:${box.x-origins[seat][0]}px;top:${box.y-origins[seat][1]}px;width:${box.w}px;height:${box.h}px` : '';
      const left = seat === 3 || (seat !== 1 && i < (seat === 2 ? 9 : 8));
      for (const [z,tile] of [pair.lastChild,pair.firstChild].entries()) {
        if (plane) {
          tile.innerHTML = body(box,z,left,seat);
          // Paint by elevation, then far to near and outside to inside.
          tile.style.zIndex = (1-z)*10000 + Math.round(box.y*4) - Math.abs(8-i);
        } else {
          tile.replaceChildren();
          tile.style.removeProperty('z-index');
        }
      }
      if (pair.lastChild.dataset.indicator) indicator(pair.lastChild,pair.lastChild.dataset.indicator);
    }
  });
}
