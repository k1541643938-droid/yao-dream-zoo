import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * 6 个真实 3D 盲盒 GLB 模型异步加载器（本地 Meshopt 解码 · 分区软体顶点形变 Shader）
 * - 自动包围盒等比缩放、水平居中、底部精准贴地（box.min.y = 0）
 * - 独立朝向校准表 MODEL_YAW_OFFSET，确保 6 位角色正面精确面向本地 +Z
 * - Pop Mart 哑光手办 PBR 质感校准 + 深色毛孩子（豆豆/小黑）面部温柔提亮
 * - 通过 material.onBeforeCompile 注入共享缓存的轻量分区软体 Shader（呼吸、脚底锚定挤压拉伸、
 *   头颈转头/歪头/点头、高频摇尾、豆豆四肢对角步态摆腿、Yao 小手招手挥动）
 * - 加载失败时静默回退原有程序化模型，永不阻断页面
 */

export const MODEL_TARGET_HEIGHT = {
  yao: 1.72,
  dadan: 0.96,
  doudou: 0.92,
  xiaodan: 0.78,
  mimi: 0.58,
  xiaohei: 0.56,
};

// 用前、后爪中心连线确定身体朝向。将旋转烘入网格，让着色器的 Z 轴也是前进方向。
const radians = THREE.MathUtils.degToRad;
export const MODEL_YAW_OFFSET = {
  yao: 0,
  mimi: radians(52.9),
  xiaohei: radians(33),
  doudou: 0,
  xiaodan: radians(33.4),
  dadan: radians(34),
};

// X、Z 为半宽、半深的倍数，Y 为身高比例。新模型原本都在侧身回望。
// spineX 是校正头部前的四爪中线。校正后重新计算包围盒，左右爪分居 X = 0 两侧。
const SOFTBODY_PROFILE = {
  yao: { headBand: [0.56, 0.72], headPivotNorm: [0, 0.58, 0] },
  mimi: {
    headBand: [0.46, 0.65], headPivotNorm: [0, 0.55, 0.64],
    spineX: -0.13, tailZ: -0.40, headX: 0.14, headYaw: -44,
  },
  xiaohei: {
    headBand: [0.51, 0.69], headPivotNorm: [0, 0.61, 0.71],
    spineX: -0.17, tailZ: -0.42, headX: 0.19, headYaw: -24,
  },
  doudou: {
    headBand: [0.58, 0.76], headPivotNorm: [0, 0.62, 0.52],
    tailZ: -0.46,
  },
  xiaodan: {
    headBand: [0.32, 0.49], headPivotNorm: [0, 0.51, 0.54],
    spineX: -0.06, tailZ: -0.65, headX: 0.06, headYaw: -32,
  },
  dadan: {
    headBand: [0.43, 0.59], headPivotNorm: [0, 0.58, 0.63],
    spineX: -0.07, tailZ: -0.76, headX: 0.25, headYaw: -22,
  },
};

