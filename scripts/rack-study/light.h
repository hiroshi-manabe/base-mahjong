int nLight = 8;
const V key = V{-.41, -.28, 1}.unit();
double frac(double a) { return a - floor(a); }
struct Lighting {
  double occlusion, shadow;
  V reflected;
};
Lighting evaluate(const Scene &S, V p, V n, int id, double w, RNG &rng) {
  double shadow = 0, ao = 0;
  V tint;
  const V b1 = (abs(n.z) > .85 ? rightV : up).cross(n).unit(), b2 = n.cross(b1);
  V origin = p + n * .001;
  const double jitter = rng.rand01(), shift = rng.rand01();
  for (int i = 0; i < nLight; i++) {
    double xi = (i + jitter) / nLight, ang = 2 * pi * frac(i * .61803398875 + shift);
    double x = sqrt(xi) * cos(ang), y = sqrt(xi) * sin(ang);
    V dr = key + V{x * .50, y * .37, 0};
    Hit h{w * 4};
    if (S.trace<true>({origin, dr}, h, id))
      shadow += 1.;
    V hemi = b1 * x + b2 * y + n * sqrt(1 - xi);
    Hit a{1.55 * w};
    if (hemi.z < -.0001)
      a.t = min(a.t, (S.floorZ - origin.z) / hemi.z);
    if (S.trace({origin, hemi}, a, id)) {
      double factor = 1. / (1 + sq(a.t / (w * .71)));
      ao += factor;
      tint += lerp(ivory, bamboo, backing(S.tiles[a.id], a.local)) * factor;
    } else if (hemi.z < 0. && a.t < w * 1.55) {
      double factor = .92 / (1 + sq(a.t / (w * .76)));
      ao += factor;
      tint += V{.021, .171, .146} * factor;
    }
  }
  return {ao / nLight, shadow / nLight, tint / nLight};
}
// Keep the text coverage in display space. Average separately sampled
// subpixels in the same space used by the game's engraved SVGs.
V display(V light) {
  return {pow(sat(light.x), 1 / 2.2), pow(sat(light.y), 1 / 2.2), pow(sat(light.z), 1 / 2.2)};
}
V radiance(const Scene &S, const Ray &r, const Hit &hit, RNG &rng) {
  const V p = r.o + r.d * hit.t, n = hit.normal;
  const Tile &t = S.tiles[hit.id];
  const V diffuse = material(t, hit);
  const Paint mark = texel(t, hit.local);
  const Lighting l = evaluate(S, p, n, hit.id, t.width, rng);
  const V vi = -r.d;
  const double back = backing(t, hit.local), z = max(n.z, 0.);
  const double rise = sat((p.z - S.floorZ) / t.width / (t.raised ? aspect : 2 * t.h.z / t.width));
  const double elevation = smooth(0., .16, rise);
  const V uv = hit.local * t.h.inv();
  const double front = max(n.y, 0.);
  double cosi = sat(vi.dot(n));
  const V refl = n * (2 * cosi) - vi;
  // The lighting rig has a broad upper diffuser and two strip lights.
  // Main diffuser is a cool neutral white, with a warm indirect component.
  const double roll = pow(z, 1.85);
  const double flat =
      1.008 + .012 * exp(-sq(p.x / 500.) - sq(p.y / 490.)) - .007 * sq(uv.x) - .003 * sq(uv.y);
  const double ambient = .253 + .042 * front - .003 * abs(n.x);
  const double diffuseSky = .575 * roll * (1 - l.shadow * .76);
  double brightness = ambient + diffuseSky;
  brightness += .022 * max(0., -n.x) * z;
  brightness *= 1. - .108 * l.occlusion;
  brightness *= .930 + .070 * elevation;
  if (t.raised) {
    // An upright face in the player's hand takes diffuse fill from the front.
    brightness += .403 * front * (1 - roll) + .172 * roll;
  }
  const double backingLight = (t.raised ? .594 + .335 * rise : .695 + .076 * rise) + .09 * z;
  brightness = brightness * (1. - back) + backingLight * back;
  // Along the vertical roundover, the meeting line is visible even with
  // equal-intensity falloff on both sides. Keep the tint of the bounced light.
  const double wallRounding = pow(abs(uv.x * uv.y), 8.);
  brightness *= 1. - (t.raised ? .29 : 0.) * exp(-sq((1. - abs(uv.x)) / .092)) * (1. - .4 * z);
  if (!t.raised)
    brightness *= 1. - .13 * wallRounding * (1. - z);
  brightness *= 1. + .013 * front * (1. - z);
  brightness *= 1. - .112 * (1. - elevation) * back;
  V body = diffuse * brightness * flat * lerp(V{.991, 1.025, .978}, white, back);
  body += l.reflected * (.015 + .014 * (1 - roll));
  // Taper the highlight at both ends around the projected corner.
  // The reflected direction slides as the viewpoint crosses the table.
  // Polished surface rolls in before the moulded fillet. Change the
  // highlight normal, leaving the intersections and depth buffer untouched.
  const bool alongX = abs(t.u.y) > .8;
  const V heightDir = alongX ? t.u : (t.raised ? t.w : t.v);
  const double sy = alongX ? hit.local.x : (t.raised ? hit.local.z : hit.local.y);
  const double extent = alongX ? t.h.x : (t.raised ? t.h.z : t.h.y);
  const double gap = (extent - abs(sy)) / t.width;
  const double signedRound = copysign(1., sy * heightDir.y);
  const double shoulder = hit.local.z < 0 ? t.backRad : (alongX ? t.rad : t.endRad);
  const double ny =
      signedRound * (.695 * abs(n.y) + .086 * exp(-sq((gap * t.width * .083 / shoulder - .079) / .031)));
  const V micro = V{n.x, ny, z}.unit();
  const V reflection = micro * (2 * micro.dot(vi)) - vi;
  double strip = exp(-sq((reflection.y - .082) / .444) - sq(reflection.x / .97)) *
                 smooth(.4, .84, reflection.z) * smooth(.004, .185, ny) * smooth(.48, .86, z);
  double rear = exp(-sq((ny + .315) / .23) - sq(n.x / .32)) * smooth(.62, .84, z) * smooth(.0, .24, -ny);
  double edge = exp(-sq((abs(n.x) - .53) / .24) - sq(n.y / .34)) * smooth(.56, .84, z);
  double fresnel = .034 + .32 * pow(1 - cosi, 5.);
  V env = lerp(V{.028, .069, .062}, V{.49, .52, .52}, smooth(.0, .65, refl.z));
  Hit other{t.width * 2.5};
  if (S.trace(Ray{p + n * .001, refl}, other, hit.id)) {
    auto &obj = S.tiles[other.id];
    env = lerp(env, lerp(ivory, bamboo, backing(obj, other.local)) * .33,
               1. - smooth(.12, 1.55, other.t / t.width));
  }
  body = lerp(body, env, fresnel * .64);
  const double spec = (.331 * strip + .168 * rear + .066 * edge) * (1 - l.occlusion * .45);
  body += V{1, 1, .989} * spec * (1. - .58 * back);
  // The back is polished resin. Keep the broad reflection on the plane
  // and let a narrow strip travel around the shoulder as the tile tips.
  const double facing = sat(-n.dot(t.w));
  if (back && facing > 0) {
    const double band = exp(-sq((uv.y + .54 - .12 * uv.x) / .54));
    const double rolloff = exp(-sq((1. - abs(uv.x)) / .09));
    body = body * (1. - back * facing * (.06 * uv.y + .12 * rolloff));
    const double glint = exp(-sq((facing - .915) / .068)) *
        smooth(.05, .7, refl.z) * smooth(1., .72, abs(uv.x));
    const double sweep = exp(-sq((uv.y + .64 - .05 * uv.x) / .26)) * pow(facing, 4.);
    const double side = exp(-sq((uv.x + .91) / .052) - sq((uv.y + .53) / .55)) * pow(facing, 3.);
    body = body * (1. - .096 * facing * back) +
        white * (back * (.65 * glint + .047 * sweep + .068 * side));
    body += V{1., .925, .79} * (back * facing *
        (.031 * band + .12 * exp(-sq((facing - .89) / .09)) * smooth(.05, .7, refl.z)));
  }
  return display(body) * (1. - mark.alpha) + mark.ink * .960;
}
