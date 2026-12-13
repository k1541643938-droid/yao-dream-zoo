import * as T from 'three';
import { group, oval, rod, curve, bake } from '../scene/clay.js';

const milk = '#fff5dc',
  white = '#fffcf3',
  ink = '#352c37',
  pink = '#ef9998',
  amber = '#ffa72e';
const sides = [-1, 1];
const skins = new Map();
// Planar coordinates on both flanks avoid the poles and pinching of spherical UVs.
function coat(mesh, pattern) {
  if (!skins.has(pattern)) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const pen = c.getContext('2d');
    pen.fillStyle = pattern === 'zebra' ? white : '#ffbe58';
    pen.fillRect(0, 0, 512, 512);
    pen.fillStyle = pattern === 'zebra' ? ink : '#b96431';
    if (pattern === 'zebra') {
      for (let j = -1; j < 10; j++) {
        const x = j * 63;
        pen.beginPath();
        pen.moveTo(x - 20, 0);
        pen.bezierCurveTo(x + 67, 160, x - 56, 300, x + 6, 515);
        pen.lineTo(x + 17, 515);
        pen.bezierCurveTo(x - 23, 310, x + 97, 158, x + 19, 0);
        pen.fill();
      }
    } else {
      const rows = pattern === 'neck' ? 11 : 5;
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j <= 5; j++) {
          pen.beginPath();
          pen.ellipse(
            (j + 0.5 * (i % 2)) * 112,
            (512 * i) / rows,
            42,
            198 / rows,
            0.15 * Math.sin(i + j),
            0,
            Math.PI * 2
          );
          pen.fill();
        }
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    skins.set(pattern, new T.MeshStandardMaterial({ map, roughness: 0.85 }));
  }
  mesh.material = skins.get(pattern);
  const geo = (mesh.geometry = mesh.geometry.clone());
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, 0.5 + 0.49 * p.getZ(i), 0.5 + 0.49 * p.getY(i) + 0.022 * Math.cos(p.getX(i) * 5));
}
function eyes(r, g, x, y, z, s) {
  const pair = group(g, 0, y, z);
  r.eyes = pair;
  for (const d of sides) {
    oval(pair, '#261d26', d * x, 0, 0, s, s * 1.15, s * 0.83);
    oval(pair, '#ffffff', d * x - s * 0.21, s * 0.34, s * 0.72, s * 0.31);
    oval(pair, '#ba9179', d * x + s * 0.24, -s * 0.4, s * 0.69, s * 0.135);
  }
}
function ears(g, c, x, y, z, s, tall = 1, inner = pink) {
  for (const d of sides) {
    const ear = oval(g, c, d * x, y, z, s, s * tall, s * 0.57);
    ear.rotation.z = -d * 0.38;
    oval(g, inner, d * x, y, z + s * 0.44, s * 0.57, s * tall * 0.62, s * 0.19).rotation.z =
      ear.rotation.z;
  }
}
function muzzle(g, y, z, s, c = milk) {
  for (const d of sides) oval(g, c, d * s * 0.52, y, z, s * 0.8, s * 0.68, s * 0.81);
  oval(g, ink, 0, y + s * 0.39, z + s * 0.75, s * 0.49, s * 0.33, s * 0.36);
}
function tail(r, y, z, c, tip, len) {
  const g = r.tailPivot;
  g.position.set(0, y, z);
  curve(
    g,
    c,
    [
      [0, 0, 0],
      [0, -len * 0.2, -len * 0.46],
      [0, -len * 0.75, -len * 0.72],
    ],
    len * 0.075
  );
  oval(g, tip, 0, -len * 0.78, -len * 0.73, len * 0.136, len * 0.232, len * 0.155);
}
// Limb origin is the shoulder. The bottom of the rounded pad is exactly y=0.
function legs(r, c, pad, width, depth, height, size, biped = false) {
  for (const d of sides)
    for (const k of biped ? [0] : sides) {
      const leg = group(r.bodyPivot, d * width, height, k * depth);
      const foot = Math.min(size * 0.82, height * 0.37);
      const length = height - foot;
      oval(leg, c, 0, -length * 0.426, 0, size, length * 0.551, size);
      oval(leg, pad, 0, foot - height, size * 0.24, size * 1.08, foot, size * 1.38);
      leg.userData.rest = leg.position.clone();

      r.legs.push(leg);
    }
}
function wings(r, c, x, y, z, w, h, l) {
  for (const d of sides) {
    const wing = group(r.bodyPivot, d * x, y, z);
    oval(wing, c, d * w * 0.46, -h * 0.58, 0, w, h, l);
    for (let i = 0; i < 3; i++)
      oval(
        wing,
        c,
        d * w * 0.58,
        -h * (0.65 + i * 0.18),
        -l * (0.38 + i * 0.22),
        w * 0.74,
        h * 0.58,
        l * 0.47
      );
    r.wings.push(wing);
  }
}

