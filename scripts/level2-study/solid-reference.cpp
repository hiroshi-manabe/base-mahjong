// Offline reference. One camera and one tree of rounded solids for the entire
// table, including upright hands, exposed melds and both levels of the wall.
#define STUDY_LIBRARY
#include "../rack-study/trace.cpp"
#include <iostream>

double polish, sampleScale, sideMin, sideMax;

V linear(V rgb) { return {pow(rgb.x, 2.2), pow(rgb.y, 2.2), pow(rgb.z, 2.2)}; }

// The rack shaders use amber resin. Isolate its diffuse contribution from the
// neutral highlights in linear light, then substitute the selected finish.
// Temper the broad studio glint on dark resin to keep its hue visible.
V tint(V rgb, V finish, const Tile &tile, const Hit &hit, V eye) {
  const double back = backing(tile, hit.local);
  if (!back) return rgb;
  V light = linear(rgb);
  double amount = sat((light.x - light.z) / (bamboo.x - bamboo.z));
  V reflection = light - bamboo * amount;
  double gloss = clamp(finish.dot(white) / bamboo.dot(white), .15, 1.);
  V resin = finish * amount + reflection * gloss;
  if (polish > 0) {
    // A narrow overhead diffuser in the polished back. The reflected
    // direction varies across the table and rolls off at both end caps.
    const V n = hit.normal, reflected = n * (2*n.dot(eye)) - eye;
    const double facing = sat(-n.dot(tile.w));
    const double near = smooth(.73,.50,eye.y);
    const double narrow = exp(-sq(reflected.x/.126) -sq(reflected.y/.51)) *
        smooth(.72, .98, reflected.z) * smooth(.01,.17,n.y);
    // A second, lower strip catches the top of a standing back.
    const double high = exp(-sq(reflected.x/.126) - sq((n.z-.27)/.17)) *
        smooth(.76,.95,n.y) * smooth(.01,.15,n.z);
    // At a glancing angle the rounded ends pick up the strip even when
    // the central reflection has fallen away.
    const V p = tile.world(hit.local);
    const double xSpan = tile.h.x*abs(tile.u.x) + tile.h.y*abs(tile.v.x);
    const double ySpan = tile.h.x*abs(tile.u.y) + tile.h.y*abs(tile.v.y);
    const double inset = (ySpan-p.y)/tile.width;
    const double inward = (xSpan-copysign(1.,eye.x)*p.x)/tile.width;
    const double rim = exp(-sq((inset-.078)/.047))*smooth(.75,.96,n.z);
    const double pin = exp(-sq((inward-.097)/.049))*rim;
    const double strip = ((.202 + 1.12*near)*narrow + .39*high +
        .23*near*rim*exp(-sq(eye.x/.122)) +
        (.19+.69*near)*pin*(1-.66*abs(tile.u.x))) * smooth(.64,.92,facing);
    const double haze = min(1., sq(finish.dot(white)/.075));
    const V base = finish * amount * .81 + reflection * (.092 * gloss * haze);
    resin = lerp(resin,base + V{.955,.98,1}*strip,polish*smooth(.15,.68,facing));
  }
  return display(lerp(light, resin, back));
}

// Orthographic elevation from the left. Screen right is world +y. There is
// no perspective or lift in this view, so contact and stacking are visible.
Ray sideRay(Box bounds, double u, double v, int W, int H) {
  // Lock the diagnostic camera across angles. Auto-fit is still available
  // for independent scenes without a shared comparison frame.
  if (sideMin < sideMax) {
    bounds.lo.y = sideMin;
    bounds.hi.y = sideMax;
  }
  double zoom = min(.95 * W / (bounds.hi.y - bounds.lo.y), .8 * H / bounds.hi.z);
  double y = .5 * (bounds.lo.y + bounds.hi.y) + (u - W * .5) / zoom;
  return {{bounds.lo.x - 1, y, (.9 * H - v) / zoom}, rightV};
}

