import * as THREE from 'three';
import {
  toyMat,
  velvetMat,
  addPart,
  createExpressiveEye,
  addCheekBlush,
  addCuteWMouth,
  addPawDetails,
  createVipStarBadge,
  createGreyTabbyTexture,
  createMimiHeadTexture,
  createMimiLegTexture,
  createMimiTailTexture,
  createPlushFurTexture,
} from './modelHelpers.js';

/**
 * 5 只 VIP 镇园毛孩子 — 泡泡玛特盲盒 / 动森粘土人手办级精修建模（咪咪、小黑、豆豆、小胆、大胆）
 * 严格保留全部骨骼动画钩子：bodyPivot, headPivot, tailPivot, legs (含 baseY/baseZ), ears, eyes, vipStar
 */

export function buildVipPetModel(petId) {
  switch (petId) {
    case 'mimi':
      return buildMimiCat();
    case 'xiaohei':
      return buildXiaoheiCat();
    case 'doudou':
      return buildDoudouPuppy();
    case 'xiaodan':
      return buildXiaodanPuppy();
    case 'dadan':
      return buildDadanDog();
    default:
      return buildMimiCat();
  }
}

/**
 * 创建平滑渐变粗细的弯曲小尾巴（从尾根到尾尖自然收润，无生硬切面）
 */
function buildTaperedTail(curve, baseR, tipR, mat, segs = 20, tipMat = null) {
  const g = new THREE.Group();
  const tubeGeo = new THREE.TubeGeometry(curve, segs, baseR, 10, false);
  const pos = tubeGeo.attributes.position;
  const ringVerts = 11; // radialSegments + 1
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const scaleR = THREE.MathUtils.lerp(1.0, tipR / baseR, Math.pow(t, 0.85));
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      const vx = center.x + (pos.getX(idx) - center.x) * scaleR;
      const vy = center.y + (pos.getY(idx) - center.y) * scaleR;
      const vz = center.z + (pos.getZ(idx) - center.z) * scaleR;
      pos.setXYZ(idx, vx, vy, vz);
    }
  }
  tubeGeo.computeVertexNormals();
  const m = new THREE.Mesh(tubeGeo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  addPart(g, new THREE.SphereGeometry(tipR * 1.02, 10, 8), tipMat || mat, curve.getPointAt(1).toArray());
  return g;
}

