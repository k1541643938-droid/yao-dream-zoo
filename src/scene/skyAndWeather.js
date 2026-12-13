import * as THREE from 'three';

/**
 * 昼夜光影系统（清晨 / 晴朗午后 / 粉紫日落 / 星空夜晚）
 * + 天气粒子系统（晴天 / 浪漫樱花雨 / 温柔细雨 / 飘雪）
 * + 夜晚星海、草丛萤火虫与极地极光自动联动
 */
const TIME_CONFIGS = {
  morning: {
    skyTop: new THREE.Color('#7cc5f0'),
    skyHorizon: new THREE.Color('#ffe8c8'),
    fog: new THREE.Color('#f7e8d6'),
    sunColor: new THREE.Color('#fff0c9'),
    sunIntensity: 1.55,
    sunPos: new THREE.Vector3(55, 36, 40),
    hemiSky: new THREE.Color('#d2f0ff'),
    hemiGround: new THREE.Color('#d6d0b6'),
    hemiIntensity: 0.96,
    envIntensity: 0.42,
    nightFactor: 0.12,
  },
  afternoon: {
    skyTop: new THREE.Color('#64b8f2'),
    skyHorizon: new THREE.Color('#dff4ff'),
    fog: new THREE.Color('#d9f0fa'),
    sunColor: new THREE.Color('#fff8e6'),
    sunIntensity: 1.8,
    sunPos: new THREE.Vector3(38, 62, 34),
    hemiSky: new THREE.Color('#dcf3ff'),
    hemiGround: new THREE.Color('#d8d4b8'),
    hemiIntensity: 1.02,
    envIntensity: 0.46,
    nightFactor: 0.0,
  },
  sunset: {
    skyTop: new THREE.Color('#6c569c'),
    skyHorizon: new THREE.Color('#ffa58a'),
    fog: new THREE.Color('#f0a899'),
    sunColor: new THREE.Color('#ff9d66'),
    sunIntensity: 1.35,
    sunPos: new THREE.Vector3(-62, 19, 32),
    hemiSky: new THREE.Color('#ffb5c2'),
    hemiGround: new THREE.Color('#bfa895'),
    hemiIntensity: 0.86,
    envIntensity: 0.36,
    nightFactor: 0.55,
  },
  night: {
    skyTop: new THREE.Color('#0f1a42'),
    skyHorizon: new THREE.Color('#2c3f78'),
    fog: new THREE.Color('#21305e'),
    sunColor: new THREE.Color('#bad2ff'),
    sunIntensity: 0.96,
    sunPos: new THREE.Vector3(-34, 52, -30),
    hemiSky: new THREE.Color('#6c88c9'),
    hemiGround: new THREE.Color('#47556b'),
    hemiIntensity: 0.9,
    envIntensity: 0.25,
    nightFactor: 1.0,
  },
};

export class SkyAndWeatherSystem {
  constructor(scene, worldRef) {
    this.scene = scene;
    this.worldRef = worldRef;
    this.currentTime = 'afternoon';
    this.currentWeather = 'sakura';
    this.nightFactor = 0;

    this._initLights();
    this._initSkyDome();
    this._initStarsAndFireflies();
    this._initWeatherParticles();

    // 初始晴朗午后 + 浪漫微花瓣飘落
    this.setTime('afternoon', true);
    this.setWeather('sakura');
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight('#dcf3ff', '#d8d4b8', 1.02);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff8e6', 1.85);
    this.sunLight.position.set(38, 62, 34);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;
    const d = 66;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight,this.sunLight.target);

