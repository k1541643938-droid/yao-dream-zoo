import {group,form,oval,rod,curve,bake} from './clay.js';
import {pools,waterY,basinDepth,lookout,owlPerch,slideStart,slidePoint,reserve,obstacles} from './habitats.js';
export {slideStart,slideEnd,slidePoint,slideSlope} from './habitats.js';
import * as THREE from 'three';

/**
 * 确定性伪随机数，保证每次刷新草木花石布局美观且稳定
 */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * 园区 6 大中心平滑平台配置（保证每个园区内部与铁路沿线地面平坦舒适，外围温柔起伏）
 */
const FLAT_HUBS = [
  { x: 0, z: 0, r: 21 },       // 萌宠秘密花园
  { x: 48, z: 2, r: 17 },      // 阳光非洲草原
  { x: 28, z: -45, r: 16 },    // 翠竹云雾熊猫谷
  { x: -48, z: 2, r: 17 },     // 温泉湿地与水豚乐园
  { x: -30, z: -45, r: 16 },   // 极地冰川企鹅湾
  { x: 0, z: 49, r: 16 },      // 童话森林与鸟语林
];

export function getTerrainHeight(x, z) {
  const depth = basinDepth(x,z);
  if (depth) return -depth;
  const distCenter = Math.hypot(x, z);
  if (distCenter > 92) {
    return -2.4 - (distCenter - 92) * 0.18;
  }

  // 铁路环线半径 r ≈ 28.5 保持平顺
  const railFlat = Math.max(0, 1 - Math.abs(distCenter - 28.5) / 4.2);

  let hubFlat = 0;
  for (const h of FLAT_HUBS) {
    const d = Math.hypot(x - h.x, z - h.z);
    if (d < h.r + 6) {
      const f = THREE.MathUtils.clamp(1 - (d - h.r) / 6, 0, 1);
      hubFlat = Math.max(hubFlat, f);
    }
  }

  // 轻微低多边形丘陵起伏
  const rawHills =
    Math.sin(x * 0.065) * Math.cos(z * 0.065) * 1.15 +
    Math.sin(x * 0.13 + z * 0.09) * 0.42;

  // 岛屿最外缘微隆起作为柔美草坡边界
  const rimBoost =
    distCenter > 70 && distCenter <= 88
      ? Math.sin(((distCenter - 70) / 18) * Math.PI) * 3.2
      : 0;
  const coastDrop =
    distCenter > 85 ? -((distCenter - 85) / 7) * 2.4 : 0;

  const flatness = Math.max(hubFlat, railFlat);
  return rawHills * (1 - flatness) + rimBoost + coastDrop;
}

/**
 * 程序化纹理工厂（手绘石砖地、512×512 花朵软垫、玫瑰抱枕、共享暖金光晕贴图）
 */
function createWarmGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255, 248, 212, 1)');
  g.addColorStop(0.28, 'rgba(255, 218, 128, 0.72)');
  g.addColorStop(0.62, 'rgba(255, 188, 92, 0.22)');
  g.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrickCourtyardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = seededRandom(8842);

  // 柔和暖沙灰砖缝底色
  ctx.fillStyle = '#c8baa7';
  ctx.fillRect(0, 0, 512, 512);

  // 更丰富的暖奶油 / 杏砂 / 暖陶土石砖色块层次
  const colors = ['#e4d0b8', '#d8c0a5', '#ecddc9', '#cfb79c', '#dec9b2', '#e7d5be', '#d3bca2'];
  const bw = 64;
  const bh = 32;
  let idx = 0;
  for (let y = 0; y < 512; y += bh) {
    const off = ((y / bh) % 2) * (bw / 2);
    for (let x = -bw; x < 512 + bw; x += bw) {
      const bx = x + off;
      const col = colors[(idx++ * 7 + Math.floor(rand() * 3)) % colors.length];
      ctx.fillStyle = col;
      ctx.fillRect(bx + 2, y + 2, bw - 4, bh - 4);

      // 石砖左上角柔和暖阳微高光 + 右下微暗边，营造手绘绘本石板质感
      ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
      ctx.fillRect(bx + 3, y + 3, bw - 6, 3);
      ctx.fillStyle = 'rgba(130, 108, 86, 0.12)';
      ctx.fillRect(bx + 3, y + bh - 5, bw - 6, 2.5);

      ctx.strokeStyle = 'rgba(156, 138, 118, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx + 1.5, y + 1.5, bw - 3, bh - 3);

      // 偶发点缀极柔和的小暖苔藓/暖石微斑
      if (rand() < 0.11) {
        ctx.fillStyle = 'rgba(148, 174, 120, 0.24)';
        ctx.beginPath();
        ctx.arc(bx + 3 + rand() * 8, y + 3 + rand() * 4, 2.4 + rand() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 细腻暖砂石微粒质感
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,245,0.08)' : 'rgba(116,96,76,0.06)';
    ctx.fillRect(rand() * 512, rand() * 512, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloralCushionTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // 柔和奶白棉麻绗缝软垫底色 + 中心微微暖晕
  const bg = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  bg.addColorStop(0, '#fbf5ea');
  bg.addColorStop(0.75, '#f4ebdc');
  bg.addColorStop(1, '#eadcc9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // 细密柔和菱形绗缝针脚线
  ctx.strokeStyle = 'rgba(196, 176, 154, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  for (let k = -512; k < 1024; k += 64) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + 512, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k, 512);
    ctx.lineTo(k + 512, 0);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 精致柔和的田园小雏菊 & 粉杏花朵印花（呼应咪咪真实花朵床单）
  const petalPalettes = [
    ['#e6d8cc', '#d4b496'],
    ['#f0d4dc', '#e4b39c'],
    ['#dfe0d1', '#cfb898'],
  ];
  let flowerIdx = 0;
  for (let y = 36; y < 512; y += 78) {
    for (let x = 36; x < 512; x += 78) {
      const [pCol, cCol] = petalPalettes[flowerIdx++ % petalPalettes.length];
      ctx.save();
      ctx.translate(x + ((Math.floor(y / 78) % 2) * 32), y);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = pCol;
        ctx.beginPath();
        ctx.ellipse(0, 14, 7.5, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = cCol;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 外缘一圈精致花边细线环
  ctx.strokeStyle = 'rgba(222, 186, 176, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRosePillowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, 256, 128);

  const centers = [[64, 64], [192, 64]];
  ctx.strokeStyle = '#6cc4e0';
  ctx.lineWidth = 4;
  for (const [cx, cy] of centers) {
    for (let r = 10; r <= 44; r += 11) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0.2, Math.PI * 1.85);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 构建整个 3D 梦幻动物园世界
 */
export function buildZooWorld(scene) {
  const worldGroup = new THREE.Group();
  worldGroup.name='park scenery';
  scene.add(worldGroup);

  const rand = seededRandom(20260520);
  const nightLampBulbs = [];
  const nightPointLights = [];
  const sharedGlowTex = createWarmGlowTexture();
  const stringLightGlowMat = new THREE.SpriteMaterial({
    map: sharedGlowTex,
    color: '#ffdb8a',
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const animatedProps = {
    ripples: [],
    floaters: [],
    steamPuffs: [],
    butterflies: [],
    balloons: [],
    clouds: [],
    auroraMesh: null,
    stringLightGlows: [],
    sunMotes: null,
    sunMotesMeta: [],
    sunMotesMat: null,
  };

  // =========================================================================
  // 1. 地形与周围梦幻海面
  // =========================================================================
  obstacles.length=0;
  const terrainGeo = makeTerrain();
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const colMeadow = new THREE.Color('#8fd175');
  const colSavanna = new THREE.Color('#dfbe6f');
  const colPanda = new THREE.Color('#64ab6b');
  const colPolar = new THREE.Color('#cbe0f6');
  const colWetland = new THREE.Color('#77b978');
  const colForest = new THREE.Color('#97d87c');
  const colSand = new THREE.Color('#e8d5a8');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    tmpColor.copy(colMeadow);

    // 混合 5 大主题园区地表色彩
    const blendHub = (hx, hz, radius, targetCol) => {
      const d = Math.hypot(x - hx, z - hz);
      const t = THREE.MathUtils.clamp(1 - (d - radius * 0.55) / (radius * 0.9), 0, 1);
      if (t > 0) tmpColor.lerp(targetCol, t * t * (3 - 2 * t));
    };

    blendHub(48, 2, 23, colSavanna);
    blendHub(28, -45, 22, colPanda);
    blendHub(-30, -45, 23, colPolar);
    blendHub(-48, 2, 22, colWetland);
    blendHub(0, 49, 22, colForest);

    // 海岸边缘沙滩色
    if(y<0 && basinDepth(x,z)>0) tmpColor.lerp(new THREE.Color(0x88d6c7), Math.min(1,-y*2));
    const distC = Math.hypot(x, z);
    if (distC > 82) {
      const sandT = THREE.MathUtils.clamp((distC - 82) / 7, 0, 1);
      tmpColor.lerp(colSand, sandT);
    }

    // 轻微手绘明暗起伏
    let shade = 0.95 + Math.sin(x * 0.17) * Math.cos(z * 0.17) * 0.045;
    if(distC>30 && distC<75) {
      const wash=Math.cos(x*.63+Math.sin(z*.46))*Math.sin(z*.39+.25*Math.cos(x));
      shade+=.09*wash+.038*Math.cos(z*1.2+x*.83);
      const polar=Math.hypot(x+30,z+45);
      if(polar<20) tmpColor.lerp(new THREE.Color('#8fc9ec'),.19+.12*wash);
    }
    colors[i * 3] = tmpColor.r * shade;
    colors[i * 3 + 1] = tmpColor.g * shade;
    colors[i * 3 + 2] = tmpColor.b * shade;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: false,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // 外围梦幻浅蓝海面
  const oceanGeo = new THREE.CircleGeometry(280, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#7cd4e8',
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -1.65;
  worldGroup.add(oceanMesh);


  // =========================================================================
  // 2. C 位核心：「专属萌宠秘密花园」
  // =========================================================================
  buildSecretGarden(worldGroup, nightLampBulbs, nightPointLights, animatedProps, stringLightGlowMat, sharedGlowTex);

  // =========================================================================
  // 3. 通往 5 大园区的温馨石板/木栈道与暖黄路灯
  // =========================================================================
  buildPathwaysAndLamps(worldGroup, nightLampBulbs, nightPointLights);

  // =========================================================================
  // 4. 5 大主题生态园区地标建筑与水体
  // =========================================================================
  const firstHabitat = worldGroup.children.length;
  buildSavannaZone(worldGroup, animatedProps);
  buildPandaValleyZone(worldGroup, nightLampBulbs, animatedProps);
  buildOnsenWetlandZone(worldGroup, nightLampBulbs, animatedProps);
  buildPolarBayZone(worldGroup, animatedProps);
  buildFairyForestZone(worldGroup, animatedProps);
  const habitats = worldGroup.children.slice(firstHabitat);
  habitats.forEach((habitat,i)=>plantUnderstory(habitat,FLAT_HUBS[i+1],i));

  // =========================================================================
  // 5. InstancedMesh 高性能草木花丛 + 竹林 + 云朵
  // =========================================================================
  buildInstancedFoliage(worldGroup, rand);
  buildFloatingClouds(worldGroup, animatedProps, rand);

  return {
    worldGroup,
    nightLampBulbs,
    nightPointLights,
    stringLightGlowMat,
    animatedProps,
    update(elapsed, delta, camera) {
      if(camera) habitats.forEach((g,i)=>{
        const hub=FLAT_HUBS[i+1];
        g.visible=Math.hypot(hub.x-camera.position.x,hub.z-camera.position.z)<56+camera.position.y;
      });
      // 水面轻柔呼吸波动
      oceanMesh.position.y=-1.65+.035*Math.sin(elapsed*1.6);
      animatedProps.floaters.forEach((obj,i)=>{
        obj.position.y=.016+.028*Math.sin(elapsed*1.63+i*1.74);
        obj.rotation.z=.071*Math.cos(elapsed*1.2+i);
      });
      animatedProps.ripples.forEach((ring,i)=>{
        const u=(elapsed*.36+i*.37)%1;
        ring.scale.setScalar(.17+u*.72);
        ring.rotation.y=i+elapsed*.25;
        ring.material.opacity=.68*Math.sin(Math.PI*u);
      });

      for (const puff of animatedProps.steamPuffs) {
        const t = (elapsed * puff.userData.speed + puff.userData.phase) % 1;
        puff.position.y = puff.userData.baseY + t * 2.5;
        puff.position.x = puff.userData.baseX + Math.sin(elapsed * 1.2 + puff.userData.phase * 6) * 0.25;
        const s = 0.35 + Math.sin(t * Math.PI) * 0.85;
        puff.scale.setScalar(s);
        puff.material.opacity = Math.sin(t * Math.PI) * 0.19;
      }

      // 秘密花园外围花环上翩翩起舞的蝴蝶群（严格保持在中心区与特写镜头外围，杜绝贴镜头穿帮）
      for (const b of animatedProps.butterflies) {
        const a = elapsed * b.userData.speed + b.userData.phase;
        let bx = b.userData.cx + Math.cos(a) * b.userData.rx;
        let bz = b.userData.cz + Math.sin(a * 1.25) * b.userData.rz;
        const rFromCenter = Math.hypot(bx, bz);
        if (rFromCenter < 9.8) {
          const push = 9.8 / Math.max(0.01, rFromCenter);
          bx *= push;
          bz *= push;
        }
        b.position.x = bx;
        b.position.z = bz;
        b.position.y = b.userData.by + Math.sin(elapsed * 3.2 + b.userData.phase) * 0.28;
        b.rotation.y = -a + Math.PI / 2;
        const flap = Math.sin(elapsed * 16 + b.userData.phase) * 0.7;
        b.userData.leftWing.rotation.z = flap;
        b.userData.rightWing.rotation.z = -flap;
      }

      // 童话森林上方彩色热气球缓缓漂浮
      for (const balloon of animatedProps.balloons) {
        const a = elapsed * balloon.userData.speed + balloon.userData.phase;
        balloon.position.x = balloon.userData.cx + Math.cos(a) * balloon.userData.radius;
        balloon.position.z = balloon.userData.cz + Math.sin(a) * balloon.userData.radius;
        balloon.position.y = balloon.userData.by + Math.sin(elapsed * 0.7 + balloon.userData.phase) * 1.1;
        balloon.rotation.y = Math.sin(elapsed * 0.3 + balloon.userData.phase) * 0.25;
      }

      // 缓缓飘动的白云
      for (const cloud of animatedProps.clouds) {
        cloud.position.x += delta * cloud.userData.speed;
        if (cloud.position.x > 115) cloud.position.x = -115;
      }

      // 秘密花园上空轻缓漂浮、温柔闪烁的“吉卜力阳光微尘”
      if (animatedProps.sunMotes && animatedProps.sunMotesMeta.length) {
        const arr = animatedProps.sunMotes.geometry.attributes.position.array;
        const meta = animatedProps.sunMotesMeta;
        for (let i = 0; i < meta.length; i++) {
          const m = meta[i];
          arr[i * 3] = m.bx + Math.sin(elapsed * m.speed + m.phase) * m.driftR;
          arr[i * 3 + 1] = m.by + Math.sin(elapsed * (m.speed * 0.72) + m.phase * 1.4) * 0.42;
          arr[i * 3 + 2] = m.bz + Math.cos(elapsed * (m.speed * 0.85) + m.phase) * m.driftR;
        }
        animatedProps.sunMotes.geometry.attributes.position.needsUpdate = true;
      }

      // 极地夜晚极光着色器时间更新
      if (animatedProps.auroraMesh && animatedProps.auroraMesh.material.uniforms) {
        animatedProps.auroraMesh.material.uniforms.uTime.value = elapsed;
      }
    },
  };
}

// ===========================================================================
// C 位核心：专属萌宠秘密花园
// ===========================================================================
function buildSecretGarden(parent, nightLampBulbs, nightPointLights, animatedProps, stringLightGlowMat, sharedGlowTex) {
  const g = new THREE.Group();
  parent.add(g);

  // 1. 温暖石砖小院圆形广场（顶面精准对齐 y=0.002，令角色脚底接触阴影与小猪拖鞋稳稳落地不穿地）
  const brickTex = createBrickCourtyardTexture();
  const plazaGeo = new THREE.CylinderGeometry(11.2, 11.4, 0.14, 40);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.9,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = -0.068;
  plaza.receiveShadow = true;
  g.add(plaza);

  // 周围柔美圆卵石边框
  const borderMat = new THREE.MeshStandardMaterial({ color: '#ede3d2', roughness: 0.85 });
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    // 留出东南西北主通道口
    const deg = (ang * 180) / Math.PI;
    if (Math.abs(deg - 90) < 16 || Math.abs(deg - 270) < 16 || Math.abs(deg) < 14 || Math.abs(deg - 180) < 14) {
      continue;
    }
    const stone = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), borderMat);
    stone.scale.set(1.22, 0.46, 0.92);
    stone.position.set(Math.cos(ang) * 11.3, 0.08, Math.sin(ang) * 11.3);
    stone.rotation.y = ang;
    stone.receiveShadow = true;
    stone.castShadow = true;
    g.add(stone);
  }

  // 2. 西北侧温馨浪漫木质花藤长椅（点缀小园长 Yao 的秘密花园！）
  const gardenBench = buildGardenBench();
  gardenBench.position.set(-5.8, 0.01, -4.6);
  gardenBench.rotation.y = 0.55;
  g.add(gardenBench);

  // 3. 东北侧樱花小花坛（与西侧花垫、东侧大树形成紧凑温馨的半圆形构图）
  const gardenSakuraRight = createGhibliTree(1.15, '#f9b7c8');
  gardenSakuraRight.position.set(5.4, 0, -5.2);
  g.add(gardenSakuraRight);

  // 4. 精致花朵软垫猫窝 + 外圈柔和花瓣滚边 + 柔圆玫瑰抱枕（咪咪专属小窝，紧邻 Yao 身边！）
  const cushionGroup = new THREE.Group();
  cushionGroup.position.set(-4.0, 0.005, -0.4);
  cushionGroup.rotation.y = 0.65;
  g.add(cushionGroup);

  const floralTex = createFloralCushionTexture();
  const cushionMat = new THREE.MeshPhysicalMaterial({
    map: floralTex,
    roughness: 0.92,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#fff5eb'),
  });
  const matMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 0.16, 32), cushionMat);
  matMesh.position.y = 0.08;
  matMesh.receiveShadow = true;
  matMesh.castShadow = true;
  cushionGroup.add(matMesh);

  // 软垫外圈暖杏粉滚边压线 + 24 朵柔和花瓣荷叶滚边装饰
  const pipingMat = new THREE.MeshPhysicalMaterial({
    color: '#f2d5cf',
    roughness: 0.86,
    sheen: 0.6,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color('#fff4ef'),
  });
  const piping = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 10, 36), pipingMat);
  piping.rotation.x = Math.PI / 2;
  piping.position.y = 0.155;
  piping.receiveShadow = true;
  cushionGroup.add(piping);

  const petalEdgeA = new THREE.MeshStandardMaterial({ color: '#fff7ee', roughness: 0.9 });
  const petalEdgeB = new THREE.MeshStandardMaterial({ color: '#fce8ec', roughness: 0.9 });
  const petalGeo = new THREE.SphereGeometry(0.115, 10, 8);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const puff = new THREE.Mesh(petalGeo, i % 2 === 0 ? petalEdgeA : petalEdgeB);
    puff.position.set(Math.cos(ang) * 1.22, 0.085, Math.sin(ang) * 1.22);
    puff.scale.set(1.15, 0.65, 1.05);
    puff.rotation.y = -ang;
    puff.receiveShadow = true;
    puff.castShadow = true;
    cushionGroup.add(puff);
  }

  const roseTex = createRosePillowTexture();
  const rosePillow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.22, 0.88, 10, 16),
    new THREE.MeshPhysicalMaterial({
      map: roseTex,
      roughness: 0.86,
      sheen: 0.45,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#7ca8c4'),
    })
  );
  rosePillow.position.set(0, 0.3, -0.7);
  rosePillow.rotation.set(-0.2, 0, Math.PI / 2);
  rosePillow.scale.set(0.95, 1.0, 0.78);
  rosePillow.castShadow = true;
  rosePillow.receiveShadow = true;
  cushionGroup.add(rosePillow);

  // 5. 大树草坪（小黑专属大树树荫，收拢至花园东侧营造紧凑温馨氛围，高度精准贴合接触阴影）
  const treePatch = new THREE.Mesh(
    new THREE.CircleGeometry(3.1, 24),
    new THREE.MeshStandardMaterial({ color: '#7fc666', roughness: 0.95 })
  );
  treePatch.rotation.x = -Math.PI / 2;
  treePatch.position.set(5.0, 0.008, -1.2);
  treePatch.receiveShadow = true;
  g.add(treePatch);

  const heroTree = createGhibliTree(1.48, '#68b85c');
  heroTree.position.set(6.2, 0, -1.7);
  g.add(heroTree);

  // 花园西侧樱花树点缀
  const gardenSakura = createGhibliTree(1.22, '#f9b7c8');
  gardenSakura.position.set(-8.0, 0, -2.2);
  g.add(gardenSakura);

  // 6. 秘密花园暖色串灯、木柱 + 共享轻量 Sprite 暖金辉光（零额外 PointLight）
  const postMat = new THREE.MeshStandardMaterial({ color: '#8d6242', roughness: 0.88 });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#473c35', roughness: 0.9 });
  const postCoords = [
    [-9.2, -7.2],
    [0, -10.5],
    [9.2, -7.2],
    [10.2, 2.2],
    [7.2, 9.6],
    [-7.2, 9.6],
    [-10.2, 2.2],
  ];
  const postTops = postCoords.map(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.2, 10), postMat);
    post.position.set(px, 1.6, pz);
    post.castShadow = true;
    g.add(post);
    return new THREE.Vector3(px, 3.05, pz);
  });

  const bulbGeo = new THREE.SphereGeometry(0.11, 10, 8);
  for (let i = 0; i < postTops.length; i++) {
    const a = postTops[i];
    const b = postTops[(i + 1) % postTops.length];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.72;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.02, 5, false), wireMat);
    g.add(tube);

    const bulbCount = 6;
    for (let j = 1; j < bulbCount; j++) {
      const pt = curve.getPoint(j / bulbCount);
      const bMat = new THREE.MeshStandardMaterial({
        color: '#fff6d1',
        emissive: '#ffbe55',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.copy(pt);
      bulb.position.y -= 0.08;
      g.add(bulb);
      nightLampBulbs.push(bMat);

      // 每颗小灯泡叠加一层共享轻量暖金光晕 Sprite（白天微弱温暖，黄昏/夜晚自动增强）
      const glow = new THREE.Sprite(stringLightGlowMat);
      glow.position.copy(bulb.position);
      glow.scale.setScalar(0.76);
      g.add(glow);
      animatedProps.stringLightGlows.push(glow);
    }
  }

  // 秘密花园上空 52 颗缓慢漂浮、轻轻闪烁的暖金色“吉卜力阳光微尘”（单 DrawCall Points，避开镜头贴脸穿帮）
  const moteRand = seededRandom(99412);
  const moteCount = 52;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const ang = moteRand() * Math.PI * 2;
    const dist = 3.2 + moteRand() * 10.6;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const by = 1.75 + moteRand() * 3.6;
    motePositions[i * 3] = bx;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = bz;
    animatedProps.sunMotesMeta.push({
      bx,
      by,
      bz,
      phase: moteRand() * Math.PI * 2,
      speed: 0.28 + moteRand() * 0.34,
      driftR: 0.35 + moteRand() * 0.55,
    });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#ffeaa8',
    map: sharedGlowTex,
    size: 0.28,
    transparent: true,
    opacity: 0.52,
    alphaTest: 0.01,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunMotes = new THREE.Points(moteGeo, moteMat);
  g.add(sunMotes);
  animatedProps.sunMotes = sunMotes;
  animatedProps.sunMotesMat = moteMat;

  // 中央花园柔和暖光（夜晚自动增强，营造吉卜力暖灯花园氛围）
  const gardenGlow = new THREE.PointLight('#ffd28a', 0.2, 38, 1.25);
  gardenGlow.position.set(0, 5.2, 0);
  g.add(gardenGlow);
  nightPointLights.push({ light: gardenGlow, dayIntensity: 0.15, nightIntensity: 5.8 });

  // 7. 秘密花园入口拱门与可爱木头指示牌
  const arch = buildGardenArch();
  arch.position.set(0, 0, 12.2);
  g.add(arch);

  const signpost = buildSignpost();
  signpost.position.set(3.4, 0, 11.4);
  signpost.rotation.y = -0.3;
  g.add(signpost);

  // 8. 围着秘密花园外围花坛飞舞的 10 只彩色蝴蝶（外圈半径 r=11.8，避开 Yao 与宠物特写镜头）
  const butterflyColors = ['#ffd166', '#ff9eb5', '#90dbf4', '#cdb4db', '#fff3b0'];
  const wingGeo = new THREE.CircleGeometry(0.14, 6);
  for (let i = 0; i < 10; i++) {
    const bf = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({
      color: butterflyColors[i % butterflyColors.length],
      side: THREE.DoubleSide,
      roughness: 0.4,
      emissive: butterflyColors[i % butterflyColors.length],
      emissiveIntensity: 0.15,
    });
    const lw = new THREE.Mesh(wingGeo, wMat);
    lw.position.x = -0.1;
    const rw = new THREE.Mesh(wingGeo, wMat);
    rw.position.x = 0.1;
    bf.add(lw, rw);

    const ang = (i / 10) * Math.PI * 2 + 0.25;
    bf.userData = {
      cx: Math.cos(ang) * 12.2,
      cz: Math.sin(ang) * 12.2,
      rx: 1.2 + (i % 3) * 0.35,
      rz: 1.1 + ((i + 1) % 3) * 0.35,
      by: 1.7 + (i % 4) * 0.32,
      speed: 0.62 + (i % 4) * 0.12,
      phase: i * 1.17,
      leftWing: lw,
      rightWing: rw,
    };
    g.add(bf);
    animatedProps.butterflies.push(bf);
  }
}

