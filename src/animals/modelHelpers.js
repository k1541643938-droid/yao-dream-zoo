import * as THREE from 'three';

/**
 * 共享的泡泡玛特盲盒 / 动森 / 粘土人手办级造型与材质工具
 */

const _irisTexCache = new Map();
let _sharedContactShadowGeo = null;
let _sharedContactShadowMat = null;

function makeSeededRand(seed = 1337) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function toyMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.02,
    flatShading: opts.flat ?? false,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

/**
 * 植绒盲盒丝绒质感物理材质（MeshPhysicalMaterial + sheen 边缘绒毛轮廓光）
 */
export function velvetMat(opts = {}) {
  const params = {
    roughness: opts.roughness ?? 0.8,
    metalness: opts.metalness ?? 0.01,
    sheen: opts.sheen ?? 0.72,
    sheenRoughness: opts.sheenRoughness ?? 0.68,
    sheenColor: new THREE.Color(opts.sheenColor ?? '#dfd6c8'),
  };
  if (opts.color !== undefined) params.color = opts.color;
  if (opts.map !== undefined) params.map = opts.map;
  if (opts.emissive !== undefined) {
    params.emissive = opts.emissive;
    params.emissiveIntensity = opts.emissiveIntensity ?? 0;
  }
  return new THREE.MeshPhysicalMaterial(params);
}

/**
 * 共享径向柔和接触阴影（Contact Shadow AO）圆片
 * 全场所有角色复用同一张 128×128 CanvasTexture、同一平面几何体与同一材质，零额外显存开销
 */