function alignStandingMesh(geometry, id) {
  const yaw = MODEL_YAW_OFFSET[id];
  if (!yaw) return;
  // Meshopt 的有符号定点坐标旋转后可能超出 [-1, 1]，先解成浮点再旋转。
  const source = geometry.attributes.position;
  const positions = new THREE.Float32BufferAttribute(new Float32Array(source.count * 3), 3);
  const point = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const bounds = new THREE.Box3();
  for (let i = 0; i < source.count; i++) {
    point.fromBufferAttribute(source, i).applyAxisAngle(up, yaw);
    positions.setXYZ(i, point.x, point.y, point.z);
    bounds.expandByPoint(point);
  }
  const { headBand, headPivotNorm, headX, headYaw, spineX } = SOFTBODY_PROFILE[id];
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const pivot = center.clone();
  pivot.x += headX * size.x / 2;
  pivot.z += headPivotNorm[2] * size.z / 2;
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    const y = (point.y - bounds.min.y) / size.y;
    const z = 2 * (point.z - center.z) / size.z;
    const weight = THREE.MathUtils.smoothstep(y, ...headBand) * THREE.MathUtils.smoothstep(z, 0.06, 0.38);
    const turn = radians(headYaw) * weight;
    point.sub(pivot).applyAxisAngle(up, turn).add(pivot);
    point.x += (spineX - headX) * size.x * 0.5 * weight;
    positions.setXYZ(i, point.x, point.y, point.z);
    if (normals) {
      normal.fromBufferAttribute(normals, i).applyAxisAngle(up, yaw + turn).normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
  }
  geometry.setAttribute('position', positions);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

const SOFTBODY_VERTEX_UNIFORMS = /* glsl */ `
#include <common>
uniform vec3 uGeoMin;
uniform vec3 uGeoSize;
uniform vec3 uGeoCenter;
uniform vec2 uHeadBand;
uniform vec3 uHeadPivotNorm;
uniform float uBreath;
uniform float uSquash;
uniform float uHeadYaw;
uniform float uHeadPitch;
uniform float uHeadRoll;
uniform float uTailWag;
uniform float uWalkPhase;
uniform float uWalkAmp;
uniform float uTailZ;
uniform vec3 uGait;
uniform float uWaveAmp;
uniform float uWavePhase;
uniform float uEnableWalk;
uniform float uEnableWave;
`;

const SOFTBODY_VERTEX_DEFORM = /* glsl */ `
#include <begin_vertex>
{
  vec3 sbSafeSize = max(uGeoSize, vec3(0.0001));
  float normY = clamp((transformed.y - uGeoMin.y) / sbSafeSize.y, 0.0, 1.0);
  float normX = (transformed.x - uGeoCenter.x) / (sbSafeSize.x * 0.5);
  float normZ = (transformed.z - uGeoCenter.z) / (sbSafeSize.z * 0.5);

  // 1. 胸腹区柔和呼吸微胀（normY ∈ [0.22, 0.72]，脚底完全锚定不动）
  float breathBand = clamp((normY - 0.22) / 0.50, 0.0, 1.0);
  float breathMask = sin(breathBand * 3.14159265)
                   * smoothstep(0.18, 0.26, normY)
                   * (1.0 - smoothstep(0.66, 0.76, normY));
  transformed.xz += (transformed.xz - uGeoCenter.xz) * (uBreath * breathMask);

  // 2. 对角两爪同相。前摆时抬爪，回摆时支撑，躯干起伏不抬高支撑脚。
  if (uEnableWalk > 0.5 && uWalkAmp > 0.0001) {
    float legMask = 1.0 - smoothstep(0.16, 0.48, normY);
    legMask *= smoothstep(uTailZ - 0.20, uTailZ - 0.08, normZ);
    float side = smoothstep(-0.07, 0.07, normX) * 2.0 - 1.0;
    float endPair = smoothstep(-0.08, 0.20, normZ) * 2.0 - 1.0;
    float diagonal = side * endPair;
    float swing = sin(uWalkPhase);
    float lift = max(0.0, cos(uWalkPhase) * diagonal);
    float amplitude = uWalkAmp * sbSafeSize.y;
    transformed.z += asin(0.95 * swing) / 1.25324 * diagonal * legMask * amplitude * uGait.x;
    transformed.y += lift * lift * legMask * amplitude * 0.082;
    float torso = smoothstep(0.10, 0.52, normY) * amplitude;
    transformed.y += (1.0 - swing * swing) * torso * uGait.y;
    transformed.x += swing * torso * uGait.z;
  }

  // 3. 尾根向尾尖逐渐增大摆幅，避开后腿和背部。
  float tailMask = (1.0 - smoothstep(uTailZ - 0.24, uTailZ, normZ))
                 * smoothstep(0.13, 0.30, normY) * uEnableWalk;
  float tailSwing = uTailWag * tailMask;
  transformed.x += tailSwing * sbSafeSize.x * 0.15;
  transformed.y += abs(tailSwing) * sbSafeSize.y * 0.024;

  // 4. 小园长 Yao 右侧手臂温柔招手挥动（外收肩袖阈值，严守衣摆、躯干、脸颊与马尾不动）
  if (uEnableWave > 0.5 && uWaveAmp > 0.0001) {
    float armMask = smoothstep(0.50, 0.68, normX)
                  * smoothstep(0.31, 0.39, normY)
                  * (1.0 - smoothstep(0.50, 0.58, normY))
                  * smoothstep(-0.46, -0.18, normZ);
    if (armMask > 0.001) {
      vec3 armPivot = vec3(
        uGeoCenter.x + sbSafeSize.x * 0.26,
        uGeoMin.y + sbSafeSize.y * 0.51,
        uGeoCenter.z + sbSafeSize.z * 0.06
      );
      vec3 relArm = transformed - armPivot;
      float waveAng = uWaveAmp * (0.38 + sin(uWavePhase) * 0.28) * armMask;
      float cArm = cos(waveAng);
      float sArm = sin(waveAng);
      transformed.x = armPivot.x + relArm.x * cArm - relArm.y * sArm;
      transformed.y = armPivot.y + relArm.x * sArm + relArm.y * cArm;
    }
  }

  // 5. 头部/颈部自然转头、歪头杀与点头（围绕真实颈部枢轴，过渡丝滑无撕裂）
  float headMask = smoothstep(uHeadBand.x, uHeadBand.y, normY);
  if (uEnableWalk > 0.5) headMask *= smoothstep(0.06, 0.38, normZ);
  if (headMask > 0.001) {
    vec3 headPivot = vec3(
      uGeoCenter.x + uHeadPivotNorm.x * sbSafeSize.x * 0.5,
      uGeoMin.y + uHeadPivotNorm.y * sbSafeSize.y,
      uGeoCenter.z + uHeadPivotNorm.z * sbSafeSize.z * 0.5
    );
    vec3 relHead = transformed - headPivot;

    float hRoll = uHeadRoll * headMask;
    float cR = cos(hRoll);
    float sR = sin(hRoll);
    relHead.xy = vec2(relHead.x * cR - relHead.y * sR, relHead.x * sR + relHead.y * cR);

    float hPitch = uHeadPitch * headMask;
    float cP = cos(hPitch);
    float sP = sin(hPitch);
    relHead.yz = vec2(relHead.y * cP - relHead.z * sP, relHead.y * sP + relHead.z * cP);

    float hYaw = uHeadYaw * headMask;
    float cY = cos(hYaw);
    float sY = sin(hYaw);
    relHead.xz = vec2(relHead.x * cY + relHead.z * sY, -relHead.x * sY + relHead.z * cY);

    transformed = headPivot + relHead;
  }

  // 6. 以脚底 normY = 0 为锚点的体积守恒全局挤压拉伸（杜绝穿地或浮空）
  float syScale = clamp(1.0 + uSquash, 0.74, 1.30);
  float sxzScale = 1.0 / sqrt(syScale);
  transformed.y = uGeoMin.y + (transformed.y - uGeoMin.y) * syScale;
  transformed.x = uGeoCenter.x + (transformed.x - uGeoCenter.x) * sxzScale;
  transformed.z = uGeoCenter.z + (transformed.z - uGeoCenter.z) * sxzScale;
}
`;

let _sharedLoader = null;

function getGlbLoader() {
  if (!_sharedLoader) {
    _sharedLoader = new GLTFLoader();
    _sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return _sharedLoader;
}

function createSoftBodyUniforms(gait, height) {
  return {
    uBreath: { value: 0 },
    uSquash: { value: 0 },
    uHeadYaw: { value: 0 },
    uHeadPitch: { value: 0 },
    uHeadRoll: { value: 0 },
    uTailWag: { value: 0 },
    uWalkPhase: { value: 0 },
    uWalkAmp: { value: 0 },
    // 一次支撑跨半周期，前后摆幅之和等于这段时间的行程。
    uGait: { value: gait ? new THREE.Vector3(
      Math.PI * gait.speed / (2 * gait.walkFreq * height), gait.bob, gait.sway
    ) : new THREE.Vector3() },
    uWaveAmp: { value: 0 },
    uWavePhase: { value: 0 },
  };
}

function injectSoftBodyShader(mat, mesh, id, sharedUniforms) {
  if (!mat || !mesh?.geometry) return;
  if (!mesh.geometry.boundingBox) {
    mesh.geometry.computeBoundingBox();
  }
  const gBox = mesh.geometry.boundingBox;
  const gMin = gBox ? gBox.min.clone() : new THREE.Vector3(-0.5, -1, -0.5);
  const gSize = gBox ? gBox.getSize(new THREE.Vector3()) : new THREE.Vector3(1, 2, 1);
  const gCenter = gBox ? gBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 0, 0);
  const profile = SOFTBODY_PROFILE[id] || SOFTBODY_PROFILE.mimi;

  mat.customProgramCacheKey = () => 'glb-softbody-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGeoMin = { value: gMin };
    shader.uniforms.uGeoSize = { value: gSize };
    shader.uniforms.uGeoCenter = { value: gCenter };
    shader.uniforms.uHeadBand = { value: new THREE.Vector2(profile.headBand[0], profile.headBand[1]) };
    shader.uniforms.uHeadPivotNorm = {
      value: new THREE.Vector3(
        profile.headPivotNorm[0],
        profile.headPivotNorm[1],
        profile.headPivotNorm[2]
      ),
    };
    shader.uniforms.uEnableWalk = { value: id === 'yao' ? 0 : 1 };
    shader.uniforms.uEnableWave = { value: id === 'yao' ? 1 : 0 };
    shader.uniforms.uTailZ = { value: profile.tailZ ?? 0 };
    shader.uniforms.uGait = sharedUniforms.uGait;

    shader.uniforms.uBreath = sharedUniforms.uBreath;
    shader.uniforms.uSquash = sharedUniforms.uSquash;
    shader.uniforms.uHeadYaw = sharedUniforms.uHeadYaw;
    shader.uniforms.uHeadPitch = sharedUniforms.uHeadPitch;
    shader.uniforms.uHeadRoll = sharedUniforms.uHeadRoll;
    shader.uniforms.uTailWag = sharedUniforms.uTailWag;
    shader.uniforms.uWalkPhase = sharedUniforms.uWalkPhase;
    shader.uniforms.uWalkAmp = sharedUniforms.uWalkAmp;
    shader.uniforms.uWaveAmp = sharedUniforms.uWaveAmp;
    shader.uniforms.uWavePhase = sharedUniforms.uWavePhase;

    if (
      shader.vertexShader.includes('#include <common>') &&
      shader.vertexShader.includes('#include <begin_vertex>')
    ) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', SOFTBODY_VERTEX_UNIFORMS)
        .replace('#include <begin_vertex>', SOFTBODY_VERTEX_DEFORM);
    }
  };
  mat.needsUpdate = true;
}

