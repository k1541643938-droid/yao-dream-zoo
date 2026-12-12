import * as THREE from 'three';
import { toyMat, addPart, addCuteBeadEyes } from './modelHelpers.js';

/**
 * 5 大主题生态园区 × 30 种精致圆润 Low-Poly 动物手办程序化建模工厂
 * 每只都自带独立可动部件（headPivot / tailPivot / wings / trunk / legs），确保全园活灵活现！
 */

export function buildWildAnimalModel(speciesId, variant = 'default') {
  switch (speciesId) {
    // 1. 阳光非洲草原
    case 'giraffe':
      return buildGiraffe();
    case 'elephant':
      return buildElephant();
    case 'lion':
      return buildLion(variant === 'male');
    case 'zebra':
      return buildZebra();
    case 'hippo':
      return buildHippo();
    case 'ostrich':
      return buildOstrich();
    case 'meerkat':
      return buildMeerkat();

    // 2. 翠竹云雾熊猫谷
    case 'panda':
      return buildPanda(variant);
    case 'red_panda':
      return buildRedPanda();
    case 'golden_monkey':
      return buildGoldenMonkey();
    case 'sika_deer':
      return buildSikaDeer(variant === 'stag');
    case 'crane':
      return buildCrane();

    // 3. 温泉湿地与水豚乐园
    case 'capybara':
      return buildCapybara(variant !== 'baby');
    case 'flamingo':
      return buildFlamingo();
    case 'swan':
      return buildSwan();
    case 'sea_otter':
      return buildSeaOtter();
    case 'duckling':
      return buildDuck(variant === 'mama');
    case 'koi':
      return buildKoi(variant);

    // 4. 极地冰川企鹅湾
    case 'penguin':
      return buildPenguin(variant === 'chick');
    case 'polar_bear':
      return buildPolarBear();
    case 'seal':
      return buildSeal();
    case 'arctic_fox':
      return buildFox('#fbfdff', '#eef6fa');

    // 5. 童话森林与鸟语林
    case 'alpaca':
      return buildAlpaca(variant === 'brown');
    case 'lop_rabbit':
      return buildLopRabbit(variant);
    case 'red_fox':
      return buildFox('#df713b', '#faf6ef');
    case 'hedgehog':
      return buildHedgehog();
    case 'squirrel':
      return buildSquirrel();
    case 'owl':
      return buildOwl();
    case 'peacock':
      return buildPeacock();
    case 'pigeon':
      return buildPigeon();
    default:
      return buildAlpaca(false);
  }
}

function makeRig() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  const tailPivot = new THREE.Group();
  root.add(bodyPivot);
  return { root, bodyPivot, headPivot, tailPivot, legs: [], wings: [] };
}

// ===========================================================================
// 1. 阳光非洲草原
// ===========================================================================
function buildGiraffe() {
  const rig = makeRig();
  const coat = toyMat('#f2c76e');
  const spot = toyMat('#a66332');
  const cream = toyMat('#fff2cf');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.65, 12, 10), coat, [0, 1.55, 0], [0, 0, 0], [0.85, 0.9, 1.35]);
  // 身上温暖斑点
  [
    [0.45, 1.65, 0.2], [-0.45, 1.6, -0.15], [0.35, 1.5, -0.45], [-0.35, 1.7, 0.35],
  ].forEach((p) => addPart(rig.bodyPivot, new THREE.SphereGeometry(0.18, 8, 6), spot, p));

  // 四条大长腿
  [[-0.3, 0.78, 0.5], [0.3, 0.78, 0.5], [-0.3, 0.78, -0.5], [0.3, 0.78, -0.5]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y * 1.6, z);
    addPart(lg, new THREE.CylinderGeometry(0.11, 0.08, 1.3, 7), coat, [0, -0.62, 0]);
    addPart(lg, new THREE.CylinderGeometry(0.085, 0.09, 0.14, 7), spot, [0, -1.24, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  // 修长颈部（以脖子根为枢纽，可低头吃金合欢树叶！）
  rig.headPivot.position.set(0, 1.95, 0.55);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.18, 0.28, 2.35, 9), coat, [0, 1.1, 0.25], [0.22, 0, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.14, 7, 6), spot, [0.15, 0.9, 0.25]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.12, 7, 6), spot, [-0.14, 1.5, 0.36]);
  // 头与小犄角
  const head = new THREE.Group();
  head.position.set(0, 2.28, 0.55);
  addPart(head, new THREE.SphereGeometry(0.28, 10, 8), coat, [0, 0, 0], [0, 0, 0], [0.9, 0.85, 1.35]);
  addPart(head, new THREE.SphereGeometry(0.16, 8, 6), cream, [0, -0.05, 0.28]);
  [-0.1, 0.1].forEach((x) => {
    addPart(head, new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), spot, [x, 0.26, -0.05]);
    addPart(head, new THREE.SphereGeometry(0.055, 6, 6), spot, [x, 0.37, -0.05]);
  });
  addCuteBeadEyes(head, 0.16, 0.05, 0.18, 0.052);
  rig.headPivot.add(head);

  return rig;
}

