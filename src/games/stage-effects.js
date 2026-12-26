import './stage-effects.css';
import { tableSeat } from './seating.js';
import { duelArt } from '../duel-art.js';
import { game } from './catalog.js';
import { cutinFor } from './stage-options.js';

const effects = game.table?.effects;
const forced = () => matchMedia('(forced-colors: active)').matches;

export function prepareStageArt(table, signal) {
  if (!effects) return;
  for (const item of Object.values(effects.cutins ?? {})) {
    if (item.image) new Image().src = import.meta.env.BASE_URL + item.image;
  }
  const { image, glow } = effects.stick ?? {};
  // Style the real paid sticks on every redraw, including a saved table.
  // Loading an illustration must never hide a stick or delay the next draw.
  if (glow) {
    table.style.setProperty('--stage-stick-glow',glow);
    table.dataset.stickGlow = '';
  }
  if (image) {
    const art = new Image();
    art.src = import.meta.env.BASE_URL + image;
    art.decode().then(() => {
      if (signal.aborted) return;
      table.style.setProperty('--stage-stick-image','url("'+art.src+'")');
      table.dataset.stickImage = '';
    }).catch(() => {});
  }
}

export function placeStick(stick, duration) {
  if (!stick || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const motion = effects?.stick?.motion ?? 'slide';
  if (motion === 'none') return;
  const start = motion === 'slide'
    ? { opacity:0, translate:'0 75%', filter:'brightness(2)' }
    : { opacity:.4, scale:'1.12 1.6', filter:'brightness(2.4)' };
  return stick.animate([start, { opacity:1, translate:'0 0', scale:'1', filter:'none' }],
    { duration, easing:'ease-out' });
}

export function makeCutin(players, seat, spec, duration, target, signal) {
  if (!spec || spec.layout === 'none' || forced()) return;
  const actor = players?.[seat];
  const host = document.getElementById('table-fx');
  if (!host || !actor) return;
  const layer = document.createElement('div');
  layer.className = 'stage-cutin';
  layer.inert = true;
  layer.setAttribute('aria-hidden','true');
  layer.dataset.layout = spec.layout;
  layer.dataset.pose = spec.pose;
  layer.dataset.seat = tableSeat(players, seat);
  layer.style.setProperty('--stage-ms',duration+'ms');
  const art = document.createElement('div');
  art.className = 'stage-picture';
  if (spec.image) {
    const img = new Image();
    img.alt = '';
    img.src = import.meta.env.BASE_URL + spec.image;
    img.onerror = () => layer.remove();
    art.append(img);
  } else {
    art.innerHTML = duelArt(players,seat,'stage-art',spec.pose);
    if (!art.firstElementChild) return;
  }
  layer.append(art);
  // Lettering and the winning tile have independent hosts. Leave a clear
  // area in the artwork for the original sideways discard or winning tile.
  if (target) {
    const b = host.getBoundingClientRect(), r = target.getBoundingClientRect();
    const x = r.left + r.width / 2 - b.left, y = r.top + r.height / 2 - b.top;
    if (y < b.height / 2) layer.dataset.below = '';
    if (r.width && r.height && x >= 0 && y >= 0 && x <= b.width && y <= b.height) {
      const radius = 4 + Math.hypot(r.width,r.height) / 2;
      layer.style.maskImage = `radial-gradient(circle at ${x}px ${y}px, transparent ${radius}px, black ${radius * 1.6}px)`;
    }
  }
  host.prepend(layer);
  const clear = () => layer.remove();
  signal.addEventListener('abort', clear, {once:true});
  window.addEventListener('resize',clear,{signal,once:true});
  return layer;
}

export function makeWinCutin(players, result, duration, target, signal, limit) {
  const spec = cutinFor(effects?.cutins,'win',result.winner,result,limit);
  return makeCutin(players,result.winner,spec,duration,target,signal);
}

// Use a separate enlarged indicator in the presentation layer. Changing the
// dimensions or position of the real dora panel would disturb the far rack.
export function doraCue(tile, brief) {
  const options = effects?.dora;
  const reduced = (brief && !!options) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = options?.reveal ?? 'flip';
  const duration = brief || reduced ? 100 : reveal === 'zoom' ? 560 : 210;
  const flip = !reduced && reveal === 'flip' && tile?.animate(
    [{ transform:'rotateY(90deg)' }, { transform:'rotateY(0deg)' }], { duration,easing:'ease-out' });
  let preview;
  if (tile && !reduced && options?.gold) tile.classList.add('stage-dora-gold');
  if (tile && !reduced && reveal === 'zoom') {
    preview = document.createElement('div');
    preview.className = 'stage-indicator dora-line';
    preview.inert = true;
    preview.setAttribute('aria-hidden','true');
    preview.style.setProperty('--stage-ms',duration+'ms');
    preview.append(tile.cloneNode(true));
    document.getElementById('table-fx')?.append(preview);
  }
  return {duration,animation:flip || null, clear() {
    tile?.classList.remove('stage-dora-gold');
    preview?.remove();
  }};
}
