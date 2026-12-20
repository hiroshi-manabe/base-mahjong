// Optical reference for Base Mahjong. Global coordinates point right, toward
// the player and up. Camera rays, area lighting, indirect occlusion, glossy
// reflection and felt shadows intersect the same filleted solids.
#include <cstdio>
#include <cstdlib>
#include <stdexcept>
#include <string>
#include <vector>
#include <cstdint>
#include <fstream>
#include <cmath>
#include <algorithm>
#include <atomic>
#include <thread>
#include <chrono>
using namespace std;
using byte_t = unsigned char;
constexpr double pi = 3.14159265358979323846;
double sat(double x) { return min(1., max(0., x)); }
double smooth(double a, double b, double x) {
  x = sat((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}
inline double sq(double x) { return x * x; }
struct V {
  double x = 0, y = 0, z = 0;
  double operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
  V operator+(V a) const { return {x + a.x, y + a.y, z + a.z}; }
  V operator-(V a) const { return {x - a.x, y - a.y, z - a.z}; }
  V operator-() const { return {-x, -y, -z}; }
  V operator*(V a) const { return {x * a.x, y * a.y, z * a.z}; }
  V operator*(double v) const { return {x * v, y * v, z * v}; }
  V operator/(double v) const { return *this * (1 / v); }
  void operator+=(V a) { *this = *this + a; }
  double dot(V a) const { return x * a.x + y * a.y + z * a.z; }
  V cross(V a) const { return {y * a.z - z * a.y, z * a.x - x * a.z, x * a.y - y * a.x}; }
  double len() const { return sqrt(dot(*this)); }
  V unit() const { return *this / len(); }
  V inv() const { return {1 / (x + 1e-22), 1 / (y + 1e-22), 1 / (z + 1e-22)}; }
  V absval() const { return {abs(x), abs(y), abs(z)}; }
  V clamp(V m) const {
    return {std::clamp(x, -m.x, m.x), std::clamp(y, -m.y, m.y), std::clamp(z, -m.z, m.z)};
  }
};
const V white{1, 1, 1}, up{0, 0, 1}, rightV{1, 0, 0};
V lerp(V a, V b, double t) { return a * (1 - t) + b * t; }
V minv(V a, V b) { return {min(a.x, b.x), min(a.y, b.y), min(a.z, b.z)}; }
V maxv(V a, V b) { return {max(a.x, b.x), max(a.y, b.y), max(a.z, b.z)}; }
double min3(V a) { return min(min(a.x, a.y), a.z); }
double max3(V a) { return max(max(a.x, a.y), a.z); }
struct Ray {
  V o, d, inv;
  Ray(V a, V b) : o(a), d(b), inv(b.inv()) {};
};
struct Box {
  V lo = white * 1e8, hi = white * (-1e8);
  void add(Box b) {
    lo = minv(lo, b.lo);
    hi = maxv(hi, b.hi);
  }
  bool range(const Ray &r, double end, double &a, double &b) const {
    V i = (lo - r.o) * r.inv, j = (hi - r.o) * r.inv;
    a = max(0., max3(minv(i, j)));
    b = min(end, min3(maxv(i, j)));
    return b >= a;
  }
};
struct Hit {
  double t;
  int id = -1;
  V local{}, normal{};
};
struct Tile {
  V center, u, v, w, h, core;
  double rad, width, plan;
  int mark, raised;
  Box bounds;
  V local(V a) const { return {a.dot(u), a.dot(v), a.dot(w)}; }
  V world(V a) const { return u * a.x + v * a.y + w * a.z; }
  bool hit(const Ray &r, Hit &out, int id) const {
    Ray lr(local(r.o - center), local(r.d));
    double t, limit;
    if (!Box{-h, h}.range(lr, out.t, t, limit))
      return false;
    // A rounded box is the Minkowski sum of the core and a sphere.
    // Advance to a tangent plane until we find the first front surface.
    for (int i = 0; i < 15; i++) {
      V p = lr.o + lr.d * t, a = p - p.clamp(core);
      // Plan outline radius and shoulder roll may differ. Round the footprint
      // in two dimensions before applying the final spherical sweep.
      if (plan > 0) {
        V b = p - p.clamp(core - V{plan, plan, 0});
        double l = sqrt(b.x * b.x + b.y * b.y);
        double ease = (l > plan) ? 1. - plan / l : 0.;
        a = {b.x * ease, b.y * ease, a.z};
      }
      double ds = a.dot(a);
      if (ds <= rad * rad + 1.e-6) {
        out = {t, id, p, world(a) / sqrt(max(1e-12, ds))};
        return true;
      }
      double div = -a.dot(lr.d);
      if (div < 1.e-10)
        return false;
      t += (ds - rad * sqrt(ds)) / div;
      if (t > limit)
        return false;
    }
    return false;
  }
};
struct Node {
  Box box;
  int a = 0, b = 0, l = -1, r = -1;
};
struct Scene {
  vector<Tile> tiles;
  Node tree[400];
  int used = 0;
  double floorZ;
  int build(int a, int b) {
    int id = used++;
    Node &n = tree[id];
    n.a = a;
    n.b = b;
    for (int i = a; i < b; i++)
      n.box.add(tiles[i].bounds);
    if (b - a <= 2)
      return id;
    V span = n.box.hi - n.box.lo;
    int k = span.x > span.y ? 0 : 1;
    int m = (a + b) / 2;
    nth_element(tiles.begin() + a, tiles.begin() + m, tiles.begin() + b,
                [=](const Tile &A, const Tile &B) { return A.center[k] < B.center[k]; });
    n.l = build(a, m);
    n.r = build(m, b);
    return id;
  }
  template <bool any = false> bool trace(const Ray &r, Hit &h, int ignore = -1) const {
    int stack[32], top = 1;
    stack[0] = 0;
    while (top) {
      const Node &n = tree[stack[--top]];
      double t0, t1;
      if (!n.box.range(r, h.t, t0, t1))
        continue;
      if (n.l != -1) {
        stack[top++] = n.l;
        stack[top++] = n.r;
      } else
        for (int i = n.a; i < n.b; i++)
          if (i != ignore && tiles[i].hit(r, h, i) && any)
            return true;
    }
    return h.id != -1;
  }
};

// Central perspective for the reference. Sprite baking uses an orthographic
// camera for each quantized direction, independent of the scene contents.
struct Camera {
  double f, s, c, u0, v0;
  Ray beam(double u, double v) const {
    V dir{0, -c, -s}, dn{0, s, -c};
    return Ray({0, c * f, s * f}, (dir + (rightV * (u - u0) + dn * (v - v0)) / f).unit());
  }
};
vector<byte_t> marks;
double aspect, thickness, fillet, corner;
Tile makeTile(int mark, bool standing, double x, double y, double width, double degrees, double floorZ) {
  double a = degrees * pi / 180;
  Tile z{};
  z.mark = mark;
  z.raised = standing;
  z.width = width;
  z.u = {cos(a), sin(a), 0};
  V down = {-sin(a), cos(a), 0};
  z.v = standing ? -up : down;
  z.w = standing ? down : up;
  z.h = V{1, aspect, thickness} * (.5 * width);
  z.rad = fillet * width;
  z.plan = max(0., corner * width - z.rad);
  z.core = z.h - white * z.rad;
  z.center = {x, y, floorZ + (standing ? z.h.y : z.h.z)};
  V radius = z.u.absval() * z.h.x + z.v.absval() * z.h.y + z.w.absval() * z.h.z;
  z.bounds = {z.center - radius, z.center + radius};
  return z;
}
struct RNG {
  uint32_t n;
  double rand01() {
    n ^= n << 13;
    n ^= n >> 17;
    n ^= n << 5;
    return n * (1. / 4294967296.);
  }
};
struct Paint {
  V ink;
  double alpha;
};
Paint texel(const Tile &t, V p) {
  if (t.mark < 0 || p.z < t.h.z - t.rad || abs(p.x) > t.h.x * .98 || abs(p.y) > t.h.y * .98)
    return {};
  // Small inset from the shoulders. Preserve the shape of each engraving
  // even on the side seats. Only the supporting solid picks up highlights.
  // Inset the enamel from the glint at the bottom of a laid face.
  if (!t.raised) {
    p.x += .013 * t.width * t.u.y;
    p.y += .013 * t.width * t.v.y;
  }
  double aWidth = t.raised ? .996 : .965;
  double xx = (p.x / t.h.x * .5 / aWidth + .5) * 240 - .5, yy = (p.y / t.h.y * .5 / aWidth + .5) * 320 - .5;
  if (xx < 0 || yy < 0 || xx >= 239 || yy >= 319)
    return {};
  int x = int(xx), y = int(yy);
  double a = xx - x, b = yy - y;
  V c;
  double alpha = 0;
  for (int j = 0; j < 2; j++)
    for (int i = 0; i < 2; i++) {
      const auto *d = &marks[((t.mark * 320 + y + j) * 240 + x + i) * 4];
      double k = ((i ? a : 1 - a) * (j ? b : 1 - b)) * d[3] / 255.;
      c += V{double(d[0]), double(d[1]), double(d[2])} * (k / 255.);
      alpha += k;
    }
  return {c, alpha};
}
const V ivory{.908, .886, .807}, bamboo{.545, .270, .070};
double backing(const Tile &t, V p) { return smooth(.0005, -.0005, (p.z + t.h.z) / t.width - .216); }

V material(const Tile &t, const Hit &h) { return lerp(ivory, bamboo, backing(t, h.local)); }
#include "light.h"

// Render only the tiles and the shadows on the felt. Outside the study
// rectangle the reference is an exact copy of the game UI at device scale 2.
template <typename Function> void parallel(int rows, Function fn) {
  atomic<int> next{0};
  auto run = [&] {
    for (int y; (y = next.fetch_add(1)) < rows;)
      fn(y);
  };
  vector<thread> workers;
  for (unsigned i = 0; i < min(8u, max(1u, thread::hardware_concurrency())); i++)
    workers.emplace_back(run);
  for (auto &worker : workers)
    worker.join();
}
void bytesIn(string file, vector<byte_t> &data) {
  if (!ifstream(file, ios::binary).read((char *)data.data(), data.size()))
    throw runtime_error("Reading " + file);
}
void bytesOut(string file, const vector<byte_t> &data) {
  if (!ofstream(file, ios::binary).write((const char *)data.data(), data.size()))
    throw runtime_error("Writing " + file);
}
byte_t channel(double c) { return byte_t(.5 + 255 * sat(c)); }
void reference(istream &in, string path, int aa) {
  Camera cam;
  Scene sc;
  int nm, n, offset;
  double sx, sy, ex, ey;
  in >> cam.f >> cam.s >> cam.u0 >> cam.v0 >> sc.floorZ >> nm >> n >> offset >> sx >> sy >> ex >> ey;
  cam.c = sqrt(1 - cam.s * cam.s);
  if (!in || n < 1 || n > 180 || nm < 1 || nm > 37 || cam.s > 1 || cam.s <= 0 || cam.f <= 0)
    throw runtime_error("Invalid camera or tile count");
  for (int i = 0; i < n; i++) {
    int mark, raised;
    double x, y, w, a;
    in >> mark >> raised >> x >> y >> w >> a;
    if (!in || mark >= nm || w <= 0)
      throw runtime_error("Invalid tile");
    sc.tiles.push_back(makeTile(mark, raised, x, y, w, a, sc.floorZ));
  }
  sc.build(0, n);
  marks.resize(nm * 240 * 320 * 4);
  bytesIn("marks.raw", marks);
  const int W = 2880, H = 1800;
  vector<byte_t> buf(W * H * 3);
  bytesIn(offset ? "stage" + to_string(offset) + ".rgb" : "stage.rgb", buf);
  parallel(H, [&](int y) {
    if (y < 104 || y >= 1420)
      return;
    for (int x = 0; x < W; x++) {
      const double u = x * .5, v = y * .5;
      if ((u >= sx && u <= ex && v >= sy && v <= ey) || (u > 1246 && u < 1412 && v <= 136) ||
          ((u > 1333 || u < 107) && v >= 323 && v <= 534) || (u < 272 && v <= 127))
        continue;
      auto *q = &buf[(y * W + x) * 3];
      RNG rng{uint32_t((y * W + x + 4) * 2654435761U)};
      V color;
      for (int j = 0; j < aa; j++)
        for (int i = 0; i < aa; i++) {
          Ray r = cam.beam(u + (i + .5) / aa * .5, v + (j + .5) / aa * .5);
          Hit h{(sc.floorZ - r.o.z) / r.d.z + .0001};
          if (sc.trace(r, h))
            color += radiance(sc, r, h, rng);
          else {
            V p = r.o + r.d * h.t;
            Lighting l = evaluate(sc, p, up, -1, 44, rng);
            double k = pow((1. - .64 * l.shadow) * (1. - .75 * l.occlusion), 1 / 2.2);
            color += V{double(q[0]), double(q[1]), double(q[2])} * (k / 255);
          }
        }
      for (int k = 0; k < 3; k++)
        q[k] = channel(color[k] / (aa * aa));
    }
  });
  bytesOut(path, buf);
}

// Each cell is an unmarked solid on transparency. The same cell can
// represent any engraving and any seat with the same viewing direction.
void atlas(istream &in, string path, int aa) {
  int W, H, n;
  in >> W >> H >> n;
  if (!in || n < 1 || W <= 0 || H <= 0 || W > 16384 || H > 16384)
    throw runtime_error("Invalid sheet dimensions");
  struct Cell {
    int left, top, w, h, standing;
    double angle, dx, dy, x0, y0, unit;
  };
  vector<Cell> cells(n);
  for (auto &c : cells) {
    in >> c.left >> c.top >> c.w >> c.h >> c.standing >> c.angle >> c.dx >> c.dy >> c.x0 >> c.y0 >> c.unit;
    if (!in || c.left < 0 || c.top < 0 || c.w <= 0 || c.h <= 0 || c.w > W - c.left || c.h > H - c.top ||
        c.unit <= 0)
      throw runtime_error("Invalid cell");
  }
  vector<byte_t> buf(W * H * 4);
  parallel(n, [&](int j) {
    const auto &c = cells[j];
    Scene sc;
    sc.floorZ = -(c.standing ? aspect : thickness);
    sc.tiles.push_back(makeTile(-1, c.standing, 0, 0, 1, c.angle, sc.floorZ));
    sc.build(0, 1);
    V dir = V{c.dx, c.dy, -1}.unit();
    for (int y = 0; y < c.h; y++)
      for (int x = 0; x < c.w; x++) {
        V sum;
        int count = 0;
        RNG rng{uint32_t((y * c.w + x + 4) * 2654435761U)};
        for (int b = 0; b < aa; b++)
          for (int a = 0; a < aa; a++) {
            V p{c.x0 + (x + (a + .5) / aa) / c.unit, c.y0 + (y + (b + .5) / aa) / c.unit, 0};
            Ray r{p - dir * 4, dir};
            Hit hit{12};
            if (sc.trace(r, hit)) {
              sum += radiance(sc, r, hit, rng);
              count++;
            }
          }
        if (!count)
          continue;
        byte_t *q = &buf[4 * ((c.top + y) * W + x + c.left)];
        for (int k = 0; k < 3; k++)
          q[k] = channel(sum[k] / count);
        q[3] = channel(double(count) / (aa * aa));
      }
  });
  bytesOut(path, buf);
}
#ifndef STUDY_LIBRARY
int main(int argc, char **argv) {
  if (argc != 5)
    throw runtime_error("Usage: trace scene.txt output.raw supersampling light-samples");
  ifstream in(argv[1]);
  string mode;
  in >> mode >> aspect >> thickness >> fillet >> corner;
  int aa = atoi(argv[3]);
  nLight = atoi(argv[4]);
  if (!in || aa < 1 || nLight < 1)
    throw runtime_error("Invalid input");
  auto start = chrono::steady_clock::now();
  if (mode == "reference")
    reference(in, argv[2], aa);
  else if (mode == "atlas")
    atlas(in, argv[2], aa);
  else
    throw runtime_error("Unknown mode");
  fprintf(stderr, "%s, %dx%d AA, %d samples, %.2fs\n", argv[2], aa, aa, nLight,
          chrono::duration<double>(chrono::steady_clock::now() - start).count());
}
#endif
