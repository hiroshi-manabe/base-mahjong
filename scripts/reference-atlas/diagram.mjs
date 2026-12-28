import {palette} from './model.mjs';

export const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;',
})[c]);

const n = num => Math.round(num*100)/100;
export const dimensions = box => box.map(n).join(' · ');

function paint(shape, outline, width) {
  const [role,opacity,...points] = shape;
  if (!opacity) return '';
  const color=palette[role][1];
  const attrs = `fill="${outline?'none':color}" stroke="${outline?color:'#10232c'}" `+
    `stroke-width="${width}" opacity="${n(opacity)}" stroke-linejoin="round"`;
  if (points.length===5) {
    const [x,y,w,h,r]=points;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${attrs}/>`;
  }
  return `<polygon points="${points.join(' ')}" ${attrs}/>`;
}

// Ordered schematic regions can overlap, for instance a score card covers
// the middle of the side rack. Prefer the part that is actually visible.
function inside(shape, x, y) {
  if (!shape[1]) return false;
  if (shape.length===7) return x>=shape[2] && y>=shape[3] &&
    x<=shape[2]+shape[4] && y<=shape[3]+shape[5];
  let hit=false;
  for (let i=2,j=shape.length-2;i<shape.length;j=i,i+=2) {
    const a=shape[i+1], b=shape[j+1];
    if ((a>y)!==(b>y) && x<(shape[j]-shape[i])*(y-a)/(b-a)+shape[i]) hit=!hit;
  }
  return hit;
}

// Start with small targets. Callouts can move, measured coordinates never do.
function markers(labels, shapes, w, h, radius) {
  const occupied=[];
  const items=labels.map(({box},index)=>({box,index})).sort((a,b)=>a.box[2]*a.box[3]-b.box[2]*b.box[3]);
  for (const {box:[x,y,width,height],index} of items) {
    const cx=x+width/2, cy=y+height/2;
    const x1=x+radius*1.4, y1=y+radius*1.4;
    const x2=x+width-radius*1.4, y2=y+height-radius*1.4;
    const center=[cx,cy];
    const corners=[[x1,y1],[x2,y1],[x1,y2],[x2,y2],[x1,cy],[x2,cy],[cx,y1],[cx,y2]];
    const tries=width>radius*8 && height>radius*5 ? [...corners,center] : [center,...corners];
    for (let ring=1;ring<=3;ring++) {
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]) {
        tries.push([cx+dx*radius*ring*2.2,cy+dy*radius*ring*2.2]);
      }
    }
    const layer=labels[index].index;
    let candidate;
    for (const [a,b] of tries) {
      const u=n(Math.max(radius+1,Math.min(a,w-radius-1)));
      const v=n(Math.max(radius+1,Math.min(b,h-radius-1)));
      if (occupied.some(p=>Math.hypot(p.u-u,p.v-v)<radius*2.12)) continue;
      const outside=u<x || u>x+width || v<y || v>y+height;
      const visible=layer===undefined ? !outside : inside(shapes[layer],u,v) &&
        !shapes.some((shape,k)=>k>layer && inside(shape,u,v));
      if (visible) { candidate={u,v,index,line:''}; break; }
      candidate??={u,v,index,line:outside?`<path d="M${u} ${v}L${n(cx)} ${n(cy)}" stroke="#fff" stroke-width="${radius/7}"/>`:''};
    }
    if (candidate) occupied.push(candidate);
  }
  return occupied.map(p=>p.line).join('')+occupied.map(({u,v,index})=>{
    const {role,text}=labels[index];
    return `<g transform="translate(${u} ${v})"><title>${escapeHtml(text)}</title>`+
      `<circle r="${radius}" fill="#091a23" stroke="${palette[role][1]}" stroke-width="${n(radius*.15)}"/>`+
      `<text y="${n(radius*.37)}" fill="white" font-weight="bold" font-size="${n(radius*1.1)}" text-anchor="middle">${index+1}</text></g>`;
  }).join('');
}

export function diagram(scene,{shapes,labels},mode='labels',focus=-1) {
  const [w,h]=scene.size;
  const unit=Math.max(w,h)/1000;
  const line=n(Math.max(.25,unit*(mode==='outline'?1.6:1.2)));
  const region=labels[focus];
  const shapesHtml=shapes.map(s=>paint(s,mode==='outline',line)).join('');
  let ring='';
  if (region) {
    const [x,y,width,height]=region.box;
    const stroke=`fill="none" stroke="#fff" stroke-width="${n(unit*3)}"`;
    const selected=region.count ? shapes.filter(s=>s[0]===region.role) :
      region.index!==undefined ? [shapes[region.index]] : [];
    ring=selected.length?selected.map(s=>paint(s,true,unit*3).replace(/stroke="[^"]+"/,'stroke="#fff"')).join(''):
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${stroke}/>`;
  }
  const marks=mode==='labels'?markers(labels,shapes,w,h,n(unit*15)):'';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" font-family="sans-serif" aria-label="${escapeHtml(scene.label)}">`+
    `<rect width="${w}" height="${h}" fill="#102734"/>${shapesHtml}${ring}${marks}</svg>`;
}

export function plate(scene, view, subject) {
  const {labels}=view;
  const [w,h]=scene.size;
  const width=1080, scale=Math.min(width/w,920/h), height=Math.round(scale*h);
  const chart=diagram(scene,view).replace('<svg ',`<svg x="${(width-w*scale)/2}" width="${w*scale}" height="${height}" `);
  const count=Math.ceil(labels.length/3);
  const legend=labels.map(({text,role},i)=>{
    const x=(i%3)*352+26, y=height+35+Math.floor(i/3)*41;
    return `<g transform="translate(${x} ${y})"><circle r="14" fill="#091a23" stroke="${palette[role][1]}" stroke-width="2"/>`+
      `<text y="6" text-anchor="middle" font-size="17" fill="white">${i+1}</text>`+
      `<text x="24" y="7" font-size="20" fill="#f5f3ed">${escapeHtml(text)}</text></g>`;
  }).join('');
  const total=height+count*41+30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" viewBox="0 0 ${width} ${total}" font-family="sans-serif">
<title>${escapeHtml(subject)}　${escapeHtml(scene.label)}（${scene.source}）</title>
<desc>${escapeHtml(labels.map(({text},i)=>(i+1)+' '+text).join('、'))}</desc>
<rect width="${width}" height="${total}" fill="#172934"/>
${chart}
${legend}
</svg>
`;
}