function ungulate(r, id, v) {
  const { bodyPivot: b, headPivot: h } = r;
  const tall = id === 'giraffe',
    wool = id === 'alpaca',
    zebra = id === 'zebra';
  const c = tall ? '#ffbf5b' : wool ? (v === 'brown' ? '#cc946a' : white) : zebra ? white : '#ce8050';
  const y = tall ? 1.65 : 0.86;
  const body = oval(b, c, 0, y, 0, tall ? 0.57 : 0.446, tall ? 0.59 : 0.457, tall ? 0.92 : 0.665);
  if (tall || zebra) coat(body, id);
  legs(r, c, ink, tall ? 0.33 : 0.265, tall ? 0.54 : 0.395, y * 0.9, tall ? 0.126 : 0.112);
  tail(r, y, tall ? -0.8 : -0.56, c, zebra ? ink : '#9c562a', tall ? 0.98 : 0.59);
  h.position.set(0, y + 0.16, tall ? 0.53 : 0.48);
  const length = tall ? 2.35 : wool ? 0.87 : 0.68;
  const neck = oval(
    h,
    c,
    0,
    length * 0.45,
    length * 0.13,
    tall ? 0.244 : 0.206,
    length * 0.69,
    tall ? 0.263 : 0.22
  );
  neck.rotation.x = 0.25;
  if (tall) coat(neck, 'neck');
  if (zebra) {
    for (let j = 0; j < 4; j++) {
      const f = 0.22 + j * 0.163;
      oval(h, ink, 0, length * f, length * f * 0.26, 0.213, 0.047, 0.223).rotation.x = 0.21;
    }
  }
  const face = group(h, 0, length, length * 0.26);
  const s = tall ? 0.36 : 0.3;
  face.scale.setScalar(s);
  oval(face, c, 0, 0, 0, 1, 0.92, 1.13);
  ears(face, c, 0.91, 0.7, -0.03, 0.32, 1.51);
  eyes(r, face, 0.55, 0.11, 0.89, 0.166);
  oval(face, zebra ? '#574855' : milk, 0, -0.32, 1.02, 0.79, 0.55, 0.67);
  for (const d of sides) {
    oval(face, zebra ? ink : '#995635', d * 0.28, -0.24, 1.62, 0.093, 0.071, 0.091);
    if (tall) {
      rod(face, '#cf8531', [d * 0.48, 0.48, 0], [d * 0.56, 1.24, 0], 0.111);
      oval(face, '#935430', d * 0.56, 1.24, 0, 0.193);
    }
    if (v === 'stag') {
      const horn = '#855033';
      curve(
        face,
        horn,
        [
          [d * 0.44, 0.62, 0],
          [d * 0.66, 1.43, -0.16],
          [d * 0.99, 1.94, -0.14],
        ],
        0.115
      );
      rod(face, horn, [d * 0.67, 1.45, -0.16], [d * 0.48, 1.87, 0.12], 0.089);
    }
    if (id === 'sika_deer')
      for (let i = 0; i < 7; i++) {
        const z = -0.36 + i * 0.113,
          dy = 0.12 + 0.11 * (i % 2);
        const x = 0.446 * Math.sqrt(1 - (z / 0.665) ** 2 - (dy / 0.457) ** 2);
        oval(b, milk, d * x, y + dy, z, 0.026, 0.051, 0.052);
      }
  }
  if (zebra || tall)
    for (let i = 0; i < 9; i++) {
      const f = (i + 1) / 10;
      oval(h, zebra ? ink : '#985129', 0, f * length, f * length * 0.26 - 0.194, 0.093, 0.17, 0.119);
    }
  if (wool)
    for (let i = -2; i <= 2; i++)
      oval(face, c, i * 0.31, 0.76 + 0.07 * Math.cos(i), 0.48, 0.36, 0.35, 0.35);
}