function buildGardenBench() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#c48f60', roughness: 0.84 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#4c5258', roughness: 0.55, metalness: 0.4 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: '#f8ccd6', roughness: 0.9 });

  // 长椅座板与靠背
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.72), woodMat);
  seat.position.set(0, 0.56, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.56), cushionMat);
  pad.position.set(0, 0.66, 0.02);
  g.add(pad);

  const back1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.1), woodMat);
  back1.position.set(0, 1.05, -0.34);
  back1.rotation.x = -0.15;
  back1.castShadow = true;
  const back2 = back1.clone();
  back2.position.set(0, 1.32, -0.38);
  g.add(back1, back2);

  // 复古雕花侧腿与扶手
  [-1.12, 1.12].forEach((x) => {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.1), ironMat);
    legF.position.set(x, 0.29, 0.26);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.38, 0.1), ironMat);
    legB.position.set(x, 0.69, -0.3);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.66), woodMat);
    arm.position.set(x, 0.84, 0);
    g.add(legF, legB, arm);
  });

  // 长椅旁点缀两盆柔圆蓬松粉色绣球小花盆
  const potMat = new THREE.MeshStandardMaterial({ color: '#e6b89c', roughness: 0.85 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: '#ffb5c8', roughness: 0.76 });
  const bloomTopMat = new THREE.MeshStandardMaterial({ color: '#ffe1eb', roughness: 0.74 });
  [-1.65, 1.65].forEach((x) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 12), potMat);
    pot.position.set(x, 0.17, 0.1);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), bloomMat);
    bloom.position.set(x, 0.46, 0.1);
    bloom.scale.set(1.08, 0.88, 1.05);
    const bloomTop = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), bloomTopMat);
    bloomTop.position.set(x + 0.06, 0.58, 0.12);
    g.add(pot, bloom, bloomTop);
  });

  return g;
}