// ===========================================================================
// VIP 1：咪咪（修长灵巧暖烟灰棕稀释蓝狸花 · 512×512 手绘柔边 M 纹头贴图 & 渐变四肢/尾环纹贴图
//            · 柔和微内嵌金绿清漆杏仁眼 · 秀气奶油吻部与砖粉描边鼻 · 自然微弯雪白细胡须 · 奶油小猫爪）
// ===========================================================================
function buildMimiCat() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const warmTabbyTex = createGreyTabbyTexture();
  const mimiHeadTex = createMimiHeadTexture();
  const mimiLegTex = createMimiLegTexture();
  const mimiTailTex = createMimiTailTexture();

  // 咪咪毛发全面升级 MeshPhysicalMaterial 植绒丝绒光泽 (sheenColor: #dfd6c8)
  const tabbyBodyMat = velvetMat({ map: warmTabbyTex, roughness: 0.78, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#dfd6c8' });
  const mimiHeadMat = velvetMat({ map: mimiHeadTex, roughness: 0.76, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#dfd6c8' });
  const mimiLegMat = velvetMat({ map: mimiLegTex, roughness: 0.78, sheen: 0.7, sheenRoughness: 0.68, sheenColor: '#dfd6c8' });
  const mimiTailMat = velvetMat({ map: mimiTailTex, roughness: 0.76, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#dfd6c8' });
  const warmGreyMat = velvetMat({ color: '#857E75', roughness: 0.76, sheen: 0.7, sheenRoughness: 0.68, sheenColor: '#dfd6c8' });
  const creamBellyMat = velvetMat({ color: '#DDD5C8', roughness: 0.8, sheen: 0.74, sheenRoughness: 0.68, sheenColor: '#f5efe4' });
  const creamPawMat = velvetMat({ color: '#EAE2D6', roughness: 0.78, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#f7f2e8' });
  const earInnerFluff = velvetMat({ color: '#EFE7DC', roughness: 0.8, sheen: 0.68, sheenRoughness: 0.68, sheenColor: '#faf5ec' });
  const blackTipMat = velvetMat({ color: '#2B2825', roughness: 0.72, sheen: 0.68, sheenRoughness: 0.68, sheenColor: '#6e6862' });
  const brickPinkNose = toyMat('#C48378', { roughness: 0.36 });      // 砖粉小鼻头
  const noseOutlineMat = toyMat('#3A2E2B', { roughness: 0.36 });     // 鼻头深色细描边
  const whiteWhiskerMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.45 });

  // 1. LatheGeometry 柔滑无拼接缝隙的修长猫科优雅坐姿躯干（全贴图柔边虎斑，无凸起圆环）
  const catTorsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.35, 0.14),
    new THREE.Vector2(0.32, 0.34),
    new THREE.Vector2(0.26, 0.56),
    new THREE.Vector2(0.23, 0.7),
    new THREE.Vector2(0.14, 0.78),
    new THREE.Vector2(0.0, 0.8),
  ];
  const torsoGeo = new THREE.LatheGeometry(catTorsoPts, 26);
  addPart(bodyPivot, torsoGeo, tabbyBodyMat, [0, 0.08, -0.06], [0.22, 0, 0], [0.88, 1.0, 1.15]);

  // 奶油米白胸口与完整小肚皮绒毛 (#DDD5C8)
  addPart(bodyPivot, new THREE.CapsuleGeometry(0.175, 0.34, 10, 16), creamBellyMat, [0, 0.42, 0.16], [0.26, 0, 0], [0.94, 1.0, 0.68]);
  addPart(bodyPivot, new THREE.SphereGeometry(0.155, 16, 12), creamBellyMat, [0, 0.64, 0.24], [0, 0, 0], [0.95, 0.9, 0.66]);

  // 2. 修长高分段 Capsule 前腿（512×512 手绘柔边狸花环纹，无凸出橡皮筋圆环 + 圆润奶油小猫爪）
  const legs = [];
  [-0.138, 0.138].forEach((x) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.4, 0.31);
    legGroup.userData.baseY = 0.4;
    legGroup.userData.baseZ = 0.31;

    addPart(legGroup, new THREE.CapsuleGeometry(0.06, 0.3, 10, 16), mimiLegMat, [0, -0.19, 0]);
    // 腿部内侧浅奶油米白绒毛
    addPart(legGroup, new THREE.CapsuleGeometry(0.04, 0.26, 8, 12), creamBellyMat, [x < 0 ? 0.025 : -0.025, -0.19, 0.012]);
    // 圆润可爱的奶油小猫爪 + 精致趾缝与粉嫩小肉垫
    const paw = addPart(legGroup, new THREE.SphereGeometry(0.068, 14, 12), creamPawMat, [0, -0.362, 0.044], [0, 0, 0], [1.04, 0.64, 1.22]);
    addPawDetails(paw, '#E6A2AC', '#665D56', 0.86);
    legGroup.userData.paw = paw;
    bodyPivot.add(legGroup);
    legs.push(legGroup);
  });

  // 柔和曲线后腿（手绘狸花环纹贴图，无凸环 + 奶油后猫爪）
  [-0.208, 0.208].forEach((x) => {
    const hind = new THREE.Group();
    hind.position.set(x, 0.24, -0.24);
    addPart(hind, new THREE.SphereGeometry(0.165, 16, 14), mimiLegMat, [0, 0.06, 0], [0, 0, 0], [0.78, 0.98, 1.18]);
    addPart(hind, new THREE.SphereGeometry(0.11, 12, 10), creamBellyMat, [x < 0 ? 0.055 : -0.055, 0.02, 0.06], [0, 0, 0], [0.66, 0.85, 0.94]);
    const hpaw = addPart(hind, new THREE.SphereGeometry(0.072, 14, 12), creamPawMat, [0, -0.17, 0.16], [0, 0, 0], [0.98, 0.64, 1.28]);
    addPawDetails(hpaw, '#E6A2AC', '#665D56', 0.86);
    bodyPivot.add(hind);
    legs.push(hind);
  });

  // 3. 灵动猫头（512×512 手绘柔边 M 纹/眼尾纹/腮红贴图 + 柔和微内嵌金绿杏仁眼 + 秀气奶油吻部 + 自然微弯雪白细胡须）
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.88, 0.31);
  bodyPivot.add(headPivot);

  const mimiHeadGeo = new THREE.SphereGeometry(0.292, 32, 24);
  // 绕 Y 旋转 -PI/2 使贴图正中央 u=0.5 对齐 +Z 正脸（额头 M 纹、眼尾纹、腮红精准居中）
  mimiHeadGeo.rotateY(-Math.PI / 2);
  addPart(headPivot, mimiHeadGeo, mimiHeadMat, [0, 0, 0], [0, 0, 0], [1.05, 0.95, 0.98]);

  // 秀气精巧的奶油米白嘴套与小下巴（略微收小体积，自然融入脸部轮廓）
  addPart(headPivot, new THREE.SphereGeometry(0.106, 16, 12), creamBellyMat, [0, -0.092, 0.198], [0, 0, 0], [1.14, 0.68, 0.78]);
  addPart(headPivot, new THREE.SphereGeometry(0.062, 14, 12), creamBellyMat, [-0.052, -0.066, 0.232], [0, 0, 0], [1.04, 0.9, 0.86]);
  addPart(headPivot, new THREE.SphereGeometry(0.062, 14, 12), creamBellyMat, [0.052, -0.066, 0.232], [0, 0, 0], [1.04, 0.9, 0.86]);

  // 粉嫩黑边砖粉小鼻头 (#C48378) + 精致秀气 w 形小嘴
  addPart(headPivot, new THREE.SphereGeometry(0.034, 12, 10), noseOutlineMat, [0, -0.036, 0.284], [0, 0, 0], [1.24, 0.88, 0.62]);
  addPart(headPivot, new THREE.SphereGeometry(0.029, 12, 10), brickPinkNose, [0, -0.031, 0.291], [0, 0, 0], [1.16, 0.8, 0.68]);
  addCuteWMouth(headPivot, -0.078, 0.278, 0.042, '#573F3A');

  // 尖尖大耳朵（内侧浅米白柔软耳毛）
  [-0.188, 0.188].forEach((x) => {
    const ear = new THREE.Group();
    ear.position.set(x, 0.232, 0.01);
    ear.rotation.z = x < 0 ? 0.2 : -0.2;
    ear.rotation.x = 0.08;
    addPart(ear, new THREE.ConeGeometry(0.116, 0.285, 14), warmGreyMat, [0, 0.1, 0]);
    addPart(ear, new THREE.ConeGeometry(0.068, 0.195, 12), earInnerFluff, [0, 0.09, 0.044]);
    headPivot.add(ear);
  });

  // 温柔灵动、微微内嵌进面部弧度的金绿杏仁大眼（外圈清透橄榄绿 #8fa354 → 内圈暖琥珀金 #ecd268 + 纤细眼线 + 柔和猫竖瞳）
  const mimiEyeOpts = {
    outerHex: '#8fa354',
    midHex: '#c8bc5a',
    innerHex: '#ecd268',
    slitWidth: 14,
    slitHeight: 66,
    depthScale: 0.54,
  };
  const eyes = [];
  const leftEye = createExpressiveEye('#ecd268', 0.076, true, true, mimiEyeOpts);
  leftEye.position.set(-0.112, 0.04, 0.23);
  leftEye.rotation.y = -0.21;
  leftEye.rotation.z = 0.06;
  const rightEye = createExpressiveEye('#ecd268', 0.076, true, true, mimiEyeOpts);
  rightEye.position.set(0.112, 0.04, 0.23);
  rightEye.rotation.y = 0.21;
  rightEye.rotation.z = -0.06;
  headPivot.add(leftEye, rightEye);
  eyes.push(leftEye, rightEye);

  // 8 根略微调细、带自然舒展微弯弧度的雪白长胡须（每侧 4 根）+ 灵动眉须
  [-1, 1].forEach((side) => {
    [
      { y0: -0.036, dy: 0.022, dz: -0.035, len: 0.27 },
      { y0: -0.052, dy: 0.002, dz: -0.045, len: 0.32 },
      { y0: -0.068, dy: -0.02, dz: -0.048, len: 0.30 },
      { y0: -0.084, dy: -0.044, dz: -0.042, len: 0.24 },
    ].forEach((wh) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.072, wh.y0, 0.252),
        new THREE.Vector3(side * (0.072 + wh.len * 0.52), wh.y0 + wh.dy * 0.45 + 0.006, 0.252 + wh.dz * 0.45),
        new THREE.Vector3(side * (0.072 + wh.len), wh.y0 + wh.dy, 0.252 + wh.dz),
      ]);
      const wMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.0021, 5, false), whiteWhiskerMat);
      headPivot.add(wMesh);
    });
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, 0.142, 0.228),
      new THREE.Vector3(side * 0.145, 0.195, 0.215),
      new THREE.Vector3(side * 0.195, 0.232, 0.188),
    ]);
    headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(browCurve, 6, 0.0016, 4, false), whiteWhiskerMat));
  });

  // 4. 渐变弯曲细长手绘环纹尾巴 + 标志性深炭黑尾尖 (#2B2825，全贴图过渡无凸环)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.34, -0.45);
  bodyPivot.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.06, -0.25),
    new THREE.Vector3(0.18, 0.24, -0.45),
    new THREE.Vector3(0.14, 0.5, -0.5),
    new THREE.Vector3(0.06, 0.72, -0.44),
  ]);
  tailPivot.add(buildTaperedTail(tailCurve, 0.056, 0.042, mimiTailMat, 22, blackTipMat));

  root.scale.setScalar(1.12);
  const star = createVipStarBadge(1.48);
  root.add(star);

  return { root, bodyPivot, headPivot, tailPivot, legs, eyes, vipStar: star };
}