function predator(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const lion = id === 'lion',
    bear = id === 'polar_bear',
    fox = !bear && !lion;
  const c = lion ? '#efaf4d' : id === 'red_fox' ? '#eb7138' : white;
  const size = bear ? 0.67 : lion ? 0.49 : 0.319,
    y = size * 1.43;
  oval(b, c, 0, y, 0, size, size * 0.95, size * 1.48);
  legs(r, c, fox ? '#66515a' : c, 0.57 * size, 0.86 * size, y, 0.34 * size);
  h.position.set(0, y + size * 0.51, size * 1.29);
  h.scale.setScalar(size);
  if (v === 'male')
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      oval(
        h,
        i % 2 ? '#bd572b' : '#c96530',
        Math.sin(a) * 0.92,
        Math.cos(a) * 0.94,
        -0.19,
        0.55,
        0.55,
        0.46
      );
    }
  oval(h, c, 0, 0, 0, 1, 0.93, 0.92);
  ears(h, c, 0.71, 0.78, -0.06, fox ? 0.31 : 0.285, fox ? 1.75 : 1.01, fox ? milk : '#d7856a');
  eyes(r, h, 0.46, 0.067, 0.809, 0.14);
  muzzle(h, -0.28, 0.876, 0.37, bear ? '#f5e5d4' : milk);
  if (fox) {
    t.position.set(0, y, -size * 1.18);
    oval(t, c, 0, 0.11, -0.26, 0.179, 0.18, 0.39).rotation.x = 0.33;
    oval(t, milk, 0, 0.208, -0.57, 0.14, 0.14, 0.21).rotation.x = 0.33;
    for (const d of sides) oval(h, milk, d * 0.56, -0.36, 0.62, 0.434, 0.26, 0.27).rotation.z = d * 0.34;
  } else if (lion) tail(r, y, -0.59, c, '#a34f28', 0.69);
  else oval(b, c, 0, y, -0.97, 0.145);
}

function elephant(r) {
  const { bodyPivot: b, headPivot: h } = r,
    c = '#92a4c3';
  oval(b, c, 0, 1.29, 0, 1.03, 0.99, 1.35);
  legs(r, c, '#aebdd4', 0.61, 0.78, 1.14, 0.287);
  h.position.set(0, 1.55, 1.08);
  oval(h, c, 0, 0, 0, 0.823, 0.744, 0.751);
  ears(h, c, 0.89, 0.11, 0, 0.615, 1.16, '#db9da6');
  eyes(r, h, 0.398, 0.063, 0.641, 0.104);
  for (const d of sides) oval(h, milk, d * 0.338, -0.394, 0.718, 0.102, 0.109, 0.339).rotation.x = 0.39;
  const trunk = (r.trunkPivot = group(h, 0, -0.086, 0.597));
  r.trunkTipLocal = new T.Vector3(0, -0.64, 0.84);
  curve(trunk, c, [[0, 0, 0], [0, -0.54, 0.21], [0, -0.86, 0.5], r.trunkTipLocal.toArray()], 0.183);
  oval(trunk, '#526381', 0, -0.539, 0.948, 0.105, 0.068, 0.091);
  tail(r, 1.43, -1.21, c, ink, 0.94);
}

