import './menu-frame.css';

// Preserve the host dialog, focus trap, notices and original command handlers.
// Keep the exit outside the scroller, even when a work adds more switches.
export function placeTableMenu(menu, spec) {
  if (!spec) return;
  const dialog = menu.closest('dialog');
  const list = document.createElement('div');
  list.className = 'menu-scroll';
  const exit = menu.querySelector('.table-exit');
  list.append(...Array.from(menu.children).filter(child=>child!==exit));
  menu.prepend(list);
  function position() {
    const {canvas:[w,h],rect:[x,y,width,height],columns=2} =
      innerWidth<innerHeight && spec.portrait || spec;
    const scale = Math.min(innerWidth/w,innerHeight/h);
    const usable = width*scale >= 280 && height*scale >= 260;
    menu.toggleAttribute('data-placed',usable);
    const vars = {
      left:((innerWidth-w*scale)/2+x*scale)+'px', top:((innerHeight-h*scale)/2+y*scale)+'px',
      width:width*scale+'px', height:height*scale+'px',
      columns:Math.min(columns,Math.floor(width*scale/120)),
      tint:spec.tint || '#19303c', accent:spec.accent || '#ffdea6',
    };
    for (const [k,v] of Object.entries(vars)) dialog.style.setProperty('--menu-'+k,v);
  }
  position();
  const observer = new ResizeObserver(()=>{
    if (!menu.isConnected) observer.disconnect();
    else position();
  });
  observer.observe(document.documentElement);
  // Some commands replace just the body without closing the native dialog.
  const changes = new MutationObserver(()=>{
    if (menu.isConnected && dialog.open) return;
    changes.disconnect();
    observer.disconnect();
  });
  changes.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
}
