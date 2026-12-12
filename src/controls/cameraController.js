import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getTerrainHeight } from '../scene/world.js';

/**
 * 丝滑多模式相机控制器：
 * - orbit：自由上帝视角（左键拖拽旋转 / 滚轮双指缩放 / 右键双指平移 + 柔和阻尼 + Camera Lerp 飞跃）
 * - train：跟随园区观光小火车自动巡游
 * - walk：第一人称散步视角（电脑 WASD + 鼠标拖拽环顾 / 手机虚拟摇杆 + 触屏环顾）
 */
export class CameraController {
  constructor(camera, domElement, trainRef) {
    this.camera = camera;
    this.domElement = domElement;
    this.train = trainRef;

    this.mode = 'orbit'; // 'orbit' | 'train' | 'walk'

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.068;
    this.controls.rotateSpeed = 0.72;
    this.controls.panSpeed = 0.85;
    this.controls.zoomSpeed = 0.95;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 85;
    this.controls.maxPolarAngle = Math.PI * 0.468;
    this.controls.screenSpacePanning = false;

    // 初始停驻在秘密花园花朵拱门外高处（点击进入后平滑穿拱门飞抵 Yao 面前）
    this.camera.position.set(0.6, 7.6, 21.8);
    this.controls.target.set(0, 2.4, 10.2);
    this.controls.update();

    // 平滑飞跃插值状态 & 开场电影运镜状态
    this.lerpState = null;
    this.introState = null;

    // 第一人称散步状态
    this.walkYaw = 0;
    this.walkPitch = -0.06;
    this.walkPos = new THREE.Vector3(0, 1.65, 13.5);
    this.keys = new Set();
    this.joystickVec = { x: 0, y: 0 };
    this._draggingLook = false;
    this._lastLookX = 0;
    this._lastLookY = 0;

    // 玩家手动拖动、触控或滚轮缩放时立即打断开场运镜/自动飞跃，丝滑交回控制权
    const cancelAutoMotion = () => {
      if (this.mode === 'orbit') {
        this.lerpState = null;
        this.introState = null;
      }
    };
    this.controls.addEventListener('start', cancelAutoMotion);
    this.domElement.addEventListener('pointerdown', cancelAutoMotion, { passive: true });
    this.domElement.addEventListener('wheel', cancelAutoMotion, { passive: true });

    this._bindWalkEvents();
  }

