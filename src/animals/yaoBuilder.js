import * as THREE from 'three';
import { toyMat, velvetMat, addPart } from './modelHelpers.js';

/**
 * 3D 专属小园长「Yao」— 泡泡玛特 / 粘土人 / 动森手办级重塑
 * 严格保留设定与全部骨骼钩子：
 * - 空气刘海（7 片扁平尖细错落发束曲面）+ 顺滑包脸鬓角 + 蓬松黑低马尾（绝对无帽子）
 * - 浅粉红色珊瑚绒长袖家居服 (#F2A7B5，LatheGeometry 柔和外扩与收口轮廓)
 * - 小 V 领粉色细绳立体小蝴蝶结 + 双肩延伸至胸前两侧连贯乳白色镂空蕾丝荷叶花边 (#FFFDF9)
 * - 浅粉毛绒长裤 + 桃粉色小猪棉拖鞋（猪鼻孔、小猪耳、小黑豆眼与小蓝蝴蝶结）
 * - 头顶悬浮「✨ Yao ✨」精致小名牌 + 脚边柔和星光微粒
 */

function createVinylFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 暖桃粉雾面手办基础肤色 (#FFE4D6)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#FFE8DC');
  baseGrad.addColorStop(0.58, '#FFE4D6');
  baseGrad.addColorStop(1, '#F9D6C5');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // 旋转对齐后 u=0.5 (x=256) 为正脸中心，v=0.5 (y=256) 为赤道线
  // 双颊柔和淡粉晕染腮红（粘土人手绘喷涂质感）
  const drawBlush = (cx, cy, rx, ry, alpha) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / ry, 1);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, ry);
    g.addColorStop(0, `rgba(248, 152, 168, ${alpha})`);
    g.addColorStop(0.55, `rgba(250, 174, 186, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(255, 228, 214, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBlush(212, 286, 26, 17, 0.56);
  drawBlush(300, 286, 26, 17, 0.56);
  // 鼻尖淡淡暖粉点缀
  drawBlush(256, 272, 10, 7, 0.28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNendoroidIrisTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 深可可棕外缘底色，避免边缘露白
  ctx.fillStyle = '#1B0F0D';
  ctx.fillRect(0, 0, 256, 256);

  // 球面贴图 u 跨 360°、v 跨 180°，水平缩放 0.5 使正脸呈现完美正圆手办大眼
  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(0.5, 1.0);

  // 柔和深棕 -> 暖琥珀渐变大眼虹膜
  const bg = ctx.createLinearGradient(0, -108, 0, 108);
  bg.addColorStop(0, '#1D110E');
  bg.addColorStop(0.42, '#48281B');
  bg.addColorStop(0.75, '#965A35');
  bg.addColorStop(1, '#E6AA5F');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // 底部一弯明亮琥珀月牙反光
  const crescent = ctx.createRadialGradient(0, 56, 6, 0, 56, 62);
  crescent.addColorStop(0, 'rgba(255, 234, 174, 0.82)');
  crescent.addColorStop(1, 'rgba(255, 234, 174, 0)');
  ctx.fillStyle = crescent;
  ctx.beginPath();
  ctx.arc(0, 56, 62, 0, Math.PI * 2);
  ctx.fill();

  // 深邃圆润黑棕瞳孔
  ctx.fillStyle = '#120A09';
  ctx.beginPath();
  ctx.arc(0, -6, 46, 0, Math.PI * 2);
  ctx.fill();

  // 粘土人标志性大小双白色高光点
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(34, -40, 24, 19, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-32, 38, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.arc(48, 4, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoralFleeceTexture(baseHex = '#F2A7B5') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // 确定性伪随机分布的软糯珊瑚绒细毛微质感（绝无周期斜条纹）
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.038)' : 'rgba(196,112,134,0.034)';
    ctx.fillRect(x, y, 3.5, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEyeletLaceTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, 256, 128);

  // 乳白色镂空绣花蕾丝细节
  for (let x = 16; x < 256; x += 32) {
    ctx.fillStyle = '#EFE2E4';
    ctx.beginPath();
    ctx.arc(x, 66, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F7ECEE';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, 66, 11.5, 0, Math.PI * 2);
    ctx.stroke();

    // 蕾丝外缘细密小花瓣弧
    ctx.strokeStyle = '#ECE1DF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, 112, 14, Math.PI, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrownHairTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 柔顺深黑丝绸底色
  const base = ctx.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, '#1B1820');
  base.addColorStop(0.6, '#211E26');
  base.addColorStop(1, '#1E1B22');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  // 细密纵向丝滑发丝纹理
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(x, 0, 2, 256);
  }

  // 含蓄柔美的二次元/粘土人弧形发丝天使环高光带（沿前额至头顶弧度自然过渡）
  for (let x = 112; x <= 400; x += 2) {
    const norm = (x - 256) / 144;
    const envelope = Math.max(0, 1 - norm * norm);
    const tooth = 0.52 + 0.48 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.13 + Math.cos(x * 0.05) * 1.6), 1.4);
    const cy = 128 + norm * norm * 16 + Math.sin(x * 0.09) * 3.5;
    const h = (14 + tooth * 14) * (0.45 + 0.55 * envelope);
    const alpha = 0.24 * envelope * tooth;

    const g = ctx.createLinearGradient(0, cy - h, 0, cy + h);
    g.addColorStop(0, 'rgba(186, 182, 206, 0)');
    g.addColorStop(0.5, `rgba(188, 184, 210, ${alpha.toFixed(3)})`);
    g.addColorStop(1, 'rgba(186, 182, 206, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, cy - h, 2.5, h * 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 构建扁平微弯、两头尖细的自然发束曲面（替代生硬圆管，呈现真实粘土人空气刘海与贴脸鬓角！）
 */
function createTaperedHairStrandGeometry(curve, maxWidth = 0.056, maxThick = 0.016, steps = 14) {
  const radialSegs = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  const frames = curve.computeFrenetFrames(steps, false);
  const upRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const tang = frames.tangents[i];

    // 侧向宽度方向尽量贴合额头切面
    let side = new THREE.Vector3().crossVectors(tang, upRef);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    const out = new THREE.Vector3().crossVectors(side, tang).normalize();

    // 两端平滑收尖：发根柔和收拢，发梢更加轻盈尖细有层次
    const taperW = Math.pow(Math.sin(t * Math.PI), 0.56) * Math.pow(1 - t * 0.46, 0.85);
    const taperT = Math.pow(Math.sin(t * Math.PI), 0.72) * (1 - t * 0.28);
    const w = maxWidth * taperW;
    const th = maxThick * taperT;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const vx = p.x + side.x * Math.cos(ang) * w + out.x * Math.sin(ang) * th;
      const vy = p.y + side.y * Math.cos(ang) * w + out.y * Math.sin(ang) * th;
      const vz = p.z + side.z * Math.cos(ang) * w + out.z * Math.sin(ang) * th;
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
    }
  }

  const ring = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构建连贯紧贴衣身弧度的柔美波浪荷叶蕾丝花边带（自然贴合肩部与胸前 V 领两侧，柔和不僵硬）
 */
function createRuffledLaceStripGeometry(curve, sideSign, width = 0.074, steps = 36) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPointAt(t);
    const wave = Math.sin(t * Math.PI * 11) * 0.016;
    const flutterZ = Math.cos(t * Math.PI * 11) * 0.011;
    const edgeTaper = Math.sin(t * Math.PI) * 0.36 + 0.64;

    // 内侧缝线紧贴家居服表面弧度
    positions.push(pt.x, pt.y, pt.z);
    uvs.push(t, 0);

    // 外侧轻柔荷叶波浪边，微微向衣身侧缘回抱贴合，不向外僵硬翘起
    const ox = pt.x + sideSign * (width * edgeTaper + wave * 0.38);
    const oy = pt.y + wave * 0.28;
    const oz = pt.z + 0.012 + flutterZ - width * 0.22 * edgeTaper;
    positions.push(ox, oy, oz);
    uvs.push(t, 1);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 自然圆润的粘土人 Q 版小手（柔和掌心 + 小巧内侧大拇指轮廓）
 */
function createChibiHand(skinMat, sideSign) {
  const hand = new THREE.Group();
  addPart(hand, new THREE.SphereGeometry(0.062, 14, 12), skinMat, [0, -0.012, 0.008], [0, 0, 0], [0.92, 1.06, 0.76]);
  // 圆润小指尖微微自然合拢 + 可爱内侧小拇指球
  addPart(
    hand,
    new THREE.CapsuleGeometry(0.019, 0.028, 6, 8),
    skinMat,
    [-sideSign * 0.045, 0.005, 0.025],
    [0.25, 0, sideSign * 0.65]
  );
  return hand;
}

/**
 * 粘土人 Q 版大眼（弯月深棕上睫毛弧线 + 渐变深棕琥珀虹膜 + 高光清漆角膜 + 双高光）
 */
function createNendoroidEye(irisTex, sideSign) {
  const eyeGroup = new THREE.Group();

  // 渐变深棕/琥珀大眼片（玻璃手办水润清漆反光：clearcoat: 1.0, roughness: 0.08）
  const irisMat = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    emissiveMap: irisTex,
    emissive: '#ffffff',
    emissiveIntensity: 0.05,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const eyeDisc = new THREE.Mesh(new THREE.SphereGeometry(0.066, 18, 14), irisMat);
  // 绕 Y 旋转 -PI/2 使纹理 u=0.5 面向 +Z：本地 X 变为景深厚度，本地 Z 变为眼宽
  eyeDisc.rotation.y = -Math.PI / 2;
  eyeDisc.scale.set(0.38, 1.06, 0.96);
  eyeGroup.add(eyeDisc);

  // 弯月形深棕上睫毛弧线 (#38221A)
  const lashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.062, 0.022, 0.016),
    new THREE.Vector3(0, 0.072, 0.024),
    new THREE.Vector3(0.064, 0.034, 0.018),
  ]);
  const lashGeo = createTaperedHairStrandGeometry(lashCurve, 0.013, 0.008, 10);
  const lash = new THREE.Mesh(lashGeo, toyMat('#38221A', { roughness: 0.4 }));
  if (sideSign < 0) lash.scale.x = -1;
  eyeGroup.add(lash);

  // 柔细弯曲小眉毛
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.044, 0.105, 0.01),
    new THREE.Vector3(0, 0.118, 0.015),
    new THREE.Vector3(0.044, 0.102, 0.01),
  ]);
  const brow = new THREE.Mesh(
    new THREE.TubeGeometry(browCurve, 8, 0.0065, 5, false),
    toyMat('#3D2720', { roughness: 0.5 })
  );
  eyeGroup.add(brow);

  return eyeGroup;
}

function createNameplateSprite(text = '✨ Yao ✨') {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 112;
  const ctx = c.getContext('2d');

  const r = 42;
  ctx.beginPath();
  ctx.moveTo(20 + r, 16);
  ctx.lineTo(364 - r, 16);
  ctx.quadraticCurveTo(364, 16, 364, 16 + r);
  ctx.lineTo(364, 96 - r);
  ctx.quadraticCurveTo(364, 96, 364 - r, 96);
  ctx.lineTo(20 + r, 96);
  ctx.quadraticCurveTo(20, 96, 20, 96 - r);
  ctx.lineTo(20, 16 + r);
  ctx.quadraticCurveTo(20, 16, 20 + r, 16);
  ctx.closePath();

  const grad = ctx.createLinearGradient(20, 16, 364, 96);
  grad.addColorStop(0, 'rgba(255, 251, 245, 0.96)');
  grad.addColorStop(1, 'rgba(255, 236, 242, 0.96)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#F2A7B5';
  ctx.stroke();

  ctx.fillStyle = '#6E3B49';
  ctx.font = 'bold 46px "PingFang SC", "Microsoft YaHei", Georgia, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 58);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.96, 0.28, 1);
  return sp;
}

export function buildYaoCharacter() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const faceTex = createVinylFaceTexture();
  const irisTex = createNendoroidIrisTexture();

  // 粘土人雾面细腻手办材质
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.55,
    metalness: 0.02,
  });
  const skinMat = toyMat('#FFE4D6', { roughness: 0.55 });
  // 柔和暖补光脖颈肤色，自然衔接下巴与 V 领，彻底消除下巴底部暗影缝隙
  const neckSkinMat = new THREE.MeshStandardMaterial({
    color: '#FFE4D6',
    roughness: 0.54,
    metalness: 0.01,
    emissive: '#FFE0CF',
    emissiveIntensity: 0.1,
  });
  // 珊瑚绒上衣、袖口、长裤与小猪棉拖鞋全面升级 MeshPhysicalMaterial 丝绒边缘光泽 (#ffdbe4)
  const fleeceMat = velvetMat({
    map: createCoralFleeceTexture('#F2A7B5'),
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.76,
    sheenRoughness: 0.68,
    sheenColor: '#ffdbe4',
  });
  const cuffFleeceMat = velvetMat({
    map: createCoralFleeceTexture('#F4B2BF'),
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.76,
    sheenRoughness: 0.68,
    sheenColor: '#ffdbe4',
  });
  const pantsMat = velvetMat({
    map: createCoralFleeceTexture('#EE9EAE'),
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.74,
    sheenRoughness: 0.68,
    sheenColor: '#ffdbe4',
  });
  const laceMat = new THREE.MeshStandardMaterial({
    map: createEyeletLaceTexture(),
    color: '#FFFDF9',
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const bowPinkMat = toyMat('#E47B95', { roughness: 0.55 });
  const hairBlackMat = new THREE.MeshStandardMaterial({
    color: '#201D24',
    roughness: 0.36,
    metalness: 0.05,
  });
  const crownHairMat = new THREE.MeshStandardMaterial({
    map: createCrownHairTexture(),
    roughness: 0.33,
    metalness: 0.06,
  });
  const slipperPinkMat = velvetMat({
    color: '#FA6894',
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.75,
    sheenRoughness: 0.68,
    sheenColor: '#ffdbe4',
  });
  const snoutPinkMat = velvetMat({
    color: '#FFB6CB',
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.68,
    sheenRoughness: 0.68,
    sheenColor: '#ffdbe4',
  });
  const miniBowBlue = toyMat('#78D1E6', { roughness: 0.45 });
  const darkBeadMat = toyMat('#1C1719', { roughness: 0.1 });

  // =========================================================================
  // 1. 桃粉色小猪棉拖鞋（含猪鼻孔、小猪耳、亮黑豆眼与小蓝蝴蝶结）+ 柔和微膨收口浅粉毛绒长裤
  // =========================================================================
  const pantLegPts = [
    new THREE.Vector2(0.088, 0.0),   // 柔和束脚裤脚口
    new THREE.Vector2(0.122, 0.048), // 软糯微膨垂坠感
    new THREE.Vector2(0.118, 0.24),
    new THREE.Vector2(0.125, 0.42),
  ];
  const pantLegGeo = new THREE.LatheGeometry(pantLegPts, 18);

  [-0.135, 0.135].forEach((x) => {
    const slipper = new THREE.Group();
    slipper.position.set(x, 0.088, 0.055);
    // 圆润棉拖鞋体
    addPart(slipper, new THREE.SphereGeometry(0.118, 16, 12), slipperPinkMat, [0, 0, 0], [0, 0, 0], [1.0, 0.68, 1.48]);
    // 软糯浅粉猪鼻子 + 两个小猪鼻孔
    addPart(slipper, new THREE.SphereGeometry(0.05, 10, 8), snoutPinkMat, [0, 0.036, 0.128], [0, 0, 0], [1.18, 0.86, 0.65]);
    [-0.019, 0.019].forEach((nx) => {
      addPart(slipper, new THREE.SphereGeometry(0.01, 6, 6), darkBeadMat, [nx, 0.038, 0.16]);
    });
    // 两颗亮晶晶小黑豆猪眼！
    [-0.044, 0.044].forEach((ex) => {
      addPart(slipper, new THREE.SphereGeometry(0.014, 8, 6), darkBeadMat, [ex, 0.064, 0.104]);
    });
    // 可爱小猪耳朵 + 迷你蓝蝴蝶结
    [-0.072, 0.072].forEach((ex) => {
      addPart(slipper, new THREE.ConeGeometry(0.032, 0.052, 6), slipperPinkMat, [ex, 0.068, 0.055], [0.25, 0, ex < 0 ? 0.55 : -0.55]);
    });
    addPart(slipper, new THREE.BoxGeometry(0.062, 0.022, 0.028), miniBowBlue, [0, 0.088, 0.065]);
    bodyPivot.add(slipper);

    // LatheGeometry 柔和微膨收口浅粉毛绒长裤 + 软糯罗纹裤脚收口圈
    addPart(bodyPivot, pantLegGeo, pantsMat, [x, 0.12, 0]);
    addPart(bodyPivot, new THREE.TorusGeometry(0.095, 0.022, 10, 20), cuffFleeceMat, [x, 0.145, 0], [Math.PI / 2, 0, 0]);
  });

  // =========================================================================
  // 2. LatheGeometry 浅粉珊瑚绒家居服上衣 (#F2A7B5) + 柔和微膨下摆/袖口 + 贴身乳白蕾丝花边 + 温暖小脖颈
  // =========================================================================
  const topProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.285, 0.0),
    new THREE.Vector2(0.326, 0.028), // 软糯微膨收口下摆
    new THREE.Vector2(0.334, 0.075), // 柔和蓬松下摆弧度
    new THREE.Vector2(0.305, 0.18),  // 柔和 A 字外扩
    new THREE.Vector2(0.268, 0.36),
    new THREE.Vector2(0.246, 0.52),
    new THREE.Vector2(0.228, 0.61),  // 圆润肩部过渡
    new THREE.Vector2(0.126, 0.648),
    new THREE.Vector2(0.095, 0.66),
  ];
  const topGeo = new THREE.LatheGeometry(topProfile, 26);
  addPart(bodyPivot, topGeo, fleeceMat, [0, 0.49, 0], [0, 0, 0], [1.04, 1.0, 0.9]);
  // 柔和微膨下摆收口边
  addPart(bodyPivot, new THREE.TorusGeometry(0.304, 0.024, 10, 28), cuffFleeceMat, [0, 0.505, 0], [Math.PI / 2, 0, 0], [1.04, 0.9, 1.0]);

  // 圆润平滑的浅暖肤色小脖颈（完整衔接下巴底面与 V 领锁骨区，消除下巴暗影缝隙）
  const neckPts = [
    new THREE.Vector2(0.124, 0.0),
    new THREE.Vector2(0.112, 0.06),
    new THREE.Vector2(0.098, 0.14),
    new THREE.Vector2(0.102, 0.24),
    new THREE.Vector2(0.092, 0.29),
  ];
  const neckMesh = addPart(bodyPivot, new THREE.LatheGeometry(neckPts, 18), neckSkinMat, [0, 1.06, 0.022]);
  neckMesh.castShadow = false;
  const vNeckSkin = new THREE.Mesh(new THREE.ConeGeometry(0.116, 0.185, 10), neckSkinMat);
  vNeckSkin.position.set(0, 1.078, 0.192);
  vNeckSkin.rotation.x = Math.PI;
  vNeckSkin.scale.set(1.0, 1.0, 0.36);
  vNeckSkin.receiveShadow = true;
  bodyPivot.add(vNeckSkin);

  // V 领镶边细条
  [-1, 1].forEach((side) => {
    addPart(bodyPivot, new THREE.CapsuleGeometry(0.013, 0.18, 4, 6), fleeceMat, [side * 0.058, 1.07, 0.214], [0, 0, side * 0.46]);
  });

  // 立体小巧 V 领粉色细绳小蝴蝶结
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.968, 0.236);
  addPart(bowGroup, new THREE.SphereGeometry(0.025, 10, 8), bowPinkMat, [0, 0, 0]);
  [-1, 1].forEach((side) => {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.048, 0.032, 0.014),
      new THREE.Vector3(side * 0.068, -0.004, 0.01),
      new THREE.Vector3(side * 0.036, -0.024, 0.004),
      new THREE.Vector3(0, 0, 0),
    ]);
    addPart(bowGroup, new THREE.TubeGeometry(loopCurve, 12, 0.01, 6, false), bowPinkMat);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.008, -0.005, 0.004),
      new THREE.Vector3(side * 0.024, -0.058, 0.012),
      new THREE.Vector3(side * 0.038, -0.12, 0.006),
    ]);
    addPart(bowGroup, new THREE.TubeGeometry(tailCurve, 8, 0.0075, 5, false), bowPinkMat);
  });
  bodyPivot.add(bowGroup);

  // 双肩延伸至胸前两侧的【紧贴衣身弧度连贯乳白镂空蕾丝荷叶花边】(#FFFDF9)！
  [-1, 1].forEach((side) => {
    const ruffleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.148, 1.132, -0.062),
      new THREE.Vector3(side * 0.198, 1.118, 0.068),
      new THREE.Vector3(side * 0.172, 1.005, 0.198),
      new THREE.Vector3(side * 0.156, 0.87, 0.228),
      new THREE.Vector3(side * 0.156, 0.72, 0.246),
    ]);
    const laceGeo = createRuffledLaceStripGeometry(ruffleCurve, side, 0.072, 36);
    const laceMesh = new THREE.Mesh(laceGeo, laceMat);
    laceMesh.castShadow = true;
    laceMesh.receiveShadow = true;
    bodyPivot.add(laceMesh);
    // 内侧精致包边细条，自然贴合家居服
    addPart(bodyPivot, new THREE.TubeGeometry(ruffleCurve, 18, 0.011, 6, false), laceMat);
  });

  // LatheGeometry 柔和微膨灯笼袖长袖手臂 + 软糯收口袖口 + 自然圆润粘土人小手
  const sleevePts = [
    new THREE.Vector2(0.056, 0.0),   // 温柔收口袖口
    new THREE.Vector2(0.095, 0.058), // 软糯微膨灯笼袖肚
    new THREE.Vector2(0.088, 0.21),
    new THREE.Vector2(0.082, 0.34),
    new THREE.Vector2(0.066, 0.39),
  ];
  const sleeveGeo = new THREE.LatheGeometry(sleevePts, 16);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.262, 1.055, 0.015);
  addPart(leftArmPivot, sleeveGeo, fleeceMat, [-0.085, -0.37, 0.02], [0, 0, -0.22]);
  addPart(leftArmPivot, new THREE.TorusGeometry(0.061, 0.019, 8, 16), cuffFleeceMat, [-0.086, -0.365, 0.02], [Math.PI / 2, -0.22, 0]);
  const leftHand = createChibiHand(skinMat, -1);
  leftHand.position.set(-0.094, -0.398, 0.028);
  leftArmPivot.add(leftHand);
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.262, 1.055, 0.015);
  addPart(rightArmPivot, sleeveGeo, fleeceMat, [0.085, -0.37, 0.02], [0, 0, 0.22]);
  addPart(rightArmPivot, new THREE.TorusGeometry(0.061, 0.019, 8, 16), cuffFleeceMat, [0.086, -0.365, 0.02], [Math.PI / 2, 0.22, 0]);
  const rightHand = createChibiHand(skinMat, 1);
  rightHand.position.set(0.094, -0.398, 0.028);
  rightArmPivot.add(rightHand);
  bodyPivot.add(rightArmPivot);

  // =========================================================================
  // 3. 粘土人盲盒级圆润婴儿肥小脸 + 大眼 + 7 片尖细错落空气刘海 + 蓬松黑低马尾（绝无帽子！）
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.5, 0.015);
  bodyPivot.add(headPivot);

  // 高分段微雕婴儿肥圆脸（在下半脸颊微向外圆润隆起，下巴柔和收敛）
  const headGeo = new THREE.SphereGeometry(0.365, 32, 24);
  // 绕 Y 旋转 -PI/2 使纹理 u=0.5 对齐 +Z 正脸
  headGeo.rotateY(-Math.PI / 2);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let hx = hPos.getX(i);
    let hy = hPos.getY(i);
    let hz = hPos.getZ(i);
    // 轻微粘土人头型：整体稍宽，脸颊下半段带温柔婴儿肥弧度
    hx *= 1.04;
    hy *= 0.96;
    if (hy < -0.02 && hy > -0.26 && hz > 0.02) {
      const cheekBump = Math.sin(((hy + 0.26) / 0.24) * Math.PI) * Math.min(1, Math.abs(hx) / 0.24);
      hx += Math.sign(hx) * cheekBump * 0.022;
      hz += cheekBump * 0.014;
    }
    hPos.setXYZ(i, hx, hy, hz);
  }
  headGeo.computeVertexNormals();
  const headMesh = addPart(headPivot, headGeo, faceMat, [0, 0.015, 0]);
  headMesh.receiveShadow = true;

  // 精致小巧圆耳朵 + 微小可爱鼻尖
  [-0.365, 0.365].forEach((x) => {
    addPart(headPivot, new THREE.SphereGeometry(0.062, 10, 8), skinMat, [x, -0.015, -0.01], [0, 0, 0], [0.65, 1.0, 0.8]);
  });
  addPart(headPivot, new THREE.SphereGeometry(0.018, 8, 6), skinMat, [0, -0.032, 0.362], [0, 0, 0], [1.1, 0.85, 0.7]);

  // 粘土人 Q 版大眼（渐变深棕琥珀虹膜 + 弯月睫毛 + 高光清漆角膜 + 双高光）
  const eyes = [];
  [-1, 1].forEach((side) => {
    const eye = createNendoroidEye(irisTex, side);
    eye.position.set(side * 0.132, 0.018, 0.334);
    eye.rotation.y = side * 0.17;
    headPivot.add(eye);
    eyes.push(eye);
  });

  // 温柔治愈甜美微笑小嘴
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.048, -0.105, 0.342),
    new THREE.Vector3(0, -0.126, 0.354),
    new THREE.Vector3(0.048, -0.105, 0.342),
  ]);
  addPart(headPivot, new THREE.TubeGeometry(smileCurve, 12, 0.0088, 6, false), toyMat('#CF6877', { roughness: 0.38 }));

  // ---- 顺滑亮泽黑发（空气刘海 + 贴脸内扣鬓角 + 天使环光泽 + 蓬松自然弧度黑低马尾，绝无帽子！） ----
  // 头顶与后脑勺紧贴顺滑黑发壳（自带柔和含蓄天使环光泽，收窄两侧轮廓彻底消除“头盔感”）
  const crownHairGeo = new THREE.SphereGeometry(0.378, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.44);
  crownHairGeo.rotateY(-Math.PI / 2);
  addPart(headPivot, crownHairGeo, crownHairMat, [0, 0.044, -0.034], [-0.25, 0, 0], [0.99, 1.0, 0.99]);
  addPart(headPivot, new THREE.SphereGeometry(0.362, 22, 18), hairBlackMat, [0, 0.005, -0.125], [0, 0, 0], [0.91, 0.94, 0.84]);

  // 7 片轻盈尖细、错落有致的【粘土人空气刘海发束曲面】
  const bangsSpecs = [
    { x0: -0.205, x1: -0.228, endY: 0.112, w: 0.048, zOut: 0.312 },
    { x0: -0.142, x1: -0.158, endY: 0.146, w: 0.038, zOut: 0.352 },
    { x0: -0.072, x1: -0.084, endY: 0.172, w: 0.033, zOut: 0.372 },
    { x0: 0.004, x1: -0.005, endY: 0.16, w: 0.035, zOut: 0.382 },
    { x0: 0.078, x1: 0.092, endY: 0.175, w: 0.032, zOut: 0.372 },
    { x0: 0.146, x1: 0.165, endY: 0.142, w: 0.039, zOut: 0.35 },
    { x0: 0.208, x1: 0.232, endY: 0.108, w: 0.048, zOut: 0.312 },
  ];
  bangsSpecs.forEach((b) => {
    const strandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(b.x0 * 0.72, 0.36, 0.118),
      new THREE.Vector3((b.x0 + b.x1) * 0.48, 0.272, b.zOut + 0.012),
      new THREE.Vector3(b.x1, b.endY, b.zOut - 0.008),
    ]);
    const geo = createTaperedHairStrandGeometry(strandCurve, b.w, 0.012, 16);
    addPart(headPivot, geo, hairBlackMat);
  });

  // 两侧收窄贴脸垂落、发尾微微内扣包脸的柔顺黑发鬓角（紧贴脸颊外沿不穿模，彻底告别厚重外扩头盔感！）
  [-1, 1].forEach((side) => {
    const outerLock = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.265, 0.25, 0.045),
      new THREE.Vector3(side * 0.378, 0.042, 0.085),
      new THREE.Vector3(side * 0.362, -0.135, 0.125),
      new THREE.Vector3(side * 0.245, -0.272, 0.145),
    ]);
    addPart(headPivot, createTaperedHairStrandGeometry(outerLock, 0.052, 0.022, 18), hairBlackMat);

    const innerWisp = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.295, 0.165, 0.125),
      new THREE.Vector3(side * 0.358, -0.015, 0.155),
      new THREE.Vector3(side * 0.285, -0.195, 0.168),
    ]);
    addPart(headPivot, createTaperedHairStrandGeometry(innerWisp, 0.032, 0.013, 14), hairBlackMat);
  });

  // 脑后乖巧蓬松自然弧度的【黑色低马尾】+ 精致粉色发圈（挂在 ponytailPivot 上摆动）
  const ponytailPivot = new THREE.Group();
  ponytailPivot.position.set(0, -0.175, -0.355);
  headPivot.add(ponytailPivot);

  // 蓬松褶皱粉色珊瑚绒发圈
  addPart(ponytailPivot, new THREE.TorusGeometry(0.072, 0.028, 10, 18), bowPinkMat, [0, 0.005, 0.01], [0.35, 0, 0]);
  addPart(ponytailPivot, new THREE.SphereGeometry(0.032, 8, 6), bowPinkMat, [0, 0.02, -0.055], [0, 0, 0], [1.4, 0.8, 0.8]);

  // 主蓬松自然弧线马尾 + 3 缕立体表层发束
  const mainPonyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.01, -0.02),
    new THREE.Vector3(0, -0.14, -0.135),
    new THREE.Vector3(0, -0.35, -0.175),
    new THREE.Vector3(0, -0.56, -0.11),
  ]);
  addPart(ponytailPivot, createTaperedHairStrandGeometry(mainPonyCurve, 0.125, 0.095, 16), hairBlackMat);

  [-0.055, 0.055].forEach((sx) => {
    const sidePony = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.4, -0.02, -0.02),
      new THREE.Vector3(sx * 1.4, -0.19, -0.14),
      new THREE.Vector3(sx * 1.15, -0.44, -0.13),
    ]);
    addPart(ponytailPivot, createTaperedHairStrandGeometry(sidePony, 0.062, 0.042, 12), hairBlackMat);
  });

  // =========================================================================
  // 4. 头顶悬浮精致小名牌「✨ Yao ✨」与脚边柔和星光微粒
  // =========================================================================
  const nameSprite = createNameplateSprite('✨ Yao ✨');
  nameSprite.position.set(0, 2.08, 0);
  root.add(nameSprite);

  const footSparkles = [];
  const sparkleGeo = new THREE.OctahedronGeometry(0.04, 0);
  for (let i = 0; i < 8; i++) {
    const spMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#FFE27A' : '#FFB3C8',
      transparent: true,
      opacity: 0.85,
    });
    const sp = new THREE.Mesh(sparkleGeo, spMat);
    sp.userData = {
      angle: (i / 8) * Math.PI * 2,
      radius: 0.54 + (i % 2) * 0.14,
      baseY: 0.14 + (i % 3) * 0.12,
      speed: 0.9 + (i % 3) * 0.25,
    };
    root.add(sp);
    footSparkles.push(sp);
  }

  root.scale.setScalar(1.06);

  return {
    root,
    bodyPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    ponytailPivot,
    eyes,
    nameSprite,
    footSparkles,
  };
}
