import { mountActionLayout } from './action-layout.js';
import { mountRack } from './rack-presentation.js';
import { mountWaitPanel } from './wait-panel.js';
import { mountDisplay } from './table-display.js';

// Set these on the table, before the first empty-rack measurement. The
// planner and the visible components inherit exactly the same values.
export function configureTable(table, { layout = {}, rendering = {}, display, compiledParts, waitPanel, rack, actionLayout, controlLayout, controls, projection, wall, wallOptions = {} } = {}, signal) {
  mountParts(table, compiledParts, signal);
  mountRack(table, rack, signal);
  mountActionLayout(table, actionLayout, signal);
  // Hover hints should clear a decision, never move its target under the pointer.
  mountWaitPanel(table, waitPanel ?? ((actionLayout || controlLayout) && {}), signal);
  mountDisplay(table, display, signal, !!controlLayout);
  const { toolbar, hand, hub, edge, actions } = layout;
  const { unit, insets, actionOverlap } = wallOptions;
  const set = (property, value) => {
    if (value == null) table.style.removeProperty(property);
    else table.style.setProperty(property, value + 'px');
  };
  set('--work-toolbar', toolbar);
  set('--work-hand', hand);
  set('--work-hub-width', hub?.[0]);
  set('--work-hub-height', hub?.[1]);
  set('--work-edge', edge);
  set('--wall-top', insets?.[0]);
  set('--wall-side', insets?.[1]);
  set('--wall-bottom', insets?.[2]);
  set('--wall-size', unit);
  set('--wall-action-overlap', actionOverlap);
  for (const [key, value] of Object.entries({
    'face-hand': rendering.handView === 'face',
    'tiles-wall': wall === 'tiles', 'wall-unit': unit, 'wall-insets': insets,
    'unmarked-wall': wall === 'tiles' && wallOptions.markNext === false,
    'wall-overlap': actionOverlap && wall === 'tiles' && projection !== 'parallel' && actions !== 'floating',
    'work-hand': hand, 'work-toolbar': toolbar, 'work-hub': hub, 'work-edge': edge,
    'floating-actions': actions === 'floating', 'bottom-rail': controls === 'bottom',
    'corner-rail': controls === 'corners' && (!wall || wall === 'off') && projection !== 'parallel',
    'seat-scores': layout.scores === 'seat' && hub?.[1] >= 124,
    'continuous': layout.surface === 'continuous',
    'hub-labels': layout.labels === 'hub' && layout.scores === 'seat' && hub?.[1] >= 124,
  })) table.toggleAttribute('data-' + key, !!value);
}

// Apply before measurement. A resumed table may reuse the same element
// with a new session, or replace it with one of exactly the same size.
const styles = new WeakMap();
function mountParts(table, css, signal) {
  styles.get(table)?.();
  if (!css || signal?.aborted) return;
  const sheet = table.ownerDocument.createElement('style');
  sheet.textContent = css;
  table.ownerDocument.head.append(sheet);
  table.setAttribute('data-parts', '');
  function remove() {
    sheet.remove();
    table.removeAttribute('data-parts');
    styles.delete(table);
    signal?.removeEventListener('abort', remove);
  }
  styles.set(table, remove);
  signal?.addEventListener('abort', remove, { once:true });
}