// ===========================================================================
// VIP 2：小黑（炭黑高级丝绒手办质感 · 温润琥珀金渐变大眼 · 柔光粉嫩耳窝 · 铃铛小项圈）
// ===========================================================================
function buildXiaoheiCat() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 小黑丝绒黑毛升级 MeshPhysicalMaterial（温暖炭灰 sheenColor: #6e6862，柔美边缘绒毛轮廓光）
  const sleekBlackTex = createPlushFurTexture('#2B2E36', '#22252C', '#1C1E24', 'rgba(135,148,170,0.026)');
  const sleekBlackMat = velvetMat({
    map: sleekBlackTex,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.74,
    sheenRoughness: 0.68,
    sheenColor: '#6e6862',
  });
  // 柔和微暖发光耳窝，特写中粉嫩软糯
  const pinkInnerEar = new THREE.MeshStandardMaterial({
    color: '#F3B2BE',
    roughness: 0.62,
    emissive: '#F3B2BE',
    emissiveIntensity: 0.08,
  });
  const darkNoseMat = toyMat('#3A3136', { roughness: 0.35 });
  const collarRedMat = toyMat('#E86F7D', { roughness: 0.48 });
  const bellGoldMat = toyMat('#FAD05A', { roughness: 0.2, metalness: 0.68 });

  // LatheGeometry 无缝圆润端坐手办躯干
  const bodyPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.36, 0.16),
    new THREE.Vector2(0.33, 0.38),
    new THREE.Vector2(0.27, 0.58),
    new THREE.Vector2(0.22, 0.72),
    new THREE.Vector2(0.13, 0.79),
    new THREE.Vector2(0.0, 0.81),
  ];
  addPart(bodyPivot, new THREE.LatheGeometry(bodyPts, 24), sleekBlackMat, [0, 0.07, -0.05], [0.18, 0, 0], [0.92, 1.0, 1.1]);

  // 可爱珊瑚红小项圈 + 闪亮金色小铃铛饰品！
  addPart(bodyPivot, new THREE.TorusGeometry(0.195, 0.032, 10, 22), collarRedMat, [0, 0.74, 0.16], [1.28, 0, 0]);
  addPart(bodyPivot, new THREE.SphereGeometry(0.062, 12, 10), bellGoldMat, [0, 0.65, 0.35]);
  addPart(bodyPivot, new THREE.TorusGeometry(0.052, 0.008, 6, 12), toyMat('#B5831B', { roughness: 0.3 }), [0, 0.65, 0.35], [Math.PI / 2, 0, 0]);

  // 优雅四爪 + 粉小肉垫
  const legs = [];
  [-0.155, 0.155].forEach((x) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0.39, 0.25);
    addPart(lg, new THREE.CapsuleGeometry(0.068, 0.28, 8, 12), sleekBlackMat, [0, -0.18, 0]);
    const paw = addPart(lg, new THREE.SphereGeometry(0.078, 12, 10), sleekBlackMat, [0, -0.34, 0.042], [0, 0, 0], [1.0, 0.66, 1.22]);
    addPawDetails(paw, '#E69FA9', '#111216', 0.92);
    bodyPivot.add(lg);
    legs.push(lg);
  });

  [-0.22, 0.22].forEach((x) => {
    const hind = new THREE.Group();
    hind.position.set(x, 0.22, -0.22);
    addPart(hind, new THREE.SphereGeometry(0.175, 14, 12), sleekBlackMat, [0, 0.04, 0], [0, 0, 0], [0.84, 0.94, 1.18]);
    const paw = addPart(hind, new THREE.SphereGeometry(0.078, 12, 10), sleekBlackMat, [0, -0.15, 0.16], [0, 0, 0], [1.0, 0.65, 1.28]);
    addPawDetails(paw, '#E69FA9', '#111216', 0.92);
    bodyPivot.add(hind);
    legs.push(hind);
  });

  // 圆润小黑头 + 柔光粉嫩耳窝 + 温润琥珀金渐变大眼 + 淡粉腮红 + w 小嘴
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.9, 0.23);
  bodyPivot.add(headPivot);

  addPart(headPivot, new THREE.SphereGeometry(0.31, 24, 18), sleekBlackMat, [0, 0, 0], [0, 0, 0], [1.06, 0.94, 0.98]);
  addPart(headPivot, new THREE.SphereGeometry(0.102, 12, 10), sleekBlackMat, [0, -0.065, 0.252], [0, 0, 0], [1.2, 0.76, 0.8]);
  addPart(headPivot, new THREE.SphereGeometry(0.034, 8, 6), darkNoseMat, [0, -0.025, 0.332], [0, 0, 0], [1.18, 0.84, 0.7]);
  addCuteWMouth(headPivot, -0.075, 0.318, 0.046, '#E4A8B2');
  addCheekBlush(headPivot, 0.185, -0.048, 0.242, '#F49FB0', 0.044);

  [-0.2, 0.2].forEach((x) => {
    const ear = new THREE.Group();
    ear.position.set(x, 0.25, 0.02);
    ear.rotation.z = x < 0 ? 0.22 : -0.22;
    ear.rotation.x = 0.1;
    addPart(ear, new THREE.ConeGeometry(0.12, 0.26, 12), sleekBlackMat, [0, 0.08, 0]);
    addPart(ear, new THREE.ConeGeometry(0.074, 0.185, 10), pinkInnerEar, [0, 0.075, 0.048]);
    headPivot.add(ear);
  });

  // 温润琥珀金渐变清漆大眼（微内嵌面部弧度，温暖通透）
  const xiaoheiEyeOpts = {
    outerHex: '#B8761E',
    midHex: '#E8B238',
    innerHex: '#FFE07A',
    slitWidth: 15,
    slitHeight: 68,
    depthScale: 0.58,
  };
  const eyes = [];
  const leftEye = createExpressiveEye('#E8B238', 0.084, true, false, xiaoheiEyeOpts);
  leftEye.position.set(-0.124, 0.044, 0.248);
  leftEye.rotation.y = -0.22;
  const rightEye = createExpressiveEye('#E8B238', 0.084, true, false, xiaoheiEyeOpts);
  rightEye.position.set(0.124, 0.044, 0.248);
  rightEye.rotation.y = 0.22;
  headPivot.add(leftEye, rightEye);
  eyes.push(leftEye, rightEye);

  const whiskerMat = new THREE.MeshBasicMaterial({ color: '#d8dbe2' });
  [-1, 1].forEach((side) => {
    [-0.02, 0.025].forEach((wy) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0012, 0.25, 4), whiskerMat);
      w.position.set(side * 0.23, -0.048 + wy, 0.246);
      w.rotation.z = Math.PI / 2 + side * (wy * 3.0);
      w.rotation.y = -side * 0.22;
      headPivot.add(w);
    });
  });

  // 灵巧细长高翘渐变黑尾
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.28, -0.44);
  bodyPivot.add(tailPivot);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.03, 0.14, -0.28),
    new THREE.Vector3(0.12, 0.45, -0.42),
    new THREE.Vector3(0.04, 0.76, -0.34),
  ]);
  tailPivot.add(buildTaperedTail(tailCurve, 0.052, 0.038, sleekBlackMat, 18));

  root.scale.setScalar(1.12);
  const star = createVipStarBadge(1.48);
  root.add(star);

  return { root, bodyPivot, headPivot, tailPivot, legs, eyes, vipStar: star };
}