function bathers(r, id, v) {
  const { bodyPivot: b, headPivot: h } = r;
  if (id === 'hippo') {
    const c = '#a792b6';
    oval(b, c, 0, 0.61, 0, 0.99, 0.78, 1.24);
    h.position.set(0, 0.921, 0.89);
    oval(h, c, 0, 0, 0, 0.746, 0.64, 0.687);
    ears(h, c, 0.517, 0.52, -0.081, 0.152);
    for (const d of sides) {
      oval(h, c, d * 0.375, 0.318, 0.403, 0.222);
      oval(h, '#c79db5', d * 0.256, -0.091, 0.66, 0.53, 0.373, 0.549);
      oval(h, '#a97d99', d * 0.294, 0.19, 0.937, 0.122, 0.085, 0.101);
      oval(h, '#654658', d * 0.294, 0.222, 1.004, 0.073, 0.047, 0.054);
      oval(h, milk, d * 0.368, -0.33, 0.994, 0.102, 0.158, 0.09);
    }
    eyes(r, h, 0.383, 0.373, 0.59, 0.087);
    oval(h, '#8e657f', 0, -0.36, 0.62, 0.569, 0.19, 0.454);
  } else if (id === 'capybara') {
    const c = '#c48b56';
    oval(b, c, 0, 0.38, 0, 0.51, 0.431, 0.73);
    h.position.set(0, 0.678, 0.535);
    oval(h, c, 0, 0, 0, 0.34, 0.31, 0.392);
    ears(h, c, 0.238, 0.23, -0.09, 0.081, 1, '#764830');
    oval(h, '#98603e', 0, -0.07, 0.31, 0.266, 0.185, 0.239);
    eyes(r, h, 0.207, 0.039, 0.304, 0.041);
    for (const d of sides) oval(h, '#583637', d * 0.07, -0.02, 0.534, 0.031, 0.023, 0.029);
    if (v !== 'baby') {
      oval(h, '#ff9126', 0, 0.441, 0, 0.175, 0.15, 0.161);
      oval(h, '#68a34c', 0.06, 0.603, 0, 0.093, 0.034, 0.049).rotation.z = 0.49;
    }
  } else {
    oval(b, '#80513c', 0, 0.19, 0, 0.286, 0.267, 0.59);
    oval(b, '#f8d6a4', 0, 0.353, 0, 0.233, 0.151, 0.356);
    h.position.set(0, 0.37, 0.476);
    oval(h, '#eac397', 0, 0, 0, 0.263, 0.233, 0.242);
    ears(h, '#9e694a', 0.22, 0.08, 0, 0.064);
    eyes(r, h, 0.111, 0.094, 0.196, 0.04);
    muzzle(h, -0.006, 0.226, 0.092);
    h.rotation.order = 'YXZ';
    oval(b, '#fd9a88', 0, 0.51, 0.039, 0.138, 0.076, 0.111);
    for (const d of sides) {
      const paw = group(b, d * 0.221, 0.316, 0.14);
      oval(paw, '#80513c', -d * 0.063, 0.139, -0.03, 0.093, 0.149, 0.078).rotation.z = d * 0.52;
      r.arms.push(paw);
    }
  }
}

