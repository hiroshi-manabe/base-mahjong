// Optical wall reference. Reuse the rack study's fillets, reflection,
// occlusion and shadows with two layers of face-down tiles.
#define STUDY_LIBRARY
#include "../rack-study/trace.cpp"
#include <iostream>

// Apply the same chroma mapping as the theme's body sheets.
V tint(V rgb, V finish) {
  const double chroma = (rgb.x - rgb.z) * 255;
  const double light = chroma / 147;
  V neutral = white * (rgb.z - light * 57 / 255);
  return lerp(rgb, neutral + finish * (light / 255), sat((chroma - 30) / 42));
}

// Look along +x from the table centre, 20 degrees above the felt. Show
// the middle ten stacks at 3x for inspecting joints and the backing band.
Ray sideRay(double u, double v, double width) {
  constexpr double angle = 20 * pi / 180;
  const V direction{cos(angle), 0, -sin(angle)}, down{-sin(angle), 0, -cos(angle)};
  const V center = V{8.5, -.5 * aspect, thickness} * width;
  return {center + V{0, (u - 512) / 3, 0} + down * ((v - 140) / 3) - direction * (width * 6),
          direction};
}

int main(int argc, char **argv) {
  const bool side = argc > 1 && string(argv[1]) == "side";
  constexpr int W = 1024, aa = 3;
  const int H = side ? 280 : 768;
  marks.resize(240 * 320 * 4);
  cin.read((char *)marks.data(), marks.size());
  Camera camera;
  V finish;
  int n;
  cin >> aspect >> thickness >> fillet >> corner >> camera.f >> camera.s >> camera.u0 >> camera.v0
      >> finish.x >> finish.y >> finish.z >> n;
  if (!cin || n != 62 || !(camera.s > 0 && camera.s <= 1)) throw runtime_error("Invalid wall fixture");
  camera.c = sqrt(1 - sq(camera.s));
  Scene scene;
  scene.floorZ = 0;
  double width;
  for (int i = 0; i < n; i++) {
    double x, y, angle;
    int layer, exposed;
    cin >> x >> y >> width >> angle >> layer >> exposed;
    if (!cin || width <= 0 || (layer != 0 && layer != 1)) throw runtime_error("Invalid wall tile");
    auto tile = makeTile(exposed ? 0 : -1, false, x, y, width, angle, layer * thickness * width);
    if (!exposed) {
      tile.v = -tile.v;
      tile.w = -tile.w;
    }
    scene.tiles.push_back(tile);
  }
  scene.build(0, n);
  nLight = 8;
  vector<byte_t> rgb(W * H * 3);
  constexpr V felt{21, 75, 88};
  parallel(H, [&](int y) {
    for (int x = 0; x < W; x++) {
      RNG rng{uint32_t((y * W + x + 4) * 2654435761U)};
      V sum;
      for (int j = 0; j < aa; j++) for (int i = 0; i < aa; i++) {
        const double u = x + (i + .5) / aa, v = y + (j + .5) / aa;
        Ray ray = side ? sideRay(u, v, width) : camera.beam(u, v);
        Hit hit{-ray.o.z / ray.d.z + .0001};
        if (scene.trace(ray, hit)) {
          const V color = radiance(scene, ray, hit, rng);
          sum += backing(scene.tiles[hit.id], hit.local) ? tint(color, finish) : color;
        } else {
          const V p = ray.o + ray.d * hit.t;
          const auto light = evaluate(scene, p, up, -1, width, rng);
          sum += felt * (sqrt((1 - .82 * light.shadow) * (1 - .95 * light.occlusion)) / 255);
        }
      }
      for (int k = 0; k < 3; k++)
        rgb[(y * W + x) * 3 + k] = channel(sum[k] / (aa * aa));
    }
  });
  printf("P6\n%d %d\n255\n", W, H);
  fwrite(rgb.data(), 1, rgb.size(), stdout);
}
