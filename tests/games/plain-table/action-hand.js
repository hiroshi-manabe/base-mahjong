// Exercise the painter through its public API. The browser test samples
// the resulting artwork independently on the canvas backing buffer.
export default function ({ register }) {
  register(data => {
    const frames = [];
    window.trial.hooks.push({ data, frames });
    return {
      paint(ctx, frame) {
        const { phase, progress, side, tileWidth, x, y } = frame;
        frame.drawDefault();
        let painted;
        if (phase==='contact' && data.action==='draw' && progress===0) {
          // Also exercise a module without any underlying Level 1 artwork.
          ctx.fillStyle = '#ff00ff';
          ctx.fillRect(x-2,y-2,4,4);
          const pixel = ctx.getTransform().transformPoint({x,y});
          painted = ctx.getImageData(pixel.x,pixel.y,1,1).data[0]===255;
        }
        frames.push({ phase, progress, side, tileWidth, x, y, painted });
      },
    };
  });
  window.trial.registered++;
}