// ===========================================================================
// VIP 3：豆豆（蓬松黑熊崽手办 · 细腻柔顺深炭暖灰丝绒毛 · 蓬松胸毛围脖 · 雪白小白袜与肉垫）
// ===========================================================================
function buildDoudouPuppy() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 豆豆蓬松黑熊丝绒毛升级 MeshPhysicalMaterial（温暖炭灰 sheenColor: #6e6862）
  const fluffyTex = createPlushFurTexture('#2F2A2B', '#252123', '#1E1B1D', 'rgba(92,82,78,0.03)');
  const fluffyBlack = velvetMat({
    map: fluffyTex,
    roughness: 0.88,
    metalness: 0.01,
    sheen: 0.78,
    sheenRoughness: 0.68,
    sheenColor: '#6e6862',
  });
  const innerEarMat = toyMat('#544442', { roughness: 0.8 });
  const noseMat = toyMat('#161416', { roughness: 0.22 });
  const whiteSockMat = velvetMat({ color: '#FAF8F3', roughness: 0.78, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#fffaf0' });

  // 柔软蓬松圆滚小熊躯干 + 胸毛围脖层次
  addPart(bodyPivot, new THREE.CapsuleGeometry(0.39, 0.36, 12, 18), fluffyBlack, [0, 0.49, 0], [Math.PI / 2, 0, 0]);
  addPart(bodyPivot, new THREE.SphereGeometry(0.38, 18, 14), fluffyBlack, [0, 0.56, 0.24], [0, 0, 0], [1.06, 0.96, 0.94]);
  // 蓬松卷毛小围脖簇
  [
    [-0.18, 0.52, 0.44],
    [0, 0.48, 0.48],
    [0.18, 0.52, 0.44],
  ].forEach((p) => addPart(bodyPivot, new THREE.SphereGeometry(0.16, 12, 10), fluffyBlack, p));

  // 圆滚滚小熊大毛头
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0.5);
  bodyPivot.add(headPivot);

  addPart(headPivot, new THREE.SphereGeometry(0.35, 22, 18), fluffyBlack, [0, 0.04, 0], [0, 0, 0], [1.14, 1.0, 1.02]);
  // 蓬松颊毛与绒球顶毛
  [-0.22, 0.22].forEach((x) => addPart(headPivot, new THREE.SphereGeometry(0.19, 14, 12), fluffyBlack, [x, -0.02, 0.06]));
  addPart(headPivot, new THREE.SphereGeometry(0.2, 14, 12), fluffyBlack, [0, 0.24, -0.02], [0, 0, 0], [1.25, 0.65, 0.95]);

  // 憨厚软糯吻部 + 湿润黑鼻头 + w 形小嘴 + 淡粉腮红
  addPart(headPivot, new THREE.SphereGeometry(0.155, 14, 12), fluffyBlack, [0, -0.075, 0.28], [0, 0, 0], [1.08, 0.86, 1.14]);
  addPart(headPivot, new THREE.SphereGeometry(0.056, 10, 8), noseMat, [0, -0.02, 0.435], [0, 0, 0], [1.22, 0.85, 0.78]);
  addCuteWMouth(headPivot, -0.088, 0.415, 0.056, '#D9A7A2');
  addCheekBlush(headPivot, 0.205, -0.042, 0.268, '#F2A0AD', 0.046);

  // 圆厚双层软萌小熊垂耳
  [-0.31, 0.31].forEach((x) => {
    const ear = new THREE.Group();
    ear.position.set(x, 0.14, -0.01);
    ear.rotation.set(0.12, 0, x < 0 ? 0.32 : -0.32);
    addPart(ear, new THREE.SphereGeometry(0.155, 14, 12), fluffyBlack, [0, 0, 0], [0, 0, 0], [0.76, 1.24, 0.88]);
    addPart(ear, new THREE.SphereGeometry(0.095, 10, 8), innerEarMat, [0, -0.02, 0.065], [0, 0, 0], [0.68, 1.0, 0.55]);
    headPivot.add(ear);
  });

  // 清漆亮晶晶憨萌圆眼
  const eyes = [];
  [-0.132, 0.132].forEach((x) => {
    const e = createExpressiveEye('#6E4326', 0.072, false);
    e.position.set(x, 0.062, 0.318);
    e.rotation.y = x < 0 ? -0.15 : 0.15;
    headPivot.add(e);
    eyes.push(e);
  });

  // 四条圆润小短腿 + 标志性【前爪雪白小白袜与趾尖轮廓】
  const legs = [];
  [
    [-0.22, 0.31, 0.33, true],
    [0.22, 0.31, 0.33, true],
    [-0.23, 0.31, -0.31, false],
    [0.23, 0.31, -0.31, false],
  ].forEach(([lx, ly, lz, isFront]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    addPart(lg, new THREE.CapsuleGeometry(0.105, 0.18, 8, 12), fluffyBlack, [0, -0.15, 0]);
    const paw = addPart(lg, new THREE.SphereGeometry(0.112, 12, 10), fluffyBlack, [0, -0.26, 0.03], [0, 0, 0], [1.04, 0.72, 1.2]);
    if (isFront) {
      const sock = addPart(lg, new THREE.SphereGeometry(0.082, 12, 10), whiteSockMat, [0, -0.272, 0.108], [0, 0, 0], [1.18, 0.66, 0.92]);
      addPawDetails(sock, '#F0B2BC', '#C7BEB5', 0.95);
    } else {
      addPawDetails(paw, '#695354', '#161416', 0.95);
    }
    bodyPivot.add(lg);
    legs.push(lg);
  });

  // 蓬松卷毛小弧线尾巴
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.52);
  bodyPivot.add(tailPivot);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, -0.18),
    new THREE.Vector3(0, 0.28, -0.1),
  ]);
  tailPivot.add(buildTaperedTail(tCurve, 0.105, 0.085, fluffyBlack, 12));

  root.scale.setScalar(1.08);
  const star = createVipStarBadge(1.48);
  root.add(star);

  return { root, bodyPivot, headPivot, tailPivot, legs, eyes, vipStar: star };
}