function buildElephant() {
  const rig = makeRig();
  const grey = toyMat('#949da8');
  const innerEar = toyMat('#d9b2b5');
  const ivory = toyMat('#fff8e6');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(1.05, 14, 12), grey, [0, 1.28, 0], [0, 0, 0], [0.95, 0.92, 1.2]);
  // 粗壮柱形四腿
  [[-0.5, 0.72, 0.58], [0.5, 0.72, 0.58], [-0.5, 0.72, -0.58], [0.5, 0.72, -0.58]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.26, 0.28, 0.78, 9), grey, [0, -0.35, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.52, 1.05);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.68, 12, 10), grey);
  addCuteBeadEyes(rig.headPivot, 0.34, 0.12, 0.54, 0.072);

  // 扇子般大耳朵
  [-0.7, 0.7].forEach((x) => {
    addPart(rig.headPivot, new THREE.SphereGeometry(0.55, 10, 8), grey, [x, 0.05, -0.15], [0, x < 0 ? 0.35 : -0.35, 0], [0.22, 1.1, 0.92]);
    addPart(rig.headPivot, new THREE.SphereGeometry(0.38, 8, 6), innerEar, [x * 0.96, 0.02, -0.05], [0, x < 0 ? 0.35 : -0.35, 0], [0.16, 0.85, 0.75]);
  });

  // 弯弯小象牙
  [-0.24, 0.24].forEach((x) => {
    addPart(rig.headPivot, new THREE.ConeGeometry(0.075, 0.5, 7), ivory, [x, -0.22, 0.58], [1.1, 0, x < 0 ? 0.2 : -0.2]);
  });

  // 可动长鼻子（用于甩鼻喷水！）
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, -0.08, 0.58);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.45, 0.35),
    new THREE.Vector3(0, -0.82, 0.52),
    new THREE.Vector3(0, -0.68, 0.75),
  ]);
  addPart(trunkPivot, new THREE.TubeGeometry(tCurve, 12, 0.15, 8, false), grey);
  rig.headPivot.add(trunkPivot);
  rig.trunkPivot = trunkPivot;
  rig.trunkTipLocal = new THREE.Vector3(0, -0.68, 0.78);

  return rig;
}

function buildLion(isMale) {
  const rig = makeRig();
  const gold = toyMat('#e6b25c');
  const mane = toyMat('#a45c2c', { flat: true });
  const cream = toyMat('#f8e4ba');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.54, 12, 10), gold, [0, 0.72, 0], [0, 0, 0], [0.88, 0.86, 1.38]);
  [[-0.26, 0.45, 0.42], [0.26, 0.45, 0.42], [-0.26, 0.45, -0.42], [0.26, 0.45, -0.42]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.13, 0.11, 0.48, 8), gold, [0, -0.22, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 0.96, 0.66);
  rig.bodyPivot.add(rig.headPivot);
  if (isMale) {
    // 太阳花蓬松大鬃毛
    addPart(rig.headPivot, new THREE.DodecahedronGeometry(0.56, 1), mane, [0, 0.02, -0.05], [0, 0, 0], [1.08, 1.05, 0.75]);
  }
  addPart(rig.headPivot, new THREE.SphereGeometry(0.36, 12, 10), gold, [0, 0, 0.12]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.17, 8, 6), cream, [0, -0.08, 0.4], [0, 0, 0], [1.15, 0.8, 0.85]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.06, 6, 6), toyMat('#543424'), [0, -0.02, 0.52]);
  [-0.24, 0.24].forEach((x) => addPart(rig.headPivot, new THREE.SphereGeometry(0.11, 8, 6), gold, [x, 0.28, 0.05]));
  addCuteBeadEyes(rig.headPivot, 0.15, 0.07, 0.41, 0.052);

  rig.tailPivot.position.set(0, 0.78, -0.72);
  addPart(rig.tailPivot, new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6), gold, [0, -0.1, -0.25], [1.1, 0, 0]);
  addPart(rig.tailPivot, new THREE.SphereGeometry(0.1, 8, 6), mane, [0, -0.22, -0.56]);
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

function buildZebra() {
  const rig = makeRig();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f8f5';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#232428';
  for (let x = 0; x < 128; x += 18) ctx.fillRect(x, 0, 8, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const stripeMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  const darkMat = toyMat('#232428');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.48, 12, 10), stripeMat, [0, 0.88, 0], [0, 0, 0], [0.85, 0.88, 1.38]);
  [[-0.22, 0.6, 0.4], [0.22, 0.6, 0.4], [-0.22, 0.6, -0.4], [0.22, 0.6, -0.4]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.088, 0.072, 0.62, 7), stripeMat, [0, -0.3, 0]);
    addPart(lg, new THREE.CylinderGeometry(0.075, 0.08, 0.09, 7), darkMat, [0, -0.58, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.15, 0.56);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.16, 0.24, 0.62, 8), stripeMat, [0, 0.22, 0.08], [0.35, 0, 0]);
  addPart(rig.headPivot, new THREE.BoxGeometry(0.07, 0.55, 0.12), darkMat, [0, 0.28, -0.06], [0.35, 0, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.24, 10, 8), stripeMat, [0, 0.52, 0.26], [0, 0, 0], [0.85, 0.85, 1.35]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.15, 8, 6), darkMat, [0, 0.48, 0.52]);
  addCuteBeadEyes(rig.headPivot, 0.14, 0.56, 0.36, 0.045);
  return rig;
}

function buildHippo() {
  const rig = makeRig();
  const purpleGrey = toyMat('#8c7f99');
  const pink = toyMat('#dba2b0');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.88, 14, 12), purpleGrey, [0, 0.52, 0], [0, 0, 0], [1.05, 0.82, 1.35]);
  rig.headPivot.position.set(0, 0.72, 0.95);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.5, 12, 10), purpleGrey, [0, 0.02, 0], [0, 0, 0], [1.05, 0.85, 1.18]);
  addPart(rig.headPivot, new THREE.BoxGeometry(0.68, 0.36, 0.52), purpleGrey, [0, -0.1, 0.42]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.1, 8, 6), pink, [-0.28, 0.38, -0.15]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.1, 8, 6), pink, [0.28, 0.38, -0.15]);
  addCuteBeadEyes(rig.headPivot, 0.26, 0.22, 0.28, 0.065);
  return rig;
}

