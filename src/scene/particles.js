import * as THREE from 'three';

/**
 * 3D 互动特效管理器：
 * - 粉色爱心 / 金色星光爆裂粒子
 * - 大胆汪汪叫声波扩散环
 * - 零食抛物线飞入投喂动画
 * - 大象喷水花粒子
 * - 5/5 全员打卡全屏烟花彩带与 Yao 专属烟花
 */

function makeEmojiSpriteTexture(emoji, bgGlow = null) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (bgGlow) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    grad.addColorStop(0, bgGlow);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  ctx.font = '76px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWarmLanternGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 245, 200, 1)');
  g.addColorStop(0.28, 'rgba(255, 198, 98, 0.72)');
  g.addColorStop(0.65, 'rgba(255, 146, 56, 0.22)');
  g.addColorStop(1, 'rgba(255, 130, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.soundRings = [];
    this.snacksInFlight = [];
    this.lanterns = [];

    this.lanternGlowTex = makeWarmLanternGlowTexture();
    this.textures = {
      heart: makeEmojiSpriteTexture('💗', 'rgba(255, 160, 190, 0.35)'),
      goldStar: makeEmojiSpriteTexture('⭐', 'rgba(255, 224, 102, 0.45)'),
      goldHeart: makeEmojiSpriteTexture('💛', 'rgba(255, 215, 90, 0.45)'),
      sparkle: makeEmojiSpriteTexture('✨', 'rgba(255, 245, 190, 0.4)'),
      music: makeEmojiSpriteTexture('🎵', 'rgba(170, 230, 255, 0.35)'),
      drop: makeEmojiSpriteTexture('💧'),
      snowflake: makeEmojiSpriteTexture('❄️', 'rgba(180, 232, 255, 0.45)'),
      confetti: makeEmojiSpriteTexture('🎉', 'rgba(255, 210, 140, 0.4)'),
    };
  }

  emitBurst(origin, type = 'heart', count = 8) {
    const tex = this.textures[type] || this.textures.heart;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 0.8 + Math.random() * 1.4;
      sp.position.copy(origin).add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        0.6 + Math.random() * 0.5,
        (Math.random() - 0.5) * 0.5
      ));
      const baseScale = 0.45 + Math.random() * 0.35;
      sp.scale.setScalar(baseScale);
      this.scene.add(sp);

      this.particles.push({
        mesh: sp,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.8 + Math.random() * 1.6, Math.sin(ang) * spd),
        gravity: -1.1,
        age: 0,
        life: 1.15 + Math.random() * 0.45,
        baseScale,
      });
    }
  }

  emitWaterSpray(origin, forwardDir) {
    const tex = this.textures.drop;
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(origin);
      const baseScale = 0.35 + Math.random() * 0.25;
      sp.scale.setScalar(baseScale);
      this.scene.add(sp);

      const dir = forwardDir.clone().multiplyScalar(2.4 + Math.random() * 1.4);
      dir.x += (Math.random() - 0.5) * 1.5;
      dir.y = 2.6 + Math.random() * 1.8;
      dir.z += (Math.random() - 0.5) * 1.5;

      this.particles.push({
        mesh: sp,
        vel: dir,
        gravity: -5.8,
        age: 0,
        life: 0.95 + Math.random() * 0.3,
        baseScale,
      });
    }
  }

  /**
   * 大胆专用：头顶向外扩散的可爱汪汪声波圆环！
   */
  emitBarkSoundwaves(origin) {
    [0, 0.22, 0.44].forEach((delay, idx) => {
      const geo = new THREE.RingGeometry(0.28, 0.42, 24);
      const mat = new THREE.MeshBasicMaterial({
        color: idx % 2 === 0 ? '#ffd166' : '#ff9f68',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.copy(origin).add(new THREE.Vector3(0, 1.45, 0));
      ring.rotation.x = -Math.PI / 2;
      this.scene.add(ring);

      this.soundRings.push({
        mesh: ring,
        delay,
        age: 0,
        life: 0.85,
      });
    });
  }

  /**
   * 投喂零食抛物线飞入 3D 动画
   */
  launchSnack(fromPos, toPos, snackDef, onArrive) {
    const group = new THREE.Group();
    const col = snackDef.color || 0xffa726;
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });

    if (snackDef.shape === 'bone') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 7), mat);
      shaft.rotation.z = Math.PI / 2;
      const k1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), mat);
      k1.position.set(-0.22, 0.06, 0);
      const k2 = k1.clone();
      k2.position.set(-0.22, -0.06, 0);
      const k3 = k1.clone();
      k3.position.set(0.22, 0.06, 0);
      const k4 = k1.clone();
      k4.position.set(0.22, -0.06, 0);
      group.add(shaft, k1, k2, k3, k4);
    } else if (snackDef.shape === 'carrot') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 7), mat);
      cone.rotation.z = -Math.PI / 2;
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.16, 5),
        new THREE.MeshStandardMaterial({ color: '#5fb850', roughness: 0.8 })
      );
      top.position.x = -0.26;
      top.rotation.z = Math.PI / 2;
      group.add(cone, top);
    } else if (snackDef.shape === 'orange') {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 8), mat);
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.04, 0.14),
        new THREE.MeshStandardMaterial({ color: '#58a846' })
      );
      leaf.position.set(0.05, 0.19, 0);
      group.add(ball, leaf);
    } else if (snackDef.shape === 'bamboo') {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.56, 7), mat);
      group.add(stick);
    } else if (snackDef.shape === 'tube') {
      // 猫条
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.06), mat);
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.08, 0.05),
        new THREE.MeshStandardMaterial({ color: '#fff3d6' })
      );
      tip.position.x = 0.25;
      group.add(tube, tip);
    } else {
      // 小鱼干 / 冰块小鱼
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat);
      body.scale.set(1.5, 0.65, 0.5);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 4), mat);
      tail.position.x = -0.25;
      tail.rotation.z = -Math.PI / 2;
      group.add(body, tail);
    }

    group.position.copy(fromPos);
    this.scene.add(group);

    this.snacksInFlight.push({
      mesh: group,
      from: fromPos.clone(),
      to: toPos.clone(),
      age: 0,
      duration: 0.62,
      arcHeight: Math.max(1.8, fromPos.distanceTo(toPos) * 0.28),
      onArrive,
    });
  }

  /**
   * 递归释放临时 3D 零食模型的几何体与材质，防止显存泄漏
   */
  _disposeObject(obj) {
    const disposedMats = new Set();
    const disposedGeos = new Set();
    obj.traverse((child) => {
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
  }

  /**
   * 夜晚浪漫彩蛋：在秘密花园夜空放飞一盏温暖发光的 3D 许愿孔明灯（带暖金光晕 + 轻柔摇曳上升，消失后递归释放显存）
   */
  launchWishLantern(origin = new THREE.Vector3(0, 1.8, 0)) {
    const group = new THREE.Group();
    group.position.copy(origin);

    // 传统柔和圆弧梯形孔明灯灯罩（LatheGeometry，高自发光触发细腻 Bloom 暖光晕）
    const profile = [
      new THREE.Vector2(0.23, 0.0),
      new THREE.Vector2(0.32, 0.2),
      new THREE.Vector2(0.43, 0.52),
      new THREE.Vector2(0.41, 0.74),
      new THREE.Vector2(0.29, 0.88),
      new THREE.Vector2(0.0, 0.94),
    ];
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#ffd285',
      emissive: '#ff9030',
      emissiveIntensity: 1.55,
      roughness: 0.62,
      metalness: 0.0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });
    const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 18), shellMat);
    group.add(shell);

    // 底部竹骨细圈与十字托架
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#7c4f28',
      roughness: 0.85,
      transparent: true,
      opacity: 0.95,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.015, 6, 18), rimMat);
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    // 灯芯温暖烛火核心（HDR 亮心，点亮整盏孔明灯）
    const flameMat = new THREE.MeshBasicMaterial({
      color: '#fff9d6',
      transparent: true,
      opacity: 0.98,
    });
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), flameMat);
    flame.position.y = 0.14;
    flame.scale.set(0.88, 1.35, 0.88);
    group.add(flame);

    // 外层共享暖金光晕 Sprite（AdditiveBlending，零额外 PointLight）
    const haloMat = new THREE.SpriteMaterial({
      map: this.lanternGlowTex,
      color: '#ffca6b',
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = 0.42;
    halo.scale.setScalar(2.6);
    group.add(halo);

    this.scene.add(group);
    this.lanterns.push({
      mesh: group,
      shellMat,
      rimMat,
      flameMat,
      haloMat,
      halo,
      age: 0,
      life: 13.5 + Math.random() * 2.5,
      riseSpeed: 1.25 + Math.random() * 0.35,
      swayPhase: Math.random() * Math.PI * 2,
      driftX: (Math.random() - 0.5) * 0.42,
      driftZ: -0.25 + (Math.random() - 0.5) * 0.38,
    });
    return group;
  }

  /**
   * 5/5 VIP 全员打卡 / 园长 Yao 专属浪漫天空烟花！
   */
  launchCelebrationFireworks(center = new THREE.Vector3(0, 6.5, 0)) {
    const types = ['heart', 'goldStar', 'goldHeart', 'sparkle', 'confetti'];
    for (let wave = 0; wave < 5; wave++) {
      window.setTimeout(() => {
        const origin = center.clone().add(
          new THREE.Vector3((Math.random() - 0.5) * 14, Math.random() * 5, (Math.random() - 0.5) * 14)
        );
        this.emitBurst(origin, types[wave % types.length], 16);
      }, wave * 320);
    }
  }

  update(delta) {
    // 1. 普通 Sprite 粒子
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += delta;
      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.vel.y += p.gravity * delta;
      p.mesh.position.addScaledVector(p.vel, delta);
      const scale = p.baseScale * (0.65 + Math.sin(t * Math.PI) * 0.65);
      p.mesh.scale.setScalar(scale);
      p.mesh.material.opacity = 1 - t * t;
    }

    // 2. 声波扩散环
    for (let i = this.soundRings.length - 1; i >= 0; i--) {
      const r = this.soundRings[i];
      if (r.delay > 0) {
        r.delay -= delta;
        continue;
      }
      r.age += delta;
      if (r.age >= r.life) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.soundRings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      r.mesh.scale.setScalar(1 + t * 5.2);
      r.mesh.position.y += delta * 0.7;
      r.mesh.material.opacity = (1 - t) * 0.85;
    }

    // 3. 抛物线飞行零食
    for (let i = this.snacksInFlight.length - 1; i >= 0; i--) {
      const s = this.snacksInFlight[i];
      s.age += delta;
      const t = Math.min(1, s.age / s.duration);
      s.mesh.position.lerpVectors(s.from, s.to, t);
      s.mesh.position.y += Math.sin(t * Math.PI) * s.arcHeight;
      s.mesh.rotation.x += delta * 7.5;
      s.mesh.rotation.y += delta * 5.2;

      if (t >= 1) {
        this.scene.remove(s.mesh);
        this._disposeObject(s.mesh);
        this.snacksInFlight.splice(i, 1);
        if (s.onArrive) s.onArrive();
      }
    }

    // 4. 夜晚浪漫许愿孔明灯（柔和摇曳升空，淡出后自动递归 dispose 释放显存）
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += delta;
      if (l.age >= l.life) {
        this.scene.remove(l.mesh);
        this._disposeObject(l.mesh);
        this.lanterns.splice(i, 1);
        continue;
      }

      const fadeIn = Math.min(1, l.age / 0.55);
      const fadeOut = l.age > l.life - 2.6 ? Math.max(0, (l.life - l.age) / 2.6) : 1;
      const alpha = fadeIn * fadeOut;

      l.mesh.position.y += l.riseSpeed * delta;
      l.mesh.position.x += (l.driftX + Math.sin(l.age * 1.15 + l.swayPhase) * 0.36) * delta;
      l.mesh.position.z += (l.driftZ + Math.cos(l.age * 0.92 + l.swayPhase) * 0.32) * delta;
      l.mesh.rotation.z = Math.sin(l.age * 1.3 + l.swayPhase) * 0.085;
      l.mesh.rotation.x = Math.cos(l.age * 1.05 + l.swayPhase) * 0.065;
      l.mesh.rotation.y += delta * 0.22;

      const flicker = 0.92 + 0.1 * Math.sin(l.age * 7.2 + l.swayPhase);
      l.shellMat.opacity = 0.96 * alpha;
      l.shellMat.emissiveIntensity = 1.55 * flicker * alpha;
      l.rimMat.opacity = 0.95 * alpha;
      l.flameMat.opacity = 0.98 * alpha;
      l.haloMat.opacity = 0.78 * flicker * alpha;
      l.halo.scale.setScalar((2.45 + 0.28 * flicker) * (0.85 + 0.15 * fadeIn));
    }
  }
}
