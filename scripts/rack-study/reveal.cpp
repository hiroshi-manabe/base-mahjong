// Orthographic blank tiles for the draw announcement. The ray tracer
// supplies edge roll, the bamboo band and reflected light, never the ink.
#define STUDY_LIBRARY
#include "trace.cpp"
#include <iostream>
int main() {
  int size;
  double span, c, s, y, z, lift;
  std::cin >> size >> span;
  nLight = 6;
  corner = .083;
  while (std::cin >> aspect >> thickness >> fillet >> c >> s >> y >> z >> lift) {
    Scene sc;
    sc.floorZ = -2;
    auto t = makeTile(-1, true, 0, 0, 1, 0, 0);
    t.center = {};
    t.v = {0, s, -c};
    t.w = {0, c, s};
    t.bounds = {-white, white};
    sc.tiles.push_back(t);
    sc.build(0, 1);
    vector<byte_t> rgba(size * size * 4);
    V dir = V{lift*y, z, -y}.unit();
    parallel(size, [&](int row) {
      for (int col = 0; col < size; col++) {
        RNG rng{uint32_t((row * size + col + 1) * 2654435761U)};
        V sum;
        int count = 0;
        for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
          double u = ((col + (i+.5)/2) / size - .5) * span;
          double v = ((row + (j+.5)/2) / size - .5) * span;
          V p{u, v*y/(y*y+z*z), v*z/(y*y+z*z)};
          p.x -= lift*p.z;
          Ray r{p - dir * 4, dir};
          Hit hit{10};
          if (!sc.trace(r, hit)) continue;
          sum += radiance(sc, r, hit, rng);
          count++;
        }
        if (!count) continue;
        auto q = &rgba[(row*size+col)*4];
        for (int k = 0; k < 3; k++) q[k] = channel(sum[k]/count);
        q[3] = channel(count*.25);
      }
    });
    fwrite(rgba.data(), 1, rgba.size(), stdout);
  }
}