  _bindWalkEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'walk') return;
      this._draggingLook = true;
      this._lastLookX = e.clientX;
      this._lastLookY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (this.mode !== 'walk' || !this._draggingLook) return;
      const dx = e.clientX - this._lastLookX;
      const dy = e.clientY - this._lastLookY;
      this._lastLookX = e.clientX;
      this._lastLookY = e.clientY;
      this.walkYaw -= dx * 0.0042;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch - dy * 0.0032, -0.55, 0.55);
    });
    window.addEventListener('pointerup', () => {
      this._draggingLook = false;
    });

    // 手机虚拟摇杆绑定
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    if (joyZone && joyKnob) {
      let activeId = null;
      const maxR = 38;
      const updateJoy = (clientX, clientY) => {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.joystickVec.x = dx / maxR;
        this.joystickVec.y = dy / maxR;
      };

      joyZone.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        activeId = e.pointerId;
        joyZone.setPointerCapture(e.pointerId);
        updateJoy(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== activeId) return;
        e.stopPropagation();
        updateJoy(e.clientX, e.clientY);
      });
      const resetJoy = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        joyKnob.style.transform = 'translate(0px, 0px)';
        this.joystickVec.x = 0;
        this.joystickVec.y = 0;
      };
      joyZone.addEventListener('pointerup', resetJoy);
      joyZone.addEventListener('pointercancel', resetJoy);
    }
  }

  setMode(newMode) {
    this.mode = newMode;
    this.lerpState = null;
    this.introState = null;

    const walkHud = document.getElementById('walk-hud');
    const trainHud = document.getElementById('train-hud');
    if (walkHud) walkHud.classList.toggle('hidden', newMode !== 'walk');
    if (trainHud) trainHud.classList.toggle('hidden', newMode !== 'train');

    if (newMode === 'orbit') {
      this.controls.enabled = true;
      // 如果刚从散步退出，退后一点回到舒适俯瞰高度
      if (this.camera.position.y < 4.5) {
        const tgt = this.walkPos.clone();
        tgt.y = getTerrainHeight(tgt.x, tgt.z) + 0.8;
        const pos = tgt.clone().add(new THREE.Vector3(0, 11.5, 16.5));
        this.flyTo(pos, tgt, 0.9);
      }
    } else if (newMode === 'train') {
      this.controls.enabled = false;
    } else if (newMode === 'walk') {
      this.controls.enabled = false;
      // 落脚到当前视点附近（优先秘密花园入口附近舒适位置）
      const t = this.controls.target;
      const clampedDist = Math.min(72, Math.hypot(t.x, t.z));
      const ang = Math.atan2(t.z, t.x);
      const sx = clampedDist < 2 ? 0 : Math.cos(ang) * Math.min(clampedDist + 5, 72);
      const sz = clampedDist < 2 ? 12.8 : Math.sin(ang) * Math.min(clampedDist + 5, 72);
      this.walkPos.set(sx, getTerrainHeight(sx, sz) + 1.65, sz);
      this.walkYaw = Math.atan2(t.x - sx, t.z - sz) + Math.PI;
      this.walkPitch = -0.06;
    }
  }

  /**
   * 丝滑飞跃镜头到指定坐标与朝向（自动切回上帝视角以便绕宠观察）
   */
  flyTo(targetCamPos, targetLookAt, duration = 1.05) {
    if (this.mode !== 'orbit') {
      this.setMode('orbit');
    }
    this.introState = null;
    this.lerpState = {
      startPos: this.camera.position.clone(),
      endPos: targetCamPos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: targetLookAt.clone(),
      elapsed: 0,
      duration,
    };
  }

  /**
   * 计算聚焦某只动物或 Yao 时的目标机位（自动适配桌面端、平板横屏、平板竖屏与手机竖屏）
   */
  _computeAnimalFraming(animal) {
    const pos = animal.rig.root.position.clone();
    const isPortraitCompact = window.innerWidth <= 959 && window.innerHeight > window.innerWidth;
    const isMobilePortrait = window.innerWidth <= 760 && window.innerHeight > window.innerWidth;

    const lookTarget = pos.clone().add(
      new THREE.Vector3(
        animal.isYao && !isPortraitCompact ? 0.55 : 0,
        animal.isYao
          ? isMobilePortrait
            ? 0.45
            : isPortraitCompact
            ? 0.42
            : 1.08
          : animal.isVip
          ? isPortraitCompact && !isMobilePortrait
            ? 0.1
            : isMobilePortrait
            ? 0.34
            : 0.58
          : 0.72,
        0
      )
    );

    let offset;
    if (animal.isYao && animal.config.cameraOffset) {
      const [ox, oy, oz] = animal.config.cameraOffset;
      const distScale = isMobilePortrait ? 1.25 : isPortraitCompact ? 1.24 : 1.0;
      const fwdOffset = new THREE.Vector3(ox * distScale, 0, oz * distScale).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        animal.homeRotY || 0
      );
      offset = new THREE.Vector3(fwdOffset.x, oy, fwdOffset.z);
    } else if (animal.isVip && animal.config.cameraOffset) {
      const [ox, oy, oz] = animal.config.cameraOffset;
      const distScale = isPortraitCompact ? 1.24 : 1.0;
      offset = new THREE.Vector3(ox * distScale, oy * (isPortraitCompact ? 1.12 : 1.0), oz * distScale);
    } else {
      const dist = animal.speciesId === 'giraffe' ? 6.5 : animal.speciesId === 'elephant' ? 5.8 : 3.8;
      offset = new THREE.Vector3(dist * 0.65, dist * 0.48, dist * 0.85);
    }

    const camPos = pos.clone().add(offset);
    camPos.y = Math.max(getTerrainHeight(camPos.x, camPos.z) + 1.0, camPos.y);
    return { camPos, lookTarget };
  }

  /**
   * 开场 2.6 秒电影级三次缓动运镜：从花朵拱门外高处穿过拱门、掠过花丛，温柔落位到微笑挥手的 Yao 面前
   */
  playIntroCinematic(yaoEntity, duration = 2.6) {
    if (!yaoEntity) return;
    if (this.mode !== 'orbit') this.setMode('orbit');
    this.lerpState = null;

    const { camPos: endCamPos, lookTarget: endLookAt } = this._computeAnimalFraming(yaoEntity);
    // 无卡片打开时让 Yao 稳稳居中，更具电影开场仪式感
    const yaoPos = yaoEntity.rig.root.position;
    const centerLookAt = new THREE.Vector3(yaoPos.x, endLookAt.y, yaoPos.z);

    const posCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.6, 7.6, 21.8),   // 1. 拱门外高处全景起点
      new THREE.Vector3(0.18, 3.12, 12.6), // 2. 丝滑穿过秘密花园花朵拱门
      new THREE.Vector3(-0.38, 2.38, 6.1), // 3. 轻掠缤纷花丛与石砖小院
      endCamPos.clone(),                   // 4. 温柔落位到小园长 Yao 面前
    ]);

    const targetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 2.5, 10.2),
      new THREE.Vector3(-0.35, 1.55, 4.2),
      centerLookAt.clone(),
    ]);

    this.camera.position.copy(posCurve.getPoint(0));
    this.controls.target.copy(targetCurve.getPoint(0));
    this.controls.update();

    this.introState = {
      posCurve,
      targetCurve,
      elapsed: 0,
      duration,
    };
  }

  /**
   * 聚焦到某一只动物或小园长 Yao 的专属绝佳观赏机位
   */
  focusAnimal(animal) {
    const { camPos, lookTarget } = this._computeAnimalFraming(animal);
    this.flyTo(camPos, lookTarget, 0.92);
  }

  getFocusCenter() {
    return this.mode === 'walk' ? this.walkPos : this.controls.target;
  }

  update(delta) {
    if (this.mode === 'orbit') {
      if (this.introState) {
        this.introState.elapsed += delta;
        const rawT = Math.min(1, this.introState.elapsed / this.introState.duration);
        // 电影感三次缓入缓出（cubic ease-in-out），起落极度柔和优雅
        const ease =
          rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        this.introState.posCurve.getPoint(ease, this.camera.position);
        this.introState.targetCurve.getPoint(ease, this.controls.target);
        if (rawT >= 1) this.introState = null;
      } else if (this.lerpState) {
        this.lerpState.elapsed += delta;
        const rawT = Math.min(1, this.lerpState.elapsed / this.lerpState.duration);
        const ease = 1 - Math.pow(1 - rawT, 3);
        this.camera.position.lerpVectors(this.lerpState.startPos, this.lerpState.endPos, ease);
        this.controls.target.lerpVectors(this.lerpState.startTarget, this.lerpState.endTarget, ease);
        if (rawT >= 1) this.lerpState = null;
      }
      this.controls.update();

      // 柔和限制平移范围不跑出岛屿太远
      const len = Math.hypot(this.controls.target.x, this.controls.target.z);
      if (len > 78) {
        const k = 78 / len;
        this.controls.target.x *= k;
        this.controls.target.z *= k;
      }
      this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, -0.5, 16);
    } else if (this.mode === 'train' && this.train) {
      const { camPos, lookTarget } = this.train.getCameraView();
      this.camera.position.lerp(camPos, Math.min(1, delta * 3.2));
      this.controls.target.lerp(lookTarget, Math.min(1, delta * 4.0));
      this.camera.lookAt(this.controls.target);
    } else if (this.mode === 'walk') {
      const moveSpeed = 9.2;
      let fwdInput = 0;
      let sideInput = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sideInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sideInput -= 1;

      fwdInput -= this.joystickVec.y;
      sideInput += this.joystickVec.x;

      if (Math.abs(fwdInput) > 0.02 || Math.abs(sideInput) > 0.02) {
        const fwd = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
        const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));
        this.walkPos.addScaledVector(fwd, fwdInput * moveSpeed * delta);
        this.walkPos.addScaledVector(right, sideInput * moveSpeed * delta);

        const r = Math.hypot(this.walkPos.x, this.walkPos.z);
        if (r > 78) {
          this.walkPos.x *= 78 / r;
          this.walkPos.z *= 78 / r;
        }
      }

      const targetY = getTerrainHeight(this.walkPos.x, this.walkPos.z) + 1.65;
      this.walkPos.y = THREE.MathUtils.lerp(this.walkPos.y, targetY, Math.min(1, delta * 10));
      this.camera.position.copy(this.walkPos);

      const lookDir = new THREE.Vector3(
        -Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
        Math.sin(this.walkPitch),
        -Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
      );
      this.controls.target.copy(this.walkPos).add(lookDir);
      this.camera.lookAt(this.controls.target);
    }
  }
}