function disposeGroupChildren(group) {
  const disposedGeos = new Set();
  const disposedMats = new Set();
  group.traverse((child) => {
    if (child === group) return;
    if (child.geometry && !disposedGeos.has(child.geometry)) {
      disposedGeos.add(child.geometry);
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

/**
 * 对 GLB 模型进行 Pop Mart 哑光手办 PBR 校准、深色毛孩子面部提亮、
 * 包围盒等比缩放居中贴地归一化，并注入分区软体形变顶点 Shader
 */
function normalizeGlbModel(sceneRoot, id, rootScaleY, gait) {
  sceneRoot.traverse((obj) => {
    if (obj.isMesh) alignStandingMesh(obj.geometry, id);
  });

  const isDarkPet = id === 'doudou' || id === 'xiaohei';
  const shaderUniforms = createSoftBodyUniforms(gait, MODEL_TARGET_HEIGHT[id]);

  // 先做等比缩放、X/Z 居中与脚底贴齐 y = 0 归一化
  const holder = new THREE.Group();
  holder.add(sceneRoot);
  holder.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(sceneRoot);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const worldTargetH = MODEL_TARGET_HEIGHT[id] || 1.0;
  const localTargetH = worldTargetH / (rootScaleY || 1);
  const scaleFactor = rawSize.y > 0.0001 ? localTargetH / rawSize.y : 1;
  sceneRoot.scale.multiplyScalar(scaleFactor);
  holder.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(sceneRoot);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  sceneRoot.position.x -= scaledCenter.x;
  sceneRoot.position.z -= scaledCenter.z;
  sceneRoot.position.y -= scaledBox.min.y;
  holder.updateMatrixWorld(true);

  // 遍历所有 Mesh：应用哑光手办 PBR 校准 + 深色毛孩子提亮 + 分区软体形变 Shader
  sceneRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    injectSoftBodyShader(obj.customDepthMaterial, obj, id, shaderUniforms);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.needsUpdate = true;
      }
      if ('roughness' in mat) {
        mat.roughness = Math.max(mat.roughness ?? 0.65, 0.55);
      }
      if ('metalness' in mat) {
        mat.metalness = Math.min(mat.metalness ?? 0.05, 0.08);
      }
      if ('envMapIntensity' in mat) {
        mat.envMapIntensity = isDarkPet ? 1.12 : 0.85;
      }
      // 豆豆极柔和暖暗部提亮，确保逆光正面五官清晰不糊黑
      if (isDarkPet && 'emissive' in mat) {
        mat.emissive = new THREE.Color(0x16100d);
        mat.emissiveIntensity = 0.24;
      }
      injectSoftBodyShader(mat, obj, id, shaderUniforms);
    }
  });

  return {
    holder,
    shaderUniforms,
    localHeight: scaledSize.y,
    localWidth: scaledSize.x,
    localDepth: scaledSize.z,
    worldHeight: worldTargetH,
  };
}