function buildOstrich() {
  const rig = makeRig();
  const dark = toyMat('#2d2e33');
  const white = toyMat('#faf8f2');
  const peach = toyMat('#e6b49e');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.5, 12, 10), dark, [0, 1.15, 0], [0, 0, 0], [0.85, 0.82, 1.25]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.28, 8, 6), white, [0, 1.22, -0.58]);
  [-0.18, 0.18].forEach((x) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0.9, 0);
    addPart(lg, new THREE.CylinderGeometry(0.055, 0.045, 0.92, 6), peach, [0, -0.45, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.38, 0.42);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.065, 0.085, 1.05, 7), peach, [0, 0.5, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.15, 10, 8), peach, [0, 1.05, 0.06]);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.065, 0.22, 6), toyMat('#e8a348'), [0, 1.02, 0.24], [Math.PI / 2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.1, 1.08, 0.14, 0.042);
  return rig;
}

function buildMeerkat() {
  const rig = makeRig();
  const sand = toyMat('#d6b482');
  const dark = toyMat('#473526');

  // 标志性直立放哨姿势！
  addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.14, 0.42, 6, 10), sand, [0, 0.38, 0]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.12, 8, 6), toyMat('#f2dec0'), [0, 0.34, 0.09], [0, 0, 0], [0.9, 1.3, 0.6]);
  // 贴在肚皮上的小前爪
  [-0.11, 0.11].forEach((x) => addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.035, 0.14, 4, 6), sand, [x, 0.42, 0.14], [0.6, 0, 0]));
  // 撑地小尾巴
  addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.03, 0.02, 0.42, 6), dark, [0, 0.14, -0.18], [-0.8, 0, 0]);

  rig.headPivot.position.set(0, 0.72, 0.02);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.145, 10, 8), sand, [0, 0, 0], [0, 0, 0], [1.05, 0.92, 1.1]);
  // 黑眼圈墨镜效果
  [-0.065, 0.065].forEach((x) => addPart(rig.headPivot, new THREE.SphereGeometry(0.045, 6, 6), dark, [x, 0.02, 0.12]));
  addCuteBeadEyes(rig.headPivot, 0.065, 0.025, 0.15, 0.026);
  return rig;
}

// ===========================================================================
// 2. 翠竹云雾熊猫谷
// ===========================================================================
function buildPanda(variant) {
  const rig = makeRig();
  const white = toyMat('#fbfbf8');
  const black = toyMat('#1e2024');
  const bambooMat = toyMat('#64b552');

  // 圆滚滚坐姿糯米团子
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.58, 14, 12), white, [0, 0.52, 0], [0, 0, 0], [1.06, 0.98, 1.0]);
  // 标志性黑色肩带
  addPart(rig.bodyPivot, new THREE.TorusGeometry(0.45, 0.16, 8, 16), black, [0, 0.74, 0.02], [Math.PI / 2, 0, 0]);
  // 黑胖手脚
  [[-0.36, 0.22, 0.36], [0.36, 0.22, 0.36]].forEach(([x, y, z]) => {
    addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), black, [x, y, z], [0, 0, 0], [0.9, 0.8, 1.25]);
  });
  [-0.4, 0.4].forEach((x) => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.68, 0.24);
    addPart(arm, new THREE.CapsuleGeometry(0.13, 0.28, 6, 8), black, [0, -0.05, 0.16], [1.1, 0, x < 0 ? -0.35 : 0.35]);
    rig.bodyPivot.add(arm);
    rig.legs.push(arm);
  });

  if (variant === 'eating') {
    // 抱着鲜嫩大竹子干饭！
    addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.055, 0.06, 0.95, 7), bambooMat, [0.05, 0.65, 0.56], [0.15, 0, -0.45]);
  }

  rig.headPivot.position.set(0, 1.08, 0.1);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.42, 14, 12), white, [0, 0, 0], [0, 0, 0], [1.12, 0.96, 1.0]);
  [-0.3, 0.3].forEach((x) => addPart(rig.headPivot, new THREE.SphereGeometry(0.14, 8, 8), black, [x, 0.32, -0.04]));
  // 可爱黑眼圈
  [-0.15, 0.15].forEach((x) => addPart(rig.headPivot, new THREE.SphereGeometry(0.105, 8, 8), black, [x, 0.04, 0.34], [0, 0, x < 0 ? 0.3 : -0.3], [1.1, 0.85, 0.5]));
  addCuteBeadEyes(rig.headPivot, 0.15, 0.05, 0.38, 0.044);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.055, 6, 6), black, [0, -0.06, 0.42]);
  return rig;
}

