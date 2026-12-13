import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One matte draw per rigid part. Movable joints, patterned surfaces and glass stay independent.
const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
const sphere = new T.SphereGeometry(1, 18, 12);
const landscape = new T.SphereGeometry(1, 12, 8);
const bead = new T.SphereGeometry(1, 10, 6);
const unit = new T.CylinderGeometry(1, 1, 1, 16);
const colors = new Map();
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.userData.landscape = parent.name === 'park scenery' || parent.userData.landscape;
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function form(parent, geo, color, x, y, z, sx = 1, sy = 1, sz = 1) {
  if (!color.isMaterial && !colors.has(color))
    colors.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
  const m = new T.Mesh(geo, color.isMaterial ? color : colors.get(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function oval(g, c, x, y, z, a, b = a, d = a) {
  return form(
    g,
    Math.max(a, b, d) < 0.13 ? bead : g.userData.landscape ? landscape : sphere,
    c,
    x,
    y,
    z,
    a,
    b,
    d
  );
}
export function rod(g, c, a, b, r) {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a));
  const m = form(g, unit, c, ...a, r, v.length(), r);
  m.position.addScaledVector(v, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  return m;
}
export function curve(g, c, points, r, segments = 18) {
  const spline = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  form(g, new T.TubeGeometry(spline, segments, r, 10, false), c, 0, 0, 0);
  oval(g, c, ...points[0], r);
  oval(g, c, ...points.at(-1), r);
}
export function bake(g) {
  const parts = [];
  for (const obj of [...g.children]) {
    if (
      !obj.isMesh ||
      obj.userData.floating ||
      obj.material.map ||
      obj.material.transparent ||
      obj.material.vertexColors
    )
      continue;
    const geo = obj.geometry.clone();
    obj.updateMatrix();
    geo.applyMatrix4(obj.matrix);
    geo.deleteAttribute('uv');
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) obj.material.color.toArray(rgb, i);
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(geo);
    g.remove(obj);
  }
  if (parts.length) {
    const mesh = new T.Mesh(mergeGeometries(parts), matte);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}
