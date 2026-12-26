// Author-drawn switchgear and speed lines. The common cover still works
// while this file is in flight, and the button above this layer stays live.
export default function ignition({ layer, data, durationMs }) {
  const hold = data.part === 'hold';
  if (data.name === 'menu' || data.name === 'resume' || data.name === 'deal') return;
  const strip = (y, direction, color, width, delay) => {
    const line = document.createElement('i');
    line.style.cssText = `position:absolute;top:${y}%;left:0;width:${width}%;height:${hold ? .65 : 1.7}%;
      background:linear-gradient(90deg,transparent,${color} 80%,#fff);
      box-shadow:0 1px 10px ${color};transform:skewX(-30deg);opacity:0`;
    layer.append(line);
    line.animate([{ translate:(direction > 0 ? -width : 100)+'cqw',opacity:0 },
      { opacity:1,offset:.22 },{ opacity:1,offset:.76 },
      { translate:(direction > 0 ? 100 : -width)+'cqw',opacity:0 }],
      { delay:delay*durationMs, duration:durationMs*(hold ? .64 : 1) });
  };
  for (const direction of [-1,1]) {
    const edge = data.name === 'seats' ? (direction===1 ? 17 : 89) :
      50 + direction * (hold ? 21 : 6);
    strip(edge,direction,'#48efff',36,0);
    strip(edge+1.6*direction,direction,'#ff347b',22,.09);
    strip(edge+2.6*direction,direction,'#719afe',15,.17);
  }
  if (data.name !== 'round') return;
  // Split chevrons point toward the original round heading.
  for (const side of ['left','right']) {
    const bank = document.createElement('div');
    bank.style.cssText = `position:absolute;top:42%;${side}:6%;width:11%;height:16%;display:flex;
      rotate:${side==='right' ? 180 : 0}deg`;
    for (let i=0;i<3;i++) {
      const el = document.createElement('i');
      el.style.cssText = `width:33%;background:${i===2?'#59f6ff':'#3380f6'};
        clip-path:polygon(0 0,40% 0,100% 50%,40% 100%,0 100%,60% 50%)`;
      el.animate([{opacity:0,translate:'-80% 0'},{opacity:1,translate:'0% 0'}],
        {duration:durationMs*.28,delay:durationMs*i*.05,fill:'both'});
      bank.append(el);
    }
    layer.append(bank);
  }
}