/**
 * 异步加载 ./models/${id}.glb 并无缝替换 entity.rig.bodyPivot 内原有程序化几何体
 * 完整保留 rig.contactShadow、rig.nameSprite、rig.vipStar、rig.footSparkles 与碰撞球 hitSphere
 */
export async function loadAndAttachGlbModel(entity) {
  const id = String(entity?.id || '').toLowerCase();
  if (!MODEL_TARGET_HEIGHT[id]) return false;

  const url = `./models/${id}.glb`;
  try {
    const loader = getGlbLoader();
    const gltf = await loader.loadAsync(url);
    if (!gltf?.scene || !entity?.rig?.bodyPivot) return false;

    const rig = entity.rig;
    const rootScaleY = rig.root.scale.y || 1;
    const { holder, shaderUniforms, localHeight, localWidth, localDepth, worldHeight } =
      normalizeGlbModel(gltf.scene, id, rootScaleY, entity.roam?.cfg);

    // 清空原有程序化网格并挂入标准化后的盲盒 GLB 模型
    disposeGroupChildren(rig.bodyPivot);
    rig.bodyPivot.position.set(0, 0, 0);
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.bodyPivot.scale.set(1, 1, 1);
    rig.bodyPivot.add(holder);

    // 标记为 GLB 软体盲盒模型并挂载独立驱动 Uniforms，安全置空程序化子骨骼防空引用
    rig.isGlb = true;
    rig.glbHolder = holder;
    rig.shaderUniforms = shaderUniforms;
    rig.headPivot = null;
    rig.tailPivot = null;
    rig.legs = [];
    rig.eyes = [];
    rig.ears = null;
    rig.leftArmPivot = null;
    rig.rightArmPivot = null;
    rig.ponytailPivot = null;

    // 按真实 GLB 尺寸微调头顶名牌 / 瘦身后的 VIP 星星 / 接触阴影与气泡高度
    if (rig.nameSprite) {
      rig.nameSprite.position.y = localHeight + 0.34;
      rig.nameSprite.userData.baseY = localHeight + 0.34;
    }
    if (rig.vipStar) {
      const starY = localHeight + 0.30;
      rig.vipStar.position.y = starY;
      rig.vipStar.userData.baseY = starY;
      rig.vipStar.scale.setScalar(0.68);
      rig.vipStar.userData.baseScale = 0.68;
    }
    if (rig.contactShadow) {
      const rx = Math.max(0.32, localWidth * 0.62);
      const rz = Math.max(0.32, localDepth * 0.62);
      rig.contactShadow.scale.set(rx * 2, 1, rz * 2);
      rig.contactShadowBaseScale = new THREE.Vector3(rx * 2, 1, rz * 2);
    }
    entity.bubbleHeight = worldHeight + (entity.isYao ? 0.68 : 0.48);

    return true;
  } catch {
    // 缺失或离线不可达时静默回退到原有程序化模型，不阻断页面也不污染控制台
    return false;
  }
}
