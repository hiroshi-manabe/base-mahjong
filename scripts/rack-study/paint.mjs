// Flat sprites, a projected engraving and two blurred footprints. This module
// runs in a browser without the reference renderer or the reference frames.
export async function paint(host, data, key, marks) {
  const { grid, aspect, tables } = data;
  const { pieces, stage } = tables.find(t => t.key === key);
  const base = new Image(),
    sheet = new Image();
  base.src = stage;
  sheet.src = 'sprites.png';
  await Promise.all([base.decode(), sheet.decode()]);
  const W = base.width,
    H = base.height;
  const shadow = document.createElement('canvas');
  shadow.width = W;
  shadow.height = H;
  const ctx = shadow.getContext('2d');
  const dpr = W / 1440;
  base.style.width = shadow.style.width = '100%';
  host.style.cssText = 'position:relative;width:1440px;height:900px;overflow:hidden';
  const layer = document.createDocumentFragment();
  for (const img of [base, shadow]) {
    img.style.position = 'absolute';
    img.style.inset = 0;
    layer.append(img);
  }
  // Paint the contact and area shadows on the uncovered felt first.
  for (const [blur, offset, opacity] of [
    [3, 1, 0.49],
    [10, 9, 0.61],
  ]) {
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.filter = 'blur(' + blur * dpr + 'px)';
    ctx.translate(offset * 1.28, offset * 0.96);
    ctx.fillStyle = 'rgba(1,13,15,' + opacity + ')';
    ctx.beginPath();
    for (const { foot } of pieces) {
      ctx.moveTo(...foot[0]);
      for (const pt of foot.slice(1)) ctx.lineTo(...pt);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }
  const images = [];
  for (const t of pieces) {
    const { width, height, left, top, unit } = grid[t.cell];
    const tile = document.createElement('div');
    tile.dataset.id = [t.seat, t.type, t.index].join('-');
    tile.dataset.face = t.code;
    Object.assign(tile.style, {
      position: 'absolute',
      left: 0,
      top: 0,
      width: width + 'px',
      height: height + 'px',
      backgroundImage: 'url(sprites.png)',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: -left + 'px ' + -top + 'px',
      transformOrigin: '0 0',
      transform: 'matrix3d(' + t.matrix.join(',') + ')',
    });
    if (t.code !== '_' && t.code !== 'z5') {
      const img = new Image();
      img.src = marks[t.code];
      img.alt = t.code;
      Object.assign(img.style, {
        position: 'absolute',
        left: t.local[0] + 'px',
        top: t.local[1] + 'px',
        width: unit * 0.965 + 'px',
        height: unit * 0.965 * aspect + 'px',
        transform: 'translate(-50%, -50%) rotate(' + t.turn + 'deg)',
        filter: 'brightness(.96)',
      });
      images.push(img.decode());
      tile.append(img);
    }
    layer.append(tile);
  }
  await Promise.all(images);
  host.replaceChildren(layer);
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}