export function createContactShadow(radiusX = 0.52, radiusZ = 0.52, yPos = 0.015) {
  if (!_sharedContactShadowGeo) {
    _sharedContactShadowGeo = new THREE.PlaneGeometry(1, 1);
    _sharedContactShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_sharedContactShadowMat) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(72, 54, 40, 0.36)');
    g.addColorStop(0.45, 'rgba(72, 54, 40, 0.22)');
    g.addColorStop(0.76, 'rgba(72, 54, 40, 0.07)');
    g.addColorStop(1, 'rgba(72, 54, 40, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    _sharedContactShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }

  const mesh = new THREE.Mesh(_sharedContactShadowGeo, _sharedContactShadowMat);
  mesh.position.y = yPos;
  mesh.scale.set(radiusX * 2, 1, radiusZ * 2);
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function addPart(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * 手绘渐变盲盒手办虹膜纹理（支持自定义外环/中圈/内圈多色渐变 + 清晰柔美竖瞳/圆瞳 + 大小双白色高光）
 */
function getGradientIrisTexture(irisColorHex, isCatSlit, irisOpts = null) {
  const key = `${irisColorHex}_${isCatSlit ? 'cat' : 'dog'}_${irisOpts ? JSON.stringify(irisOpts) : 'std'}`;
  if (_irisTexCache.has(key)) return _irisTexCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const base = new THREE.Color(irisColorHex);
  const darkOuter = irisOpts?.outerHex
    ? new THREE.Color(irisOpts.outerHex).multiplyScalar(0.55)
    : base.clone().multiplyScalar(0.45);
  const midColor = irisOpts?.midHex ? new THREE.Color(irisOpts.midHex) : base;
  const outerRingColor = irisOpts?.outerHex ? new THREE.Color(irisOpts.outerHex) : base;
  const brightLower = irisOpts?.innerHex
    ? new THREE.Color(irisOpts.innerHex)
    : base.clone().lerp(new THREE.Color('#fff9dc'), 0.48);

  // 球面贴图 u 跨 360°、v 跨 180°，先填充深色外缘，再水平缩放 0.5 精确校正球面比例
  ctx.fillStyle = `#${darkOuter.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(0.5, 1.0);

  const irisGrad = ctx.createRadialGradient(0, 14, 10, 0, 0, 108);
  irisGrad.addColorStop(0, `#${brightLower.getHexString()}`);
  irisGrad.addColorStop(0.52, `#${midColor.getHexString()}`);
  irisGrad.addColorStop(0.84, `#${outerRingColor.getHexString()}`);
  irisGrad.addColorStop(1, `#${darkOuter.getHexString()}`);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // 下方一弯通透暖金/蜜糖月牙微光，让眼神更加温柔清亮
  const lowerGlow = ctx.createRadialGradient(0, 50, 6, 0, 50, 56);
  lowerGlow.addColorStop(0, 'rgba(255, 248, 206, 0.56)');
  lowerGlow.addColorStop(1, 'rgba(255, 248, 206, 0)');
  ctx.fillStyle = lowerGlow;
  ctx.beginPath();
  ctx.arc(0, 50, 56, 0, Math.PI * 2);
  ctx.fill();

  // 上方淡淡眼睑阴影渐变，消除“瞪眼惊吓感”，增强玻璃珠柔和立体感
  const topShade = ctx.createLinearGradient(0, -108, 0, 10);
  topShade.addColorStop(0, 'rgba(18, 14, 14, 0.52)');
  topShade.addColorStop(0.55, 'rgba(18, 14, 14, 0.16)');
  topShade.addColorStop(1, 'rgba(18, 14, 14, 0)');
  ctx.fillStyle = topShade;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // 瞳孔：猫咪温柔柔美细长竖瞳，狗狗水汪汪圆润大黑瞳
  ctx.fillStyle = '#0E0D10';
  ctx.beginPath();
  if (isCatSlit) {
    const sw = irisOpts?.slitWidth ?? 16;
    const sh = irisOpts?.slitHeight ?? 68;
    ctx.ellipse(0, 2, sw, sh, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(0, -2, 54, 0, Math.PI * 2);
  }
  ctx.fill();

  // 标志性盲盒手办大小双高光点
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(34, -36, 21, 17, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-28, 36, 9.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.arc(44, 6, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _irisTexCache.set(key, tex);
  return tex;
}

/**
 * 盲盒手办级清漆高光大眼睛（渐变虹膜 + 清晰竖瞳/圆瞳 + Clearcoat 玻璃清漆反光 + 可选纤细贴合杏仁眼线）
 */
export function createExpressiveEye(irisColor, radius = 0.085, isCatSlit = true, withEyeliner = false, irisOpts = null) {
  const eyeGroup = new THREE.Group();

  if (withEyeliner) {
    // 纤细贴合眼型的杏仁黑眼线弧（厚度相比初版缩减约 40%，温柔不突兀）
    const rim = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.072, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#282220', roughness: 0.34 })
    );
    rim.scale.set(1.13, 0.89, 0.48);
    rim.position.set(0, 0.002, -radius * 0.04);
    eyeGroup.add(rim);
  }

  // 渐变手绘虹膜层自带 Clearcoat 玻璃手办水润反光（roughness: 0.08, clearcoat: 1.0）
  const irisTex = getGradientIrisTexture(irisColor, isCatSlit, irisOpts);
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 14),
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      emissiveMap: irisTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.06,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  iris.rotation.y = -Math.PI / 2;
  const depthScale = irisOpts?.depthScale ?? (withEyeliner ? 0.56 : 0.68);
  iris.scale.set(depthScale, withEyeliner ? 0.88 : 1.0, withEyeliner ? 1.08 : 1.0);
  eyeGroup.add(iris);

  return eyeGroup;
}

/**
 * 盲盒手办脸颊柔和淡粉腮红
 */
export function addCheekBlush(headPivot, xDist, y, z, color = '#F6ABB8', radius = 0.048) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    transparent: true,
    opacity: 0.62,
  });
  const geo = new THREE.SphereGeometry(radius, 10, 8);
  [-1, 1].forEach((side) => {
    const b = new THREE.Mesh(geo, mat);
    b.position.set(side * xDist, y, z);
    b.rotation.y = side * 0.35;
    b.scale.set(1.25, 0.68, 0.28);
    headPivot.add(b);
  });
}

/**
 * 萌系手办“w”形可爱猫狗小嘴
 */
export function addCuteWMouth(headPivot, y, z, halfW = 0.056, color = '#5A3D38') {
  const mat = toyMat(color, { roughness: 0.45 });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, y + 0.012, z - 0.008),
    new THREE.Vector3(-halfW * 0.48, y - 0.014, z + 0.005),
    new THREE.Vector3(0, y + 0.012, z + 0.01),
    new THREE.Vector3(halfW * 0.48, y - 0.014, z + 0.005),
    new THREE.Vector3(halfW, y + 0.012, z - 0.008),
  ]);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0075, 5, false), mat);
  headPivot.add(mesh);
}