// ===========================================================================
// VIP 4：小胆（铁包金大毛球手办 · 丰厚狮毛围脖 · 焦糖豆豆眉 · 胸口小白毛 · 4 只焦糖大熊掌 · 蓬松大尾）
// ===========================================================================
function buildXiaodanPuppy() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 小胆铁包金植绒毛发升级 MeshPhysicalMaterial（温暖炭灰 #6e6862 & 暖焦糖 #ffe0b8 边缘丝绒高光）
  const blackFluffTex = createPlushFurTexture('#2E2B31', '#232127', '#1C1A20', 'rgba(104,90,78,0.03)');
  const blackFluff = velvetMat({
    map: blackFluffTex,
    roughness: 0.88,
    metalness: 0.01,
    sheen: 0.8,
    sheenRoughness: 0.68,
    sheenColor: '#6e6862',
  });
  const caramelTex = createPlushFurTexture('#E2A25D', '#D6934C', '#BF7F3C', 'rgba(255,244,220,0.045)');
  const caramelMat = velvetMat({
    map: caramelTex,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.74,
    sheenRoughness: 0.68,
    sheenColor: '#ffe0b8',
  });
  const chestWhite = velvetMat({ color: '#FBF7F0', roughness: 0.82, sheen: 0.72, sheenRoughness: 0.68, sheenColor: '#fffaf0' });
  const noseMat = toyMat('#161417', { roughness: 0.2 });

  // 丰厚蓬松无接缝毛球躯干 + 多层次小藏獒围脖鬃毛
  addPart(bodyPivot, new THREE.CapsuleGeometry(0.41, 0.36, 12, 18), blackFluff, [0, 0.51, 0], [Math.PI / 2, 0, 0]);
  addPart(bodyPivot, new THREE.SphereGeometry(0.42, 18, 14), blackFluff, [0, 0.62, 0.28], [0, 0, 0], [1.14, 0.98, 0.9]);
  // 蓬松围脖花瓣簇，盲盒毛绒层次感十足！
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(bodyPivot, new THREE.SphereGeometry(0.16, 10, 8), blackFluff, [Math.cos(a) * 0.28, 0.62 + Math.sin(a) * 0.14, 0.42]);
  }
  // 标志性胸口一撮柔软雪白绒毛
  addPart(bodyPivot, new THREE.SphereGeometry(0.165, 14, 12), chestWhite, [0, 0.47, 0.54], [0, 0, 0], [0.95, 1.15, 0.56]);

  // 超蓬松圆润大毛头
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0.5);
  bodyPivot.add(headPivot);

  addPart(headPivot, new THREE.SphereGeometry(0.37, 22, 18), blackFluff, [0, 0.04, 0], [0, 0, 0], [1.16, 1.03, 1.0]);
  // 头顶柔顺长毛簇
  addPart(headPivot, new THREE.SphereGeometry(0.22, 14, 12), blackFluff, [0, 0.26, -0.02], [0, 0, 0], [1.32, 0.65, 1.0]);

  // 对称焦糖暖黄脸颊 + 黑色软糯吻部 + 黑亮鼻头 + w 形小嘴 + 淡粉腮红
  [-0.19, 0.19].forEach((x) => {
    addPart(headPivot, new THREE.SphereGeometry(0.155, 14, 12), caramelMat, [x, -0.072, 0.215], [0, 0, 0], [1.0, 0.86, 0.86]);
  });
  addPart(headPivot, new THREE.SphereGeometry(0.165, 14, 12), blackFluff, [0, -0.08, 0.295], [0, 0, 0], [1.05, 0.84, 1.14]);
  addPart(headPivot, new THREE.SphereGeometry(0.058, 10, 8), noseMat, [0, -0.022, 0.455], [0, 0, 0], [1.24, 0.86, 0.78]);
  addCuteWMouth(headPivot, -0.095, 0.432, 0.058, '#E0A878');
  addCheekBlush(headPivot, 0.225, -0.045, 0.265, '#F6A7B2', 0.046);

  // 标志性额头两颗对称焦糖黄“豆豆眉”
  [-0.12, 0.12].forEach((x) => {
    addPart(headPivot, new THREE.SphereGeometry(0.058, 10, 8), caramelMat, [x, 0.168, 0.322], [0, 0, x < 0 ? 0.18 : -0.18], [1.12, 0.72, 0.62]);
  });

  // 透亮无辜大狗眼（清漆玻璃角膜）
  const eyes = [];
  [-0.132, 0.132].forEach((x) => {
    const e = createExpressiveEye('#7A4B26', 0.078, false);
    e.position.set(x, 0.062, 0.332);
    e.rotation.y = x < 0 ? -0.16 : 0.16;
    headPivot.add(e);
    eyes.push(e);
  });

  // 毛茸茸大垂耳（保留 ears 数组用于害羞飞机耳旋转！）
  const ears = [];
  [-0.35, 0.35].forEach((x) => {
    const ear = addPart(headPivot, new THREE.CapsuleGeometry(0.115, 0.24, 8, 12), blackFluff, [x, 0.04, 0.0], [0.06, 0, x < 0 ? 0.24 : -0.24], [0.78, 1.08, 0.92]);
    ears.push(ear);
  });

  // 四只圆润蓬松【焦糖黄色大熊掌】+ 趾缝与肉垫
  const legs = [];
  [
    [-0.24, 0.32, 0.35],
    [0.24, 0.32, 0.35],
    [-0.25, 0.32, -0.33],
    [0.25, 0.32, -0.33],
  ].forEach(([lx, ly, lz]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    addPart(lg, new THREE.CapsuleGeometry(0.112, 0.12, 8, 12), blackFluff, [0, -0.06, 0]);
    addPart(lg, new THREE.CapsuleGeometry(0.112, 0.14, 8, 12), caramelMat, [0, -0.2, 0.02]);
    const paw = addPart(lg, new THREE.SphereGeometry(0.138, 14, 12), caramelMat, [0, -0.29, 0.072], [0, 0, 0], [1.14, 0.72, 1.28]);
    addPawDetails(paw, '#4A3628', '#8C5926', 1.3);
    bodyPivot.add(lg);
    legs.push(lg);
  });

  // 丰厚蓬松上翘大卷尾
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.56, -0.52);
  bodyPivot.add(tailPivot);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, -0.24),
    new THREE.Vector3(0, 0.38, -0.3),
    new THREE.Vector3(0, 0.52, -0.18),
  ]);
  tailPivot.add(buildTaperedTail(tCurve, 0.115, 0.095, blackFluff, 16));

  root.scale.setScalar(1.06);
  const star = createVipStarBadge(1.62);
  root.add(star);

  return { root, bodyPivot, headPivot, tailPivot, legs, eyes, ears, vipStar: star };
}