function buildRedPanda() {
  const rig = makeRig();
  const rust = toyMat('#d46032');
  const dark = toyMat('#2d201c');
  const white = toyMat('#fff7ee');

  // 站立举爪卖萌造型！
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), rust, [0, 0.5, 0], [0, 0, 0], [0.95, 1.25, 0.92]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.24, 10, 8), dark, [0, 0.46, 0.14], [0, 0, 0], [0.95, 1.1, 0.65]);
  // 站立小黑脚
  [-0.14, 0.14].forEach((x) => addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.08, 0.16, 4, 8), dark, [x, 0.14, 0.04]));
  // 高高举起卖萌的毛绒前爪！
  [-0.3, 0.3].forEach((x) => {
    const paw = new THREE.Group();
    paw.position.set(x, 0.72, 0.08);
    addPart(paw, new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), dark, [x * 0.25, 0.14, 0.08], [-0.4, 0, x < 0 ? 0.45 : -0.45]);
    rig.bodyPivot.add(paw);
    rig.legs.push(paw);
  });

  rig.headPivot.position.set(0, 0.96, 0.06);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.26, 12, 10), rust, [0, 0, 0], [0, 0, 0], [1.14, 0.94, 0.96]);
  // 白色小脸蛋 & 白色耳缘
  addPart(rig.headPivot, new THREE.SphereGeometry(0.14, 8, 6), white, [0, -0.06, 0.2], [0, 0, 0], [1.25, 0.85, 0.7]);
  [-0.2, 0.2].forEach((x) => {
    addPart(rig.headPivot, new THREE.ConeGeometry(0.09, 0.18, 6), white, [x, 0.23, 0], [0, 0, x < 0 ? 0.35 : -0.35]);
    addPart(rig.headPivot, new THREE.SphereGeometry(0.042, 6, 6), white, [x * 0.55, 0.12, 0.23]);
  });
  addCuteBeadEyes(rig.headPivot, 0.11, 0.04, 0.23, 0.038);

  // 蓬松环纹大尾巴
  rig.tailPivot.position.set(0, 0.24, -0.26);
  for (let i = 0; i < 5; i++) {
    addPart(rig.tailPivot, new THREE.SphereGeometry(0.125 - i * 0.008, 8, 6), i % 2 === 0 ? rust : toyMat('#7d351d'), [0, 0.05 + i * 0.05, -0.14 - i * 0.15]);
  }
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

function buildGoldenMonkey() {
  const rig = makeRig();
  const gold = toyMat('#f2ad43');
  const cream = toyMat('#ffe4a3');
  const blueFace = toyMat('#a4c8e1');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), gold, [0, 0.54, 0], [0, 0, 0], [0.9, 1.18, 0.95]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.22, 10, 8), cream, [0, 0.52, 0.15]);
  [-0.18, 0.18].forEach((x) => {
    addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.065, 0.26, 4, 6), gold, [x, 0.2, 0.08]);
  });

  rig.headPivot.position.set(0, 0.95, 0.05);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.DodecahedronGeometry(0.28, 1), gold);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.18, 10, 8), blueFace, [0, -0.02, 0.15], [0, 0, 0], [1.05, 0.95, 0.72]);
  addCuteBeadEyes(rig.headPivot, 0.08, 0.04, 0.26, 0.036);

  rig.tailPivot.position.set(0, 0.34, -0.28);
  const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.25, -0.35), new THREE.Vector3(0.15, 0.65, -0.45)]);
  addPart(rig.tailPivot, new THREE.TubeGeometry(tc, 10, 0.045, 6, false), gold);
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

function buildSikaDeer(isStag) {
  const rig = makeRig();
  const fawn = toyMat('#cc884b');
  const white = toyMat('#fffaf0');
  const antlerMat = toyMat('#8c6b4a');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.45, 12, 10), fawn, [0, 0.85, 0], [0, 0, 0], [0.85, 0.85, 1.38]);
  // 背部雪白梅花斑点
  [[-0.28, 1.05, 0.15], [0.28, 1.02, -0.1], [0.22, 1.08, 0.22], [-0.24, 1.0, -0.28], [0, 1.18, -0.05]].forEach((p) => {
    addPart(rig.bodyPivot, new THREE.SphereGeometry(0.075, 6, 6), white, p);
  });
  [[-0.2, 0.58, 0.38], [0.2, 0.58, 0.38], [-0.2, 0.58, -0.38], [0.2, 0.58, -0.38]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.068, 0.052, 0.6, 7), fawn, [0, -0.28, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.15, 0.52);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.13, 0.18, 0.52, 8), fawn, [0, 0.2, 0.06], [0.25, 0, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.22, 10, 8), fawn, [0, 0.46, 0.2], [0, 0, 0], [0.88, 0.88, 1.28]);
  [-0.18, 0.18].forEach((x) => addPart(rig.headPivot, new THREE.ConeGeometry(0.07, 0.22, 6), fawn, [x, 0.58, 0.1], [0, 0, x < 0 ? 0.55 : -0.55]));
  if (isStag) {
    [-0.1, 0.1].forEach((x) => {
      addPart(rig.headPivot, new THREE.CylinderGeometry(0.025, 0.03, 0.42, 6), antlerMat, [x * 1.4, 0.78, 0.15], [0, 0, x < 0 ? 0.3 : -0.3]);
      addPart(rig.headPivot, new THREE.CylinderGeometry(0.02, 0.022, 0.22, 5), antlerMat, [x * 2.1, 0.86, 0.22], [0.4, 0, x < 0 ? 0.7 : -0.7]);
    });
  }
  addCuteBeadEyes(rig.headPivot, 0.13, 0.49, 0.31, 0.042);
  return rig;
}