/**
 * 精致小脚趾轮廓与粉嫩小肉垫点缀
 */
export function addPawDetails(pawMesh, padColor = '#E9A3AD', toeColor = '#3A312D', scale = 1.0) {
  const padMat = toyMat(padColor, { roughness: 0.65 });
  const toeMat = toyMat(toeColor, { roughness: 0.7 });
  // 爪尖两条可爱小趾缝
  [-0.022 * scale, 0.022 * scale].forEach((tx) => {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.006 * scale, 0.026 * scale, 0.032 * scale), toeMat);
    groove.position.set(tx, -0.006 * scale, 0.056 * scale);
    pawMesh.add(groove);
  });
  // 爪底粉嫩小肉垫
  const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.026 * scale, 8, 6), padMat);
  mainPad.position.set(0, -0.04 * scale, 0.01 * scale);
  mainPad.scale.set(1.15, 0.35, 1.05);
  pawMesh.add(mainPad);
}

/**
 * 简单萌系亮黑圆豆眼（适用于非特写野生小动物）
 */
export function addCuteBeadEyes(head, xDist, y, z, radius = 0.055) {
  const darkMat = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.1 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const geo = new THREE.SphereGeometry(radius, 8, 8);
  const gGeo = new THREE.SphereGeometry(radius * 0.34, 6, 6);

  [-xDist, xDist].forEach((x) => {
    const e = new THREE.Mesh(geo, darkMat);
    e.position.set(x, y, z);
    const gl = new THREE.Mesh(gGeo, whiteMat);
    gl.position.set(radius * 0.25, radius * 0.28, radius * 0.78);
    e.add(gl);
    head.add(e);
  });
}

/**
 * 5 只 VIP 动物头顶专属星光微标（温柔闪烁漂浮）
 */
export function createVipStarBadge(height = 1.45) {
  const group = new THREE.Group();
  group.position.y = height;

  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffe066',
    emissive: '#ffbe3d',
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.2,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.135, 0), starMat);
  core.scale.set(1, 1.35, 1);
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.02, 6, 20),
    new THREE.MeshBasicMaterial({ color: '#fff1a8', transparent: true, opacity: 0.78 })
  );
  halo.rotation.x = Math.PI / 2;
  group.add(halo);

  return group;
}

/**
 * 柔和手绘水彩风暖烟灰棕虎斑纹理（咪咪躯干：512×512 柔边羽化稀释蓝狸花 #857E75 + #524C46）
 */