function buildGardenArch() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#9c6e46', roughness: 0.85 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.8 });

  [-2.2, 2.2].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.8, 8), woodMat);
    pillar.position.set(x, 1.9, 0);
    pillar.castShadow = true;
    g.add(pillar);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.34, 0.36), woodMat);
  beam.position.set(0, 3.85, 0);
  beam.castShadow = true;
  g.add(beam);

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#fff8ec';
  sctx.fillRect(0, 0, 512, 128);
  sctx.strokeStyle = '#d9b589';
  sctx.lineWidth = 8;
  sctx.strokeRect(8, 8, 496, 112);
  sctx.fillStyle = '#6b472b';
  sctx.font = 'bold 42px "PingFang SC", "Microsoft YaHei", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('🐾 萌宠秘密花园 🌸', 256, 52);
  sctx.fillStyle = '#a87d56';
  sctx.font = 'bold 22px Georgia, serif';
  sctx.fillText("Yao's Secret Garden", 256, 95);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMaterials = [
    creamMat,
    creamMat,
    creamMat,
    creamMat,
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 }),
  ];
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.82, 0.14), signMaterials);
  signBoard.position.set(0, 3.72, 0.22);
  signBoard.castShadow = true;
  g.add(signBoard);

  // 拱门柔和云朵花藤点缀
  const vineColors = ['#79c267', '#ffb5c5', '#ffe58f'];
  for (let i = 0; i < 12; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 12, 10),
      new THREE.MeshStandardMaterial({ color: vineColors[i % 3], roughness: 0.82 })
    );
    const t = i / 11;
    puff.position.set(-2.3 + t * 4.6, 4.05 + Math.sin(t * Math.PI) * 0.28, 0.15);
    puff.scale.set(1.12, 0.88, 1.0);
    g.add(puff);
  }
  return g;
}

function buildSignpost() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8f633e', roughness: 0.9 });
  const boardMat = new THREE.MeshStandardMaterial({ color: '#f3d8ae', roughness: 0.85 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.3, 7), woodMat);
  pole.position.y = 1.15;
  pole.castShadow = true;
  g.add(pole);

  [
    { y: 1.95, ry: 0.3 },
    { y: 1.62, ry: -0.6 },
    { y: 1.3, ry: 1.0 },
  ].forEach((b) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.08), boardMat);
    arm.position.set(0.32 * Math.cos(b.ry), b.y, -0.32 * Math.sin(b.ry));
    arm.rotation.y = b.ry;
    arm.castShadow = true;
    g.add(arm);
  });
  return g;
}

// ===========================================================================
// 3. 通往 5 大园区的石板小路、木栅栏与暖黄复古路灯
// ===========================================================================
function buildPathwaysAndLamps(parent, nightLampBulbs, nightPointLights) {
  const g = new THREE.Group();
  parent.add(g);

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e5d8c3', roughness: 0.92, flatShading: true });
  const destinations = [
    [40, 2],
    [24, -36],
    [-25, -36],
    [-39, 2],
    [0, 36],
  ];

  const stoneGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.1, 8);
  destinations.forEach(([tx, tz], routeIdx) => {
    const len = Math.hypot(tx, tz);
    const steps = Math.floor((len - 12) / 2.2);
    for (let i = 0; i <= steps; i++) {
      const f = (12 + i * 2.2) / len;
      const sway = Math.sin(f * Math.PI * 2 + routeIdx) * 1.4;
      const nx = -tz / len;
      const nz = tx / len;
      const px = tx * f + nx * sway;
      const pz = tz * f + nz * sway;
      const py = getTerrainHeight(px, pz);

      if(Math.hypot(px,pz)>33 && (routeIdx===1 || routeIdx===3)) continue;
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(px, py + 0.03, pz);
      st.scale.set(0.85 + (i % 2) * 0.22, 1, 0.78 + ((i + 1) % 2) * 0.18);
      st.rotation.y = i * 0.8;
      st.receiveShadow = true;
      g.add(st);

      // 每隔一段路立一盏可爱暖黄路灯
      if (i === 3 || i === Math.floor(steps * 0.75)) {
        const lamp = buildStreetLamp(nightLampBulbs, nightPointLights, i === 3);
        const lx = px + nx * 2.4;
        const lz = pz + nz * 2.4;
        lamp.position.set(lx, getTerrainHeight(lx, lz), lz);
        g.add(lamp);
      }
    }
  });

  // 秘密花园外圈装饰木栅栏段
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#b5875a', roughness: 0.88 });
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    // 避开 5 条放射路径口
    let nearPath = false;
    for (const [tx, tz] of destinations) {
      const pAng = Math.atan2(tz, tx);
      const diff = Math.abs(Math.atan2(Math.sin(ang - pAng), Math.cos(ang - pAng)));
      if (diff < 0.25) nearPath = true;
    }
    if (nearPath) continue;

    const r = 15.8;
    const fx = Math.cos(ang) * r;
    const fz = Math.sin(ang) * r;
    const fy = getTerrainHeight(fx, fz);

    const fenceSeg = new THREE.Group();
    fenceSeg.position.set(fx, fy, fz);
    fenceSeg.rotation.y = -ang + Math.PI / 2;

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), fenceMat);
    p1.position.set(-0.9, 0.52, 0);
    const p2 = p1.clone();
    p2.position.x = 0.9;
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.09), fenceMat);
    rail1.position.set(0, 0.78, 0);
    const rail2 = rail1.clone();
    rail2.position.y = 0.38;
    fenceSeg.add(p1, p2, rail1, rail2);
    g.add(fenceSeg);
  }
}

function buildStreetLamp(nightLampBulbs, nightPointLights, addRealLight = false) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#454b52', roughness: 0.6, metalness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.6, 8), poleMat);
  pole.position.y = 1.8;
  pole.castShadow = true;
  g.add(pole);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), poleMat);
  cap.position.y = 3.92;
  g.add(cap);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4ce',
    emissive: '#ffb84d',
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
  lantern.position.y = 3.62;
  g.add(lantern);
  nightLampBulbs.push(bulbMat);

  if (addRealLight) {
    const pl = new THREE.PointLight('#ffc86b', 0, 16, 1.6);
    pl.position.set(0, 3.5, 0);
    g.add(pl);
    nightPointLights.push({ light: pl, dayIntensity: 0, nightIntensity: 1.8 });
  }
  return g;
}

// ===========================================================================
// 4. 五大主题生态园区地标
// ===========================================================================
const oak = '#ac6740',
  honey = '#efb674',
  bark = '#714133';
const tau = Math.PI * 2;
const point = (x, z, r, a) => [x + r * Math.cos(a), z + r * Math.sin(a)];

function grove(parent, x, z, spread, seed, tint) {
  const rand = seededRandom(seed);
  for (let i = 0; i < 56; i++) {
    const [px, pz] = point(x, z, spread * (0.84 + rand() * 0.21), (i * tau) / 56);
    const y = getTerrainHeight(px, pz);
    const s = 0.48 + rand() * 0.78;
    const crown = s * (0.42 + rand() * 0.5);
    oval(parent, tint[i % tint.length], px, y + 0.16, pz, s, crown, s * 0.83);
    reserve(px, pz, s * 0.8, 1);
    for (let k = 0; k < 4; k++) {
      const a = i + k * 1.4;
      oval(
        parent,
        ['#ffe4a2', '#fff6dd', '#ffa58d', '#f6aac9'][k],
        px + 0.42 * s * Math.sin(a),
        y + 0.17 + crown * 0.861,
        pz + 0.44 * s * Math.cos(a),
        0.105
      );
    }
  }
}

// Keep low planting outside walking clearings. A single vertex-colour batch per habitat.
function plantUnderstory(parent, hub, index) {
  const g = group(parent);
  const rand = seededRandom(992 + index);
  const sand = index === 0,
    ice = index === 3;
  const leaves = sand ? ['#aa983b', '#d89931', '#a9a635'] : ['#3c8a61', '#5cac53', '#8bc653'];
  const petals = ['#ff7593', '#ffc238', '#fef8de', '#ca95fa'];
  for (let i = 0; i < 80; i++) {
    const a = tau * rand(),
      d = 7 + rand() * 7.1;
    const [x, z] = point(hub.x, hub.z, d, a);
    if (
      basinDepth(x, z) ||
      Object.values(pools).some(
        (p) => Math.hypot((x - p[0]) / (p[2] + 0.66), (z - p[1]) / (p[3] + 0.66)) < 1
      )
    )
      continue;
    if (ice) {
      if (d < 10 || z > -41) continue;
      oval(g, '#effbff', x, 0.08, z, 0.71, 0.33, 0.6);
      oval(g, '#a0defc', x + 0.37, 0.24, z, 0.17, 0.56, 0.22).rotation.z = -0.36;
      oval(g, '#72cbee', x, 0.31, z, 0.191, 0.699, 0.21);
      continue;
    }
    if (d < 11) {
      // Low, flat flecks are safe even in a walking lane.
      for (let k = -1; k <= 1; k++)
        oval(g, sand ? '#e3a852' : '#8bc15b', x + k * 0.19, 0.006, z + 0.06 * k, 0.089, 0.016, 0.045);
      continue;
    }
    if (index === 4 && z > 52 && Math.abs(x) < 6) continue;
    for (let k = -2; k <= 2; k++) {
      const leaf = oval(
        g,
        leaves[(k + 3) % 3],
        x + k * 0.12,
        0.174,
        z + Math.cos(k * 2) * 0.099,
        0.099,
        0.29,
        0.094
      );
      leaf.rotation.z = -k * 0.59;
    }
    if (i % 2 === 0) {
      const col = petals[(i / 2) % 4];
      for (let k = 0; k < 5; k++) {
        const [px, pz] = point(x, z, 0.122, (k * tau) / 5);
        oval(g, col, px, 0.36, pz, 0.102, 0.078, 0.109);
      }
      oval(g, '#ffbe2d', x, 0.419, z, 0.084);
    }
  }
  bake(g);
}