function buildCrane() {
  const rig = makeRig();
  const white = toyMat('#ffffff');
  const black = toyMat('#23252a');
  const red = toyMat('#e63946');
  const beakMat = toyMat('#f2c14e');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), white, [0, 0.96, 0], [0, 0, 0], [0.82, 0.78, 1.38]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.26, 10, 8), black, [0, 0.98, -0.35], [0, 0, 0], [0.75, 0.68, 0.9]);
  [-0.1, 0.1].forEach((x) => addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.028, 0.025, 0.85, 6), black, [x, 0.42, 0]));

  rig.headPivot.position.set(0, 1.15, 0.34);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.055, 0.072, 0.62, 8), white, [0, 0.3, 0.04]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.11, 10, 8), white, [0, 0.64, 0.08]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.055, 8, 6), red, [0, 0.74, 0.08]); // 朱红丹顶！
  addPart(rig.headPivot, new THREE.ConeGeometry(0.036, 0.26, 6), beakMat, [0, 0.63, 0.26], [Math.PI / 2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.075, 0.66, 0.14, 0.025);
  return rig;
}

// ===========================================================================
// 3. 温泉湿地与水豚乐园
// ===========================================================================
function buildCapybara(withOrange) {
  const rig = makeRig();
  const brown = toyMat('#a67953');
  const darkBrown = toyMat('#6b4b32');
  const orangeMat = toyMat('#ff9922', { roughness: 0.45 });
  const leafMat = toyMat('#54a848');

  // 佛系圆润胖水豚躯干（半泡在温泉水中）
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.5, 14, 12), brown, [0, 0.38, 0], [0, 0, 0], [0.95, 0.85, 1.35]);
  rig.headPivot.position.set(0, 0.64, 0.56);
  rig.bodyPivot.add(rig.headPivot);
  // 标志性方圆敦厚水豚大脸！
  addPart(rig.headPivot, new THREE.BoxGeometry(0.42, 0.38, 0.54), brown, [0, 0.02, 0.12]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.24, 10, 8), brown, [0, 0.02, 0.02], [0, 0, 0], [0.95, 0.9, 1.2]);
  // 佛系眯眯眼（细长温柔线条）
  [-0.18, 0.18].forEach((x) => {
    addPart(rig.headPivot, new THREE.BoxGeometry(0.08, 0.022, 0.03), darkBrown, [x, 0.08, 0.36]);
    addPart(rig.headPivot, new THREE.SphereGeometry(0.068, 7, 6), darkBrown, [x * 1.15, 0.21, -0.05]);
  });

  // 灵魂标配：头顶稳稳顶着一颗可爱小橘子！🍊
  if (withOrange) {
    addPart(rig.headPivot, new THREE.SphereGeometry(0.145, 10, 8), orangeMat, [0, 0.34, 0.12], [0, 0, 0], [1.05, 0.88, 1.05]);
    addPart(rig.headPivot, new THREE.BoxGeometry(0.08, 0.025, 0.12), leafMat, [0.05, 0.47, 0.12], [0.2, 0.4, 0]);
  }
  return rig;
}

function buildFlamingo() {
  const rig = makeRig();
  const pink = toyMat('#ff85a2');
  const darkTip = toyMat('#29292e');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), pink, [0, 1.02, 0], [0, 0, 0], [0.82, 0.82, 1.25]);
  // 经典单脚站立 + 另一条蜷起
  addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.028, 0.024, 0.92, 6), pink, [0, 0.46, 0]);
  addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.025, 0.022, 0.42, 6), pink, [0.12, 0.68, 0.06], [0.7, 0, -0.3]);

  rig.headPivot.position.set(0, 1.18, 0.3);
  rig.bodyPivot.add(rig.headPivot);
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.25, 0.16),
    new THREE.Vector3(0, 0.56, -0.05),
    new THREE.Vector3(0, 0.72, 0.12),
  ]);
  addPart(rig.headPivot, new THREE.TubeGeometry(sCurve, 12, 0.052, 7, false), pink);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.105, 8, 8), pink, [0, 0.74, 0.16]);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.048, 0.18, 6), darkTip, [0, 0.68, 0.28], [2.2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.072, 0.76, 0.21, 0.024);
  return rig;
}

function buildSwan() {
  const rig = makeRig();
  const white = toyMat('#ffffff');
  const beak = toyMat('#ff9436');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.42, 12, 10), white, [0, 0.24, 0], [0, 0, 0], [0.85, 0.72, 1.38]);
  rig.headPivot.position.set(0, 0.4, 0.42);
  rig.bodyPivot.add(rig.headPivot);
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.26, 0.08),
    new THREE.Vector3(0, 0.55, -0.06),
    new THREE.Vector3(0, 0.66, 0.14),
  ]);
  addPart(rig.headPivot, new THREE.TubeGeometry(neckCurve, 12, 0.065, 8, false), white);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.115, 8, 8), white, [0, 0.66, 0.18]);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.045, 0.16, 6), beak, [0, 0.64, 0.32], [Math.PI / 2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.075, 0.68, 0.22, 0.025);
  return rig;
}

function buildSeaOtter() {
  const rig = makeRig();
  const brown = toyMat('#856046');
  const cream = toyMat('#e6d4be');
  const shellMat = toyMat('#ffccd5');

  // 躺平仰泳姿！
  addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.24, 0.52, 8, 10), brown, [0, 0.16, 0], [Math.PI / 2, 0, 0]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), cream, [0, 0.3, 0.02], [0, 0, 0], [0.9, 0.6, 1.3]);
  // 肚皮上抱着粉红小贝壳
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.12, 8, 6), shellMat, [0, 0.43, 0.04], [0, 0, 0], [1.1, 0.5, 1.0]);
  // 扬起的小爪子
  [-0.22, 0.22].forEach((x) => {
    const p = addPart(rig.bodyPivot, new THREE.SphereGeometry(0.08, 7, 6), brown, [x, 0.36, 0.12]);
    rig.legs.push(p);
  });

  rig.headPivot.position.set(0, 0.28, 0.42);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.21, 10, 8), cream);
  addCuteBeadEyes(rig.headPivot, 0.09, 0.14, 0.1, 0.034);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.04, 6, 6), toyMat('#2e201a'), [0, 0.18, 0.02]);
  return rig;
}

