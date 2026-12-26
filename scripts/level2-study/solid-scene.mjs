// One pinhole camera. Only the position and orientation of each tile vary.
// World y grows toward the player, z=0 is the cloth. No screen-space scaling.
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dimensions, radians, project, union } from '../rack-study/plan.mjs'
import { footprint } from '../../src/games/wall-projection.js'
import { wallOrder, wallStacks } from '../../src/games/wall.js'
import { riverPieces } from '../../src/desktop-layout.js'
import { scenes, makeScene, meldScene } from './scene-data.mjs'

const {aspect:H, thickness:T} = dimensions
const radius = (17+H)/2
// Least squares fit to the two seven-stack wall envelopes alone. Adjust
// rack positions separately, without fitting a tile size for any hand.
const unit = 35.88, origin = -.874
const camera = {cx:512, cy:357, pitch:38.69, f:1663}
const rackDistance = [11.05,11.30,11.42,11.30]
const rows = (x1, start) => Array.from({length:3},(_,i) => {
  const y1 = start + i*1.44
  return {count:6,x1,y1,y2:y1+H}
})
const grid = {width:1,height:H,horizontal:rows(-3.16,2.65),vertical:rows(-2.48,3.41)}

// Radii are fractions of the short edge. "corner" is the radius in plan,
// "roll" the inset on the face and "drop" the distance down the side.
export function tileDimensions({corner=dimensions.corner, roll=dimensions.roll, drop=roll,
  backRoll=roll, backDrop=drop, endRoll=roll, endDrop=drop}={}) {
  const directional = endRoll!==roll || endDrop!==drop
  if (![corner,roll,drop,backRoll,backDrop,endRoll,endDrop].every(n=>Number.isFinite(n) && n>0) ||
      Math.max(roll,backRoll,endRoll)>corner || corner>=.5 || Math.max(drop,backDrop,endDrop)>=T/2 ||
      (directional && Math.max(roll,endRoll)>=corner))
    throw new RangeError('Invalid tile radii')
  const same = backRoll===roll && backDrop===drop
  return {...dimensions,corner,roll,drop,...(same?{}:{backRoll,backDrop}),...(directional?{endRoll,endDrop}:{})}
}

// Height of the supporting plane on the rounded lower edge. For unequal
// radii use the support of the ellipse along the vertical, even mid-tilt.
export function rackHeight(degrees, shape, back=true) {
  const roll = (back ? shape.backRoll : shape.endRoll) ?? shape.roll
  const drop = (back ? shape.backDrop : shape.endDrop) ?? shape.drop
  if (degrees===0) return H/2
  if (degrees===90) return T/2
  const c = Math.cos(radians(degrees)), s = Math.sin(radians(degrees))
  return (H/2-roll)*c + (T/2-drop)*s + Math.hypot(roll*c,drop*s)
}

// Project points in the table plane, measured in tile widths from the centre
// of a tile. Used for contact shadows with the same pinhole camera.
export function floorProjection({camera,unit},t) {
  const p = {...camera,c:Math.sin(radians(camera.pitch)),s:Math.cos(radians(camera.pitch))}
  const a = radians(t.angle)
  return (u,v)=>project(p,t.x+unit*(u*Math.cos(a)-v*Math.sin(a)),
    t.y+unit*(u*Math.sin(a)+v*Math.cos(a)),0)
}