function reeds(g, x, z, k) {
  for (let j = -2; j <= 2; j++) {
    const h = 0.44 + 0.29 * Math.cos(k + j) * 0.6;
    oval(
      g,
      j % 2 ? '#91bb59' : '#659952',
      x + j * 0.12,
      h * 0.52,
      z + j * 0.04,
      0.068,
      h * 0.65,
      0.082
    ).rotation.z = -j * 0.27;
    if (j % 2) {
      rod(g, '#97ac51', [x + j * 0.14, 0, z], [x + j * 0.19, 0.4 + h, z], 0.021);
      oval(g, '#a06939', x + j * 0.19, 0.39 + h, z, 0.056, 0.15, 0.056);
    }
  }
}
function pond(g, props, key) {
  const [x, z, rx, rz] = pools[key];
  const ice = key === 'ice',
    bath = key === 'bath';
  const geo = new THREE.CircleGeometry(1, 96);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({
    color: ice ? '#2087cd' : bath ? '#7de1d2' : '#48c6cb',
    roughness: 0.32,
    transparent: true,
    opacity: key === 'koi' ? 0.4 : 0.64,
    depthWrite: false,
  });
  const water = form(g, geo, m, x, waterY, z, rx * 1.06, 1, rz * 1.06);
  water.castShadow = false;
  water.renderOrder = 1;
  const rock = ice
    ? ['#fffaff', '#d7f5ff', '#b1e4fa']
    : bath
      ? ['#95827b', '#bfab99', '#e2c8a9']
      : ['#cda379', '#efcb9e', '#e3b689', '#ffdfac'];
  const n = Math.ceil((Math.PI * (rx + rz)) / (bath ? 0.67 : 0.54));
  const rand = seededRandom(n * 733);
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n;
    const px = x + Math.cos(a) * rx * 1.03,
      pz = z + Math.sin(a) * rz * 1.03;
    if (ice && pz < z && Math.abs(px - x) < 1.31) continue;
    const s = (0.34 + rand() * 0.15) * (bath ? 1.3 : 1);
    oval(g, rock[i % rock.length], px, -0.025, pz, s, s * (bath ? 0.88 : 0.48), s * 0.79).rotation.y =
      -a + 1.4;
    if (!ice && i % 7 === 2) {
      const u = x + Math.cos(a) * (rx + 0.54),
        v = z + Math.sin(a) * (rz + 0.54);
      if (Math.hypot(u - 29.8, v + 39.2) > 1.3) {
        reeds(g, u, v, i);
        reserve(u, v, 0.44, 0.88);
      }
    }
    const f = 0.44 + rand() * 0.32;
    oval(
      g,
      ice ? '#adfaff' : '#ffd894',
      x + Math.cos(a) * rx * f,
      -1.1,
      z + Math.sin(a) * rz * f,
      0.24,
      0.12,
      0.17
    );
  }
  for (let j = 0; j < 5; j++) {
    const a = (tau * j) / 5;
    const ripple = form(
      g,
      new THREE.RingGeometry(0.96, 1, 40, 1, 0, 4.9).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xf4ffff, transparent: true, depthWrite: false }),
      x + Math.sin(a) * rx * 0.63,
      waterY + 0.014,
      z + Math.cos(a) * rz * 0.63
    );
    ripple.castShadow = false;
    ripple.renderOrder = 2;
    props.ripples.push(ripple);
  }
}
function mist(g, props, x, z, n, width) {
  for (let i = 0; i < n; i++) {
    const baseX = x + width * Math.cos(i * 4.3);
    const puff = form(
      g,
      new THREE.SphereGeometry(0.59, 12, 8),
      new THREE.MeshBasicMaterial({
        color: 0xfffdf5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
      baseX,
      0.1,
      z + Math.sin(i * 1.3)
    );
    puff.userData = { speed: 0.17 + i * 0.004, phase: i / n, baseX, baseY: 0.1 };
    puff.castShadow = false;
    props.steamPuffs.push(puff);
  }
}

function buildSavannaZone(parent, props) {
  const g = group(parent);
  pond(g, props, 'oasis');
  const [mx, mz, r, h] = lookout;
  reserve(mx, mz, r, h);
  oval(g, '#c87846', mx, 0.04, mz, r, 0.77, r * 0.92);
  rod(g, '#ec995b', [mx, 0.52, mz], [mx, h, mz], 1.24);
  for (let i = 0; i < 13; i++) {
    const [x, z] = point(mx, mz, 1.27, (tau * i) / 13);
    oval(g, i % 3 ? '#dc854c' : '#ffb46e', x, 0.36, z, 0.44, 0.4, 0.42);
  }
  for (const [x, z, s] of [
    [36, -4, 1.05],
    [49, -8, 1.12],
    [60, 5, 0.94],
    [55, 14, 0.61],
    [39, -10, 0.72],
    [34, 2, 0.66],
  ]) {
    const tree = group(g, x, 0, z);
    tree.scale.setScalar(s);
    reserve(x, z, 0.74, 5);
    curve(
      tree,
      bark,
      [
        [0, 0, 0],
        [0.22, 1.6, 0],
        [0, 2.65, 0],
        [0.18, 4, 0],
      ],
      0.23
    );
    for (let j = 0; j < 6; j++) {
      const [u, v] = point(0, 0, 1.96, (j * tau) / 6);
      const y = 3.62 + 0.33 * Math.cos(j * 2);
      curve(
        tree,
        oak,
        [
          [0, 2.05, 0],
          [u * 0.59, 2.68, v * 0.59],
          [u, y, v],
        ],
        0.115
      );
      oval(tree, j % 2 ? '#759d40' : '#88ac42', u, y, v, 1.66, 0.61, 1.48);
      oval(tree, '#abc650', u + 0.23, y + 0.34, v, 1.28, 0.49, 1.06);
    }
    oval(tree, '#a1c34c', 0, 4.33, 0, 2.34, 0.83, 2.25);
    oval(tree, '#bfd75a', 0.62, 4.84, -0.12, 1.3, 0.43, 1.32);
    bake(tree);
  }
  for (const [x, z, s] of [
    [45, -12, 2],
    [52, -11, 2.75],
    [39, 14, 1.27],
    [61, -4, 2.16],
  ]) {
    reserve(x, z, s * 1.34, s * 1.72);
    for (let i = 0; i < 4; i++) {
      const size = s * (1.39 - i * 0.19);
      oval(
        g,
        ['#ba593b', '#d97846', '#ea9056', '#ffb86d'][i],
        x + 0.22 * i,
        0.24 + s * 0.39 * i,
        z,
        size,
        s * 0.53,
        size * 0.72
      );
    }
  }
  for (let j = 0; j < 38; j++) {
    const [x, z] = point(48, 2, 13.1 + Math.sin(j * 8) * 1.8, j * 2.4);
    if (Math.cos(j * 2.4) < -0.5 && z > 4 && z < 13) continue;
    if (Math.hypot(x - 57, z + 7) < 4.2) continue;
    reeds(g, x, z, j);
    reserve(x, z, 0.46, 0.85);
    oval(g, '#e89d53', x + 0.34, 0.13, z, 0.42, 0.22, 0.3);
  }
  bake(g);
}

function buildPandaValleyZone(parent, lights, props) {
  const g = group(parent);
  pond(g, props, 'stream');
  grove(g, 28, -45, 14, 72, ['#4f995a', '#83c657', '#589e75']);
  for (let i = 0; i < 8; i++)
    oval(
      g,
      i % 2 ? '#948f82' : '#ccc4ac',
      23 + i * 1.18,
      0.015,
      -36.3 + Math.sin(i) * 0.37,
      0.56,
      0.18,
      0.46
    );
  const rand = seededRandom(793);
  for (let j = 0; j < 19; j++) {
    const a = 2.48 + j * 0.252;
    const [x, z] = point(28, -45, 12.6 + rand(), a);
    reserve(x, z, 1.18, 6);
    for (let k = -1; k <= 1; k++) {
      const px = x + k * 0.62,
        h = 2.9 + rand() * 3.7;
      rod(g, k ? '#659646' : '#8dad48', [px, 0, z], [px, h, z], 0.124);
      for (let i = 1; i < h / 0.72; i++) oval(g, '#b9cf66', px, i * 0.72, z, 0.14, 0.057, 0.14);
      for (let i = 0; i < 10; i++) {
        const t = i * 2.4;
        const leaf = oval(
          g,
          ['#48985a', '#82bd4e', '#99d15e'][i % 3],
          px + 0.44 * Math.cos(t),
          h - i * 0.19,
          z + 0.48 * Math.sin(t),
          0.76,
          0.196,
          0.244
        );
        leaf.rotation.set(0, -t, 0.46 * Math.sin(t));
      }
    }
  }
  mist(g, props, 28, -53, 7, 9);
  // Tea pavilion, red posts and layered swept eaves.
  const x = 29,
    z = -54;
  reserve(x, z, 3.3, 5);
  rod(g, oak, [x, 0, z], [x, 0.4, z], 2.8);
  for (let j = 0; j < 6; j++) {
    const [u, v] = point(x, z, 2.22, (tau * j) / 6);
    rod(g, '#b54330', [u, 0.32, v], [u, 3.14, v], 0.15);
    oval(g, '#ffc155', u, 2.64, v + 0.22, 0.23, 0.38, 0.23);
    const [a, b] = point(x, z, 3.62, (tau * j) / 6);
    curve(
      g,
      '#23575e',
      [
        [x, 4.53, z],
        [u, 3.48, v],
        [a, 3.52, b],
      ],
      0.12
    );
  }
  for (let i = 0; i < 6; i++)
    oval(g, i % 2 ? '#235761' : '#3e8284', x, 3 + i * 0.26, z, 3.5 - i * 0.53, 0.32, 3.5 - i * 0.53);
  oval(g, '#ffd76c', x, 4.71, z, 0.22);
  for (const u of [20, 23.5]) rod(g, oak, [u, 0, -42], [u, 3.1, -42], 0.16);
  rod(g, honey, [19.45, 3, -42], [24, 3, -42], 0.19);
  reserve(21.6, -42, 2, 3);
  for (const u of [21, 22.5]) rod(g, bark, [u, 3, -42], [u, 0.68, -42], 0.04);
  for (let i = -1; i <= 1; i++)
    rod(g, honey, [20.8, 0.65, -42 + i * 0.24], [22.7, 0.65, -42 + i * 0.24], 0.14);
  for (let i = 0; i < 5; i++) rod(g, oak, [20, i * 0.48 + 0.36, -42], [18.4, i * 0.48 + 0.36, -42], 0.13);
  rod(g, bark, [18.4, 0, -42], [18.4, 2.6, -42], 0.15);
  bake(g);
}

function buildOnsenWetlandZone(parent, lights, props) {
  const g = group(parent);
  for (const key of ['bath', 'lake', 'lagoon', 'koi']) pond(g, props, key);
  grove(g, -48, 2, 15.3, 23, ['#76b252', '#71af7c', '#c0ce66']);
  mist(g, props, -48, 0.42, 9, 3.1);
  rod(g, '#638550', [-51.7, 0, -0.62], [-51.7, 2.04, -0.62], 0.18);
  rod(g, '#b8c46b', [-51.9, 2, -1], [-50.3, 1.7, 0.9], 0.19);
  curve(
    g,
    '#b2f4ee',
    [
      [-50.3, 1.7, 0.9],
      [-50, 1.36, 1.31],
      [-49.83, -0.08, 1.55],
    ],
    0.09
  );
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7;
    const x = -48.1 + 3.37 * Math.cos(a),
      z = 2.45 + 2.88 * Math.sin(a);
    const citrus = group(g, x, 0, z);
    oval(citrus, '#ff902a', 0, 0.009, 0, 0.18, 0.16, 0.18);
    oval(citrus, '#639447', 0.06, 0.17, 0, 0.105, 0.042, 0.056);
    bake(citrus);
    props.floaters.push(citrus);
  }
  for (const key of ['lake', 'lagoon', 'koi']) {
    const [cx, cz, rx, rz] = pools[key];
    for (let j = 0; j < 5; j++) {
      const a = 3.7 + j * 0.33;
      const x = cx + rx * 0.8 * Math.cos(a),
        z = cz + rz * 0.83 * Math.sin(a);
      oval(g, '#73b961', x, waterY + 0.015, z, 0.33, 0.045, 0.31);
      if (j % 2)
        for (let k = 0; k < 6; k++)
          oval(
            g,
            k % 2 ? '#ff85ae' : '#ffc5dc',
            x + 0.1 * Math.cos(k),
            0.045,
            z + 0.1 * Math.sin(k),
            0.083,
            0.13,
            0.085
          );
    }
  }
  // Arch over the narrow west end of the swan lake.
  const deck = (i) => [-55.9, 0.22 + 1.06 * Math.cos((i * Math.PI) / 20), -6.6 + i * 0.4];
  for (let i = -10; i <= 10; i++) {
    const [x, y, z] = deck(i);
    rod(g, i % 2 ? oak : honey, [x - 0.93, y, z], [x + 0.93, y, z], 0.225);
    if (i % 4 === 0) for (const s of [-0.84, 0.84]) rod(g, bark, [x + s, y, z], [x + s, y + 1, z], 0.09);
  }
  for (const s of [-0.84, 0.84])
    curve(
      g,
      '#b04c35',
      [-10, -6, 0, 6, 10].map((i) => {
        const [x, y, z] = deck(i);
        return [x + s, y + 1, z];
      }),
      0.104
    );
  for (const [x, z] of [
    [-58, 2],
    [-57.8, 6.5],
    [-45, -9],
    [-38, -3],
    [-37, 10],
  ]) {
    reserve(x, z, 0.62, 4.6);
    curve(
      g,
      oak,
      [
        [x, 0, z],
        [x + 0.36, 2.1, z],
        [x, 3.6, z],
      ],
      0.24
    );
    for (let i = 0; i < 7; i++) {
      const [px, pz] = point(x, z, 1.2, i * 2.4);
      oval(g, i % 2 ? '#a0cc69' : '#77b875', px, 3.7 + 0.57 * Math.sin(i), pz, 1.23, 1.24, 1.16);
      oval(g, '#ffad43', px, 3.25, pz + 1.08, 0.17);
    }
  }
  bake(g);
}

function buildPolarBayZone(parent, props) {
  const g = group(parent);
  pond(g, props, 'ice');
  for (let i = 0; i < 16; i++) {
    const [x, z] = point(-30, -45, 13.6, 2.67 + i * 0.27);
    const h = 2.35 + Math.sin(i * 4) * 1.5 + Math.sin(i) * 0.84;
    reserve(x, z, 1.76, h * 1.66);
    const ice = oval(g, '#82c9f4', x, h * 0.42, z, 2.25, h, 1.98);
    ice.rotation.z = Math.cos(i) * 0.23;
    oval(g, '#8bd6fa', x - 0.43, h * 0.78, z, 1.9, h * 0.74, 1.7);
    oval(g, '#f1fcff', x - 0.46, h * 1.28, z, 1.58, h * 0.34, 1.43);
  }
  // The mesh and penguin sample exactly the same longitudinal profile.
  const vertices = [],
    indices = [],
    colors = [];
  const sections = 96;
  for (let i = 0; i <= sections; i++) {
    const [x, y, z] = slidePoint(i / sections);
    for (const [dx, dy] of [
      [-1.02, -1.1 - y],
      [-1.02, 0],
      [1.02, 0],
      [1.02, -1.1 - y],
    ]) {
      vertices.push(x + dx, y + dy, z);
      colors.push(...new THREE.Color(dy === 0 ? '#bef1ff' : '#569ddf').toArray());
    }
    if (i)
      for (let j = 0; j < 3; j++) {
        const k = (i - 1) * 4 + j;
        indices.push(k, k + 4, k + 1, k + 1, k + 4, k + 5);
      }
    if (i % 8 === 0) reserve(x, z, 1.14, y + 0.2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  form(g, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 }), 0, 0, 0);
  for (const s of [-1, 1]) {
    curve(
      g,
      '#f1fbff',
      Array.from({ length: 25 }, (_, i) => {
        const [x, y, z] = slidePoint(i / 24);
        return [x + s * 0.94, y + 0.07, z];
      }),
      0.145,
      48
    );
  }
  oval(g, '#8edaf7', -31, 1.18, -53, 1.83, 1.41, 1.64);
  rod(g, '#eafdff', [-31, 2.32, -53.45], [-31, slideStart[1], -53.45], 1.45);
  for (const s of [-1, 1]) {
    rod(g, '#de9656', [-31 + s, 2.6, -52.6], [-31 + s, 3.86, -52.6], 0.043);
    oval(g, '#ff695c', -30.72 + s, 3.66, -52.6, 0.32, 0.16, 0.044);
    const floe = oval(g, '#d2f3ff', -31 + s * 1.51, 0.02, -42.35, 0.62, 0.14, 0.47);
    floe.userData.floating = true;
    props.floaters.push(floe);
  }
  const x = -21,
    z = -42;
  reserve(x, z, 2.28, 2.4);
  oval(g, '#d0edff', x, 0, z, 2.06, 2.15, 2.06);
  for (let i = 0; i < 5; i++) {
    const y = 0.2 + i * 0.42,
      r = 2.07 * Math.sqrt(1 - (y / 2.22) ** 2);
    const count = Math.round(r * 6);
    for (let j = 0; j < count; j++) {
      const a = (tau * (j + i * 0.5)) / count;
      if (Math.sin(a) > 0.89 && y < 1.22) continue;
      oval(
        g,
        j % 2 ? '#f5feff' : '#e4f8ff',
        x + Math.cos(a) * r,
        y,
        z + Math.sin(a) * r,
        0.29,
        0.32,
        0.65
      ).rotation.y = -a;
    }
  }
  oval(g, '#faffff', x, 2.06, z, 1.17, 0.33, 1.17);
  oval(g, '#355b81', x, 0.14, z + 2.27, 0.68, 1.14, 0.39);
  for (let i = 0; i <= 8; i++)
    oval(
      g,
      '#f4fdff',
      x + 0.79 * Math.cos((i * Math.PI) / 8),
      0.1 + 1.24 * Math.sin((i * Math.PI) / 8),
      z + 2.36,
      0.29,
      0.36,
      0.42
    );
  bake(g);
  const auroraGeo = new THREE.PlaneGeometry(54, 15, 36, 6);
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.14 + uTime * 0.7) * 3.8 + cos(p.x * 0.08 - uTime * 0.4) * 2.2;
        p.y += sin(p.x * 0.1 + uTime * 0.5) * 1.1;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float wave = 0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 0.8 + sin(vUv.x * 6.0 - uTime * 0.5));
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float edges = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        vec3 col1 = vec3(0.28, 0.96, 0.72);
        vec3 col2 = vec3(0.55, 0.45, 0.98);
        vec3 col = mix(col1, col2, vUv.y * 0.85 + 0.15 * sin(uTime * 0.6 + vUv.x * 5.0));
        float alpha = vertical * edges * (0.35 + 0.65 * wave) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const aurora = new THREE.Mesh(auroraGeo, auroraMat);
  aurora.position.set(-31, 14.5, -59);
  aurora.rotation.y = 0.32;
  g.add(aurora);
  props.auroraMesh = aurora;
}