function buildDuck(isMama) {
  const rig = makeRig();
  const yellow = toyMat(isMama ? '#fff7d6' : '#ffe04d');
  const beak = toyMat('#ff8c2e');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), yellow, [0, 0.2, 0], [0, 0, 0], [0.95, 0.82, 1.25]);
  rig.headPivot.position.set(0, 0.44, 0.26);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.21, 10, 8), yellow);
  addPart(rig.headPivot, new THREE.BoxGeometry(0.16, 0.07, 0.18), beak, [0, -0.02, 0.22]);
  addCuteBeadEyes(rig.headPivot, 0.11, 0.05, 0.15, 0.036);
  return rig;
}

function buildKoi(variant) {
  const rig = makeRig();
  const mainMat = toyMat(variant === 'gold' ? '#ffb703' : '#ffffff');
  const accentMat = toyMat('#f2542d');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), mainMat, [0, 0.18, 0], [0, 0, 0], [0.7, 0.75, 1.85]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.14, 8, 6), accentMat, [0, 0.22, 0.12], [0, 0, 0], [0.85, 0.7, 1.1]);
  rig.tailPivot.position.set(0, 0.18, -0.34);
  addPart(rig.tailPivot, new THREE.ConeGeometry(0.16, 0.28, 4), accentMat, [0, 0, -0.1], [Math.PI / 2, 0, 0], [0.35, 1, 1]);
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

// ===========================================================================
// 4. 极地冰川企鹅湾
// ===========================================================================
function buildPenguin(isChick) {
  const rig = makeRig();
  const coat = toyMat(isChick ? '#b8c4cf' : '#252b36');
  const belly = toyMat('#ffffff');
  const gold = toyMat('#f6b73c');
  const beak = toyMat('#f58a2c');

  addPart(rig.bodyPivot, new THREE.CapsuleGeometry(0.28, 0.46, 8, 12), coat, [0, 0.48, 0]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.25, 10, 8), belly, [0, 0.44, 0.12], [0, 0, 0], [0.95, 1.25, 0.7]);
  if (!isChick) {
    // 帝企鹅颈部金黄渐变围领
    addPart(rig.bodyPivot, new THREE.SphereGeometry(0.19, 8, 8), gold, [0, 0.74, 0.13], [0, 0, 0], [1.05, 0.55, 0.7]);
  }
  [-0.29, 0.29].forEach((x) => {
    const wing = addPart(rig.bodyPivot, new THREE.BoxGeometry(0.08, 0.4, 0.16), coat, [x, 0.54, 0], [0, 0, x < 0 ? 0.22 : -0.22]);
    rig.wings.push(wing);
  });
  [-0.12, 0.12].forEach((x) => addPart(rig.bodyPivot, new THREE.BoxGeometry(0.12, 0.06, 0.2), beak, [x, 0.04, 0.08]));

  rig.headPivot.position.set(0, 0.9, 0.02);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.22, 10, 8), coat);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.06, 0.2, 6), beak, [0, -0.02, 0.24], [Math.PI / 2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.1, 0.05, 0.18, 0.036);
  return rig;
}

function buildPolarBear() {
  const rig = makeRig();
  const snow = toyMat('#f6f9fc');
  const dark = toyMat('#1e2228');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.68, 14, 12), snow, [0, 0.76, 0], [0, 0, 0], [0.95, 0.9, 1.38]);
  [[-0.36, 0.42, 0.5], [0.36, 0.42, 0.5], [-0.36, 0.42, -0.5], [0.36, 0.42, -0.5]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.18, 0.19, 0.46, 8), snow, [0, -0.2, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.02, 0.82);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.38, 12, 10), snow, [0, 0, 0], [0, 0, 0], [0.96, 0.92, 1.2]);
  [-0.25, 0.25].forEach((x) => addPart(rig.headPivot, new THREE.SphereGeometry(0.1, 8, 6), snow, [x, 0.28, -0.06]));
  addPart(rig.headPivot, new THREE.SphereGeometry(0.07, 8, 6), dark, [0, -0.04, 0.44]);
  addCuteBeadEyes(rig.headPivot, 0.16, 0.08, 0.34, 0.048);
  return rig;
}

function buildSeal() {
  const rig = makeRig();
  const pearl = toyMat('#d9e2e8');
  const spot = toyMat('#9aa8b3');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.45, 14, 12), pearl, [0, 0.35, 0], [0, 0, 0], [0.98, 0.85, 1.48]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.18, 8, 6), spot, [0.28, 0.45, -0.1]);
  // 可动小鳍脚（用于啪啪拍肚皮！）
  [-0.4, 0.4].forEach((x) => {
    const fl = new THREE.Group();
    fl.position.set(x, 0.26, 0.2);
    addPart(fl, new THREE.BoxGeometry(0.28, 0.08, 0.22), pearl, [x < 0 ? -0.08 : 0.08, 0, 0]);
    rig.bodyPivot.add(fl);
    rig.wings.push(fl);
  });
  addPart(rig.bodyPivot, new THREE.BoxGeometry(0.36, 0.08, 0.28), pearl, [0, 0.18, -0.68]);

  rig.headPivot.position.set(0, 0.56, 0.52);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.28, 12, 10), pearl);
  addCuteBeadEyes(rig.headPivot, 0.13, 0.06, 0.23, 0.048);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.05, 6, 6), toyMat('#25272b'), [0, -0.03, 0.28]);
  return rig;
}