function cub(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const panda = id === 'panda',
    red = id === 'red_panda',
    monkey = id === 'golden_monkey';
  const c = panda ? white : red ? '#c85530' : monkey ? '#ffb537' : '#d1965b';
  const dark = panda || red ? ink : '#a46539';
  const s = panda ? 0.572 : red ? 0.354 : monkey ? 0.317 : 0.215;
  const y = s * (panda ? 1.04 : 1.68);
  oval(b, c, 0, y, 0, s, y * 0.96, s * 0.93);
  if (panda) oval(b, ink, 0, 0.856, -0.06, 0.548, 0.304, 0.5);
  else oval(b, red ? ink : milk, 0, y, s * 0.58, s * 0.74, s * 1.04, s * 0.43);
  legs(r, dark, dark, s * 0.62, 0, s * 0.78, s * 0.382, true);
  for (const d of sides) {
    const arm = group(b, d * s * 0.83, y + s * 0.48, s * 0.32);
    oval(arm, dark, 0, -s * 0.421, s * 0.26, s * 0.35, s * 0.76, s * 0.36).rotation.x = -0.48;
    r.arms.push(arm);
    if (v === 'eating' && d === 1) {
      rod(arm, '#77aa37', [0.12, -0.51, 0.42], [-0.125, 0.03, 0.56], 0.042);
      for (let i = 0; i < 4; i++)
        oval(
          arm,
          i % 2 ? '#6eb940' : '#9abb32',
          -0.096 + i * 0.056,
          0.046 - i * 0.08,
          0.55,
          0.184,
          0.054,
          0.055
        ).rotation.z = i % 2 ? -0.58 : 0.61;
    }
  }
  h.position.set(0, y + s * 0.99, s * 0.135);
  h.scale.setScalar(s);
  oval(h, c, 0, 0, 0, 1, 0.88, 0.901);
  ears(h, dark, 0.739, monkey ? 0.208 : 0.684, -0.064, 0.286, red ? 1.33 : 1, panda ? '#51414b' : milk);
  if (monkey) oval(h, '#97cde3', 0, -0.04, 0.57, 0.775, 0.648, 0.423);
  for (const d of sides) {
    if (panda || id === 'meerkat')
      oval(h, ink, d * 0.413, 0.051, 0.731, 0.246, 0.336, 0.151).rotation.z = d * 0.51;
    if (red) {
      oval(h, milk, d * 0.49, 0.36, 0.638, 0.203, 0.116, 0.13);
      oval(h, milk, d * 0.53, -0.246, 0.622, 0.37, 0.222, 0.194).rotation.z = d * 0.56;
    }
  }
  eyes(r, h, 0.398, 0.059, monkey ? 0.922 : panda || id === 'meerkat' ? 0.902 : 0.804, 0.119);
  muzzle(h, -0.246, 0.862, 0.248, monkey ? '#d0e2e4' : milk);
  t.position.set(0, y * 0.65, -s * 0.72);
  if (red)
    for (let i = 0; i < 8; i++) oval(t, i % 2 ? '#faac5a' : c, 0.051 * i, -0.021 * i, -0.106 * i, 0.147);
  else if (monkey)
    curve(
      t,
      c,
      [
        [0, 0, 0],
        [0.08, 0.042, -0.44],
        [0.31, 0.34, -0.62],
        [0.45, 0.59, -0.399],
      ],
      0.064
    );
  else if (!panda)
    curve(
      t,
      dark,
      [
        [0, 0, 0],
        [0, -0.138, -0.2],
        [0.157, -0.194, -0.436],
      ],
      0.036
    );
  else oval(t, white, 0, -0.167, -0.13, 0.165);
}

