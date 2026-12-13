// World coordinates shared by the shoreline, spawn validation, swimmers and camera.
export const pools = {
  oasis: [52.5, 5.5, 3.75, 3.18],
  stream: [27, -36.2, 6.1, 1.55],
  bath: [-48.1, 2.45, 4.36, 3.76],
  lake: [-53, -6.6, 4.2, 3.32],
  lagoon: [-48, 10.6, 6.2, 2.7],
  koi: [-39.8, 4.8, 2.7, 2.46],
  ice: [-31, -42.6, 2.72, 3.46],
};
// Swim opposite one another on the open side of the lake, east of the arched bridge.
export const swanRoute = [pools.lake[0] + 1.15, pools.lake[1], 1, 1.2];
export const waterY = -0.085;
export const basinFor = {
  hippo: 'oasis',
  swan: 'lake',
  duckling: 'lagoon',
  sea_otter: 'lagoon',
  capybara: 'bath',
  koi: 'koi',
};
export function radiusAt([cx, cz, rx, rz], x, z, margin = 0) {
  return Math.hypot((x - cx) / (rx + margin), (z - cz) / (rz + margin));
}
export function basinDepth(x, z) {
  for (const pool of Object.values(pools)) {
    if (Math.abs(pool[0] - x) > pool[2] + 1 || Math.abs(pool[1] - z) > pool[3] + 1) continue;
    const d = radiusAt(pool, x, z);
    if (d < 1.05) return Math.min(1, (1.05 - d) * 3.5) * 1.12;
  }
  return 0;
}
export const lookout = [43, 2.5, 1.94, 0.86];
export const owlPerch = [10.6, 53.2, 1.65];
export const slideStart = [-31, 2.62, -52];
export const slideEnd = [-31, -0.48, -43.35];
const length = slideEnd[2] - slideStart[2];
export function slidePoint(t) {
  return [
    slideStart[0],
    slideStart[1] + (slideEnd[1] - slideStart[1]) * t * t * (3 - 2 * t),
    slideStart[2] + length * t,
  ];
}
export function slideSlope(t) {
  return Math.atan(((slideStart[1] - slideEnd[1]) * 6 * t * (1 - t)) / length);
}
export const obstacles = [];
export function reserve(x, z, r, h = 2) {
  obstacles.push({ x, z, r, h });
}
export function clearGround(x, z, r) {
  for (const p of Object.values(pools)) if (radiusAt(p, x, z, r + 0.55) < 1) return false;
  return !obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + r);
}