function buildFairyForestZone(parent, props) {
  const g = group(parent);
  grove(g, 0, 49, 13.53, 481, ['#709f67', '#95c256', '#57ab75']);
  for (const [x, z, s] of [
    [-9, 41, 1],
    [7, 40, 0.84],
    [-2, 39, 0.6],
  ]) {
    reserve(x, z, 2.3 * s, 4.6 * s);
    const house = group(g, x, 0, z);
    house.scale.setScalar(s);
    oval(house, '#ffe7b0', 0, 0.95, 0, 1.77, 1.97, 1.65);
    oval(house, '#fff0c9', 0, 2.29, 0, 2.38, 0.52, 2.34);
    oval(house, x === 7 ? '#eb7398' : '#e65749', 0, 2.67, 0, 2.47, 1.6, 2.47);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4,
        b = 0.39 + j * 0.095;
      oval(
        house,
        '#fff6d4',
        2.42 * Math.sin(b) * Math.cos(a),
        2.67 + 1.53 * Math.cos(b),
        2.42 * Math.sin(b) * Math.sin(a),
        0.255,
        0.174,
        0.255
      );
    }
    oval(house, oak, 0, 0.56, 1.45, 0.61, 1.06, 0.27);
    oval(house, '#ffcc53', 0.3, 0.65, 1.71, 0.09);
    for (const u of [-1, 1]) {
      oval(house, bark, u, 1.37, 1.22, 0.425, 0.425, 0.18);
      oval(house, '#ffd365', u, 1.37, 1.28, 0.34, 0.34, 0.18);
      rod(house, honey, [u, 1, 1.46], [u, 1.74, 1.46], 0.04);
      rod(house, honey, [u - 0.34, 1.37, 1.46], [u + 0.34, 1.37, 1.46], 0.04);
    }
    bake(house);
  }
  for (const [x, z] of [
    [-12, 46],
    [-11, 56],
    [11, 43],
    [12, 54],
    [0, 37],
    [-4, 41],
  ]) {
    reserve(x, z, 0.74, 5.4);
    rod(g, bark, [x, 0, z], [x, 4, z], 0.34);
    for (let i = 0; i < 7; i++) {
      const [u, v] = point(x, z, 1.06, i * 2.4);
      oval(g, i % 3 ? '#ffb5c5' : '#ffd3cf', u, 4 + 0.91 * Math.sin(i), v, 1.43, 1.36, 1.48);
    }
  }
  const [ox, oz, oh] = owlPerch;
  rod(g, oak, [ox, 0, oz], [ox, oh, oz], 0.54);
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9;
    rod(
      g,
      j % 2 ? oak : bark,
      [ox + 0.47 * Math.cos(a), 0, oz + 0.47 * Math.sin(a)],
      [ox + 0.46 * Math.cos(a), oh - 0.11, oz + 0.46 * Math.sin(a)],
      0.102
    );
  }
  for (const x of [-6, -3.3]) rod(g, oak, [x, 0, 51.3], [x, 0.62, 51.3], 0.47);
  reserve(-4.7, 51.3, 2, 0.94);
  for (let i = -1; i <= 1; i++)
    rod(g, honey, [-6.52, 0.69, 51.3 + i * 0.28], [-2.9, 0.69, 51.3 + i * 0.28], 0.16);
  for (let j = 0; j < 13; j++) {
    const z = 47 + j * 1.1,
      x = 5 + Math.sin(j * 0.48);
    oval(g, j % 2 ? '#ead3a3' : '#f1ddbd', x, -0.12, z, 1.03, 0.18, 0.69);
    if (j >= 3) {
      rod(g, oak, [x + 1.4, 0, z], [x + 1.4, 0.96, z], 0.1);
      oval(g, honey, x + 1.4, 0.96, z, 0.13);
      if (j > 3)
        rod(g, honey, [x + 1.4, 0.64, z], [6.4 + Math.sin((j - 1) * 0.48), 0.64, z - 1.1], 0.082);
    }
  }
  reserve(6.4, 54, 1.2, 1);
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#81492f';
  ctx.fillRect(0, 0, 640, 160);
  ctx.fillStyle = '#fff1c3';
  ctx.font = 'bold 78px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✿ 鸟语森林 ✿', 320, 106);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  reserve(-2.1, 56.3, 1.84, 2.5);
  rod(g, bark, [-2.1, 0, 56.3], [-2.1, 1.98, 56.3], 0.13);
  oval(g, honey, -2.1, 1.67, 56.3, 2.36, 0.79, 0.26);
  form(
    g,
    new THREE.PlaneGeometry(3.65, 0.91),
    new THREE.MeshStandardMaterial({ map }),
    -2.1,
    1.67,
    56.57
  );
  for (const [x, z, c] of [
    [-9, 48, '#ef7785'],
    [9, 48, '#58bfd6'],
  ]) {
    const balloon = group(g, x, 7, z);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      oval(balloon, j % 2 ? c : '#fff0c8', 0.96 * Math.cos(a), 0, 0.96 * Math.sin(a), 0.86, 2.15, 0.86);
      if (j % 3 === 0)
        rod(
          balloon,
          oak,
          [Math.cos(a), -1.7, Math.sin(a)],
          [0.48 * Math.cos(a), -2.9, 0.48 * Math.sin(a)],
          0.036
        );
    }
    rod(balloon, oak, [0, -3.42, 0], [0, -2.78, 0], 0.61);
    rod(balloon, honey, [0, -2.91, 0], [0, -2.73, 0], 0.66);
    balloon.userData = { cx: x, cz: z, by: 7.45, radius: 0.61, speed: 0.17, phase: x };
    props.balloons.push(balloon);
    bake(balloon);
  }
  bake(g);
}


