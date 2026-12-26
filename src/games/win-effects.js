import './win-effects.css';

export function winTarget(kind, winner, loser, code) {
  let selector;
  if (kind === 'tsumo') selector = winner === 0 ? '.hand .drawn .mj-tile'
    : `.rack-anchor.seat-${winner} .concealed .mj-tile:last-child .tile-solid`;
  else if (kind === 'chankan') {
    const rack = loser === 0 ? '.own-melds' : `.rack-anchor.seat-${loser}`;
    selector = `${rack} .stacked-kan .meld-piece:last-child [data-face="${code}"]`;
  } else selector = `.river-anchor.seat-${loser} .latest-tile .mj-tile__face`;
  return document.querySelector(selector);
}

// The highlight is on the original face. The light is a separate, inert layer
// spanning both felt and rack, so it never reorders the tiles or their rims.
export function sourceLight(target, kind, { tier, effect, color }, duration, winner) {
  const table = document.getElementById('table');
  const rect = target.getBoundingClientRect();
  if (!table || !rect.width || !rect.height) return;
  const bounds = table.getBoundingClientRect();
  const x = rect.left + rect.width / 2 - bounds.left;
  const y = rect.top + rect.height / 2 - bounds.top;
  const radius = Math.hypot(rect.width, rect.height) / 2;
  const reach = Math.max(36, radius * [1.75, 2.45, 3.25][tier]);
  const room = rect.top - document.getElementById('felt').getBoundingClientRect().top;
  const light = document.createElement('div');
  light.className = 'source-light';
  light.setAttribute('aria-hidden', 'true');
  light.dataset.kind = kind;
  light.dataset.effect = effect;
  light.dataset.tier = tier;
  light.style.cssText = `left:${x}px;top:${y}px;--radius:${radius}px;--reach:${reach}px;
    --top:${rect.height / 2}px;--room:${Math.max(room, 0)}px;--duration:${duration}ms`;
  if (color) {
    light.style.setProperty('--fire', color);
    light.style.setProperty('--glow', 'color-mix(in srgb, var(--fire), white 45%)');
  }
  const count = [8, 15, 24][tier];
  // Stagger the glints around the outside, leaving the engraving clear.
  const rays = Array.from({ length: count }, (_, i) =>
    `<i style="--angle:${i * 360 / count + (i % 3) * 5}deg;--length:${.26 + (i * 7 % 5) * .12}"></i>`).join('');
  const bolt = effect === 'lightning'
    ? `<svg viewBox="0 0 100 180" preserveAspectRatio="none" fill="currentColor">
      <path d="M79 0 38 57 49 54 20 107 43 97 31 128 47 122 50 180 53 114 41 119 55 87 32 96 58 48 46 51Z"/>
      <path d="M48 43 67 55 75 54 94 98 73 57 65 59Z M38 118 18 128 2 157 16 126Z"/>
      ${tier === 2 ? '<path d="M14 0 22 38 17 39 38 76 13 37 19 36Z M51 142 79 105 65 109 90 61 73 104 86 99Z"/>' : ''}
    </svg>`
    : '';
  light.innerHTML = `${bolt}<b></b>${rays}`;
  if (bolt && room < reach) light.classList.add('from-below');
  if (effect === 'beam') {
    // Use the actual seat badge so custom layouts retain the right direction.
    const seat = table.querySelector(`.nameplate.seat-${winner}`)?.getBoundingClientRect();
    if (seat?.width && seat.height) {
      const dx = seat.left + seat.width / 2 - bounds.left - x;
      const dy = seat.top + seat.height / 2 - bounds.top - y;
      const beam = document.createElement('span');
      beam.className = 'source-beam';
      beam.style.width = Math.hypot(dx, dy) + 'px';
      beam.style.rotate = Math.atan2(dy, dx) + 'rad';
      light.append(beam);
    }
  }
  table.append(light);
  return light;
}

// An offer can disappear without another engine event, e.g. when toggling
// auto-win or opening the call picker. Bind the markers to the manual button.
let clearOffer;
export function markWinChoice(state, config, concise, signal) {
  clearOffer?.();
  if (!config || signal?.aborted || concise || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const button = document.querySelector('#rack .call-btn.win');
  if (!button) return;
  const { type, player, tile } = state.event;
  const kind = type === 'draw' ? 'tsumo' : type === 'kan' ? 'chankan' : 'ron';
  const spot = config.spotlight && winTarget(kind, 0, player, tile);
  const color = config.color ?? '#ffce62';
  if (config.glow) {
    button.classList.add('offer-glow');
    button.style.setProperty('--win-offer', color);
  }
  if (spot) {
    spot.classList.add('offer-spot');
    spot.style.setProperty('--win-spot', color);
  }
  clearOffer = () => {
    button.classList.remove('offer-glow');
    button.style.removeProperty('--win-offer');
    if (spot) {
      spot.classList.remove('offer-spot');
      spot.style.removeProperty('--win-spot');
    }
    signal?.removeEventListener('abort', clearOffer);
    clearOffer = undefined;
  };
  signal?.addEventListener('abort', clearOffer, { once: true });
}
