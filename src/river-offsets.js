// Shift the already fitted banks, never the lens or the shared tile size.
// In these coordinates Y is the projected ordinate relative to the hub.
// Divide X by (1 + Y / distance) so the lines along the two side rivers
// become vertical. Even with a short lens, disjoint boxes here guarantee
// disjoint bodies. Include the foot and crown and one turned tile per row.
export function fitRiverOffsets(camera, rack, limits) {
  const { width:t, height:long, pitch, scale, convergence, distance, focal, lift,
    horizontal, vertical, wall, cy, overflow } = camera;
  const { width, height, pitchX, pad, rackTop, rackSide } = limits;
  const names = ['self','right','far','left'];
  const requests = rack.preferences.riverOffsets;
  const half = t*camera.thickness/2;
  const cos = Math.cos(pitch);
  const dz = half*cos/focal;
  const retreat = half/(cos*focal);
  const screenY = (y,z) => (scale*y-z*lift/2)/(1+convergence*y-z*dz);
  const worldY = y => (y*(1-dz)+lift/2)/(scale-convergence*y);
  const relativeX = x => x/(1-Math.sign(x)*retreat);
  const shifts = names.map(()=>[0,0]);
  const rows = [horizontal,vertical,horizontal,vertical];
  const rotate = (seat,x,y) => [[x,y],[y,-x],[-x,-y],[-y,x]][seat];
  const gap = Math.min(1,t*.04);
  const hubY = rack.hubH/2 + Math.max(4,rack.cameraGap ?? 0);
  const hubX = rack.hubW/2 + Math.max(7,rack.cameraGap ?? 0);
  const frameBottom = height-(wall ? 3 : rack.near);
  const clear = (a,b) => a.right+gap <= b.left || b.right+gap <= a.left ||
    a.bottom+gap <= b.top || b.bottom+gap <= a.top;

  function fits() {
    const earlier = [];
    for (const seat of [0,2,1,3]) {
      if (rack.sanma && seat===2) continue;
      const [dx,dy] = shifts[seat];
      let index = 0;
      const group = [];
      for (const row of rows[seat]) {
        const [a,b] = rotate(seat,row.x1-pad,row.y1-pad);
        const [c,d] = rotate(seat,row.x1+(row.count-1)*pitchX+long+pad,row.y2+pad);
        const left = -relativeX(-Math.min(a,c)-dx), right = relativeX(Math.max(a,c)+dx);
        const y1 = Math.min(b,d)+dy, y2 = Math.max(b,d)+dy;
        if (1+convergence*y2<=dz) return false;
        const top = Math.min(screenY(y1,1),screenY(y1,-1));
        const bottom = Math.max(screenY(y2,1),screenY(y2,-1));
        const edge = Math.max(-left,right);
        const skip = kind => index>=overflow?.discards && overflow.against.includes(kind);
        // Never let an extreme request jump across the hub or a neighbour.
        if (!index && (seat%2 ? top>=0 || bottom<=0 : left>=0 || right<=0)) return false;
        if (seat===0 && top<hubY-1e-6 || seat===2 && bottom>-hubY+1e-6 ||
            seat===1 && left*(1+top/distance)<hubX ||
            seat===3 && -right*(1+top/distance)<hubX) return false;
        if (cy+top<3 || cy+bottom>frameBottom+1e-6 || edge*(1+bottom/distance)>width/2-3) return false;
        if (!skip('rack') || rack.north) {
          if (cy+top<rackTop-1e-6) return false;
          for (const y of [top,bottom])
            if (edge*(1+y/distance)>rackSide(cy+y)) return false;
        }
        if (wall && !skip('wall') && (cy+top<wall.far+2 || cy+bottom>wall.near-2 ||
            edge*(1+top/distance)>width/2-wall.inside(cy+top)-2)) return false;
        const box = {left,right,top,bottom};
        if (earlier.some(other=>!clear(box,other))) return false;
        group.push(box);
        index+=row.count;
      }
      earlier.push(...group);
    }
    return true;
  }

  // Invert the face centre of slot one (without a turn or stagger). The
  // rest of the formation is rigid, with the same camera as the wall.
  const result = {};
  for (const seat of [0,2,1,3]) {
    const name = names[seat], offset = requests[name];
    if (!offset || rack.sanma && seat===2) continue;
    const row = rows[seat][0];
    const [x,y] = rotate(seat,row.x1+t/2,row.y1+long/2);
    const zoom = y=>1+convergence*y-dz;
    const u = x/zoom(y), v = screenY(y,1);
    const shift = shifts[seat];
    function move(axis, amount) {
      if (Math.abs(amount)<1e-9) return;
      shift[axis] = amount;
      if (fits()) return;
      // A side river may need the corner usually reserved for 19–21.
      // Try the same right-hand block one full row further out. Recheck
      // all 27 slots, even when only late wall contacts are permitted.
      const other = seat-1;
      if (seat%2 && axis===1 && horizontal.length===6 && !rack.sanma) {
        const stride = horizontal[1].y1-horizontal[0].y1;
        rows[other] = horizontal.map((r,i)=>i<3 ? r : {...r,y1:r.y1+stride,y2:r.y2+stride});
        if (fits()) return;
        rows[other] = horizontal;
      }
      let low = 0, high = 1;
      for (let i=0;i<14;i++) {
        const mid = (low+high)/2;
        shift[axis] = amount*mid;
        if (fits()) low=mid;
        else high=mid;
      }
      shift[axis] = amount*low;
    }
    move(1,offset[1] ? worldY(Math.max(-cy,Math.min(height-cy,v+offset[1])))-y : 0);
    move(0,(u+offset[0])*zoom(y+shift[1])-x);
    result[name] = Object.freeze([(x+shift[0])/zoom(y+shift[1])-u,screenY(y+shift[1],1)-v]);
  }
  camera.seatRows = rows;
  camera.riverShifts = shifts;
  camera.riverOffsets = Object.freeze(result);
  camera.riverPitch = pitchX/(1+convergence*(horizontal[0].y1+long/2+shifts[0][1])-dz);
}