    this.scene.fog = new THREE.FogExp2('#d9f0fa', 0.0046);
  }

  _initSkyDome() {
    const geo = new THREE.SphereGeometry(260, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: TIME_CONFIGS.afternoon.skyTop.clone() },
        uHorizonColor: { value: TIME_CONFIGS.afternoon.skyHorizon.clone() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = pow(clamp(h, 0.0, 1.0), 0.58);
          vec3 col = mix(uHorizonColor, uTopColor, t);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(geo, this.skyMat);
    this.scene.add(this.skyDome);
  }

  _createSoftGlowTexture(innerColor, outerColor) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _initStarsAndFireflies() {
    const starGlowTex = this._createSoftGlowTexture('rgba(255,252,230,1)', 'rgba(255,244,195,0.45)');
    const fireflyGlowTex = this._createSoftGlowTexture('rgba(255,246,160,1)', 'rgba(255,205,72,0.5)');

    // 1. 星空粒子（柔美圆形星芒）
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 210;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#fff8d6',
      map: starGlowTex,
      size: 3.4,
      transparent: true,
      opacity: 0,
      alphaTest: 0.01,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);

    // 2. 草丛暖黄萤火虫（柔美圆形光晕，夜晚亮起）
    const ffCount = 95;
    const ffPos = new Float32Array(ffCount * 3);
    this.fireflyMeta = [];
    for (let i = 0; i < ffCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = i < 40 ? 4 + Math.random() * 14 : 18 + Math.random() * 52;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      const by = 0.8 + Math.random() * 2.8;
      ffPos[i * 3] = bx;
      ffPos[i * 3 + 1] = by;
      ffPos[i * 3 + 2] = bz;
      this.fireflyMeta.push({ bx, by, bz, phase: Math.random() * 10, speed: 0.7 + Math.random() * 0.8 });
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: '#ffe66d',
      map: fireflyGlowTex,
      size: 0.92,
      transparent: true,
      opacity: 0,
      alphaTest: 0.01,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(ffGeo, this.fireflyMat);
    this.scene.add(this.fireflies);
  }

  _initWeatherParticles() {
    // 统一高效 InstancedMesh 天气粒子（樱花瓣 / 细雨滴 / 雪花）
    this.weatherCount = 320;
    const geo = new THREE.PlaneGeometry(0.32, 0.32);
    this.weatherMat = new THREE.MeshBasicMaterial({
      color: '#ffb7cc',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(geo, this.weatherMat, this.weatherCount);
    this.weatherMesh.frustumCulled = false;
    this.scene.add(this.weatherMesh);

    this.weatherData = [];
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherData.push({
        x: (Math.random() - 0.5) * 140,
        y: Math.random() * 34,
        z: (Math.random() - 0.5) * 140,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.7,
      });
    }
    this._dummy = new THREE.Object3D();
  }

  setTime(presetId, instant = false) {
    if (!TIME_CONFIGS[presetId]) return;
    this.currentTime = presetId;
    if (instant) {
      this._applyTargetConfig(TIME_CONFIGS[presetId], 1);
      this.sunLight.position.add(this.sunLight.target.position);
    }
  }

  setWeather(weatherId) {
    this.currentWeather = weatherId;
    if (weatherId === 'clear') {
      this.weatherMesh.visible = false;
    } else if (weatherId === 'sakura') {
      this.weatherMesh.visible = true;
      this.weatherMat.color.set('#ffb8cf');
      this.weatherMat.opacity = 0.86;
    } else if (weatherId === 'rain') {
      this.weatherMesh.visible = true;
      this.weatherMat.color.set('#b8e2ff');
      this.weatherMat.opacity = 0.62;
    } else if (weatherId === 'snow') {
      this.weatherMesh.visible = true;
      this.weatherMat.color.set('#ffffff');
      this.weatherMat.opacity = 0.9;
    }
  }

  _applyTargetConfig(cfg, lerpFactor) {
    this.skyMat.uniforms.uTopColor.value.lerp(cfg.skyTop, lerpFactor);
    this.skyMat.uniforms.uHorizonColor.value.lerp(cfg.skyHorizon, lerpFactor);
    this.scene.fog.color.lerp(cfg.fog, lerpFactor);

    this.sunLight.color.lerp(cfg.sunColor, lerpFactor);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, cfg.sunIntensity, lerpFactor);
    this.sunLight.position.lerp(cfg.sunPos, lerpFactor);

    this.hemiLight.color.lerp(cfg.hemiSky, lerpFactor);
    this.hemiLight.groundColor.lerp(cfg.hemiGround, lerpFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, cfg.hemiIntensity, lerpFactor);

    if (typeof this.scene.environmentIntensity === 'number' && cfg.envIntensity !== undefined) {
      this.scene.environmentIntensity = THREE.MathUtils.lerp(
        this.scene.environmentIntensity,
        cfg.envIntensity,
        lerpFactor
      );
    }

    this.nightFactor = THREE.MathUtils.lerp(this.nightFactor, cfg.nightFactor, lerpFactor);

    // 同步路灯、秘密花园串灯、星空、萤火虫、极地极光
    this.starMat.opacity = THREE.MathUtils.clamp((this.nightFactor - 0.35) * 1.5, 0, 0.95);
    this.fireflyMat.opacity = THREE.MathUtils.clamp((this.nightFactor - 0.3) * 1.4, 0, 0.95);

    if (this.worldRef) {
      const bulbEmissive = 0.25 + this.nightFactor * 2.1;
      for (const m of this.worldRef.nightLampBulbs) {
        m.emissiveIntensity = bulbEmissive;
      }
      for (const p of this.worldRef.nightPointLights) {
        p.light.intensity = THREE.MathUtils.lerp(p.dayIntensity, p.nightIntensity, this.nightFactor);
      }
      // 秘密花园灯串暖金辉光随昼夜平滑增强（白天温柔微暖，黄昏/夜晚梦幻绽放）
      if (this.worldRef.stringLightGlowMat) {
        this.worldRef.stringLightGlowMat.opacity = 0.3 + this.nightFactor * 0.62;
      }
      if (this.worldRef.animatedProps.stringLightGlows?.length) {
        const s = 0.74 + this.nightFactor * 0.42;
        for (const sp of this.worldRef.animatedProps.stringLightGlows) {
          sp.scale.setScalar(s);
        }
      }
      if (this.worldRef.animatedProps.auroraMesh) {
        const aOp = THREE.MathUtils.clamp((this.nightFactor - 0.45) * 1.75, 0, 0.85);
        this.worldRef.animatedProps.auroraMesh.material.uniforms.uOpacity.value = aOp;
        this.worldRef.animatedProps.auroraMesh.visible = aOp > 0.01;
      }
    }
  }

  update(elapsed, delta, focusCenter, camPos = null) {
    const cfg = TIME_CONFIGS[this.currentTime];
    // Preserve the original sun direction. Center the shadow frustum on the visited habitat.
    const sun=this.sunLight;
    sun.position.sub(sun.target.position);
    this._applyTargetConfig(cfg, Math.min(1, delta * 2.4));
    const outer=focusCenter && Math.hypot(focusCenter.x,focusCenter.z)>32;
    const shadow=sun.shadow.camera;
    const radius=outer?24:66;
    if(shadow.right!==radius) {
      shadow.left=shadow.bottom=-radius;
      shadow.right=shadow.top=radius;
      shadow.updateProjectionMatrix();
    }
    if(outer) sun.target.position.set(Math.round(focusCenter.x),0,Math.round(focusCenter.z));
    else sun.target.position.set(0,0,0);
    sun.position.add(sun.target.position);

    // 吉卜力暖金阳光微尘柔和呼吸闪烁（白天清透梦幻，夜晚自动轻柔退隐让位萤火虫）
    if (this.worldRef?.animatedProps?.sunMotesMat) {
      const dayPresence = 1 - this.nightFactor * 0.65;
      const shimmer = 0.44 + 0.14 * Math.sin(elapsed * 1.6);
      this.worldRef.animatedProps.sunMotesMat.opacity = shimmer * dayPresence;
    }

    // 更新草丛萤火虫柔和浮动
    if (this.fireflyMat.opacity > 0.02) {
      const arr = this.fireflies.geometry.attributes.position.array;
      for (let i = 0; i < this.fireflyMeta.length; i++) {
        const m = this.fireflyMeta[i];
        arr[i * 3] = m.bx + Math.sin(elapsed * m.speed + m.phase) * 0.9;
        arr[i * 3 + 1] = m.by + Math.sin(elapsed * 1.8 + m.phase) * 0.45;
        arr[i * 3 + 2] = m.bz + Math.cos(elapsed * m.speed + m.phase) * 0.9;
      }
      this.fireflies.geometry.attributes.position.needsUpdate = true;
    }

    // 更新天气粒子围绕玩家视野飘落（自动隐藏贴近镜头的粒子，杜绝花瓣/雪花贴脸横条穿帮）
    if (this.weatherMesh.visible) {
      const cx = focusCenter ? focusCenter.x : 0;
      const cz = focusCenter ? focusCenter.z : 0;
      const isRain = this.currentWeather === 'rain';
      const isSnow = this.currentWeather === 'snow';
      const fallSpeed = isRain ? 22 : isSnow ? 3.2 : 2.3;

      for (let i = 0; i < this.weatherCount; i++) {
        const p = this.weatherData[i];
        p.y -= delta * fallSpeed * p.speed;
        if (isRain) {
          p.x += delta * 2.5;
        } else {
          p.x += Math.sin(elapsed * 1.4 + p.phase) * delta * 1.6;
          p.z += Math.cos(elapsed * 1.1 + p.phase) * delta * 1.2;
        }

        if (p.y < 0.2) {
          p.y = 26 + Math.random() * 10;
          p.x = cx + (Math.random() - 0.5) * 95;
          p.z = cz + (Math.random() - 0.5) * 95;
        }

        this._dummy.position.set(p.x, p.y, p.z);
        const nearCam =
          camPos &&
          (p.x - camPos.x) * (p.x - camPos.x) +
            (p.y - camPos.y) * (p.y - camPos.y) +
            (p.z - camPos.z) * (p.z - camPos.z) <
            4.84;
        if (nearCam) {
          this._dummy.scale.setScalar(0);
        } else if (isRain) {
          this._dummy.rotation.set(0, 0, -0.12);
          this._dummy.scale.set(0.14, 2.8, 1);
        } else if (isSnow) {
          this._dummy.rotation.set(elapsed + p.phase, elapsed * 0.8, 0);
          this._dummy.scale.set(0.75, 0.75, 0.75);
        } else {
          // 浪漫樱花花瓣翻飞
          this._dummy.rotation.set(elapsed * 2.2 + p.phase, elapsed * 1.7, p.phase);
          this._dummy.scale.set(1.05, 0.65, 1);
        }
        this._dummy.updateMatrix();
        this.weatherMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.weatherMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
