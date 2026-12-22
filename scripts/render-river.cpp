// The game uses only this sheet of face-up, unmarked discards.
#define STUDY_LIBRARY
#include "rack-study/trace.cpp"
#include <iostream>

int main() {
  int columns, rows, upright, turned, height;
  double c, s, d, unit, dx, dy, firstY;
  if (!(cin >> aspect >> thickness >> c >> s >> d >> unit >>
        columns >> rows >> upright >> turned >> height >> dx >> dy >> firstY))
    return 1;
  fillet = .066;
  corner = .083;
  const int stride = columns * (upright + turned);
  vector<byte_t> rgba(4 * stride * rows * height);
  parallel(2 * columns * rows, [&](int i) {
    const bool side = i % 2;
    const int col = (i / 2) % columns, row = (i / 2) / columns;
    const int width = side ? turned : upright;
    const int left = (side ? columns * upright : 0) + col * width;
    Scene scene;
    scene.floorZ = -thickness / 2;
    scene.tiles.push_back(makeTile(-1, false, 0, 0, 1, side ? 90 : 0, scene.floorZ));
    scene.build(0, 1);
    const double qx = col * dx, qy = firstY + row * dy;
    const V eye = V{qx, qy, 1} * (d / (s + c * qy));
    for (int y = 0; y < height; y++) for (int x = 0; x < width; x++) {
      RNG rng{uint32_t((y * width + x + 1) * 2654435761U)};
      int n = 0;
      V sum{};
      for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) {
        const double a = (x - width / 2 + (k + .5) / 2) / unit;
        const double b = (y - height / 2 + (j + .5) / 2) / unit;
        const V point = V{a, b, 0} / (1 + c * b / d);
        const Ray ray(eye, (point - eye).unit());
        Hit hit{100};
        if (scene.trace(ray, hit)) {
          sum += radiance(scene, ray, hit, rng);
          ++n;
        }
      }
      if (!n) continue;
      auto out = &rgba[4 * ((row * height + y) * stride + left + x)];
      for (int k = 0; k < 3; k++) out[k] = channel(sum[k] / n);
      out[3] = channel(n / 4.);
    }
  });
  return fwrite(rgba.data(), 1, rgba.size(), stdout) != rgba.size();
}