function createGhibliTree(scale = 1, canopyColor = '#6fb862') {
  const g = new THREE.Group();
  const isSakura = canopyColor.toLowerCase().includes('f9') || canopyColor.toLowerCase().includes('f8');
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#946542', roughness: 0.9 });

  const baseCol = new THREE.Color(canopyColor);
  const deepCol = isSakura ? new THREE.Color('#f19ab4') : baseCol.clone().multiplyScalar(0.84);
  const midCol = isSakura ? new THREE.Color('#fabfd2') : baseCol;
  const topCol = isSakura ? new THREE.Color('#ffe8f0') : baseCol.clone().lerp(new THREE.Color('#c8ec8e'), 0.42);
  const creamCol = new THREE.Color('#fff7fa');

  const deepMat = new THREE.MeshStandardMaterial({ color: deepCol, roughness: 0.86 });
  const midMat = new THREE.MeshStandardMaterial({ color: midCol, roughness: 0.84 });
  const topMat = new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.8 });
  const creamMat = new THREE.MeshStandardMaterial({ color: creamCol, roughness: 0.78 });

  // 平滑自然微锥树干
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.43, 2.55, 12), trunkMat);
  trunk.position.y = 1.26;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 5 团错落叠加的圆润蓬松云朵树冠（平滑法线无硬棱角 + 底部微深 / 顶部暖亮柔和层次）
  const puffs = [
    { pos: [0, 3.05, 0], r: 1.48, sc: [1.14, 0.88, 1.1], mat: midMat },
    { pos: [1.02, 2.65, 0.48], r: 1.02, sc: [1.12, 0.86, 1.08], mat: deepMat },
    { pos: [-0.98, 2.68, -0.42], r: 1.06, sc: [1.12, 0.86, 1.06], mat: deepMat },
    { pos: [-0.45, 3.42, 0.65], r: 0.96, sc: [1.1, 0.88, 1.08], mat: isSakura ? topMat : midMat },
    { pos: [0.32, 3.75, -0.28], r: 1.02, sc: [1.14, 0.86, 1.1], mat: topMat },
  ];
  if (isSakura) {
    // 樱花树增加顶层柔和粉白蓬松花簇
    puffs.push({ pos: [-0.18, 4.02, 0.22], r: 0.72, sc: [1.15, 0.84, 1.1], mat: creamMat });
  }
  const unitSphere = new THREE.SphereGeometry(1, 18, 14);
  for (const pf of puffs) {
    const p = new THREE.Mesh(unitSphere, pf.mat);
    p.position.set(pf.pos[0], pf.pos[1], pf.pos[2]);
    p.scale.set(pf.r * pf.sc[0], pf.r * pf.sc[1], pf.r * pf.sc[2]);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildInstancedFoliage(parent, rand) {
  const g = new THREE.Group();
  parent.add(g);

  const isReservedArea = (x, z) => {
    const dc = Math.hypot(x, z);
    if (dc < 16.5 || dc > 82) return true;
    // 避开铁路轨道环线 (r ≈ 26..31)
    if (Math.abs(dc - 28.5) < 3.6) return true;
    // 避开 5 大园区核心互动区
    for (let i = 1; i < FLAT_HUBS.length; i++) {
      const h = FLAT_HUBS[i];
      if (Math.hypot(x - h.x, z - h.z) < 13.8) return true;
    }
    return false;
  };

  // --- A. Instanced 蓬松云朵树木（每棵由 4 团平滑云朵球错落叠加，共享 2 次 Instanced DrawCall，移动端 60fps 丝滑！） ---
  const treePositions = [];
  for (let i = 0; i < 420 && treePositions.length < 135; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 17 + rand() * 64;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (isReservedArea(x, z)) continue;
    // 避开草原中心树太密
    if (Math.hypot(x - 48, z - 2) < 22 && rand() > 0.22) continue;

    const isPolar = Math.hypot(x + 30, z + 45) < 26;
    const isSakura = Math.hypot(x, z - 49) < 27 || rand() < 0.18;
    const scale = 0.78 + rand() * 0.65;
    treePositions.push({ x, z, y: getTerrainHeight(x, z), scale, isPolar, isSakura });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.25, 10);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#916341', roughness: 0.9 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  trunks.castShadow = true;

  const smoothCloudGeo = new THREE.SphereGeometry(1, 14, 10);
  const pineCanopyGeo = new THREE.ConeGeometry(1.55, 3.6, 8);

  const greenList = treePositions.filter((t) => !t.isPolar && !t.isSakura);
  const sakuraList = treePositions.filter((t) => !t.isPolar && t.isSakura);
  const pineList = treePositions.filter((t) => t.isPolar);

  // 每棵云朵树 4 团错落柔和球冠：底侧微深、中层柔和主色、顶冠暖亮高光
  const CLOUD_PUFF_OFFSETS = [
    { ox: -0.78, oy: 2.52, oz: 0.36, rx: 1.05, ry: 0.84, rz: 1.0, tier: 0 },
    { ox: 0.8, oy: 2.56, oz: -0.34, rx: 1.02, ry: 0.84, rz: 0.98, tier: 0 },
    { ox: 0.0, oy: 2.96, oz: 0.05, rx: 1.38, ry: 1.06, rz: 1.32, tier: 1 },
    { ox: 0.14, oy: 3.58, oz: -0.1, rx: 0.98, ry: 0.78, rz: 0.95, tier: 2 },
  ];
  const greenTiers = [new THREE.Color('#5fab57'), new THREE.Color('#74c265'), new THREE.Color('#97db7b')];
  const sakuraTiers = [new THREE.Color('#f29db5'), new THREE.Color('#fabfd1'), new THREE.Color('#ffebf2')];

  const greenCanopies = new THREE.InstancedMesh(
    smoothCloudGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84 }),
    Math.max(1, greenList.length * CLOUD_PUFF_OFFSETS.length)
  );
  greenCanopies.castShadow = true;
  greenCanopies.receiveShadow = true;

  const sakuraCanopies = new THREE.InstancedMesh(
    smoothCloudGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }),
    Math.max(1, sakuraList.length * CLOUD_PUFF_OFFSETS.length)
  );
  sakuraCanopies.castShadow = true;
  sakuraCanopies.receiveShadow = true;

  const pineCanopies = new THREE.InstancedMesh(
    pineCanopyGeo,
    new THREE.MeshStandardMaterial({ color: '#d7eef7', roughness: 0.84 }),
    Math.max(1, pineList.length)
  );
  pineCanopies.castShadow = true;

  const dummy = new THREE.Object3D();
  let gi = 0, si = 0, pi = 0;
  treePositions.forEach((t, idx) => {
    const rotY = rand() * Math.PI * 2;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    dummy.position.set(t.x, t.y + 1.05 * t.scale, t.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    if (t.isPolar) {
      dummy.position.set(t.x, t.y + 3.0 * t.scale, t.z);
      dummy.updateMatrix();
      pineCanopies.setMatrixAt(pi++, dummy.matrix);
    } else {
      const targetMesh = t.isSakura ? sakuraCanopies : greenCanopies;
      const tierCols = t.isSakura ? sakuraTiers : greenTiers;
      for (const pf of CLOUD_PUFF_OFFSETS) {
        const rx = (pf.ox * cosR - pf.oz * sinR) * t.scale;
        const rz = (pf.ox * sinR + pf.oz * cosR) * t.scale;
        dummy.position.set(t.x + rx, t.y + pf.oy * t.scale, t.z + rz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(pf.rx * t.scale, pf.ry * t.scale, pf.rz * t.scale);
        dummy.updateMatrix();
        const slot = t.isSakura ? si++ : gi++;
        targetMesh.setMatrixAt(slot, dummy.matrix);
        targetMesh.setColorAt(slot, tierCols[pf.tier]);
      }
    }
  });
  if (greenCanopies.instanceColor) greenCanopies.instanceColor.needsUpdate = true;
  if (sakuraCanopies.instanceColor) sakuraCanopies.instanceColor.needsUpdate = true;
  g.add(trunks, greenCanopies, sakuraCanopies, pineCanopies);

  // --- B. Instanced 柔软草簇 (650 簇) ---
  const grassGeo = new THREE.ConeGeometry(0.14, 0.55, 4);
  const grassMat = new THREE.MeshStandardMaterial({ color: '#7bc663', roughness: 0.9, flatShading: true });
  const grassCoords = [];
  for (let i = 0; i < 650; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 11.8 + rand() * 68;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    // 避开冰雪企鹅湾与大水面
    if (Math.hypot(x + 30, z + 45) < 20) continue;
    if (Math.hypot(x + 48, z - 2) < 12) continue;
    if(FLAT_HUBS.slice(1).some(h=>Math.hypot(x-h.x,z-h.z)<13.5)) continue;
    grassCoords.push([x, z, 0.6 + rand() * 0.85]);
  }
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCoords.length);
  const grassColor = new THREE.Color();
  grassCoords.forEach(([x, z, sc], i) => {
    dummy.position.set(x, getTerrainHeight(x, z) + 0.22 * sc, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);

    const isSav = Math.hypot(x - 48, z - 2) < 21;
    grassColor.set(isSav ? '#d9b555' : i % 3 === 0 ? '#8ad46e' : '#6db95b');
    grassInst.setColorAt(i, grassColor);
  });
  grassInst.instanceColor.needsUpdate = true;
  g.add(grassInst);

  // --- C. Instanced 缤纷童话花丛 (420 朵) ---
  const flowerGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.65, flatShading: true });
  const palette = ['#ff9ebb', '#ffe066', '#fff8f0', '#c7a8ff', '#ffad87'];
  const flowerCoords = [];
  for (let i = 0; i < 420; i++) {
    let x, z;
    if (i < 95) {
      // 重点装点 C 位秘密花园外围花环
      const a = rand() * Math.PI * 2;
      const d = 11.8 + rand() * 3.4;
      x = Math.cos(a) * d;
      z = Math.sin(a) * d;
    } else if (i < 220) {
      // 重点装点童话森林花田
      const a = rand() * Math.PI * 2;
      const d = 3 + rand() * 14.5;
      x = Math.cos(a) * d;
      z = 49 + Math.sin(a) * d;
    } else {
      const a = rand() * Math.PI * 2;
      const d = 16 + rand() * 58;
      x = Math.cos(a) * d;
      z = Math.sin(a) * d;
      if (Math.hypot(x + 30, z + 45) < 22 || Math.hypot(x - 48, z - 2) < 18) continue;
    }
    if(basinDepth(x,z) || Math.hypot(x-28,z+45)<12 || Math.hypot(x+48,z-2)<14 || Math.hypot(x,z-49)<10.7) continue;
    flowerCoords.push([x, z]);
  }
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCoords.length);
  const fCol = new THREE.Color();
  flowerCoords.forEach(([x, z], i) => {
    const s = 0.75 + rand() * 0.65;
    dummy.position.set(x, getTerrainHeight(x, z) + 0.16, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(s, s * 0.7, s);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    fCol.set(palette[i % palette.length]);
    flowerInst.setColorAt(i, fCol);
  });
  flowerInst.instanceColor.needsUpdate = true;
  g.add(flowerInst);
}

