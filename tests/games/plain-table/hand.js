// Leave straight discards to Level 1. Mark the moving grip on riichi.
export default function ({ register }) {
  register(data => {
    if (!data.riichi) return;
    window.trial.declaration = data;
    return {
      paint(ctx, frame) {
        const { phase, progress, tileWidth, tileX, tileY, x, y, opacity } = frame;
        window.trial.frames.push({ phase, progress, tileWidth, tileX, tileY, x, y });
        frame.drawDefault();
        ctx.globalAlpha = opacity;
        ctx.strokeStyle = '#f6c454';
        ctx.beginPath();
        ctx.arc(x,y,tileWidth*.62,0,Math.PI*2);
        ctx.stroke();
      },
    };
  });
}
