// B2 lighting shared by the blank tile atlases and the optional table
// painter. Coordinates and distances are in short tile widths. The local
// v axis points towards the foot, drop starts at the face, and facing is
// the normal component towards the back. The other normal is in table space.
// Write sRGB directly into the caller's scratch buffer, leaving coverage,
// custom pigments, engraving and compositing to the renderer. Return the
// neutral part of an ivory highlight to retain it over custom face art.
const rad = Math.PI / 180;
const clamp = x => Math.min(1, Math.max(0, x));
const bell = (x, w) => Math.exp(-x * x / (w * w));
const mix = (a, b, t) => a + (b - a) * t;

export const bandFraction = .216 / .74114;

export function createResin({
  kind, A = 1.34, T = .72, pitch = 24, angle = 0, offset = 0,
  vx = 0, vy = Math.sin(pitch * rad), vz = Math.cos(pitch * rad),
  bandWidth = .003, left = true, right = true, gloss = 1, backGloss = gloss,
}) {
  const cap = T * (1 - bandFraction);
  const key = Math.sin(angle * rad);
  if (kind === 'hand') return hand(A, cap, offset, gloss, backGloss);
  if (kind === 'back') return upright(A, cap, pitch, key, left, right, gloss, backGloss);

  const down = kind === 'down';
  const co = Math.cos(angle * rad);
  const leading = .5 * (Math.abs(key) + A * Math.abs(co));
  const result = kind === 'win' || kind === 'indicator';
  const flat = result ? 225 - .047 * (offset + 1) ** 2 - 2 * clamp((pitch - 11) / 9)
    : kind === 'river' ? 224 - 4 * vx * vx : 222;
  const wall = 129 + 10 * clamp((pitch - 10) / 10) - 2 * clamp((offset / 6) ** 2);
  return (rgb, k, u, v, drop, nx, ny, nz, facing, joint = 0) => {
    const z = clamp(nz);
    const side = wall - 16 * nx * nx - 4 * nx - 7 * drop + 9 * bell(Math.abs(nx) - .42, .23);
    // Ambient light is reduced on the exposed side of a joint, never on
    // the horizontal face. The cast shadow belongs to the felt alone.
    const occlusion = joint * (1 - z) * (14 + (22 + 57 * ny * ny) * clamp(drop / .1));
    if (drop > cap - bandWidth) {
      const r = side - occlusion;
      const band = r + 9 + 24 * Math.min(nz, 0);
      const amount = clamp(.5 + (drop - cap) / (2 * bandWidth));
      rgb[k] = mix(r, band, amount);
      rgb[k + 1] = mix(r + 4.5, band * .71, amount);
      rgb[k + 2] = mix(r - 6, band * .388, amount);
      // Face-down kans and wall stacks expose the entire bamboo plane.
      // Keep a broad reflection on its leading shoulder at small sizes.
      if (down && facing > 0) {
        const t = .5 - v / A;
        const inset = leading - (u * key - v * co);
        const rim = bell(inset - .092, .064);
        const wash = bell(t - .715 - .08 * u, .215);
        const amount = clamp(facing * 1.45);
        const light = .84 + .05 * t;
        const shine = backGloss * (12 * wash + 15 * rim + 36 * bell(facing - .78, .135) * z);
        rgb[k] = mix(rgb[k], 204 * light + shine, amount);
        rgb[k + 1] = mix(rgb[k + 1], 138 * light + shine, amount);
        rgb[k + 2] = mix(rgb[k + 2], 57 * light + shine, amount);
      }
      return 0;
    }
    const twice = 2 * (nx * vx + ny * vy + nz * vz);
    const rx = nx * twice - vx, ry = ny * twice - vy, rz = nz * twice - vz;
    const box = bell(rx, .62) * bell(ry - .12, .2) * clamp(rz * 2);
    const strip = bell(rx, .89) * bell(ry - .944, .09) * clamp((rz - .03) * 5);
    const reflection = 14 * bell(rx + .45, .195) * bell(ry + .36, .23) * clamp(rz * 1.8);
    const shine = gloss * (16 * (box + strip) * clamp((1 - z) * 90) + reflection);
    const red = mix(side, flat, z ** .98) + shine + 50 * z * (1 - z) - occlusion;
    rgb[k] = red;
    rgb[k + 1] = red + 4 * (1 - z) + .5;
    rgb[k + 2] = red - 6 - 8 * z + shine * .13;
    return shine;
  };
}