function buildFox(furHex, accentHex) {
  const rig = makeRig();
  const fur = toyMat(furHex);
  const white = toyMat(accentHex);

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.34, 12, 10), fur, [0, 0.48, 0], [0, 0, 0], [0.85, 0.82, 1.38]);
  [[-0.16, 0.3, 0.32], [0.16, 0.3, 0.32], [-0.16, 0.3, -0.32], [0.16, 0.3, -0.32]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.06, 0.05, 0.32, 6), fur, [0, -0.15, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 0.72, 0.44);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.24, 10, 8), fur, [0, 0, 0], [0, 0, 0], [1.05, 0.9, 1.15]);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.11, 0.26, 7), white, [0, -0.04, 0.28], [Math.PI / 2, 0, 0]);
  [-0.16, 0.16].forEach((x) => addPart(rig.headPivot, new THREE.ConeGeometry(0.09, 0.24, 6), fur, [x, 0.22, -0.02], [0, 0, x < 0 ? 0.2 : -0.2]));
  addCuteBeadEyes(rig.headPivot, 0.11, 0.05, 0.2, 0.038);

  rig.tailPivot.position.set(0, 0.5, -0.46);
  addPart(rig.tailPivot, new THREE.SphereGeometry(0.18, 10, 8), fur, [0, 0.05, -0.25], [0, 0, 0], [0.85, 0.85, 1.75]);
  addPart(rig.tailPivot, new THREE.SphereGeometry(0.13, 8, 6), white, [0, 0.06, -0.52]);
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

// ===========================================================================
// 5. 童话森林与鸟语林
// ===========================================================================
function buildAlpaca(isBrown) {
  const rig = makeRig();
  const wool = toyMat(isBrown ? '#c99363' : '#fffaf0', { roughness: 0.94, flat: true });
  const face = toyMat(isBrown ? '#edd1b4' : '#f7e5d2');

  addPart(rig.bodyPivot, new THREE.DodecahedronGeometry(0.46, 1), wool, [0, 0.85, 0], [0, 0, 0], [0.95, 0.92, 1.35]);
  [[-0.22, 0.54, 0.36], [0.22, 0.54, 0.36], [-0.22, 0.54, -0.36], [0.22, 0.54, -0.36]].forEach(([x, y, z]) => {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    addPart(lg, new THREE.CylinderGeometry(0.1, 0.08, 0.56, 7), wool, [0, -0.26, 0]);
    rig.bodyPivot.add(lg);
    rig.legs.push(lg);
  });

  rig.headPivot.position.set(0, 1.15, 0.48);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.18, 0.22, 0.72, 8), wool, [0, 0.34, 0]);
  addPart(rig.headPivot, new THREE.DodecahedronGeometry(0.28, 1), wool, [0, 0.76, 0.06]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.16, 8, 8), face, [0, 0.72, 0.24]);
  [-0.14, 0.14].forEach((x) => addPart(rig.headPivot, new THREE.ConeGeometry(0.065, 0.24, 6), wool, [x, 1.02, 0.04], [0, 0, x < 0 ? 0.15 : -0.15]));
  addCuteBeadEyes(rig.headPivot, 0.1, 0.78, 0.32, 0.04);
  return rig;
}

function buildLopRabbit(variant) {
  const rig = makeRig();
  const col = variant === 'caramel' ? '#dfa878' : variant === 'white' ? '#ffffff' : '#f7ebd4';
  const fur = toyMat(col);
  const pink = toyMat('#f7b5c4');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.28, 12, 10), fur, [0, 0.26, 0], [0, 0, 0], [0.95, 0.9, 1.2]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.1, 8, 6), toyMat('#ffffff'), [0, 0.24, -0.32]);

  rig.headPivot.position.set(0, 0.48, 0.22);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.21, 10, 8), fur);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.036, 6, 6), pink, [0, -0.02, 0.2]);
  // 标志性软绵长垂耳！
  [-0.22, 0.22].forEach((x) => {
    const ear = addPart(rig.headPivot, new THREE.CapsuleGeometry(0.062, 0.26, 4, 8), fur, [x, -0.06, -0.02], [0, 0, x < 0 ? 0.22 : -0.22]);
    rig.wings.push(ear);
  });
  addCuteBeadEyes(rig.headPivot, 0.1, 0.05, 0.16, 0.038);
  return rig;
}

function buildHedgehog() {
  const rig = makeRig();
  const spines = toyMat('#785e4b', { flat: true });
  const cream = toyMat('#f2dec4');

  addPart(rig.bodyPivot, new THREE.DodecahedronGeometry(0.28, 1), spines, [0, 0.24, -0.04], [0, 0, 0], [1.0, 0.85, 1.18]);
  rig.headPivot.position.set(0, 0.22, 0.22);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.16, 0.28, 8), cream, [0, 0, 0.1], [Math.PI / 2, 0, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.035, 6, 6), toyMat('#1e1d20'), [0, 0, 0.25]);
  addCuteBeadEyes(rig.headPivot, 0.08, 0.05, 0.12, 0.028);
  return rig;
}