export function createGreyTabbyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 柔和温暖渐变底色
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#7C756C');
  grad.addColorStop(0.5, '#867F76');
  grad.addColorStop(1, '#989086');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 柔焦羽化深灰褐狸花渐变虎斑（毛笔晕染层次，杜绝生硬黑线）
  ctx.lineCap = 'round';
  const rand = makeSeededRand(2026);
  for (let y = 30; y < 490; y += 56) {
    const waveA = (rand() - 0.5) * 26;
    const waveB = (rand() - 0.5) * 26;

    // 外层羽化大笔触晕染
    ctx.strokeStyle = 'rgba(82, 76, 70, 0.16)';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 18 + waveA, 340, y - 16 + waveB, 512, y);
    ctx.stroke();

    // 中层柔顺狸花斑纹
    ctx.strokeStyle = 'rgba(78, 72, 66, 0.34)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 18 + waveA, 340, y - 16 + waveB, 512, y);
    ctx.stroke();

    // 细微中心柔深笔锋
    ctx.strokeStyle = 'rgba(66, 60, 54, 0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 18 + waveA, 340, y - 16 + waveB, 512, y);
    ctx.stroke();
  }

  // 细腻微绒毛肌理（细密低对比，高级盲盒涂装感）
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(222, 214, 202, 0.055)' : 'rgba(62, 56, 50, 0.045)';
    ctx.fillRect(x, y, 5 + rand() * 5, 1.4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 咪咪专属 512×512 手绘柔边头部贴图：
 * 暖烟灰棕柔和绒毛底色 + 毛笔柔边额头 "M" 纹 (#524C46) + 眼尾延伸狸花纹 + 眼周柔亮浅米晕染 + 淡粉柔光腮红
 * 配合 rotateY(-PI/2) 球体，u=0.5 (x=256) 正对 +Z 正脸
 */
export function createMimiHeadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 1. 柔和暖烟灰棕梯度底色（头顶略深，下颌柔过渡到奶油浅米白）
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#787168');
  bg.addColorStop(0.45, '#857E75');
  bg.addColorStop(0.68, '#958E84');
  bg.addColorStop(0.84, '#CFC7BA');
  bg.addColorStop(1, '#DED6C9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // 细腻微绒毛底纹
  const rand = makeSeededRand(5512);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 224, 212, 0.042)' : 'rgba(58, 52, 46, 0.036)';
    ctx.fillRect(x, y, 2.2, 4.5 + rand() * 3.5);
  }

  // 2. 眼周与鼻梁柔和浅奶油高光晕染（还原咪咪照片中清亮柔和的面部轮廓）
  const drawSoftGlow = (cx, cy, rx, ry, colorStr) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / ry, 1);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, ry);
    g.addColorStop(0, colorStr);
    g.addColorStop(1, 'rgba(133, 126, 117, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawSoftGlow(224, 232, 22, 28, 'rgba(214, 205, 192, 0.42)');
  drawSoftGlow(288, 232, 22, 28, 'rgba(214, 205, 192, 0.42)');
  drawSoftGlow(256, 255, 16, 28, 'rgba(206, 197, 184, 0.34)');

  // 3. 柔边毛笔双层绘制助手（外层水彩羽化 + 中心柔深狸花色 #524C46）
  const drawTabbyBrush = (points, outerW, innerW, alphaScale = 1.0) => {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length - 1; i++) {
        const mx = (points[i][0] + points[i + 1][0]) * 0.5;
        const my = (points[i][1] + points[i + 1][1]) * 0.5;
        ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last[0], last[1]);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(82, 76, 70, ${0.26 * alphaScale})`;
    ctx.lineWidth = outerW;
    trace();
    ctx.stroke();

    ctx.strokeStyle = `rgba(72, 66, 60, ${0.72 * alphaScale})`;
    ctx.lineWidth = innerW;
    trace();
    ctx.stroke();
  };

  // 额头经典手绘柔边 "M" 狸花纹（左右对称，顺着额头延伸向头顶，无 3D 凸棍生硬感）
  // 中心左右两笔 V 字眉心弧
  drawTabbyBrush([[254, 198], [248, 174], [242, 148], [240, 120]], 11, 4.4, 0.92);
  drawTabbyBrush([[258, 198], [264, 174], [270, 148], [272, 120]], 11, 4.4, 0.92);
  // 眉心中间一缕细软竖笔
  drawTabbyBrush([[256, 192], [256, 158], [256, 122]], 8, 3.0, 0.72);
  // 外侧对称 M 翼弧线（由眉弓向头顶舒展）
  [-1, 1].forEach((side) => {
    drawTabbyBrush(
      [
        [256 + side * 20, 204],
        [256 + side * 30, 176],
        [256 + side * 26, 144],
        [256 + side * 18, 114],
      ],
      11.5,
      4.6,
      0.95
    );
    // 眉峰外缘轻柔短狸花伴纹
    drawTabbyBrush(
      [
        [256 + side * 38, 206],
        [256 + side * 46, 178],
        [256 + side * 42, 146],
      ],
      9.5,
      3.4,
      0.72
    );

    // 4. 眼角自然延伸的两道柔美狸花眼尾纹（从外眼角斜向脸颊后方晕开）
    drawTabbyBrush(
      [
        [256 + side * 52, 236],
        [256 + side * 72, 240],
        [256 + side * 94, 248],
      ],
      10,
      3.8,
      0.86
    );
    drawTabbyBrush(
      [
        [256 + side * 48, 258],
        [256 + side * 68, 265],
        [256 + side * 88, 274],
      ],
      9,
      3.2,
      0.74
    );

    // 5. 淡粉柔光手绘腮红（柔和晕染于脸颊下方）
    drawSoftGlow(256 + side * 48, 286, 18, 24, 'rgba(246, 162, 178, 0.48)');
  });

  // 脑后柔和渐隐狸花头顶纹
  [-28, 0, 28].forEach((dx) => {
    drawTabbyBrush([[256 + dx, 112], [256 + dx * 1.1, 76], [256 + dx * 0.9, 44]], 10, 3.6, 0.52);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 咪咪专属 512×512 手绘四肢环纹贴图（替代 3D 凸出橡皮筋圆环，呈柔顺稀释蓝狸花渐层环纹 + 奶油爪尖）
 */
export function createMimiLegTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 暖烟灰棕渐变为下端奶油米白爪踝
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#7F786F');
  g.addColorStop(0.62, '#888178');
  g.addColorStop(0.84, '#BEB5A8');
  g.addColorStop(1, '#E2DACD');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // 柔边手绘稀释蓝狸花四肢环纹（3~4 道自然微弧笔触，柔顺清晰且绝无凸起感）
  const bands = [105, 195, 285, 365];
  bands.forEach((by, idx) => {
    const alpha = idx === 3 ? 0.62 : 0.94;
    ctx.strokeStyle = `rgba(74, 68, 62, ${0.28 * alpha})`;
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(170, by + 10, 340, by - 8, 512, by);
    ctx.stroke();

    ctx.strokeStyle = `rgba(62, 56, 50, ${0.72 * alpha})`;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(170, by + 10, 340, by - 8, 512, by);
    ctx.stroke();
  });

  // 细腻微绒毛笔触
  const rand = makeSeededRand(5599);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 218, 206, 0.045)' : 'rgba(62, 56, 50, 0.04)';
    ctx.fillRect(x, y, 2, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 咪咪专属 512×256 手绘环纹渐变尾巴贴图（柔和深灰褐尾环 + 尾尖自然过渡至标志性深炭黑 #2E2B28）
 */
export function createMimiTailTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // u (x) 沿尾巴从根部 (0) 到尾尖 (512)
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#857E75');
  g.addColorStop(0.72, '#807970');
  g.addColorStop(0.82, '#3C3834');
  g.addColorStop(1, '#2B2825');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // 沿尾身手绘柔边深灰褐环纹
  [78, 154, 232, 310].forEach((bx) => {
    const rg = ctx.createLinearGradient(bx - 24, 0, bx + 24, 0);
    rg.addColorStop(0, 'rgba(74, 68, 62, 0)');
    rg.addColorStop(0.5, 'rgba(68, 62, 56, 0.66)');
    rg.addColorStop(1, 'rgba(74, 68, 62, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(bx - 24, 0, 48, 256);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 手绘细腻丝绒毛绒纹理（用于豆豆、小胆、大胆与小黑 — 超细微低对比丝绒笔触，杜绝颗粒斑点与斜条纹）
 */
export function createPlushFurTexture(topHex, midHex, bottomHex, strandColor = 'rgba(255,255,255,0.022)') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, topHex);
  g.addColorStop(0.55, midHex);
  g.addColorStop(1, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // 颗粒尺寸缩减 50%、大幅降低对比度：超细密深炭暖灰高级毛绒丝滑质感
  const rand = makeSeededRand(
    topHex.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 77)
  );
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 0.8 + rand() * 0.9;
    const h = 2.0 + rand() * 2.6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.018)' : strandColor;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