// Rotate around the local short axis. At +90 degrees the tile lies face up.
void tilt(Tile &tile, double degrees) {
  double a = degrees * pi / 180;
  const V v = tile.v, w = tile.w;
  tile.v = v * cos(a) + w * sin(a);
  tile.w = w * cos(a) - v * sin(a);
  // The underlying solid is a box swept by a disk in the face plane and
  // then by an ellipsoid. Sum their supports on each world axis for tight bounds.
  auto support = [&](int i,int sign) {
    double u = abs(tile.u[i]), v = abs(tile.v[i]), w = abs(tile.w[i]);
    const bool back = sign * tile.w[i] < 0;
    const double r = back ? tile.backRad : (v>u ? tile.endRad : tile.rad);
    const double d = back ? tile.backDepth : (v>u ? tile.endDepth : tile.depthRadius);
    const double disk = tile.plan + tile.rad - r;
    return u * (tile.core.x - tile.plan) + v * (tile.core.y - tile.plan) +
           w * (tile.h.z-d) + hypot(u,v) * disk + hypot(hypot(u,v)*r,w*d);
  };
  tile.bounds = {tile.center - V{support(0,-1),support(1,-1),support(2,-1)},
                 tile.center + V{support(0,1),support(1,1),support(2,1)}};
}

// Sample the original camera pixel even when its destination is an atlas.
// This keeps the subpixel grid and lighting samples fixed across both paths.
void paint(const Scene &scene, const Camera &camera, V finish, int W, int H, int aa, int x, int y,
           bool side, bool shadows, byte_t *out) {
  RNG rng{uint32_t((y * W + x + 4) * 2654435761U)};
  V color;
  double alpha = 0;
  for (int j = 0; j < aa; j++) for (int i = 0; i < aa; i++) {
    const double u = x + (i + .5) / aa, v = y + (j + .5) / aa;
    const Ray ray = side ? sideRay(scene.tree[0].box, u, v, W, H) : camera.beam(u/sampleScale, v/sampleScale);
    Hit hit{ray.d.z < 0 ? -ray.o.z / ray.d.z + .0001 : 1e9};
    if (scene.trace(ray, hit)) {
      const auto &tile = scene.tiles[hit.id];
      color += tint(radiance(scene, ray, hit, rng), finish, tile, hit, -ray.d);
      alpha++;
    } else if (shadows && ray.d.z < 0) {
      const V p = ray.o + ray.d * hit.t;
      const auto light = evaluate(scene, p, up, -1, scene.tiles.front().width, rng);
      // Black, partially transparent contact shadow multiplies the
      // destination felt without replacing any of its texture.
      alpha += 1 - sqrt((1 - .82 * light.shadow) * (1 - .95 * light.occlusion));
    }
  }
  if (alpha > 0) {
    for (int k = 0; k < 3; k++) out[k] = channel(color[k] / alpha);
    out[3] = channel(alpha / (aa * aa));
  }
}

struct Cell {
  int x, y, w, h, sx = 0, sy = 0;
};

// Project each tile's enclosing cuboid. Keep one transparent pixel of
// padding for interpolation and retain the integer screen origin.
Cell project(const Tile &tile, const Camera &camera) {
  Box box;
  for (int i : {-1,1}) for (int j : {-1,1}) for (int k : {-1,1}) {
    V p = tile.center + tile.world({i * tile.h.x, j * tile.h.y, k * tile.h.z});
    double depth = camera.f - camera.c * p.y - camera.s * p.z;
    if (depth <= 0) throw runtime_error("Tile crosses camera plane");
    double scale = camera.f / depth;
    const V point{camera.u0 + p.x * scale, camera.v0 + (camera.s * p.y - camera.c * p.z) * scale, 0};
    box.add({point, point});
  }
  if (max3(maxv(box.lo.absval(), box.hi.absval())) > 32768)
    throw runtime_error("Atlas cell outside camera range");
  int x = int(floor(box.lo.x)) - 1, y = int(floor(box.lo.y)) - 1;
  return {x, y, int(ceil(box.hi.x)) + 1 - x, int(ceil(box.hi.y)) + 1 - y};
}