function buildSquirrel() {
  const rig = makeRig();
  const rust = toyMat('#c9703a');
  const cream = toyMat('#fae8cc');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), rust, [0, 0.26, 0], [0, 0, 0], [0.9, 1.1, 1.0]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.13, 8, 6), cream, [0, 0.24, 0.11]);
  rig.headPivot.position.set(0, 0.5, 0.06);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.16, 10, 8), rust);
  [-0.1, 0.1].forEach((x) => addPart(rig.headPivot, new THREE.ConeGeometry(0.045, 0.12, 5), rust, [x, 0.16, 0]));
  addCuteBeadEyes(rig.headPivot, 0.08, 0.04, 0.13, 0.032);

  // 蓬松大问号尾！
  rig.tailPivot.position.set(0, 0.24, -0.18);
  const qCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.22, -0.22),
    new THREE.Vector3(0, 0.56, -0.18),
    new THREE.Vector3(0, 0.52, -0.02),
  ]);
  addPart(rig.tailPivot, new THREE.TubeGeometry(qCurve, 12, 0.11, 7, false), rust);
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

function buildOwl() {
  const rig = makeRig();
  const brown = toyMat('#8c6b50');
  const cream = toyMat('#f2e3c9');
  const amber = toyMat('#f2a829', { emissive: '#e08b1b', emissiveIntensity: 0.25 });

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.28, 12, 10), brown, [0, 0.3, 0], [0, 0, 0], [0.95, 1.15, 0.92]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), cream, [0, 0.26, 0.14], [0, 0, 0], [0.95, 1.05, 0.65]);

  rig.headPivot.position.set(0, 0.62, 0);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.24, 12, 10), brown, [0, 0, 0], [0, 0, 0], [1.1, 0.95, 0.96]);
  // 标志性超大圆滚滚琥珀眼
  [-0.1, 0.1].forEach((x) => {
    addPart(rig.headPivot, new THREE.SphereGeometry(0.085, 8, 8), amber, [x, 0.03, 0.2]);
    addPart(rig.headPivot, new THREE.SphereGeometry(0.045, 6, 6), toyMat('#151517'), [x, 0.03, 0.26]);
  });
  addPart(rig.headPivot, new THREE.ConeGeometry(0.045, 0.12, 5), toyMat('#f2b632'), [0, -0.04, 0.24], [Math.PI / 2, 0, 0]);
  return rig;
}

function buildPeacock() {
  const rig = makeRig();
  const royalBlue = toyMat('#1c6ea4', { roughness: 0.35, metalness: 0.18 });
  const emerald = toyMat('#26a67e', { roughness: 0.38, metalness: 0.15 });
  const gold = toyMat('#f4c644', { emissive: '#b58414', emissiveIntensity: 0.2 });

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.32, 12, 10), royalBlue, [0, 0.58, 0], [0, 0, 0], [0.85, 0.85, 1.25]);
  [-0.1, 0.1].forEach((x) => addPart(rig.bodyPivot, new THREE.CylinderGeometry(0.03, 0.025, 0.45, 6), toyMat('#b59058'), [x, 0.22, 0]));

  rig.headPivot.position.set(0, 0.8, 0.34);
  rig.bodyPivot.add(rig.headPivot);
  addPart(rig.headPivot, new THREE.CylinderGeometry(0.075, 0.1, 0.45, 8), royalBlue, [0, 0.2, 0]);
  addPart(rig.headPivot, new THREE.SphereGeometry(0.13, 10, 8), royalBlue, [0, 0.45, 0.04]);
  addPart(rig.headPivot, new THREE.ConeGeometry(0.04, 0.14, 5), toyMat('#f2b632'), [0, 0.43, 0.18], [Math.PI / 2, 0, 0]);
  addCuteBeadEyes(rig.headPivot, 0.08, 0.47, 0.11, 0.028);

  // 华丽闪耀开屏大羽扇！（可摇曳抖动）
  rig.tailPivot.position.set(0, 0.72, -0.36);
  const featherCount = 11;
  for (let i = 0; i < featherCount; i++) {
    const t = i / (featherCount - 1) - 0.5;
    const ang = t * 2.25;
    const len = 1.48 - Math.abs(t) * 0.35;
    const f = new THREE.Group();
    f.rotation.z = -ang;
    addPart(f, new THREE.BoxGeometry(0.24, len, 0.04), emerald, [0, len * 0.5, 0]);
    addPart(f, new THREE.SphereGeometry(0.11, 8, 6), gold, [0, len * 0.88, 0.03], [0, 0, 0], [0.95, 1.15, 0.4]);
    addPart(f, new THREE.SphereGeometry(0.055, 6, 6), royalBlue, [0, len * 0.88, 0.06], [0, 0, 0], [0.9, 1.1, 0.4]);
    rig.tailPivot.add(f);
  }
  rig.bodyPivot.add(rig.tailPivot);
  return rig;
}

function buildPigeon() {
  const rig = makeRig();
  const white = toyMat('#ffffff');
  const beak = toyMat('#f2a65a');

  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.2, 10, 8), white, [0, 0, 0], [0, 0, 0], [0.85, 0.75, 1.35]);
  addPart(rig.bodyPivot, new THREE.SphereGeometry(0.12, 8, 8), white, [0, 0.08, 0.24]);
  addPart(rig.bodyPivot, new THREE.ConeGeometry(0.035, 0.11, 5), beak, [0, 0.07, 0.36], [Math.PI / 2, 0, 0]);

  [-1, 1].forEach((side) => {
    const w = new THREE.Group();
    w.position.set(side * 0.14, 0.04, 0.02);
    addPart(w, new THREE.BoxGeometry(0.55, 0.04, 0.24), white, [side * 0.26, 0, 0]);
    rig.bodyPivot.add(w);
    rig.wings.push(w);
  });
  return rig;
}
