// Side view of a reveal, with +y (the owner) to the right in every frame.
#define STUDY_LIBRARY
#include "trace.cpp"
#include <iostream>

int main() {
  constexpr int size = 320, cols = 5, rows = 2, aa = 3;
  constexpr double width = 164, elevation = .081;
  const V eye{-cos(elevation), 0, sin(elevation)}, right{0, 1, 0}, down = eye.cross(right);
  const V origin = (eye * 13 + up * .742) * width;
  vector<byte_t> rgb(cols * rows * size * size * 3);
  marks.resize(240 * 320 * 4);
  cin.read((char *)marks.data(), marks.size());
  nLight = 10;
  corner = .083;
  for (int frame = 0; frame < rows * cols; frame++) {
    double c, s, cy, cz;
    if (!(cin >> aspect >> thickness >> fillet >> c >> s >> cy >> cz) || abs(cy) > 1e-8)
      throw runtime_error("Expected a stationary centre along the felt");
    auto t = makeTile(0, true, 0, 0, width, 0, 0);
    t.v = {0, s, -c};
    t.w = {0, c, s};
    t.center = V{0, cy, cz} * width;
    V e = t.u.absval() * t.h.x + t.v.absval() * t.h.y + t.w.absval() * t.h.z;
    t.bounds = {t.center - e, t.center + e};
    if (abs(t.center.z - abs(c) * t.core.y - abs(s) * t.core.z - t.rad) > 1e-5)
      throw runtime_error("Lost contact with the felt");
    Scene sc;
    sc.floorZ = 0;
    sc.tiles.push_back(t);
    sc.build(0, 1);
    parallel(size, [&](int y) {
      for (int x = 0; x < size; x++) {
        RNG rng{uint32_t((x + y * size + 4) * 2654435761U)};
        double grain = rng.rand01() + rng.rand01() + rng.rand01() - 1.5;
        const V felt = V{9, 74, 71} * ((1 + .065 * grain) / 255.);
        V col;
        for (int j = 0; j < aa; j++) for (int i = 0; i < aa; i++) {
          V screen = right * (x + (i + .5) / aa - size * .5) + down * (y + (j + .5) / aa - size * .5);
          Ray ray{origin + screen, -eye};
          Hit hit{-ray.o.z / ray.d.z + .0001};
          if (sc.trace(ray, hit)) {
            col += radiance(sc, ray, hit, rng);
          } else {
            auto light = evaluate(sc, ray.o + ray.d * hit.t, up, -1, width, rng);
            col += felt * sqrt((1 - .82 * light.shadow) * (1 - .95 * light.occlusion));
          }
        }
        int offset = ((frame / cols * size + y) * cols + frame % cols) * size + x;
        double border = (x == 0 || y == 0 || x == size - 1 || y == size - 1) ? .35 : 1;
        for (int k = 0; k < 3; k++)
          rgb[3 * offset + k] = channel(col[k] * border / (aa * aa));
      }
    });
  }
  printf("P6\n%d %d\n255\n", size * cols, size * rows);
  fwrite(rgb.data(), 1, rgb.size(), stdout);
}