void atlas(const vector<Tile> &tiles, const Camera &camera, V finish, int W, int H, int aa) {
  vector<Cell> cells;
  vector<int> order;
  double area = 0;
  int width = 0;
  for (const auto &tile : tiles) {
    Cell cell = project(tile, camera);
    order.push_back(int(cells.size()));
    cells.push_back(cell);
    area += double(cell.w) * cell.h;
    width = max(width, cell.w);
  }
  // Pack shelves by height. The browser needs metadata in source order,
  // which is also why we do this before the scene tree reorders the tiles.
  stable_sort(order.begin(), order.end(), [&](int i,int j) { return cells[i].h > cells[j].h; });
  width = max(width, int(ceil(sqrt(area))));
  int x = 0, y = 0, height = 0;
  for (int i : order) {
    auto &c = cells[i];
    if (x + c.w > width) {
      x = 0;
      y = height;
    }
    c.sx = x;
    c.sy = y;
    x += c.w;
    height = max(height, y + c.h);
  }
  if (width > 8192 || height > 8192) throw runtime_error("Atlas too large");
  vector<byte_t> rgba(width * height * 4);
  parallel(int(tiles.size()), [&](int i) {
    Scene one;
    one.floorZ = 0;
    one.tiles.push_back(tiles[i]);
    one.tiles.front().mark = -1;
    one.build(0, 1);
    const auto &c = cells[i];
    for (int v = 0; v < c.h; v++) for (int u = 0; u < c.w; u++) {
      auto *out = &rgba[4 * ((c.sy + v) * width + c.sx + u)];
      paint(one, camera, finish, W, H, aa, c.x + u, c.y + v, false, false, out);
    }
  });
  bytesOut("render.rgba", rgba);
  cout << width << ' ' << height << '\n';
  for (const auto &c : cells)
    cout << c.x << ' ' << c.y << ' ' << c.sx << ' ' << c.sy << ' ' << c.w << ' ' << c.h << '\n';
}

int main(int argc, char **argv) {
  const bool side = argc > 1 && string(argv[1]) == "side";
  Camera camera;
  V finish;
  int W, H, n, nm, aa;
  bool insetSections;
  double unit, pitch, backRoll, backDrop, endRoll, endDrop;
  cin >> W >> H >> aa >> nLight >> aspect >> thickness >> fillet >> corner >> drop
      >> backRoll >> backDrop >> endRoll >> endDrop >> insetSections >> polish
      >> camera.u0 >> camera.v0 >> camera.f >> pitch >> unit >> sampleScale >> sideMin >> sideMax
      >> finish.x >> finish.y >> finish.z >> nm >> n;
  // The fixed-size 400-node tree in the rack renderer needs 383 nodes
  // for 320 tiles. Allow large synthetic tables as well as legal deals.
  if (!cin || W < 1 || W > 8192 || H < 1 || H > 8192 || aa < 1 || nLight < 1 ||
      unit <= 0 || sampleScale <= 0 || camera.f <= 0 || pitch < 0 || pitch >= 90 ||
      nm < 0 || nm > 37 || n < 1 || n > 320)
    throw runtime_error("Invalid table or camera");
  camera.s = cos(pitch * pi / 180);
  camera.c = sin(pitch * pi / 180);
  finish = linear(finish / 255);
  marks.resize(nm * 240 * 320 * 4);
  if (nm) bytesIn("marks.raw", marks);
  Scene scene;
  scene.floorZ = 0;
  for (int i = 0; i < n; i++) {
    double x, y, z, angle, lean;
    int mark, pose;
    cin >> x >> y >> z >> angle >> pose >> mark >> lean;
    if (!cin || mark < -1 || mark >= nm || pose < 0 || pose > 2)
      throw runtime_error("Invalid tile");
    const bool standing = pose == 1;
    const double base = z - .5 * unit * (standing ? aspect : thickness);
    Tile tile = makeTile(mark, standing, x, y, unit, angle, base);
    tile.backRad = backRoll * unit;
    tile.backDepth = backDrop * unit;
    tile.endRad = endRoll * unit;
    tile.endDepth = endDrop * unit;
    tile.insetSections = insetSections;
    if (standing && lean != 0) tilt(tile, lean);
    if (pose == 2) {
      tile.v = -tile.v;
      tile.w = -tile.w;
    }
    scene.tiles.push_back(tile);
  }
  if (argc > 1 && string(argv[1]) == "atlas") {
    atlas(scene.tiles, camera, finish, W, H, aa);
    return 0;
  }
  scene.build(0, n);
  vector<byte_t> rgba(W * H * 4);
  parallel(H, [&](int y) {
    for (int x = 0; x < W; x++)
      paint(scene, camera, finish, W, H, aa, x, y, side, true, &rgba[4 * (y * W + x)]);
  });
  bytesOut("render.rgba", rgba);
}