function little(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const rabbit = id === 'lop_rabbit',
    hedge = id === 'hedgehog';
  const c = rabbit
    ? v === 'caramel'
      ? '#ebae77'
      : v === 'white'
        ? white
        : milk
    : hedge
      ? '#99644a'
      : '#c56336';
  const y = rabbit ? 0.322 : hedge ? 0.223 : 0.293;
  oval(b, c, 0, y, 0, 0.247, y * 0.85, 0.309);
  legs(r, rabbit ? c : '#c68959', rabbit ? c : '#ad6e48', 0.148, 0.148, y * 0.72, 0.074);
  h.position.set(0, rabbit ? 0.53 : hedge ? 0.233 : 0.481, 0.232);
  oval(h, hedge ? milk : c, 0, 0, 0, 0.23, 0.206, 0.214);
  muzzle(h, -0.058, 0.192, 0.077);
  eyes(r, h, 0.104, 0.017, 0.184, 0.037);
  for (const d of sides) {
    if (rabbit) {
      const ear = group(h, d * 0.178, 0.139, 0);
      oval(ear, c, d * 0.094, -0.113, 0, 0.088, 0.224, 0.084);
      oval(ear, pink, d * 0.094, -0.123, 0.052, 0.049, 0.165, 0.041);
      r.wings.push(ear);
    }
    if (!rabbit)
      oval(h, c, d * 0.17, 0.151, -0.014, 0.059, hedge ? 0.058 : 0.112, 0.056).rotation.z = -d * 0.362;
  }
  t.position.set(0, y, -0.249);
  if (rabbit) oval(t, white, 0, 0, -0.059, 0.107);
  else if (hedge) {
    for (let i = 0; i < 36; i++) {
      const a = 2.4 * i,
        k = (i + 0.5) / 36,
        radius = Math.sqrt(1 - k * k);
      const q = oval(
        b,
        i % 3 ? c : '#d6a071',
        0.215 * radius * Math.cos(a),
        y + 0.158 * k,
        -0.059 + 0.236 * radius * Math.sin(a),
        0.057,
        0.116,
        0.056
      );
      q.rotation.z = -radius * Math.cos(a);
      q.rotation.x = radius * Math.sin(a);
    }
  } else {
    curve(
      t,
      c,
      [
        [0, 0, 0],
        [0, 0.301, -0.262],
        [0, 0.553, -0.197],
        [0, 0.565, 0.037],
      ],
      0.149
    );
    oval(t, milk, 0, 0.551, 0.074, 0.129);
    oval(b, milk, 0, y, 0.158, 0.145, 0.22, 0.144);
  }
}

function bird(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const flamingo = id === 'flamingo',
    crane = id === 'crane',
    ostrich = id === 'ostrich',
    swan = id === 'swan',
    peacock = id === 'peacock';
  const c = flamingo ? '#ff839c' : ostrich ? ink : peacock ? '#1973ae' : white;
  const y = ostrich ? 1.15 : swan ? 0.27 : peacock ? 0.58 : 1;
  const s = ostrich ? 0.49 : swan ? 0.407 : 0.321;
  oval(b, c, 0, y, 0, s * 0.93, s * 0.831, s * 1.44);
  wings(
    r,
    flamingo ? '#ff6285' : crane ? ink : peacock ? '#12a093' : white,
    s * 0.736,
    y + s * 0.27,
    -s * 0.19,
    s * 0.269,
    s * 0.589,
    s * 1.16
  );
  if (flamingo) {
    rod(b, '#d86572', [0, 0.021, 0], [0, 1, 0], 0.032);
    oval(b, '#d86572', 0, 0.033, 0.049, 0.08, 0.033, 0.133);
    curve(
      b,
      '#d86572',
      [
        [0.12, 0.926, 0],
        [0.181, 0.48, 0.132],
        [0.143, 0.713, -0.25],
      ],
      0.028
    );
  } else if (!swan) {
    legs(r, ostrich ? '#dea47e' : '#be8250', '#b67141', s * 0.356, 0, y, ostrich ? 0.067 : 0.043, true);
    for (const leg of r.legs) oval(leg, '#c77f4c', 0, -y + 0.041, 0.066, 0.071, 0.041, 0.163);
  }
  h.position.set(0, y + s * 0.39, s * 1.013);
  const len = ostrich ? 1.109 : peacock ? 0.54 : swan ? 0.719 : 0.787;
  const nc = ostrich ? '#eeb69a' : c;
  const a = flamingo || swan ? 0.23 : 0.09;
  curve(
    h,
    nc,
    [
      [0, 0, 0],
      [0, len * 0.31, a],
      [0, len * 0.704, -a * 0.12],
      [0, len, 0.167],
    ],
    ostrich ? 0.09 : 0.073
  );
  const face = group(h, 0, len, 0.167);
  face.scale.setScalar(ostrich ? 0.195 : 0.159);
  oval(face, nc, 0, 0, 0, 1, 0.949, 1.045);
  eyes(r, face, 0.578, 0.137, 0.749, 0.199);
  if (crane) oval(face, '#ea3438', 0, 0.81, 0, 0.563, 0.227, 0.651);
  if (peacock)
    for (let i = -1; i <= 1; i++) {
      rod(face, ink, [0, 0.72, 0], [i * 0.691, 1.51, 0], 0.049);
      oval(face, '#19af83', i * 0.691, 1.51, 0, 0.223);
    }
  oval(face, flamingo ? '#ffd4bb' : amber, 0, -0.14, 1.071, 0.457, 0.291, crane ? 1.381 : 0.696);
  if (flamingo) oval(face, ink, 0, -0.372, 1.553, 0.367, 0.307, 0.454).rotation.x = 0.64;
  t.position.set(0, y, -s * 1.22);
  if (peacock) {
    for (let i = -8; i <= 8; i++) {
      const a = i * 0.155,
        len = 1.81 - 0.28 * a * a;
      const f = group(t, 0, 0.072, -Math.abs(i) * 0.017);
      f.rotation.z = a;
      oval(f, i % 2 ? '#139579' : '#33b68d', 0, len * 0.515, 0, 0.183, len * 0.58, 0.049);
      oval(f, '#ffcd5e', 0, len * 0.88, 0.046, 0.133, 0.177, 0.031);
      oval(f, '#178fb5', 0, len * 0.88, 0.067, 0.097, 0.13, 0.029);
      oval(f, '#2b417f', 0, len * 0.86, 0.094, 0.053, 0.069, 0.024);
      bake(f);
    }
  } else oval(t, ostrich ? white : c, 0, 0.069, 0, s * 0.59, s * 0.436, s * 0.721);
}