export function solidScene({players,hand,remaining,dora}, options={}) {
  // Accept the original numeric shorthand used in the two-pose study.
  const {playerHandTilt=0,tileShape,polish=0,finish='#123348',touching=false} =
    typeof options==='number' ? {playerHandTilt:options} : options
  if (!Number.isFinite(playerHandTilt) || playerHandTilt<0 || playerHandTilt>90)
    throw new RangeError('playerHandTilt must be between 0 and 90 degrees')
  if (!Number.isFinite(polish) || polish<0 || polish>1) throw new RangeError('Invalid polish')
  const rackGap = touching ? 0 : .008
  const shape = tileDimensions(tileShape)
  const tiles = []
  function put(kind, seat, pose, code, x, y, angle, layer=0) {
    const lean = pose==='standing' && seat===0 ? playerHandTilt : 0
    const z = pose==='standing' ? rackHeight(lean,shape) : (layer+.5)*T
    tiles.push({kind,seat,pose,code,x:x*unit,y:(y+origin)*unit,z:z*unit,angle,lean})
  }
  const order = wallOrder({start:10,direction:'counterclockwise'})
  wallStacks(remaining,dora).forEach(({count,indicator},i) => {
    const n = order[i], seat = Math.floor(n/17)
    const [l,t,r,b] = footprint(seat,seat===1 || seat===2 ? 16-n%17 : n%17)
    for (let layer=0; layer<count; layer++) {
      const face = layer && indicator
      put('wall',seat,face?'up':'down',face || '_',(l+r)/2-radius,(t+b)/2-radius,-90*seat,layer)
    }
  })
  for (const {id:seat,concealedCount,discards,melds} of players) {
    const yaw = -90*seat, c = Math.cos(radians(yaw)), s = Math.sin(radians(yaw))
    const rack = (kind,pose,code,u,v,angle=0) =>
      put(kind,seat,pose,code,c*u-s*v,s*u+c*v,yaw+angle)
    for (let i=0; i<concealedCount; i++) {
      rack('rack','standing',seat ? '_' : hand[i],(i-6)*(1+rackGap) + (i===13 ? .25 : 0),rackDistance[seat])
    }
    let edge = 8.24
    for (const group of melds) {
      for (let j=group.tiles.length-1; j>=0; j--) {
        const called = j===group.calledIndex
        const span = called ? H : 1
        rack('meld','up',group.tiles[j],edge-span/2,rackDistance[seat]+(called?(H-1)/2:0),called?-90:0)
        edge -= span+rackGap
      }
      edge -= .14
    }
    if (discards.length>18) throw Error('Only the first three rows are calibrated for the solid study')
    const pieces = riverPieces(grid,seat,discards.findIndex(d=>d.riichi))
    const bank = seat%2 ? grid.vertical : grid.horizontal
    let along
    discards.forEach(({tile},i) => {
      const {center:[x,y],angle,sideways} = pieces[i]
      if (touching) {
        const row = bank[Math.floor(i/6)]
        if (i%6===0) along = row.x1
        const width = sideways ? H : 1
        rack('river','up',tile,along+width/2,row.y2-(sideways?1:H)/2,sideways?-90:0)
        along += width
        return
      }
      put('river',seat,'up',tile,x,y,yaw+angle-(sideways ? 90 : 0))
    })
  }
  return {width:1024,height:768,camera,unit,finish,polish,dimensions:shape,tiles}
}

// Coordinates in the local axes of a printed tile. Keep the same basis for
// measurement and for positioning the artwork on the browser's blank shells.
export function tileProjection({camera,unit},t) {
  const p = {...camera,c:Math.sin(radians(camera.pitch)),s:Math.cos(radians(camera.pitch))}
  const a = radians(t.angle)
  const tilt = t.pose==='standing' ? radians(90-t.lean) : t.pose==='down' ? Math.PI : 0
  return (u,v,w) => {
    const along = u*unit/2, across = (v*H*Math.cos(tilt)+w*T*Math.sin(tilt))*unit/2
    const dz = (w*T*Math.cos(tilt)-v*H*Math.sin(tilt))*unit/2
    return project(p,t.x+Math.cos(a)*along-Math.sin(a)*across,
      t.y+Math.sin(a)*along+Math.cos(a)*across,t.z+dz)
  }
}

export function measure(scene) {
  const round = x => Math.round(x*10)/10
  const groups = {}
  let frontFace, crown
  for (const t of scene.tiles) {
    const corner = tileProjection(scene,t)
    const points = []
    for (const u of [-1,1]) for (const v of [-1,1]) for (const w of [-1,1]) {
      const [x,y] = corner(u,v,w)
      points.push([x,y,x,y])
    }
    if (t.kind==='rack' && t.seat===0) {
      frontFace = round(corner(0,1,1)[1]-corner(0,-1,1)[1])
      crown = round(corner(0,-1,1)[1]-corner(0,-1,-1)[1])
    }
    const key = t.kind+t.seat
    groups[key] ??= []
    groups[key].push(union(points))
  }
  const box = rects => {
    const [x,y,r,b] = union(rects)
    return [x,y,r-x,b-y].map(round)
  }
  const result = Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,box(v)]))
  return {...result, frontFace, crown, firstDiscard:box([groups.river0[0]])}
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const out = process.argv[2] || 'test-results/solid'
  mkdirSync(out,{recursive:true})
  for (const fixture of [...scenes,meldScene]) for (const lean of (fixture===meldScene ? [38] : [0,38])) {
    const name = fixture.name+(lean && fixture!==meldScene ? '-lean' : '')
    const model = solidScene(makeScene(fixture).state,lean)
    const stats = measure(model)
    for (const [suffix,data] of [['',model],['-stats',stats]])
      writeFileSync(join(out,name+suffix+'.json'),JSON.stringify(data,null,2)+'\n')
    console.log(name,stats.rack0,stats.frontFace,stats.crown)
  }
}