function hand(A, cap, offset, gloss, backGloss) {
  return (rgb, k, u, v, drop, nx, ny, nz) => {
    const top = clamp(nz);
    const seam = bell(.5 - Math.abs(u), .026);
    const dark = 61 * seam * (1 - top) + 8 * bell(v - A / 2, .21) + 74 * clamp(-nz)
      + 8 * clamp((Math.abs(u) - .37) * 9) * top + 2.1 * top * offset * offset / 25;
    if (drop > cap) {
      const spec = backGloss * bell(top - .977, .038);
      const roll = 35 * (1 - top);
      rgb[k] = 244 - dark - roll;
      rgb[k + 1] = 195 + 4 * spec - dark - roll;
      rgb[k + 2] = 156 + 8 * spec - dark - roll;
      return 0;
    }
    const light = mix(210.7 - .142 * (offset + u - 2.45) ** 2, 244, clamp(top * 1.25)) - dark;
    const shine = gloss * (19 * bell(top - .335, .18) + 3 * bell(top - .76, .115) - 8 * bell(top - .935, .047));
    rgb[k] = light + shine;
    rgb[k + 1] = light + shine - top;
    rgb[k + 2] = light - 13 + 3 * top + 1.12 * shine;
    return Math.max(0, shine);
  };
}

function upright(A, cap, pitch, key, left, right, gloss, backGloss) {
  const side = Math.abs(key);
  const high = clamp((32 - pitch) / 20);
  const lampAngle = Math.sin(pitch * rad / 2) + .04;
  const dim = 16 * high * (1 - side) + 52 * side + 6 * key;
  return (rgb, k, u, v, drop, nx, ny, nz, facing) => {
    const top = clamp(nz);
    const edge = bell(Math.abs(u) - .5, .0425);
    const joint = u < 0 ? left : right;
    const lateral = Math.sqrt(Math.max(0, 1 - top * top - facing * facing));
    const end = clamp(lateral * 1.7);
    const rim = bell(top - .75, .14) * side * end;
    const seam = clamp((u * key + .5) * 8) * side * end;
    const spec = rim * (seam + .2);
    if (drop < cap) {
      const ambient = joint ? edge * clamp(1 - top * 1.85) * 44 : 0;
      const lift = mix(167 - 12 * high, 235 + high, clamp(top * 1.43));
      const ivory = lift - ambient + 7 * gloss * spec - end * (1 - side) * (1 - top) * 30;
      const r = ivory - 30 * clamp(-facing) ** 1.8;
      rgb[k] = r;
      rgb[k + 1] = r + 3 * (1 - top);
      rgb[k + 2] = r - 10 - 4 * top - ambient * .12;
      return 7 * gloss * spec;
    }

    // The soft wash follows the plane of the back. The narrower shoulder
    // highlight follows its normal, so the two foreshorten independently.
    const f = clamp(facing);
    const t = clamp(.5 + v / A);
    const sweep = bell(t - .05 * u - .18, .155);
    const wash = bell(t - .12 * u - .23, .28);
    const haze = backGloss * (.74 * sweep + .26 * wash) * (1 - .88 * edge);
    const sky = high * (1 - f);
    const glint = backGloss * bell(f - .79, .15) * (1 - .8 * edge) * clamp(top * 2.5);
    const lamp = backGloss * bell(f - lampAngle, .13) * (1 - side) * clamp(f * 8);
    const blend = 1 - clamp(top * 1.8);
    const shade = 30 * t + dim;
    const red = 181 - shade + haze * (16 + 8 * side);
    const green = 131 - .756 * shade + haze * (18 + 9 * side) + 3 * side + 3 * high;
    const blue = 79 - .635 * shade + haze * (24 + 9 * side) + 6 * side + 6 * high;
    const lit = 27 * Math.sqrt(f) - 9 * nx;
    const corner = end * (1 - top) * (1 - .7 * clamp((f - .6) * 3));
    const contact = joint ? 44 * clamp((.93 - f) * 2.3) : 0;
    const shine = backGloss * (1 - side) * 12 * bell(f - .61, .24);
    const r = mix(202 + 5 * sky + lit + 23 * lamp, red, blend) + 21 * glint + shine;
    const g = mix(145 + 9 * sky + .73 * lit + 36 * lamp, green, blend) + 34 * glint + shine;
    const b = mix(91 + 14 * sky + .6 * lit + 56 * lamp, blue, blend) + 51 * glint + shine;
    rgb[k] = mix(r, 137 + 65 * top - contact, corner) + 26 * backGloss * spec;
    rgb[k + 1] = mix(g, 97 + 48 * top - contact, corner) + 36 * backGloss * spec;
    rgb[k + 2] = mix(b, 51 + 40 * top - contact, corner) + 49 * backGloss * spec;
    return 0;
  };
}