function smallBird(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const owl = id === 'owl',
    penguin = id === 'penguin',
    duck = id === 'duckling',
    flying = id === 'pigeon';
  const color = owl
    ? '#936043'
    : penguin
      ? v === 'chick'
        ? '#8295b0'
        : '#253452'
      : duck
        ? '#ffd356'
        : white;
  const y = owl ? 0.338 : penguin ? 0.486 : duck ? 0.199 : 0;
  const size = owl ? 0.323 : penguin ? 0.305 : duck ? 0.287 : 0.207;
  oval(b, color, 0, y, 0, size, penguin ? 0.445 : size * 0.91, size * (owl || penguin ? 0.891 : 1.33));
  if (owl || penguin) {
    oval(b, milk, 0, y, 0.119, size * 0.88, penguin ? 0.383 : 0.263, size * 0.653);
    legs(r, amber, amber, 0.129, 0, 0.21, 0.087, true);
    for (const leg of r.legs) oval(leg, amber, 0, -0.151, 0.065, 0.106, 0.059, 0.151);
  }
  wings(
    r,
    flying ? '#b8c4db' : duck ? '#ffb73c' : color,
    size * 0.84,
    y + 0.114,
    0,
    flying ? 0.283 : 0.079,
    flying ? 0.049 : penguin ? 0.201 : 0.119,
    flying ? 0.133 : 0.224
  );
  h.position.set(0, penguin ? 0.854 : owl ? 0.652 : duck ? 0.482 : 0.168, flying || duck ? 0.234 : 0.025);
  const s = owl ? 0.328 : penguin ? 0.253 : duck ? 0.226 : 0.156;
  h.scale.setScalar(s);
  oval(h, color, 0, 0, 0, 1, 0.923, 0.951);
  if (owl || penguin)
    for (const d of sides) {
      oval(h, milk, d * 0.387, 0.024, 0.651, 0.466, 0.549, 0.28);
      if (owl) oval(h, color, d * 0.71, 0.63, 0, 0.223, 0.418, 0.224).rotation.z = -d * 0.532;
    }
  eyes(r, h, 0.452, 0.053, owl || penguin ? 0.921 : 0.826, owl ? 0.282 : 0.174);
  oval(h, amber, 0, -0.173, 1.001, duck ? 0.523 : 0.291, 0.178, 0.372);
  if (flying || duck) {
    t.position.set(0, y, -size * 1.18);
    oval(t, color, 0, 0.088, -0.04, 0.129, 0.075, 0.189).rotation.x = 0.369;
  }
}

