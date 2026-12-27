// Test fixture for the public panel contract, including late and failed renders.
export default async function({ data, layer, renderDefault, tileName, signal }) {
  const host = document.body.dataset;
  host.previewCalls = String(Number(host.previewCalls ?? 0) + 1);
  signal.addEventListener('abort', () => { host.previewStops = String(Number(host.previewStops ?? 0) + 1); });
  const action = host.previewAction;
  if (action === 'late') await new Promise(resolve => { window.finishWait = resolve; });
  if (action === 'throw') throw Error('preview fixture');
  if (action === 'empty') return;
  layer.dataset.wait = JSON.stringify(data);
  layer.textContent = data.waits.map(w => tileName(w.tile)).join('・');
  if (action === 'decorate') layer.append(renderDefault());
}
