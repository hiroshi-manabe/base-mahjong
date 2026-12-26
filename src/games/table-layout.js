// Set these on the table, before the first empty-rack measurement. The
// planner and the visible components inherit exactly the same values.
export function configureTable(table, { layout = {}, controls, projection, wall, wallOptions = {} } = {}) {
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
