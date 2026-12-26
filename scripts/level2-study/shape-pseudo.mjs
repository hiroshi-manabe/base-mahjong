// The browser only sees independently baked blank shells and a face matrix.
// Faces use an affine approximation within each tile. Scene occlusion is the
// painter's algorithm, with lower wall courses drawn before upper ones.
import { tileProjection, floorProjection, rackHeight } from './solid-scene.mjs'

export function spritePlan(model,atlas) {
  if (atlas.tiles.length!==model.tiles.length) throw new Error('Incomplete shell atlas')
  const {unit,dimensions:{aspect,thickness}} = model
  return model.tiles.map((tile,i)=>{
    const at = tileProjection(model,tile)
    const standing = tile.pose==='standing'
    const size = standing ? .996 : .965
    const yaw = tile.angle*Math.PI/180
    const u = standing ? 0 : -.026*Math.sin(yaw)
    const v = standing ? 0 : -.026*Math.cos(yaw)/aspect
    const center = at(u,v,1)
    const x = at(u+size,v,1), x0 = at(u-size,v,1)
    const y = at(u,v+size,1), y0 = at(u,v-size,1)
    const matrix = [x[0]-x0[0],x[1]-x0[1],y[0]-y0[0],y[1]-y0[1],...center]
    const upper = tile.kind==='wall' && tile.z>unit*thickness
    const foot = []
    if (!upper) {
      const floor = floorProjection(model,tile)
      // The projected half-depth is the support perpendicular to the height.
      for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        const depth = standing ? rackHeight(90-tile.lean,model.dimensions,b<0) : aspect/2
        foot.push(floor(a/2,b*depth))
      }
    }
    // Within a course draw front rows last. A small lateral term lets the
    // inner tile occlude its outer neighbour without reversing adjacent rows.
    const depth = tile.y - .12*Math.abs(tile.x)
    return {cell:atlas.tiles[i],id:i,code:tile.code,foot,matrix,upper,depth}
  }).sort((a,b)=>Number(a.upper)-Number(b.upper) || a.depth-b.depth || a.id-b.id)
}

export async function paintSprites({plan,atlas,marks,width,height}) {
  async function load(src) {
    const im = new Image()
    im.src = src
    await im.decode()
    return im
  }
  const sheet = await load(atlas)
  const faces = new Map(await Promise.all(Object.entries(marks).map(async ([code,url])=>[code,await load(url)])))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const shadow = new Path2D()
  for (const {foot} of plan) {
    if (!foot.length) continue
    shadow.moveTo(...foot[0])
    for (const point of foot.slice(1)) shadow.lineTo(...point)
    shadow.closePath()
  }
  // All shadow passes precede all shells. No dark blur crosses a tile face.
  for (const [blur,dx,dy,opacity] of [[5,5,5,.48],[1.8,1.6,1.4,.7]]) {
    ctx.save()
    // Offset the source outside the canvas so only the blurred shadow lands
    // on the cloth. This also works without CanvasRenderingContext2D.filter.
    ctx.translate(-2*width,0)
    ctx.shadowOffsetX = 2*width+dx
    ctx.shadowOffsetY = dy
    ctx.shadowColor = 'rgba(0,0,0,'+opacity+')'
    ctx.shadowBlur = 2*blur
    ctx.fill(shadow)
    ctx.restore()
  }
  ctx.imageSmoothingQuality = 'high'
  for (const {cell:{x,y,w,h,sx,sy},matrix,code} of plan) {
    ctx.drawImage(sheet,sx,sy,w,h,x,y,w,h)
    if (code==='_' || code==='z5') continue
    ctx.save()
    ctx.transform(...matrix)
    ctx.filter = 'brightness(96%)'
    ctx.drawImage(faces.get(code),-.5,-.5,1,1)
    ctx.restore()
  }
  return canvas.toDataURL()
}