function marine(r, id, v) {
  const { bodyPivot: b, headPivot: h, tailPivot: t } = r;
  const seal = id === 'seal',
    c = seal ? '#acbecd' : v === 'gold' ? '#ffa62e' : white;
  const accent = seal ? '#879fb5' : '#f44930',
    y = seal ? 0.372 : 0.172;
  oval(b, c, 0, y, 0, seal ? 0.472 : 0.172, y, seal ? 0.726 : 0.413);
  wings(
    r,
    accent,
    seal ? 0.37 : 0.141,
    y * 0.87,
    0,
    seal ? 0.185 : 0.09,
    seal ? 0.079 : 0.033,
    seal ? 0.249 : 0.112
  );
  h.position.set(0, seal ? 0.592 : y, seal ? 0.52 : 0.239);
  const s = seal ? 0.312 : 0.143;
  oval(h, c, 0, 0, 0, s, s, s);
  eyes(r, h, s * 0.473, s * 0.129, s * 0.849, s * 0.156);
  if (seal) {
    muzzle(h, -0.054, 0.294, 0.12);
    for (const d of sides)
      for (let i = -1; i <= 1; i++) {
        rod(h, '#664e45', [d * 0.12, -0.058, 0.337], [d * 0.305, -0.05 + 0.038 * i, 0.338], 0.006);
      }
  } else for (let i = 0; i < 3; i++) oval(b, accent, 0, 0.274, -0.181 + i * 0.164, 0.125, 0.084, 0.078);
  t.position.set(0, y * 0.756, seal ? -0.548 : -0.331);
  for (const d of sides) {
    const f = oval(t, accent, d * 0.081, 0, -0.129, 0.078, 0.056, 0.214);
    f.rotation.y = -d * 0.535;
    if (!seal) t.rotation.z = Math.PI / 2;
  }
}

const species = {
  giraffe: ungulate,
  zebra: ungulate,
  sika_deer: ungulate,
  alpaca: ungulate,
  lion: predator,
  arctic_fox: predator,
  red_fox: predator,
  polar_bear: predator,
  elephant,
  hippo: bathers,
  capybara: bathers,
  sea_otter: bathers,
  meerkat: cub,
  panda: cub,
  red_panda: cub,
  golden_monkey: cub,
  squirrel: little,
  hedgehog: little,
  lop_rabbit: little,
  crane: bird,
  flamingo: bird,
  swan: bird,
  ostrich: bird,
  peacock: bird,
  penguin: smallBird,
  pigeon: smallBird,
  owl: smallBird,
  duckling: smallBird,
  koi: marine,
  seal: marine,
};
export function buildWildAnimalModel(id, variant) {
  const root = new T.Group(),
    bodyPivot = group(root);
  const r = {
    root,
    bodyPivot,
    headPivot: group(bodyPivot),
    tailPivot: group(bodyPivot),
    legs: [],
    arms: [],
    wings: [],
  };
  species[id](r, id, variant);
  function finish(g) {
    for (const child of g.children) if (child.isGroup) finish(child);
    bake(g);
  }
  finish(bodyPivot);
  // Sample the actual baked sole (including toes) once. Motion then uses two lookups per leg.
  for (const leg of r.legs) {
    const verts = leg.children[0].geometry.attributes.position;
    leg.userData.sole = Float32Array.from({ length: 81 }, (_, i) => {
      const angle = (i - 40) / 100,
        c = Math.cos(angle),
        s = Math.sin(angle);
      let depth = 0;
      for (let j = 0; j < verts.count; j++)
        depth = Math.max(depth, s * verts.getZ(j) - c * verts.getY(j));
      return depth;
    });
  }
  const bounds = new T.Box3().setFromObject(root, true);
  r.size = bounds.getSize(new T.Vector3());
  r.center = bounds.getCenter(new T.Vector3());
  return r;
}