// ===========================================================================
// VIP 5：大胆（健壮短毛四眼铁包金大黑狗手办 · 丝滑肌肉曲线 · 浅黄粗眉 · 金牌项圈 · 威风蓬尾）
// ===========================================================================
function buildDadanDog() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 大胆短毛植绒质感升级 MeshPhysicalMaterial（温暖炭灰 sheenColor: #6e6862）
  const shortBlackTex = createPlushFurTexture('#2B2D34', '#222329', '#1B1C21', 'rgba(128,136,154,0.026)');
  const shortBlack = velvetMat({
    map: shortBlackTex,
    roughness: 0.64,
    metalness: 0.02,
    sheen: 0.68,
    sheenRoughness: 0.68,
    sheenColor: '#6e6862',
  });
  const paleCreamTan = velvetMat({ color: '#EED3A4', roughness: 0.78, sheen: 0.68, sheenRoughness: 0.68, sheenColor: '#f7e8cc' });
  const whiteBelly = velvetMat({ color: '#F8F4EC', roughness: 0.78, sheen: 0.68, sheenRoughness: 0.68, sheenColor: '#fffaf0' });
  const collarMat = toyMat('#B54337', { roughness: 0.45 });
  const tagGold = toyMat('#F7CA52', { roughness: 0.18, metalness: 0.72 });
  const noseMat = toyMat('#151518', { roughness: 0.18 });
  const snowFlakeMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.35,
    emissive: '#EBF6FF',
    emissiveIntensity: 0.32,
  });
  const happyTongueMat = toyMat('#F28A9B', { roughness: 0.42 });

  // 平滑健壮躯干与宽阔胸膛 + 白色肚皮
  addPart(bodyPivot, new THREE.CapsuleGeometry(0.41, 0.52, 12, 18), shortBlack, [0, 0.65, 0], [Math.PI / 2, 0, 0]);
  addPart(bodyPivot, new THREE.SphereGeometry(0.38, 16, 14), shortBlack, [0, 0.74, 0.4], [0, 0, 0], [1.0, 0.96, 0.9]);
  addPart(bodyPivot, new THREE.CapsuleGeometry(0.28, 0.52, 10, 14), whiteBelly, [0, 0.48, 0.06], [Math.PI / 2, 0, 0], [0.95, 1.0, 0.62]);

  // 精致红皮保安项圈 + 金属感小金牌吊坠
  addPart(bodyPivot, new THREE.TorusGeometry(0.305, 0.05, 10, 24), collarMat, [0, 0.85, 0.49], [1.1, 0, 0]);
  addPart(bodyPivot, new THREE.CylinderGeometry(0.072, 0.072, 0.026, 16), tagGold, [0, 0.64, 0.77], [Math.PI / 2, 0, 0]);

  // 威风忠诚大狗头
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.03, 0.64);
  bodyPivot.add(headPivot);

  addPart(headPivot, new THREE.SphereGeometry(0.33, 22, 18), shortBlack, [0, 0.04, 0], [0, 0, 0], [1.06, 0.96, 1.08]);
  addPart(headPivot, new THREE.SphereGeometry(0.175, 14, 12), paleCreamTan, [0, -0.075, 0.3], [0, 0, 0], [1.02, 0.82, 1.24]);
  [-0.19, 0.19].forEach((x) => {
    addPart(headPivot, new THREE.SphereGeometry(0.135, 12, 10), paleCreamTan, [x, -0.068, 0.195], [0, 0, 0], [0.96, 0.82, 0.92]);
  });
  addPart(headPivot, new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), shortBlack, [0, 0.018, 0.27], [Math.PI / 2, 0, 0]);
  addPart(headPivot, new THREE.SphereGeometry(0.064, 10, 8), noseMat, [0, -0.015, 0.495], [0, 0, 0], [1.24, 0.85, 0.78]);
  // 清晰立体的开心微笑表情（上扬弯弯笑嘴 + 可爱微吐粉嫩小舌尖）
  addCuteWMouth(headPivot, -0.088, 0.468, 0.072, '#4A3426');
  const smileArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, -0.082, 0.452),
    new THREE.Vector3(0, -0.132, 0.472),
    new THREE.Vector3(0.078, -0.082, 0.452),
  ]);
  addPart(headPivot, new THREE.TubeGeometry(smileArc, 14, 0.0085, 6, false), toyMat('#4A3426', { roughness: 0.45 }));
  addPart(headPivot, new THREE.SphereGeometry(0.036, 10, 8), happyTongueMat, [0, -0.128, 0.464], [0.28, 0, 0], [0.95, 1.15, 0.48]);
  addCheekBlush(headPivot, 0.21, -0.032, 0.25, '#F5A6B2', 0.044);

  // 经典“四眼”浅黄粗眉毛（圆润胶囊形更像精致盲盒手办）
  [-0.125, 0.125].forEach((x) => {
    addPart(headPivot, new THREE.CapsuleGeometry(0.032, 0.068, 6, 8), paleCreamTan, [x, 0.168, 0.288], [0, x < 0 ? -0.15 : 0.15, Math.PI / 2 + (x < 0 ? 0.2 : -0.2)]);
  });

  // 标志性额头与头顶落雪小雪花纹点缀（立体晶莹小雪粒 + 迷你六角雪花片，还原 08_dadan_snow.jpg！）
  [
    [0, 0.272, 0.215, 0.022],
    [-0.082, 0.242, 0.252, 0.017],
    [0.095, 0.248, 0.238, 0.019],
    [-0.035, 0.322, 0.145, 0.016],
    [0.055, 0.305, 0.168, 0.015],
    [-0.158, 0.228, 0.188, 0.014],
    [0.148, 0.218, 0.195, 0.015],
  ].forEach(([sx, sy, sz, sr]) => {
    const flake = new THREE.Group();
    flake.position.set(sx, sy, sz);
    flake.lookAt(sx * 2, sy * 2 + 0.3, sz * 2 + 0.5);
    addPart(flake, new THREE.OctahedronGeometry(sr, 0), snowFlakeMat, [0, 0, 0], [0, 0, 0], [1.1, 1.1, 0.36]);
    headPivot.add(flake);
  });

  // 炯炯有神的清漆大狗眼
  const eyes = [];
  [-0.132, 0.132].forEach((x) => {
    const e = createExpressiveEye('#845024', 0.072, false);
    e.position.set(x, 0.066, 0.298);
    e.rotation.y = x < 0 ? -0.15 : 0.15;
    headPivot.add(e);
    eyes.push(e);
  });

  // 半立微折双层大狗耳
  [-0.29, 0.29].forEach((x) => {
    const ear = new THREE.Group();
    ear.position.set(x, 0.185, -0.01);
    ear.rotation.z = x < 0 ? 0.62 : -0.62;
    addPart(ear, new THREE.ConeGeometry(0.135, 0.31, 12), shortBlack, [0, 0.08, 0], [0.22, 0, 0]);
    addPart(ear, new THREE.ConeGeometry(0.082, 0.21, 10), paleCreamTan, [0, 0.055, 0.045], [0.22, 0, 0]);
    headPivot.add(ear);
  });

  // 健壮胶囊四腿 + 浅黄四爪与趾缝
  const legs = [];
  [
    [-0.23, 0.45, 0.44],
    [0.23, 0.45, 0.44],
    [-0.24, 0.45, -0.42],
    [0.24, 0.45, -0.42],
  ].forEach(([lx, ly, lz]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    addPart(lg, new THREE.CapsuleGeometry(0.098, 0.18, 8, 12), shortBlack, [0, -0.1, 0]);
    addPart(lg, new THREE.CapsuleGeometry(0.084, 0.16, 8, 12), paleCreamTan, [0, -0.31, 0.01]);
    const paw = addPart(lg, new THREE.SphereGeometry(0.106, 12, 10), paleCreamTan, [0, -0.41, 0.062], [0, 0, 0], [1.06, 0.68, 1.25]);
    addPawDetails(paw, '#544235', '#9E7E54', 1.05);
    bodyPivot.add(lg);
    legs.push(lg);
  });

  // 威风蓬松弯曲黑尾巴
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.76, -0.64);
  bodyPivot.add(tailPivot);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.18, -0.26),
    new THREE.Vector3(0, 0.54, -0.34),
    new THREE.Vector3(0, 0.68, -0.24),
  ]);
  tailPivot.add(buildTaperedTail(tCurve, 0.082, 0.058, shortBlack, 16));

  root.scale.setScalar(1.18);
  const star = createVipStarBadge(1.88);
  root.add(star);

  return { root, bodyPivot, headPivot, tailPivot, legs, eyes, vipStar: star };
}
