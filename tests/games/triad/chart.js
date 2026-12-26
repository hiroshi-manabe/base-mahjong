// Example renderer. Labels and ratings come from the selected profile only.
export default function ({layer, data}) {
  for (const [i,label] of data.axes.entries()) {
    const meter = document.createElement('meter');
    meter.max = 5;
    meter.value = data.stats[i];
    meter.setAttribute('aria-label',label);
    layer.append(label, meter);
  }
}
