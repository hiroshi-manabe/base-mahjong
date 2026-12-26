// The frame is expressed in drawing-buffer pixels. No turn state is needed.
export default function install({register}) {
  register(({riichi}) => ({
    ease: t => t * (.8 + .2*t),
    paint(ctx, {x,y,width,height,progress}) {
      const r = Math.max(width,height);
      ctx.globalAlpha = Math.sin(Math.PI*progress) * .85;
      ctx.strokeStyle = riichi ? '#ffe89b' : '#95eeff';
      ctx.lineWidth = Math.max(1,r*.052);
      for (const offset of [0,1]) {
        ctx.beginPath();
        const a = (progress + offset) * Math.PI;
        ctx.arc(x,y,r*(.67+.14*progress),a,a+1.8);
        ctx.stroke();
      }
    },
  }));
}