function buildFloatingClouds(parent, animatedProps, rand) {
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#fffdf9',
    roughness: 0.95,
    transparent: true,
    opacity: 0.92,
  });
  const cloudGeo = new THREE.SphereGeometry(1, 14, 10);

  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    const puffs = [
      [0, 0, 0, 2.8],
      [2.4, -0.3, 0.3, 2.0],
      [-2.3, -0.2, -0.2, 2.1],
      [0.8, 0.7, -0.3, 1.9],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(r * 1.2, r * 0.72, r * 0.95);
      c.add(m);
    }
    c.position.set(
      (rand() - 0.5) * 200,
      30 + rand() * 14,
      (rand() - 0.5) * 180
    );
    const s = 0.8 + rand() * 0.9;
    c.scale.setScalar(s);
    c.userData.speed = 0.6 + rand() * 0.8;
    parent.add(c);
    animatedProps.clouds.push(c);
  }
}

// Refine only tiles containing pools. Their outer edges are flat, so no cracks at the joins.
function makeTerrain() {
  const vertices = [],
    indices = [],
    cache = new Map();
  function vertex(x, y) {
    const key = (x + 525) * 1100 + y;
    if (cache.has(key)) return cache.get(key);
    const i = vertices.length / 3;
    vertices.push(x / 5, y / 5, 0);
    cache.set(key, i);
    return i;
  }
  for (let x = -105; x < 105; x++)
    for (let y = -105; y < 105; y++) {
      const d = Object.values(pools).some(
        ([u, v, w, h]) => Math.abs(x + 0.5 - u) < w + 1.8 && Math.abs(y + 0.5 + v) < h + 1.8
      )
        ? 1
        : 5;
      for (let i = x * 5; i < x * 5 + 5; i += d)
        for (let j = y * 5; j < y * 5 + 5; j += d) {
          const a = vertex(i, j),
            b = vertex(i + d, j),
            c = vertex(i + d, j + d),
            e = vertex(i, j + d);
          indices.push(a, b, c, a, c, e);
        }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  return geo;
}
