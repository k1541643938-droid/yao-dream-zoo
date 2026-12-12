import * as THREE from 'three';
import { VIP_PETS } from '../../config/vipPets.js';
import { WILD_SPECIES } from '../../config/zooAnimals.js';
import { YAO_CONFIG } from '../../config/yao.js';
import { getTerrainHeight } from '../scene/world.js';
import { buildVipPetModel } from './vipBuilders.js';
import { buildWildAnimalModel } from './zooBuilders.js';
import { buildYaoCharacter } from './yaoBuilder.js';
import { createContactShadow } from './modelHelpers.js';
import { loadAndAttachGlbModel } from './glbModelLoader.js';

const STORAGE_KEY_STATE = 'dream_zoo_progress_v3';
const AQUATIC_OR_AERIAL_SPECIES = new Set(['pigeon', 'koi', 'swan', 'duckling', 'sea_otter', 'hippo', 'capybara']);
const VIP_CONTACT_SHADOW_SIZE = {
  mimi: [0.54, 0.62],
  xiaohei: [0.54, 0.6],
  doudou: [0.64, 0.74],
  xiaodan: [0.7, 0.8],
  dadan: [0.72, 0.94],
};

// 5 只 VIP 宠物秘密花园自由游走性格参数（坐姿毛孩子含离散 Q 弹小跳节拍）
const VIP_ROAM_CONFIG = {
  mimi: {
    center: [-4.0, -0.4],
    radius: 1.8,
    speed: 0.78,
    pauseMin: 4.5,
    pauseMax: 8.5,
    hopPeriod: 0.62,
    hopHeight: 0.16,
    returnHomeChance: 0.56, // 多数时间留在花朵软垫，偶尔慢悠悠巡视再优雅走回软垫
  },
  xiaohei: {
    center: [4.1, -0.9],
    radius: 2.8,
    speed: 1.05,
    pauseMin: 2.8,
    pauseMax: 5.4,
    hopPeriod: 0.56,
    hopHeight: 0.18,
    approachCamDist: 10.5,
  },
  doudou: {
    center: [-2.3, 3.6],
    radius: 3.2,
    speed: 1.48,
    pauseMin: 2.5,
    pauseMax: 4.4,
    approachCamDist: 14.5,
  },
  xiaodan: {
    center: [1.0, 3.8],
    radius: 2.2,
    speed: 1.05,
    pauseMin: 2.8,
    pauseMax: 5.6,
    hopPeriod: 0.58,
    hopHeight: 0.19,
    preferFriendId: 'dadan',
  },
  dadan: {
    center: [3.5, 4.1],
    radius: 2.8,
    speed: 1.15,
    pauseMin: 3.0,
    pauseMax: 6.0,
    hopPeriod: 0.54,
    hopHeight: 0.21,
  },
};

// 秘密花园内静态障碍物（避开 Yao、长椅、大树、樱花树干与花朵软垫靠枕，防止穿模）
const GARDEN_OBSTACLES = [
  { x: -1.4, z: -1.6, r: 1.38 }, // 小园长 Yao（保持至少 1.35 安全距离）
  { x: -5.8, z: -4.6, r: 1.85 }, // 木质花藤长椅
  { x: -4.42, z: -0.96, r: 0.52 }, // 咪咪软垫玫瑰靠枕
  { x: 6.2, z: -1.7, r: 1.25 },  // 东侧大树树干
  { x: 5.4, z: -5.2, r: 1.05 },  // 东北樱花树干
  { x: -8.0, z: -2.2, r: 1.05 }, // 西侧樱花树干
];

export class AnimalManager {
  constructor(scene, camera, particles, soundEngine, bubbleLayerEl) {
    this.scene = scene;
    this.camera = camera;
    this.particles = particles;
    this.soundEngine = soundEngine;
    this.bubbleLayer = bubbleLayerEl;

    this.animals = [];
    this.vipAnimals = [];
    this.byId = new Map();
    this.pickMeshes = [];
    this.bubbles = [];
    this.currentWeather = 'sakura';
    this.yao = null;
    this.focusedAnimalId = null;

    this.saved = this._loadProgress();
    this._projVec = new THREE.Vector3();
    // 复用的帧内临时向量，消除动画循环高频 GC 分配
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpVecC = new THREE.Vector3();
    this._upAxis = new THREE.Vector3(0, 1, 0);
    this._unitScale = new THREE.Vector3(1, 1, 1);

    this._spawnYao();
    this._spawnVipPets();
    this._spawnWildAnimals();
  }

  setFocusedAnimal(animalId) {
    this.focusedAnimalId = animalId || null;
  }

  _loadProgress() {
    const validVipIds = new Set(VIP_PETS.map((p) => p.id));
    const validSpeciesIds = new Set([
      ...VIP_PETS.map((p) => p.id),
      ...WILD_SPECIES.map((w) => w.speciesId),
    ]);

    try {
      const raw = localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw);
        const discoveredSpecies = new Set(
          (parsed.discoveredSpecies || []).filter((id) => validSpeciesIds.has(id))
        );
        const checkedInVips = new Set(
          (parsed.checkedInVips || []).filter((id) => validVipIds.has(id))
        );
        const affection = {};
        for (const [k, v] of Object.entries(parsed.affection || {})) {
          if (validVipIds.has(k) || k.includes('_')) {
            affection[k] = v;
          }
        }
        return {
          discoveredSpecies,
          checkedInVips,
          affection,
          celebratedAllVips: Boolean(parsed.celebratedAllVips),
        };
      }
    } catch {
      // ignore storage errors in restricted contexts
    }
    return {
      discoveredSpecies: new Set(),
      checkedInVips: new Set(),
      affection: {},
      celebratedAllVips: false,
    };
  }

  saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY_STATE,
        JSON.stringify({
          discoveredSpecies: Array.from(this.saved.discoveredSpecies),
          checkedInVips: Array.from(this.saved.checkedInVips),
          affection: this.saved.affection,
          celebratedAllVips: this.saved.celebratedAllVips,
        })
      );
    } catch {
      // ignore
    }
  }

  getDisplayName(animal) {
    return animal.name;
  }

  getAffection(animalId) {
    return this.saved.affection[animalId] || 0;
  }

  getStats() {
    const totalSpecies = VIP_PETS.length + WILD_SPECIES.length;
    return {
      discovered: this.saved.discoveredSpecies.size,
      totalSpecies,
      vipCount: this.saved.checkedInVips.size,
      vipTotal: VIP_PETS.length,
    };
  }

  /**
   * 同步天气变化并触发【小胆飘雪撒欢 + 咪咪轻抬小爪踩雪】双彩蛋！
   */
  setWeather(weatherId) {
    this.currentWeather = weatherId;
    if (weatherId === 'snow') {
      const xiaodan = this.byId.get('xiaodan');
      if (xiaodan) {
        xiaodan.actionState = 'snow_frolic';
        xiaodan.actionTimer = 5.8;
        xiaodan.lastSnowBubble = 0;
        const pos = xiaodan.rig.root.position.clone();
        this.soundEngine.playAnimalSound('puppy_yip');
        this.particles.emitBurst(pos, 'snowflake', 10);
        this.particles.emitBurst(pos, 'sparkle', 6);
        const snowLines = xiaodan.config.bubbles.snow || ['下雪啦！看我沾满雪的小爪子！ ❄️'];
        this.showBubble(xiaodan, snowLines[0], 4.8, 'snow');
      }

      const mimi = this.byId.get('mimi');
      if (mimi) {
        mimi.actionState = 'snow_tiptoe';
        mimi.actionTimer = 5.8;
        mimi.lastSnowBubble = 0;
        const mPos = mimi.rig.root.position.clone();
        this.particles.emitBurst(mPos, 'snowflake', 8);
        const mLines = mimi.config.bubbles.snow || ['嘶——雪好冰爪呀，踩两步就回去！ ❄️'];
        this.showBubble(mimi, mLines[0], 5.0, 'snow');
      }
    }
  }

  _registerPickables(root, entity, hitRadius = 1.0, hitHeight = 0.72) {
    // 仅注册尺寸合身的不可见碰撞球，极大降低射线检测开销
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(hitRadius, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.y = hitHeight;
    hitSphere.userData.animalId = entity.id;
    root.add(hitSphere);
    this.pickMeshes.push(hitSphere);
  }

  _spawnYao() {
    const rig = buildYaoCharacter();
    const [x, yOff, z] = YAO_CONFIG.position;
    const groundY = getTerrainHeight(x, z) + yOff;
    rig.root.position.set(x, groundY, z);
    rig.root.rotation.y = YAO_CONFIG.rotationY;
    // 脚底紧贴地面挂载柔和接触阴影圆片，彻底消除轻飘浮地感
    rig.contactShadow = createContactShadow(0.46, 0.38, 0.015);
    rig.contactShadowBaseScale = rig.contactShadow.scale.clone();
    rig.root.add(rig.contactShadow);
    this.scene.add(rig.root);

    const yaoEntity = {
      id: YAO_CONFIG.id,
      speciesId: YAO_CONFIG.id,
      isVip: false,
      isYao: true,
      name: YAO_CONFIG.name,
      config: YAO_CONFIG,
      zoneId: YAO_CONFIG.zoneId,
      rig,
      homePos: new THREE.Vector3(x, groundY, z),
      homeRotY: YAO_CONFIG.rotationY,
      phase: 0.4,
      actionState: 'idle',
      actionTimer: 0,
      spinDuration: 1.5,
      spinElapsed: 0,
      blinkTimer: 2.2,
      bubbleHeight: 2.65,
    };

    this._registerPickables(rig.root, yaoEntity, 1.05, 1.15);
    this.yao = yaoEntity;
    this.animals.push(yaoEntity);
    this.byId.set(yaoEntity.id, yaoEntity);

    // 异步无缝替换为高精度盲盒 GLB（./models/yao.glb），失败静默保留程序化模型
    loadAndAttachGlbModel(yaoEntity);
  }

  _spawnVipPets() {
    VIP_PETS.forEach((cfg, idx) => {
      const rig = buildVipPetModel(cfg.id);
      const [x, yOff, z] = cfg.position;
      const groundY = getTerrainHeight(x, z) + yOff;
      rig.root.position.set(x, groundY, z);
      rig.root.rotation.y = cfg.rotationY;
      // 紧贴地面/花朵软垫的自适应柔和接触阴影圆片
      const [sx, sz] = VIP_CONTACT_SHADOW_SIZE[cfg.id] || [0.58, 0.66];
      rig.contactShadow = createContactShadow(sx, sz, 0.015);
      rig.contactShadowBaseScale = rig.contactShadow.scale.clone();
      rig.root.add(rig.contactShadow);
      // 瘦身 VIP 头顶小黄星（整体缩小约 30%，聚焦特写时再自动渐隐）
      if (rig.vipStar) {
        rig.vipStar.scale.setScalar(0.68);
        rig.vipStar.userData.baseScale = 0.68;
      }
      this.scene.add(rig.root);

      const roamCfg = VIP_ROAM_CONFIG[cfg.id] || {
        center: [x, z],
        radius: 2.2,
        speed: 1.0,
        pauseMin: 2.8,
        pauseMax: 5.5,
        hopPeriod: 0.58,
        hopHeight: 0.18,
      };

      const animal = {
        id: cfg.id,
        speciesId: cfg.id,
        isVip: true,
        isYao: false,
        name: cfg.name,
        config: cfg,
        zoneId: cfg.zoneId,
        rig,
        homePos: new THREE.Vector3(x, groundY, z),
        homeRotY: cfg.rotationY,
        phase: idx * 1.13,
        actionState: 'idle',
        actionTimer: 0,
        shyTrust: 0,
        lastAutoBark: -10,
        lastAutoApproach: -10,
        lastSnowBubble: -10,
        blinkTimer: 1.5 + Math.random() * 2.5,
        bubbleHeight: cfg.id === 'dadan' ? 2.15 : 1.72,
        // 自由游走状态机（先自然停顿 2.2~5.0s，避免开场画面杂乱，再悠然开启秘密花园巡游）
        roam: {
          cfg: roamCfg,
          target: new THREE.Vector3(x, groundY, z),
          pauseTimer: 2.2 + idx * 0.75 + Math.random() * 1.4,
          isMoving: false,
          snowOrbitAngle: idx * 1.2,
          hopClock: 0,
          hopActive: false,
          hopCount: 0,
          walkPhase: idx * 1.3,
        },
      };

      this._registerPickables(rig.root, animal, 0.95, 0.65);
      this.animals.push(animal);
      this.vipAnimals.push(animal);
      this.byId.set(animal.id, animal);

      // 异步无缝替换为高精度盲盒 GLB（./models/${cfg.id}.glb）
      loadAndAttachGlbModel(animal);
    });
  }

  _spawnWildAnimals() {
    let counter = 0;
    WILD_SPECIES.forEach((sp) => {
      sp.instances.forEach((inst, idx) => {
        const rig = buildWildAnimalModel(sp.speciesId, inst.variant || 'default');
        const [x, yOff, z] = inst.pos;
        const baseY = sp.speciesId === 'pigeon' ? yOff : getTerrainHeight(x, z) + yOff;
        rig.root.position.set(x, baseY, z);
        rig.root.rotation.y = inst.rotY || 0;
        rig.root.scale.setScalar(inst.scale || 1);
        // 为主要陆地动物同样挂载共享接触阴影，增强全园落地质感
        if (!AQUATIC_OR_AERIAL_SPECIES.has(sp.speciesId) && inst.variant !== 'slider') {
          const r =
            sp.speciesId === 'elephant' || sp.speciesId === 'giraffe'
              ? 1.15
              : sp.speciesId === 'lion' || sp.speciesId === 'zebra' || sp.speciesId === 'panda'
              ? 0.82
              : 0.54;
          rig.contactShadow = createContactShadow(r, r * 1.12, 0.015);
          rig.root.add(rig.contactShadow);
        }
        this.scene.add(rig.root);

        const id = `${sp.speciesId}_${idx}`;
        const animal = {
          id,
          speciesId: sp.speciesId,
          isVip: false,
          isYao: false,
          name: sp.name,
          config: sp,
          zoneId: sp.zoneId,
          variant: inst.variant || 'default',
          instanceMeta: inst,
          rig,
          homePos: new THREE.Vector3(x, baseY, z),
          homeRotY: inst.rotY || 0,
          phase: counter * 0.91,
          actionState: 'idle',
          actionTimer: 0,
          sprayCooldown: 4 + Math.random() * 6,
          bubbleHeight: sp.speciesId === 'giraffe' ? 4.3 : sp.speciesId === 'elephant' ? 2.8 : 1.7,
        };

        this._registerPickables(rig.root, animal, 1.05, 0.75);
        this.animals.push(animal);
        this.byId.set(animal.id, animal);
        counter++;
      });
    });
  }

  /**
   * 标记某动物已探索/打卡，并返回是否刚集齐全部 5/5 VIP！
   */
  markDiscovered(animal) {
    if (animal.isYao) return false;
    this.saved.discoveredSpecies.add(animal.speciesId);
    let newlyCompletedAllVips = false;
    if (animal.isVip) {
      this.saved.checkedInVips.add(animal.id);
      if (this.saved.checkedInVips.size >= VIP_PETS.length && !this.saved.celebratedAllVips) {
        this.saved.celebratedAllVips = true;
        newlyCompletedAllVips = true;
      }
    }
    this.saveProgress();
    return newlyCompletedAllVips;
  }

  _pickRandom(arr) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * 在角色/动物头顶弹出可爱 3D 跟随气泡
   */
  showBubble(entity, text, duration = 3.8, tone = 'normal') {
    if (!text) return;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      if (this.bubbles[i].animal === entity) {
        this.bubbles[i].el.remove();
        this.bubbles.splice(i, 1);
      }
    }

    const el = document.createElement('div');
    el.className = `world-bubble tone-${tone}`;
    el.textContent = text;
    this.bubbleLayer.appendChild(el);

    this.bubbles.push({
      animal: entity,
      el,
      age: 0,
      duration,
    });
  }

  /**
   * 点击/互动小园长 Yao：开心挥手轻轻转圈 + 粉色爱心金色星光 + 专属欢迎气泡！
   */
  interactWithYao(customBubble = null) {
    const y = this.yao;
    if (!y) return;
    y.actionState = 'yao_twirl';
    y.actionTimer = 2.4;
    y.spinElapsed = 0;
    y.spinDuration = 1.42;

    const pos = y.rig.root.position.clone().add(new THREE.Vector3(0, 0.85, 0));
    this.soundEngine.playHeartDing(true);
    this.particles.emitBurst(pos, 'heart', 10);
    this.particles.emitBurst(pos, 'goldStar', 8);

    const text = customBubble || this._pickRandom(YAO_CONFIG.bubbles);
    this.showBubble(y, text, 4.4, 'love');
  }

  /**
   * 园长 Yao 专属小烟花按钮！
   */
  triggerYaoFirework() {
    const y = this.yao;
    if (!y) return;
    this.interactWithYao(YAO_CONFIG.fireworkBubble);
    this.soundEngine.playCelebrationFanfare();
    const skyPos = y.rig.root.position.clone().add(new THREE.Vector3(0, 4.2, 0));
    this.particles.launchCelebrationFireworks(skyPos);
  }

  /**
   * 抚摸（摸摸头）互动，还原 5 只 VIP 专属反差性格 + 飘雪彩蛋！
   */
  petAnimal(animal, onProgressChange) {
    if (animal.isYao) {
      this.interactWithYao();
      return;
    }

    const newlyCompletedAllVips = this.markDiscovered(animal);
    const pos = animal.rig.root.position.clone();
    let msg = '';
    let tone = 'normal';
    let gain = 8;

    if (animal.isVip) {
      const cfg = animal.config;
      const code = cfg.personalityCode;

      if (code === 'super_affectionate') {
        animal.actionState = 'belly_roll';
        animal.actionTimer = 3.4;
        msg = this._pickRandom(cfg.bubbles.pet);
        tone = 'love';
        gain = 16;
        this.soundEngine.playAnimalSound('cat_purr');
        this.particles.emitBurst(pos, 'heart', 12);
        this.particles.emitBurst(pos, 'music', 4);
      } else if (code === 'shy_giant_baby') {
        if (this.currentWeather === 'snow') {
          animal.shyTrust = 2;
          animal.actionState = 'snow_frolic';
          animal.actionTimer = 4.2;
          msg = this._pickRandom(cfg.bubbles.snow);
          tone = 'snow';
          gain = 14;
          this.soundEngine.playAnimalSound('puppy_yip');
          this.particles.emitBurst(pos, 'snowflake', 10);
          this.particles.emitBurst(pos, 'heart', 8);
        } else if (animal.shyTrust === 0) {
          animal.shyTrust = 1;
          animal.actionState = 'shy_recoil';
          animal.actionTimer = 2.6;
          msg = this._pickRandom(cfg.bubbles.petShy);
          tone = 'shy';
          gain = 6;
          this.soundEngine.playAnimalSound('puppy_shy');
          this.particles.emitBurst(pos, 'sparkle', 5);
        } else {
          animal.shyTrust = 2;
          animal.actionState = 'happy_pounce';
          animal.actionTimer = 3.0;
          msg = this._pickRandom(cfg.bubbles.petWarm);
          tone = 'love';
          gain = 14;
          this.soundEngine.playAnimalSound('puppy_yip');
          this.particles.emitBurst(pos, 'heart', 10);
          this.particles.emitBurst(pos, 'goldStar', 5);
        }
      } else if (code === 'loud_guardian') {
        animal.actionState = 'bark';
        animal.actionTimer = 2.4;
        msg = this._pickRandom(cfg.bubbles.pet);
        tone = 'gold';
        gain = 10;
        this.soundEngine.playAnimalSound('dog_bark_loud');
        this.particles.emitBarkSoundwaves(pos);
        this.particles.emitBurst(pos, 'heart', 8);
      } else if (code === 'kneading_sweetheart') {
        if (this.currentWeather === 'snow') {
          animal.actionState = 'snow_tiptoe';
          animal.actionTimer = 4.2;
          msg = this._pickRandom(cfg.bubbles.snow);
          tone = 'snow';
          gain = 12;
          this.soundEngine.playAnimalSound('cat_cute');
          this.particles.emitBurst(pos, 'snowflake', 8);
          this.particles.emitBurst(pos, 'heart', 6);
        } else {
          animal.actionState = 'knead';
          animal.actionTimer = 3.2;
          msg = this._pickRandom(cfg.bubbles.pet);
          tone = 'love';
          gain = 10;
          this.soundEngine.playAnimalSound('cat_cute');
          this.particles.emitBurst(pos, 'heart', 9);
        }
      } else {
        // 豆豆
        animal.actionState = 'happy_bounce';
        animal.actionTimer = 2.6;
        msg = this._pickRandom(cfg.bubbles.pet);
        tone = 'love';
        gain = 10;
        this.soundEngine.playAnimalSound(cfg.soundType);
        this.particles.emitBurst(pos, 'heart', 9);
      }
    } else {
      animal.actionState = 'happy_bounce';
      animal.actionTimer = 2.4;
      msg = this._pickRandom(animal.config.bubbles);
      this.soundEngine.playAnimalSound(animal.config.soundType);
      this.particles.emitBurst(pos, 'heart', 7);
      if (animal.speciesId === 'elephant' && animal.rig.trunkPivot) {
        const tip = animal.rig.trunkTipLocal.clone().applyMatrix4(animal.rig.trunkPivot.matrixWorld);
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(animal.rig.root.quaternion);
        this.particles.emitWaterSpray(tip, fwd);
      }
    }

    this.saved.affection[animal.id] = Math.min(100, (this.saved.affection[animal.id] || 0) + gain);
    this.saveProgress();
    this.showBubble(animal, msg, 4.0, tone);

    if (onProgressChange) {
      onProgressChange({ animal, gain, isFavorite: false, newlyCompletedAllVips });
    }
  }

  /**
   * 投喂零食（抛物线飞入 -> 落地触发吃零食 + 双倍最爱特效）
   */
  feedAnimal(animal, snackDef, onProgressChange) {
    if (animal.isYao) {
      this.interactWithYao(`谢谢投喂${snackDef.name}！我分给身边的咪咪和小狗狗们一起吃~ 💕`);
      return;
    }

    const startPos = this.camera.position
      .clone()
      .add(new THREE.Vector3(0, -0.5, 0))
      .lerp(animal.rig.root.position, 0.25);
    const targetPos = animal.rig.root.position.clone().add(new THREE.Vector3(0, 0.65, 0));

    this.particles.launchSnack(startPos, targetPos, snackDef, () => {
      const newlyCompletedAllVips = this.markDiscovered(animal);
      const isFav = (animal.config.favSnacks || []).includes(snackDef.id);
      const mult = animal.config.affectionMultiplier || 1;
      const gain = (isFav ? 20 : 10) * mult;

      this.saved.affection[animal.id] = Math.min(100, (this.saved.affection[animal.id] || 0) + gain);
      this.saveProgress();

      const pos = animal.rig.root.position.clone();
      let msg = '';
      let tone = isFav ? 'gold' : 'normal';

      if (animal.isVip) {
        const cfg = animal.config;
        if (cfg.personalityCode === 'shy_giant_baby') {
          animal.shyTrust = 2;
          animal.actionState = this.currentWeather === 'snow' ? 'snow_frolic' : 'happy_pounce';
          animal.actionTimer = 3.4;
          msg = this._pickRandom(isFav ? cfg.bubbles.feedFav : cfg.bubbles.feedNormal);
        } else if (cfg.personalityCode === 'loud_guardian') {
          animal.actionState = 'bark';
          animal.actionTimer = 2.6;
          this.particles.emitBarkSoundwaves(pos);
          msg = this._pickRandom(isFav ? cfg.bubbles.feedFav : cfg.bubbles.feedNormal);
        } else {
          animal.actionState = 'eat_happy';
          animal.actionTimer = 3.0;
          msg = this._pickRandom(isFav ? cfg.bubbles.feedFav : cfg.bubbles.feedNormal);
        }
        this.soundEngine.playAnimalSound(cfg.soundType);
      } else {
        animal.actionState = 'eat_happy';
        animal.actionTimer = 2.8;
        msg = isFav
          ? `最爱的${snackDef.name}！幸福感拉满 ✨`
          : `吧唧吧唧~谢谢你的${snackDef.name}！`;
        this.soundEngine.playAnimalSound(animal.config.soundType);
      }

      this.soundEngine.playHeartDing(isFav);
      if (isFav) {
        this.particles.emitBurst(pos, 'goldStar', 10);
        this.particles.emitBurst(pos, 'goldHeart', 8);
      } else {
        this.particles.emitBurst(pos, 'heart', 8);
      }

      this.showBubble(animal, msg, 4.2, tone);
      if (onProgressChange) {
        onProgressChange({ animal, gain, isFavorite: isFav, newlyCompletedAllVips });
      }
    });
  }

  /**
   * 每帧更新 Yao + 5 只 VIP + 50 只野生动物的待机、性格 AI 与 3D 气泡投影
   */
  update(elapsed, delta) {
    const camPos = this.camera.position;

    for (const a of this.animals) {
      const rig = a.rig;
      const t = elapsed + a.phase;

      if (a.actionTimer > 0) {
        a.actionTimer -= delta;
        if (a.actionTimer <= 0) {
          a.actionState = 'idle';
        }
      }

      if (a.isYao) {
        this._updateYaoBehavior(a, elapsed, delta);
        continue;
      }

      if (rig.isGlb) {
        // GLB 软体模型脚底由 Shader 锚定 y = 0，避免待机上下漂移或穿地
        rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0, Math.min(1, delta * 12));
        rig.bodyPivot.scale.copy(this._unitScale);
      } else {
        rig.bodyPivot.position.y = Math.sin(t * 2.4) * 0.02;
        rig.bodyPivot.scale.lerp(this._unitScale, Math.min(1, delta * 8));
      }
      rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, delta * 6);
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, delta * 6);
      rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, delta * 6);

      if (rig.headPivot) {
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, Math.sin(t * 0.9) * 0.16, delta * 4);
        rig.headPivot.rotation.z = THREE.MathUtils.lerp(rig.headPivot.rotation.z, 0, delta * 4);
        rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, 0, delta * 4);
      }

      if (rig.tailPivot) {
        rig.tailPivot.rotation.y = Math.sin(t * 2.6) * 0.25;
      }

      if (a.isVip) {
        this._updateVipBehavior(a, elapsed, delta, t, camPos);
      } else {
        this._updateWildBehavior(a, elapsed, delta, t);
      }
    }

    this._updateBubbles(delta);
  }

  /**
   * 计算秘密花园内任意坐标的精准落地高度（含咪咪花朵软垫平滑台阶过渡，杜绝浮空或穿地）
   */
  _computeGardenGroundY(animalId, x, z) {
    let baseY = getTerrainHeight(x, z);
    if (animalId === 'mimi') {
      const distCushion = Math.hypot(x - -4.0, z - -0.4);
      const cushionFactor = THREE.MathUtils.clamp(1 - (distCushion - 0.95) / 0.35, 0, 1);
      baseY += cushionFactor * cushionFactor * (3 - 2 * cushionFactor) * 0.165;
    }
    return baseY;
  }

  /**
   * 检查候选游走点是否避开 Yao、长椅、树干且位于秘密花园广场安全区内
   */
  _isValidRoamPoint(x, z) {
    if (Math.hypot(x, z) > 9.4) return false;
    for (const obs of GARDEN_OBSTACLES) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.r) return false;
    }
    return true;
  }

  /**
   * 为指定 VIP 宠物挑选下一个治愈自然的花园游走目标点
   */
  _pickNextRoamTarget(a) {
    const roam = a.roam;
    const cfg = roam.cfg;
    const [cx, cz] = cfg.center;

    // 咪咪：较高概率优雅返回自己的花朵软垫窝
    if (cfg.returnHomeChance && Math.random() < cfg.returnHomeChance) {
      roam.target.set(cx, this._computeGardenGroundY(a.id, cx, cz), cz);
      return;
    }

    // 小胆：偏向在大胆哥哥附近温柔游走
    let biasX = cx;
    let biasZ = cz;
    if (cfg.preferFriendId && Math.random() < 0.55) {
      const friend = this.byId.get(cfg.preferFriendId);
      if (friend) {
        biasX = THREE.MathUtils.lerp(cx, friend.rig.root.position.x, 0.45);
        biasZ = THREE.MathUtils.lerp(cz, friend.rig.root.position.z, 0.45);
      }
    }

    for (let tries = 0; tries < 14; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = (0.35 + Math.random() * 0.65) * cfg.radius;
      const tx = biasX + Math.cos(ang) * dist;
      const tz = biasZ + Math.sin(ang) * dist;
      // 保持与原属活动中心不偏移过远
      if (Math.hypot(tx - cx, tz - cz) > cfg.radius * 1.15) continue;
      if (this._isValidRoamPoint(tx, tz)) {
        roam.target.set(tx, this._computeGardenGroundY(a.id, tx, tz), tz);
        return;
      }
    }
    roam.target.set(cx, this._computeGardenGroundY(a.id, cx, cz), cz);
  }

  /**
   * 计算角色面向镜头所需的相对局部转头偏航角（自动限幅，眼神交流自然不拧脖）
   */
  _computeHeadLookYaw(rig, camPos, maxYaw = 0.32) {
    const dx = camPos.x - rig.root.position.x;
    const dz = camPos.z - rig.root.position.z;
    if (dx * dx + dz * dz < 0.09) return 0;
    const worldYaw = Math.atan2(dx, dz);
    let diff = worldYaw - rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return THREE.MathUtils.clamp(diff * 0.55, -maxYaw, maxYaw);
  }

  /**
   * 平滑更新 GLB 分区软体顶点形变 Shader Uniforms 与腾空接触阴影缩放
   */
  _applySoftBodyUniforms(rig, delta, targets) {
    const u = rig.shaderUniforms;
    if (u) {
      const kSlow = Math.min(1, delta * 6.0);
      const kMid = Math.min(1, delta * 9.5);
      const kFast = Math.min(1, delta * 14.5);

      u.uBreath.value = THREE.MathUtils.lerp(u.uBreath.value, targets.breath ?? 0, kSlow);
      u.uSquash.value = THREE.MathUtils.lerp(u.uSquash.value, targets.squash ?? 0, kFast);
      u.uHeadYaw.value = THREE.MathUtils.lerp(u.uHeadYaw.value, targets.headYaw ?? 0, kSlow);
      u.uHeadPitch.value = THREE.MathUtils.lerp(u.uHeadPitch.value, targets.headPitch ?? 0, kMid);
      u.uHeadRoll.value = THREE.MathUtils.lerp(u.uHeadRoll.value, targets.headRoll ?? 0, kSlow);
      u.uTailWag.value = THREE.MathUtils.lerp(u.uTailWag.value, targets.tailWag ?? 0, kFast);
      u.uWalkAmp.value = THREE.MathUtils.lerp(u.uWalkAmp.value, targets.walkAmp ?? 0, kMid);
      if (targets.walkPhase !== undefined) {
        u.uWalkPhase.value = targets.walkPhase;
      }
      u.uWaveAmp.value = THREE.MathUtils.lerp(u.uWaveAmp.value, targets.waveAmp ?? 0, kSlow);
      if (targets.wavePhase !== undefined) {
        u.uWavePhase.value = targets.wavePhase;
      }
    }

    if (rig.contactShadow && rig.contactShadowBaseScale) {
      const airShrink = THREE.MathUtils.clamp(1 - Math.max(0, rig.bodyPivot.position.y) * 0.85, 0.72, 1.0);
      rig.contactShadow.scale.set(
        rig.contactShadowBaseScale.x * airShrink,
        1,
        rig.contactShadowBaseScale.z * airShrink
      );
    }
  }

  /**
   * 5 只 VIP 宠物秘密花园自由游走 AI
   * - 坐姿毛孩子（咪咪/小黑/小胆/大胆）：三段式离散 Q 弹蓄力小跳（蓄力→腾空抛物线→落地回弹），彻底告别贴地滑行
   * - 站姿豆豆（doudou）：四肢对角交替摆腿奔跑 + 轻快弹跳 + 高频摇尾
   * - 含 Yao 安全避让、障碍物校验（含停顿期防推入障碍物）、5 宠排斥与实时贴地
   */
  _updateVipRoam(a, elapsed, delta, t, camPos, distToCam, sb) {
    const rig = a.rig;
    const roam = a.roam;
    const cfg = roam.cfg;
    const pos = rig.root.position;
    const isSittingGlb = rig.isGlb && a.id !== 'doudou';

    // 聚焦特写时温和暂停游走并微笑朝向镜头，方便细赏盲盒手办细节
    if (this.focusedAnimalId === a.id) {
      roam.isMoving = false;
      roam.hopActive = false;
      roam.hopClock = 0;
      const dx = camPos.x - pos.x;
      const dz = camPos.z - pos.z;
      if (dx * dx + dz * dz > 0.04) {
        rig.root.rotation.y = this._lerpAngle(rig.root.rotation.y, Math.atan2(dx, dz), delta * 4.2);
      }
      const gy = this._computeGardenGroundY(a.id, pos.x, pos.z);
      pos.y = THREE.MathUtils.lerp(pos.y, gy, Math.min(1, delta * 10));
      return false;
    }

    // 飘雪天气下的小胆：欢快绕圈撒欢！
    if (a.id === 'xiaodan' && this.currentWeather === 'snow') {
      roam.snowOrbitAngle += delta * 1.45;
      const orbitR = 1.65;
      let tx = cfg.center[0] + Math.cos(roam.snowOrbitAngle) * orbitR;
      let tz = cfg.center[1] + Math.sin(roam.snowOrbitAngle) * (orbitR * 0.78);
      if (!this._isValidRoamPoint(tx, tz)) {
        tx = cfg.center[0];
        tz = cfg.center[1];
      }
      roam.target.set(tx, this._computeGardenGroundY(a.id, tx, tz), tz);
      roam.pauseTimer = 0;
    } else if (cfg.approachCamDist && distToCam < cfg.approachCamDist && distToCam > 3.2) {
      // 豆豆 & 小黑：镜头靠近时热情朝镜头方向走来几步求贴贴（严格限制在活动半径与避障区内）
      const dir = this._tmpVecA.set(camPos.x - cfg.center[0], 0, camPos.z - cfg.center[1]);
      if (dir.lengthSq() > 0.01) {
        dir.normalize();
        const pull = Math.min(cfg.radius * 0.85, Math.max(0.4, (cfg.approachCamDist - distToCam) * 0.28));
        const tx = cfg.center[0] + dir.x * pull;
        const tz = cfg.center[1] + dir.z * pull;
        if (this._isValidRoamPoint(tx, tz)) {
          roam.target.set(tx, this._computeGardenGroundY(a.id, tx, tz), tz);
          roam.pauseTimer = 0;
        }
      }
    }

    // 停顿东张西望倒计时
    if (roam.pauseTimer > 0) {
      roam.pauseTimer -= delta;
      roam.isMoving = false;
      roam.hopActive = false;
      if (roam.pauseTimer <= 0) {
        this._pickNextRoamTarget(a);
      }
    }

    let moved = false;
    if (roam.pauseTimer <= 0) {
      const moveVec = this._tmpVecB.set(roam.target.x - pos.x, 0, roam.target.z - pos.z);
      const dist = moveVec.length();
      const hopPeriod =
        a.id === 'xiaodan' && this.currentWeather === 'snow'
          ? 0.44
          : cfg.hopPeriod || 0.58;
      const curPhase = roam.hopActive ? roam.hopClock / hopPeriod : 0;
      // 坐姿宠物若正处于腾空段，先完成本次小跳落地再进入停顿，杜绝半空急停
      const mustFinishHop = isSittingGlb && roam.hopActive && curPhase >= 0.20 && curPhase < 0.94;

      if (dist > 0.14 || mustFinishHop) {
        if (dist > 0.001) {
          moveVec.divideScalar(dist);
        } else {
          moveVec.set(Math.sin(rig.root.rotation.y), 0, Math.cos(rig.root.rotation.y));
        }

        const baseSpeed = a.id === 'xiaodan' && this.currentWeather === 'snow' ? 1.85 : cfg.speed;
        let stepDist = 0;

        if (isSittingGlb) {
          // 坐姿毛孩子：三段式离散 Q 弹蓄力小跳（0~20% 蓄力压扁 | 20~75% 腾空抛物线前进 | 75~100% 落地回弹）
          if (!roam.hopActive) {
            roam.hopActive = true;
            roam.hopClock = 0;
          } else {
            roam.hopClock += delta;
            if (roam.hopClock >= hopPeriod) {
              roam.hopClock -= hopPeriod;
              roam.hopCount += 1;
            }
          }
          const p = THREE.MathUtils.clamp(roam.hopClock / hopPeriod, 0, 0.999);
          const hopH =
            a.id === 'xiaodan' && this.currentWeather === 'snow'
              ? 0.23
              : cfg.hopHeight || 0.18;

          if (p < 0.20) {
            // 1. 蓄力段：原地压扁，水平位移暂停
            const c = p / 0.20;
            stepDist = 0;
            rig.bodyPivot.position.y = 0;
            rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.045, delta * 12);
            sb.squash = -0.11 * Math.sin(c * Math.PI * 0.5);
            sb.headPitch = 0.07 * c;
            sb.tailWag = Math.sin(elapsed * 8 + a.phase) * 0.25;
          } else if (p < 0.75) {
            // 2. 腾空段：沿行进方向抛物线跳出一小步，身体拉长前倾 + 摇尾
            const u = (p - 0.20) / 0.55;
            const arc = 4 * u * (1 - u);
            const airSpeed = baseSpeed * 1.82 * (0.45 + 0.85 * arc);
            stepDist = dist > 0.05 ? Math.min(dist, airSpeed * delta) : 0;
            rig.bodyPivot.position.y = arc * hopH;
            rig.bodyPivot.rotation.x = 0.085 * (1 - 1.6 * u);
            rig.bodyPivot.rotation.z =
              (roam.hopCount % 2 === 0 ? 1 : -1) * Math.sin(u * Math.PI) * 0.055;
            sb.squash = 0.095 * Math.sin(u * Math.PI);
            sb.headPitch = -0.09 * arc;
            sb.headRoll = (roam.hopCount % 2 === 0 ? 1 : -1) * 0.06 * arc;
            sb.tailWag = Math.sin(elapsed * 15 + a.phase) * 0.62;
          } else {
            // 3. 落地回弹段：瞬间压扁回弹，水平位移停止
            const v = (p - 0.75) / 0.25;
            stepDist = 0;
            rig.bodyPivot.position.y = 0;
            rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.02, delta * 12);
            sb.squash = -0.075 * Math.sin(v * Math.PI);
            sb.headPitch = 0.075 * Math.sin(v * Math.PI);
            sb.tailWag = Math.sin(elapsed * 10 + a.phase) * 0.35;
          }
        } else {
          // 站姿豆豆 & 程序化回退模型：连续轻快小跑
          stepDist = Math.min(dist, baseSpeed * delta);
        }

        // 仅在实际前进时叠加位移与轻量排斥，确保坐姿蓄力/落地瞬间绝不滑步
        if (stepDist > 0.0001) {
          let repX = 0;
          let repZ = 0;
          for (const other of this.vipAnimals) {
            if (other === a) continue;
            const ox = pos.x - other.rig.root.position.x;
            const oz = pos.z - other.rig.root.position.z;
            const od = Math.hypot(ox, oz);
            if (od > 0.001 && od < 1.15) {
              const push = ((1.15 - od) / 1.15) * 1.45;
              repX += (ox / od) * push;
              repZ += (oz / od) * push;
            }
          }
          for (const obs of GARDEN_OBSTACLES) {
            const ox = pos.x - obs.x;
            const oz = pos.z - obs.z;
            const od = Math.hypot(ox, oz);
            if (od > 0.001 && od < obs.r) {
              const push = ((obs.r - od) / obs.r) * 2.2;
              repX += (ox / od) * push;
              repZ += (oz / od) * push;
            }
          }

          const nx = pos.x + moveVec.x * stepDist + repX * delta;
          const nz = pos.z + moveVec.z * stepDist + repZ * delta;
          if (this._isValidRoamPoint(nx, nz)) {
            pos.x = nx;
            pos.z = nz;
          } else if (Math.hypot(nx, nz) <= 9.4) {
            // 若目标路径擦边接近障碍物，优先切向滑离避免卡死
            const altX = pos.x + repX * delta;
            const altZ = pos.z + repZ * delta;
            if (this._isValidRoamPoint(altX, altZ)) {
              pos.x = altX;
              pos.z = altZ;
            }
          }
        }

        if (dist > 0.14) {
          const heading = Math.atan2(moveVec.x, moveVec.z);
          rig.root.rotation.y = this._lerpAngle(rig.root.rotation.y, heading, delta * 5.8);
        }
        roam.isMoving = true;
        moved = true;
      } else {
        roam.isMoving = false;
        roam.hopActive = false;
        roam.hopClock = 0;
        roam.pauseTimer = cfg.pauseMin + Math.random() * (cfg.pauseMax - cfg.pauseMin);
      }
    } else {
      // 静止停顿期排斥推开：严格校验 _isValidRoamPoint 与障碍物避让，防止被同伴推入 Yao 或软垫靠枕
      let pushX = 0;
      let pushZ = 0;
      for (const other of this.vipAnimals) {
        if (other === a) continue;
        const ox = pos.x - other.rig.root.position.x;
        const oz = pos.z - other.rig.root.position.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.001 && od < 1.05) {
          const push = (1.05 - od) * delta * 1.15;
          pushX += (ox / od) * push;
          pushZ += (oz / od) * push;
        }
      }
      for (const obs of GARDEN_OBSTACLES) {
        const ox = pos.x - obs.x;
        const oz = pos.z - obs.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.001 && od < obs.r) {
          const push = (obs.r - od) * delta * 2.0;
          pushX += (ox / od) * push;
          pushZ += (oz / od) * push;
        }
      }
      if (pushX !== 0 || pushZ !== 0) {
        const nx = pos.x + pushX;
        const nz = pos.z + pushZ;
        if (this._isValidRoamPoint(nx, nz)) {
          pos.x = nx;
          pos.z = nz;
        }
      }
    }

    // 实时贴合地面 / 咪咪花朵软垫高度
    const groundY = this._computeGardenGroundY(a.id, pos.x, pos.z);
    pos.y = THREE.MathUtils.lerp(pos.y, groundY, Math.min(1, delta * 10));

    // 行走表现（站姿豆豆四肢对角交替摆腿奔跑 / 程序化模型四腿交替迈步）
    if (moved) {
      if (rig.isGlb && a.id === 'doudou') {
        roam.walkPhase += delta * 13.5;
        const stride = Math.sin(roam.walkPhase);
        const hop = Math.abs(stride);
        rig.bodyPivot.position.y = hop * 0.075;
        rig.bodyPivot.rotation.z = stride * 0.055;
        rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.05, delta * 8);
        sb.walkAmp = 1.0;
        sb.walkPhase = roam.walkPhase;
        sb.squash = hop * 0.045 - 0.015;
        sb.tailWag = Math.sin(elapsed * 16 + a.phase) * 0.9;
        sb.headPitch = Math.sin(roam.walkPhase * 2) * 0.055;
        sb.headYaw = distToCam < 10 ? this._computeHeadLookYaw(rig, camPos, 0.22) : 0;
      } else if (!rig.isGlb) {
        const walkFreq = a.id === 'doudou' ? 11.5 : a.id === 'mimi' ? 7.8 : 9.6;
        const bounceH = a.id === 'mimi' ? 0.075 : 0.105;
        rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * walkFreq + a.phase)) * bounceH;
        rig.bodyPivot.rotation.z = Math.sin(elapsed * walkFreq + a.phase) * 0.09;
        rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.065, delta * 8);
        if (rig.legs && rig.legs.length) {
          rig.legs.forEach((lg, idx) => {
            lg.rotation.x = Math.sin(elapsed * (walkFreq + 1.5) + (idx % 2 === 0 ? 0 : Math.PI)) * 0.44;
          });
        }
      }
    }

    return moved;
  }

  _updateYaoBehavior(y, elapsed, delta) {
    const rig = y.rig;

    // 脚边柔和星光微粒环绕飘动
    if (rig.footSparkles) {
      for (const sp of rig.footSparkles) {
        const a = elapsed * sp.userData.speed + sp.userData.angle;
        sp.position.set(
          Math.cos(a) * sp.userData.radius,
          sp.userData.baseY + Math.sin(elapsed * 3 + sp.userData.angle) * 0.08,
          Math.sin(a) * sp.userData.radius
        );
        sp.rotation.y = elapsed * 2.2;
        sp.rotation.x = elapsed * 1.5;
      }
    }

    // 头顶「✨ Yao ✨」精致小名牌轻轻浮动（兼容 GLB 自动校准后的高度）
    if (rig.nameSprite) {
      const baseNameY = rig.nameSprite.userData.baseY ?? 2.08;
      rig.nameSprite.position.y = baseNameY + Math.sin(elapsed * 2.1) * 0.05;
    }

    // GLB 软体盲盒版 Yao：胸腹柔和呼吸 + 左右温柔看毛孩子 + 右手轻挥打招呼 + 点击蓄力腾空 360° 旋转回弹
    if (rig.isGlb) {
      rig.bodyPivot.scale.copy(this._unitScale);
      const sb = {
        breath: Math.sin(elapsed * 2.3) * 0.024,
        squash: 0,
        headYaw: 0,
        headPitch: 0,
        headRoll: 0,
        tailWag: 0,
        walkAmp: 0,
        waveAmp: 0,
        wavePhase: elapsed * 8.6,
      };

      if (y.actionState === 'yao_twirl') {
        y.spinElapsed = Math.min(y.spinDuration, y.spinElapsed + delta);
        const u = y.spinElapsed / y.spinDuration;

        if (u < 0.16) {
          // 1. 蓄力轻蹲
          const c = u / 0.16;
          rig.bodyPivot.rotation.y = 0;
          rig.bodyPivot.position.y = 0;
          rig.bodyPivot.rotation.z = 0;
          sb.squash = -0.11 * Math.sin(c * Math.PI * 0.5);
          sb.headPitch = 0.06 * c;
          sb.waveAmp = c * 0.6;
        } else if (u < 0.80) {
          // 2. 腾空优雅 360° 旋转 + 招手
          const v = (u - 0.16) / 0.64;
          const easeSpin = v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
          const arc = Math.sin(v * Math.PI);
          rig.bodyPivot.rotation.y = easeSpin * Math.PI * 2;
          rig.bodyPivot.position.y = arc * 0.24;
          rig.bodyPivot.rotation.z = Math.sin(v * Math.PI * 2) * 0.055;
          sb.squash = 0.09 * arc;
          sb.headRoll = Math.sin(v * Math.PI) * 0.10;
          sb.waveAmp = 1.0;
          sb.wavePhase = elapsed * 11.5;
        } else {
          // 3. Q 弹落地回弹 + 持续温柔挥手
          const w = (u - 0.80) / 0.20;
          rig.bodyPivot.rotation.y = Math.PI * 2;
          rig.bodyPivot.position.y = 0;
          rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, delta * 10);
          sb.squash = -0.095 * Math.sin(w * Math.PI);
          sb.headPitch = 0.05 * Math.sin(w * Math.PI);
          sb.headRoll = Math.sin(elapsed * 2.5) * 0.06;
          sb.waveAmp = 0.92;
          sb.wavePhase = elapsed * 9.2;
        }
      } else {
        // 待机：周期性温柔左看咪咪、正看镜头、右看狗狗们 + 周期性轻挥右手招手
        rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, delta * 5);
        rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(
          rig.bodyPivot.rotation.z,
          Math.sin(elapsed * 1.2) * 0.018,
          delta * 4
        );
        rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0, delta * 10);

        const glance = Math.sin(elapsed * 0.56);
        const focusedYao = this.focusedAnimalId === 'yao';
        sb.headYaw = focusedYao
          ? Math.sin(elapsed * 0.75) * 0.14
          : glance < -0.42
          ? -0.26
          : glance > 0.42
          ? 0.26
          : 0;
        sb.headRoll = Math.sin(elapsed * 0.92) * 0.085;
        sb.headPitch = Math.sin(elapsed * 1.15) * 0.032;
        sb.squash = Math.sin(elapsed * 2.3) * 0.012;

        // 每 5.6 秒温柔挥手 2.6 秒（被点击聚焦时挥手更频繁亲切）
        const waveCycle = elapsed % 5.6;
        const waveDur = focusedYao ? 3.8 : 2.6;
        if (waveCycle < waveDur) {
          const env = Math.sin((waveCycle / waveDur) * Math.PI);
          sb.waveAmp = Math.min(1, env * 1.35);
          sb.wavePhase = elapsed * 8.8;
        }
      }

      this._applySoftBodyUniforms(rig, delta, sb);
      return;
    }

    // --- 程序化回退模型版 Yao 骨骼动画 ---
    rig.bodyPivot.position.y = Math.sin(elapsed * 2.3) * 0.028;

    // 自然可爱眨眼
    if (rig.eyes && rig.eyes.length) {
      y.blinkTimer -= delta;
      if (y.blinkTimer <= 0) {
        const blinkScale = Math.max(0.1, Math.abs(Math.cos((y.blinkTimer / 0.15) * Math.PI)));
        rig.eyes.forEach((e) => (e.scale.y = blinkScale));
        if (y.blinkTimer < -0.15) {
          rig.eyes.forEach((e) => (e.scale.y = 1));
          y.blinkTimer = 2.8 + Math.random() * 2.6;
        }
      }
    }

    if (y.actionState === 'yao_twirl') {
      y.spinElapsed = Math.min(y.spinDuration, y.spinElapsed + delta);
      const u = y.spinElapsed / y.spinDuration;
      const easeSpin = u < 1 ? 1 - Math.pow(1 - u, 3) : 1;
      rig.bodyPivot.rotation.y = easeSpin * Math.PI * 2;
      rig.bodyPivot.position.y = Math.sin(u * Math.PI) * 0.16;
      if (rig.rightArmPivot) {
        rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
          rig.rightArmPivot.rotation.z,
          2.35 + Math.sin(elapsed * 14) * 0.35,
          delta * 10
        );
      }
      if (rig.leftArmPivot) {
        rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, -0.35, delta * 8);
      }
      if (rig.headPivot) {
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, 0, delta * 6);
      }
      if (rig.ponytailPivot) {
        rig.ponytailPivot.rotation.z = Math.sin(elapsed * 9) * 0.25;
      }
    } else {
      rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, delta * 5);
      const glanceWave = Math.sin(elapsed * 0.52);
      const desiredHeadY = glanceWave < -0.45 ? -0.42 : glanceWave > 0.55 ? 0.34 : 0;
      if (rig.headPivot) {
        rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, desiredHeadY, delta * 2.5);
        rig.headPivot.rotation.z = Math.sin(elapsed * 1.1) * 0.05;
      }

      const waveCycle = elapsed % 5.5;
      if (rig.rightArmPivot) {
        if (waveCycle < 1.9) {
          const targetZ = 2.15 + Math.sin(elapsed * 9.5) * 0.28;
          rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, targetZ, delta * 7);
        } else {
          rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, 0.05, delta * 5);
        }
      }
      if (rig.leftArmPivot) {
        rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
          rig.leftArmPivot.rotation.z,
          -0.05 + Math.sin(elapsed * 1.6) * 0.04,
          delta * 5
        );
      }
      if (rig.ponytailPivot) {
        rig.ponytailPivot.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      }
    }
  }

  _updateVipBehavior(a, elapsed, delta, t, camPos) {
    const rig = a.rig;
    const code = a.config.personalityCode;

    // VIP 瘦身小黄星：聚焦特写该宠物时平滑渐隐，避免近景遮挡背景；关闭特写后柔和恢复
    if (rig.vipStar) {
      const baseScale = rig.vipStar.userData.baseScale ?? 0.68;
      const targetScale = this.focusedAnimalId === a.id ? 0.001 : baseScale;
      const nextScale = THREE.MathUtils.lerp(rig.vipStar.scale.x, targetScale, Math.min(1, delta * 9.5));
      rig.vipStar.scale.setScalar(nextScale);
      rig.vipStar.visible = nextScale > 0.025;
      if (rig.vipStar.visible) {
        rig.vipStar.rotation.y = elapsed * 1.4 + a.phase;
        rig.vipStar.position.y =
          (rig.vipStar.userData.baseY ?? (rig.vipStar.userData.baseY = rig.vipStar.position.y)) +
          Math.sin(elapsed * 2.6 + a.phase) * 0.07;
      }
    }

    if (rig.eyes && rig.eyes.length) {
      a.blinkTimer -= delta;
      if (a.blinkTimer <= 0) {
        const blinkWave = Math.max(0.08, Math.abs(Math.cos((a.blinkTimer / 0.16) * Math.PI)));
        rig.eyes.forEach((e) => {
          const base = e.userData.baseScaleY ?? (e.userData.baseScaleY = e.scale.y);
          e.scale.y = base * blinkWave;
        });
        if (a.blinkTimer < -0.16) {
          rig.eyes.forEach((e) => (e.scale.y = e.userData.baseScaleY));
          a.blinkTimer = 2.4 + Math.random() * 3.0;
        }
      }
    }

    const distToCam = rig.root.position.distanceTo(camPos);

    if (
      code === 'loud_guardian' &&
      this.focusedAnimalId !== a.id &&
      distToCam < 9.8 &&
      elapsed - a.lastAutoBark > 14 &&
      a.actionState === 'idle'
    ) {
      a.lastAutoBark = elapsed;
      a.actionState = 'bark';
      a.actionTimer = 2.2;
      this.soundEngine.playAnimalSound('dog_bark_loud');
      this.particles.emitBarkSoundwaves(rig.root.position);
      this.showBubble(a, this._pickRandom(a.config.bubbles.approach), 3.6, 'gold');
    }

    if (
      code === 'super_affectionate' &&
      this.focusedAnimalId !== a.id &&
      distToCam < 9.2 &&
      elapsed - a.lastAutoApproach > 16 &&
      a.actionState === 'idle'
    ) {
      a.lastAutoApproach = elapsed;
      a.actionState = 'belly_roll';
      a.actionTimer = 2.6;
      this.showBubble(a, this._pickRandom(a.config.bubbles.idle), 3.4, 'love');
    }

    if (code === 'shy_giant_baby' && this.currentWeather === 'snow' && a.actionState === 'idle') {
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 18) * 0.6;
      if (distToCam < 18 && elapsed - a.lastSnowBubble > 14) {
        a.lastSnowBubble = elapsed;
        this.showBubble(a, this._pickRandom(a.config.bubbles.snow), 4.0, 'snow');
      }
    }

    if (code === 'kneading_sweetheart' && this.currentWeather === 'snow' && a.actionState === 'idle') {
      const liftCycle = Math.sin(elapsed * 3.4);
      if (rig.legs && rig.legs[0]) {
        const by = rig.legs[0].userData.baseY ?? 0.38;
        rig.legs[0].position.y = by + Math.max(0, liftCycle) * 0.11;
      }
      if (rig.legs && rig.legs[1]) {
        const by = rig.legs[1].userData.baseY ?? 0.38;
        rig.legs[1].position.y = by + Math.max(0, -liftCycle) * 0.11;
      }
      if (distToCam < 16 && elapsed - a.lastSnowBubble > 15) {
        a.lastSnowBubble = elapsed;
        this.showBubble(a, this._pickRandom(a.config.bubbles.snow), 4.2, 'snow');
      }
    }

    // 软体 Shader 每帧目标表情参数（仅 GLB 模型生效）
    const sb = {
      breath: Math.sin(t * 2.4) * 0.026,
      squash: 0,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      tailWag: 0,
      walkAmp: 0,
      waveAmp: 0,
    };

    // 被特写聚焦互动时，立刻平滑转向面对镜头并保持精准贴地，避免中途游走背对用户
    if (this.focusedAnimalId === a.id && a.actionState !== 'idle' && a.actionState !== 'snow_frolic') {
      const fdx = camPos.x - rig.root.position.x;
      const fdz = camPos.z - rig.root.position.z;
      if (fdx * fdx + fdz * fdz > 0.04) {
        rig.root.rotation.y = this._lerpAngle(rig.root.rotation.y, Math.atan2(fdx, fdz), delta * 5.4);
      }
      const focusGy = this._computeGardenGroundY(a.id, rig.root.position.x, rig.root.position.z);
      rig.root.position.y = THREE.MathUtils.lerp(rig.root.position.y, focusGy, Math.min(1, delta * 10));
    }

    // --- 互动动作状态（兼容软体 GLB 盲盒模型与程序化回退模型） ---
    if (a.actionState === 'snow_frolic') {
      const hopAngle = elapsed * 2.8;
      const fx = a.homePos.x + Math.sin(hopAngle) * 1.05;
      const fz = a.homePos.z + Math.cos(hopAngle) * 0.85;
      if (this._isValidRoamPoint(fx, fz)) {
        const frolicTarget = this._tmpVecA.set(fx, this._computeGardenGroundY(a.id, fx, fz), fz);
        rig.root.position.lerp(frolicTarget, delta * 5.5);
      }
      rig.root.rotation.y = this._lerpAngle(
        rig.root.rotation.y,
        Math.atan2(Math.cos(hopAngle), -Math.sin(hopAngle)),
        delta * 6
      );
      const hop = Math.abs(Math.sin(elapsed * 12.5));
      rig.bodyPivot.position.y = hop * 0.24;
      rig.bodyPivot.rotation.z = Math.sin(elapsed * 11) * 0.13;
      if (rig.isGlb) {
        sb.squash = hop * 0.11 - 0.04;
        sb.headPitch = -0.10 + Math.sin(elapsed * 12.5) * 0.12;
        sb.headRoll = Math.sin(elapsed * 6.5) * 0.15;
        sb.tailWag = Math.sin(elapsed * 22) * 1.0;
      }
      if (rig.headPivot) rig.headPivot.rotation.x = -0.15 + Math.sin(elapsed * 12.5) * 0.16;
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 26) * 0.78;
      if (rig.legs && rig.legs.length) {
        rig.legs.forEach((lg, i) => {
          lg.rotation.x = Math.sin(elapsed * 15 + (i % 2 === 0 ? 0 : Math.PI)) * 0.55;
        });
      }
      if (rig.ears && rig.ears.length >= 2) {
        rig.ears[0].rotation.z = 0.2 + Math.sin(elapsed * 12) * 0.15;
        rig.ears[1].rotation.z = -0.2 - Math.sin(elapsed * 12) * 0.15;
      }
    } else if (a.actionState === 'belly_roll') {
      if (rig.isGlb) {
        // 小黑撒娇贴贴：大幅度欢快摇尾 + 歪头卖萌仰望镜头 + 贴地 Q 弹摆动
        const wiggle = Math.sin(elapsed * 7.4);
        const hop = Math.abs(wiggle);
        rig.bodyPivot.rotation.z = wiggle * 0.18;
        rig.bodyPivot.rotation.x = -0.05 + Math.sin(elapsed * 5.0) * 0.04;
        rig.bodyPivot.position.y = hop * 0.065;
        sb.squash = hop * 0.07 - 0.045;
        sb.headRoll = Math.sin(elapsed * 4.8) * 0.24;
        sb.headPitch = -0.12;
        sb.headYaw = this._computeHeadLookYaw(rig, camPos, 0.24);
        sb.tailWag = Math.sin(elapsed * 16.5) * 0.95;
      } else {
        rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 1.38, delta * 6);
        rig.bodyPivot.position.y = 0.24 + Math.sin(elapsed * 9) * 0.04;
        if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 11) * 0.55;
        if (rig.legs && rig.legs.length) {
          rig.legs.forEach((lg, i) => {
            lg.rotation.x = Math.sin(elapsed * 10 + i * 1.5) * 0.35;
          });
        }
      }
    } else if (a.actionState === 'snow_tiptoe') {
      const stepPhase = Math.sin(elapsed * 5.8);
      if (rig.isGlb) {
        const lift = Math.abs(stepPhase);
        rig.bodyPivot.position.y = lift * 0.095;
        rig.bodyPivot.rotation.z = stepPhase * 0.12;
        rig.bodyPivot.rotation.x = 0.04 + lift * 0.04;
        sb.squash = lift * 0.07 - 0.04;
        sb.headPitch = 0.10 + Math.sin(elapsed * 4.2) * 0.08;
        sb.headRoll = Math.sin(elapsed * 3.1) * 0.18;
        sb.tailWag = Math.sin(elapsed * 9.5) * 0.65;
      } else if (rig.legs && rig.legs.length) {
        [0, 1].forEach((idx) => {
          const leg = rig.legs[idx];
          if (!leg) return;
          const by = leg.userData.baseY ?? 0.4;
          const bz = leg.userData.baseZ ?? 0.31;
          const lift = Math.max(0, idx === 0 ? stepPhase : -stepPhase);
          leg.position.y = by + lift * 0.16;
          leg.position.z = bz + lift * 0.09;
          leg.rotation.x = -lift * 0.42;
          leg.rotation.z = lift > 0.3 ? Math.sin(elapsed * 24) * 0.2 : 0;
        });
      }
      if (rig.headPivot) {
        rig.headPivot.rotation.x = 0.18 + Math.sin(elapsed * 3.5) * 0.08;
        rig.headPivot.rotation.z = Math.sin(elapsed * 2.6) * 0.22;
      }
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 7.5) * 0.42;
    } else if (a.actionState === 'knead') {
      if (rig.isGlb) {
        // 咪咪摸摸/踩奶：头颈轻点 + 歪头卖萌 + 身体 Q 弹起伏 + 优雅摇尾
        const kw = Math.sin(elapsed * 7.4);
        const pulse = Math.abs(kw);
        rig.bodyPivot.rotation.z = kw * 0.085;
        rig.bodyPivot.rotation.x = 0.045 + pulse * 0.04;
        rig.bodyPivot.position.y = pulse * 0.04;
        sb.squash = -pulse * 0.075 + 0.02;
        sb.headPitch = 0.06 + Math.sin(elapsed * 7.4) * 0.12;
        sb.headRoll = Math.sin(elapsed * 3.7) * 0.18;
        sb.tailWag = Math.sin(elapsed * 6.0) * 0.55;
      } else {
        if (rig.headPivot) rig.headPivot.rotation.z = 0.22 * Math.sin(elapsed * 2.5);
        if (rig.legs && rig.legs.length) {
          [0, 1].forEach((idx) => {
            const leg = rig.legs[idx];
            if (!leg) return;
            const by = leg.userData.baseY ?? 0.4;
            const wave = Math.max(0, Math.sin(elapsed * 8.5 + idx * Math.PI));
            leg.position.y = by + wave * 0.09;
            leg.rotation.x = -wave * 0.28;
          });
        }
      }
    } else if (a.actionState === 'shy_recoil') {
      const awayYaw =
        this.focusedAnimalId === a.id
          ? Math.atan2(camPos.x - rig.root.position.x, camPos.z - rig.root.position.z)
          : rig.root.rotation.y;
      const back = this._tmpVecA.set(0, 0, -0.42).applyAxisAngle(this._upAxis, awayYaw);
      const tx = rig.root.position.x + back.x * delta * 1.8;
      const tz = rig.root.position.z + back.z * delta * 1.8;
      if (this._isValidRoamPoint(tx, tz)) {
        rig.root.position.x = tx;
        rig.root.position.z = tz;
      }
      if (rig.isGlb) {
        // 小胆害羞：缩身压扁 + 低头歪脑 + 轻微不安摆尾
        rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0.12, delta * 7);
        sb.squash = -0.10;
        sb.headPitch = 0.18;
        sb.headRoll = 0.22;
        sb.tailWag = Math.sin(elapsed * 8.5) * 0.18;
      }
      if (rig.headPivot) rig.headPivot.rotation.z = THREE.MathUtils.lerp(rig.headPivot.rotation.z, 0.28, delta * 7);
      if (rig.ears && rig.ears.length >= 2) {
        rig.ears[0].rotation.z = 0.58;
        rig.ears[1].rotation.z = -0.58;
      }
    } else if (a.actionState === 'happy_pounce') {
      const hop = Math.abs(Math.sin(elapsed * 11));
      rig.bodyPivot.position.y = hop * 0.19;
      if (rig.isGlb) {
        rig.bodyPivot.rotation.z = Math.sin(elapsed * 11) * 0.09;
        sb.squash = hop * 0.10 - 0.04;
        sb.headPitch = -0.12 - hop * 0.08;
        sb.headRoll = Math.sin(elapsed * 5.5) * 0.14;
        sb.tailWag = Math.sin(elapsed * 19) * 0.92;
      }
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 22) * 0.72;
      if (rig.ears && rig.ears.length >= 2) {
        rig.ears[0].rotation.z = 0.22;
        rig.ears[1].rotation.z = -0.22;
      }
    } else if (a.actionState === 'bark') {
      // 大胆停步面对镜头热情汪汪：快速仰头点头 + 螺旋桨甩尾 + 弹跳
      const dx = camPos.x - rig.root.position.x;
      const dz = camPos.z - rig.root.position.z;
      if (dx * dx + dz * dz > 0.04) {
        rig.root.rotation.y = this._lerpAngle(rig.root.rotation.y, Math.atan2(dx, dz), delta * 5.5);
      }
      const barkWave = Math.abs(Math.sin(elapsed * 13));
      rig.bodyPivot.position.y = barkWave * 0.16;
      if (rig.isGlb) {
        rig.bodyPivot.rotation.x = -0.06 - barkWave * 0.08;
        sb.squash = barkWave * 0.09 - 0.045;
        sb.headPitch = -0.12 - barkWave * 0.20;
        sb.headYaw = this._computeHeadLookYaw(rig, camPos, 0.2);
        sb.tailWag = Math.sin(elapsed * 21) * 1.0;
      }
      if (rig.headPivot) rig.headPivot.rotation.x = -0.22 - barkWave * 0.18;
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 18) * 0.65;
    } else if (a.actionState === 'happy_bounce' || a.actionState === 'eat_happy') {
      const hop = Math.abs(Math.sin(elapsed * 9.5));
      rig.bodyPivot.position.y = hop * 0.14;
      if (rig.isGlb) {
        rig.bodyPivot.rotation.z = Math.sin(elapsed * 9.5) * 0.075;
        sb.squash = hop * 0.085 - 0.035;
        sb.headPitch = Math.sin(elapsed * 11) * 0.16;
        sb.headRoll = Math.sin(elapsed * 4.8) * 0.12;
        sb.tailWag = Math.sin(elapsed * 17) * 0.92;
        if (a.id === 'doudou') {
          a.roam.walkPhase += delta * 12;
          sb.walkAmp = 0.35;
          sb.walkPhase = a.roam.walkPhase;
        }
      }
      if (rig.headPivot) rig.headPivot.rotation.x = Math.sin(elapsed * 11) * 0.18;
      if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 15) * 0.55;
    } else {
      // 待机状态：5 只 VIP 全员秘密花园自由游走（坐姿 Q 弹小跳 / 豆豆四肢奔跑）
      const moved = this._updateVipRoam(a, elapsed, delta, t, camPos, distToCam, sb);

      // 停步待机 / 聚焦特写时的分角色局部表情驱动（头颈微动、歪头杀、眼神交流与摇尾）
      if (rig.isGlb && !moved) {
        const isFocused = this.focusedAnimalId === a.id;
        const lookYaw = distToCam < 10.5 || isFocused ? this._computeHeadLookYaw(rig, camPos, 0.30) : 0;

        if (a.id === 'mimi') {
          sb.breath = Math.sin(t * 2.1) * 0.028;
          sb.headRoll = Math.sin(t * 0.95) * 0.17; // 经典慢节奏歪头杀
          sb.headYaw = lookYaw + Math.sin(t * 0.55) * 0.08;
          sb.headPitch = Math.sin(t * 1.1) * 0.04;
          sb.tailWag = Math.sin(t * 1.9) * 0.42; // 优雅慢扫尾巴
          if (this.currentWeather === 'snow') {
            const lift = Math.abs(Math.sin(elapsed * 5.2));
            rig.bodyPivot.position.y = lift * 0.065;
            sb.squash = lift * 0.06 - 0.03;
            sb.headPitch = 0.09;
          }
        } else if (a.id === 'xiaohei') {
          const camNear = distToCam < 10.5 || isFocused;
          sb.breath = Math.sin(t * 2.5) * 0.028;
          sb.headYaw = lookYaw;
          sb.headPitch = camNear ? -0.11 : Math.sin(t * 1.2) * 0.05; // 靠近镜头抬头望你
          sb.headRoll = Math.sin(t * 1.35) * 0.13;
          sb.tailWag = camNear
            ? Math.sin(elapsed * 13.5 + a.phase) * 0.82 // 镜头靠近高频摇尾
            : Math.sin(t * 3.8) * 0.42;
        } else if (a.id === 'doudou') {
          sb.breath = Math.sin(t * 2.7) * 0.028;
          sb.headYaw = lookYaw + Math.sin(t * 0.85) * 0.10;
          sb.headRoll = Math.sin(t * 1.45) * 0.14;
          sb.headPitch = Math.sin(t * 1.6) * 0.05;
          sb.tailWag = Math.sin(elapsed * 11.5 + a.phase) * 0.74;
        } else if (a.id === 'xiaodan') {
          sb.breath = Math.sin(t * 2.3) * 0.028;
          sb.headYaw = lookYaw + Math.sin(t * 0.65) * 0.10;
          sb.headRoll = Math.sin(t * 1.15) * 0.14;
          sb.headPitch = isFocused ? -0.06 : 0.03;
          sb.tailWag =
            this.currentWeather === 'snow'
              ? Math.sin(elapsed * 18 + a.phase) * 0.95
              : Math.sin(t * 5.2) * 0.45;
          if (this.currentWeather === 'snow') {
            const hop = Math.abs(Math.sin(elapsed * 8.2));
            rig.bodyPivot.position.y = hop * 0.13;
            sb.squash = hop * 0.08 - 0.03;
          }
        } else if (a.id === 'dadan') {
          sb.breath = Math.sin(t * 2.4) * 0.026;
          // 站岗巡逻停步时抬头左右巡视，聚焦时锁定温柔眼神
          sb.headYaw = isFocused ? lookYaw : Math.sin(t * 1.18) * 0.28;
          sb.headPitch = -0.075 + Math.sin(t * 1.4) * 0.03;
          sb.headRoll = Math.sin(t * 0.8) * 0.06;
          sb.tailWag = Math.sin(t * 5.6) * 0.52;
        }
      }

      // 飘雪天气下的额外小彩蛋弹跳（程序化回退模型）
      if (code === 'shy_giant_baby' && this.currentWeather === 'snow' && !moved && !rig.isGlb) {
        rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.12;
      }

      if (code === 'kneading_sweetheart' && !rig.isGlb) {
        if (rig.headPivot) rig.headPivot.rotation.z = Math.sin(t * 1.1) * 0.14;
        if (this.currentWeather !== 'snow' && rig.legs && rig.legs.length) {
          [0, 1].forEach((idx) => {
            const lg = rig.legs[idx];
            if (!lg) return;
            lg.position.y = THREE.MathUtils.lerp(lg.position.y, lg.userData.baseY ?? 0.38, delta * 6);
            lg.position.z = THREE.MathUtils.lerp(lg.position.z, lg.userData.baseZ ?? 0.32, delta * 6);
            lg.rotation.z = THREE.MathUtils.lerp(lg.rotation.z, 0, delta * 6);
          });
        }
      }
      if (!moved && rig.legs && rig.legs.length) {
        rig.legs.forEach((lg) => {
          lg.rotation.x = THREE.MathUtils.lerp(lg.rotation.x, 0, delta * 5);
        });
      }
    }

    if (rig.isGlb) {
      this._applySoftBodyUniforms(rig, delta, sb);
    }
  }

  _updateWildBehavior(a, elapsed, delta, t) {
    const rig = a.rig;
    const sp = a.speciesId;

    if (a.actionState === 'happy_bounce' || a.actionState === 'eat_happy') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 10)) * 0.28;
    }

    switch (sp) {
      case 'giraffe':
        rig.headPivot.rotation.x = 0.18 + Math.sin(t * 0.65) * 0.34;
        break;
      case 'elephant':
        if (rig.trunkPivot) {
          rig.trunkPivot.rotation.x = -0.25 + Math.sin(t * 1.9) * 0.35;
          a.sprayCooldown -= delta;
          if (a.sprayCooldown <= 0) {
            a.sprayCooldown = 7 + Math.random() * 6;
            const tip = this._tmpVecA.copy(rig.trunkTipLocal).applyMatrix4(rig.trunkPivot.matrixWorld);
            const fwd = this._tmpVecB.set(0, 0, 1).applyQuaternion(rig.root.quaternion);
            this.particles.emitWaterSpray(tip, fwd);
          }
        }
        break;
      case 'hippo':
      case 'capybara':
      case 'sea_otter':
        rig.bodyPivot.position.y = Math.sin(t * 1.8) * 0.055;
        if (sp === 'sea_otter' && rig.legs.length >= 2) {
          rig.legs[0].position.y = 0.36 + Math.sin(t * 4) * 0.03;
          rig.legs[1].position.y = 0.36 + Math.cos(t * 4) * 0.03;
        }
        break;
      case 'meerkat':
        rig.headPivot.rotation.y = Math.sin(t * 2.8) * 0.72;
        break;
      case 'panda':
        if (a.variant === 'rolling') {
          rig.bodyPivot.rotation.z = elapsed * 1.35 + a.phase;
          rig.bodyPivot.position.y = 0.18 + Math.abs(Math.sin(elapsed * 2.7)) * 0.08;
        } else {
          rig.headPivot.rotation.x = Math.sin(t * 3.5) * 0.12;
        }
        break;
      case 'red_panda':
        rig.legs.forEach((arm, idx) => {
          arm.rotation.z = (idx === 0 ? 1 : -1) * (0.2 + Math.sin(t * 3.2) * 0.25);
        });
        break;
      case 'penguin':
        if (a.variant === 'slider') {
          const cycle = (elapsed * 0.42 + a.phase) % 1;
          const slideDist = cycle * 4.1;
          const dir = this._tmpVecA.set(Math.sin(a.homeRotY), 0, Math.cos(a.homeRotY));
          rig.root.position.copy(a.homePos).addScaledVector(dir, slideDist - 1.6);
          rig.root.position.y = getTerrainHeight(a.homePos.x, a.homePos.z) + Math.max(0, (1 - cycle) * 1.75);
          rig.bodyPivot.rotation.x = 1.28;
        } else {
          rig.bodyPivot.rotation.z = Math.sin(t * 5.2) * 0.18;
          rig.wings.forEach((w, idx) => {
            w.rotation.z = (idx === 0 ? 0.35 : -0.35) + Math.sin(t * 5.2) * 0.22;
          });
        }
        break;
      case 'seal':
        rig.wings.forEach((fl, idx) => {
          fl.rotation.y = (idx === 0 ? 1 : -1) * (0.35 + Math.abs(Math.sin(t * 6.5)) * 0.65);
        });
        break;
      case 'swan':
      case 'duckling':
      case 'koi': {
        const rad = sp === 'koi' ? 1.45 : sp === 'swan' ? 2.1 : 1.7;
        const spd = sp === 'koi' ? 0.85 : 0.36;
        const ang = elapsed * spd + a.phase;
        rig.root.position.x = a.homePos.x + Math.cos(ang) * rad;
        rig.root.position.z = a.homePos.z + Math.sin(ang) * rad;
        rig.root.rotation.y = -ang;
        if (sp === 'koi' && rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(elapsed * 12) * 0.45;
        break;
      }
      case 'lop_rabbit':
        rig.bodyPivot.position.y = Math.abs(Math.sin(t * 4.4)) * 0.26;
        rig.wings.forEach((ear, idx) => {
          ear.rotation.z = (idx === 0 ? 0.25 : -0.25) + Math.sin(t * 4.4) * 0.22;
        });
        break;
      case 'peacock':
        if (rig.tailPivot) {
          rig.tailPivot.rotation.z = Math.sin(t * 2.2) * 0.08;
          rig.tailPivot.rotation.x = Math.sin(t * 6.0) * 0.04;
        }
        break;
      case 'owl':
        rig.headPivot.rotation.y = Math.sin(t * 0.9) * 0.95;
        break;
      case 'pigeon': {
        const meta = a.instanceMeta;
        const ang = elapsed * (meta.orbitSpeed || 0.45) + (meta.orbitPhase || 0);
        const r = meta.orbitRadius || 9;
        rig.root.position.x = meta.pos[0] + Math.cos(ang) * r;
        rig.root.position.z = meta.pos[2] + Math.sin(ang) * r;
        rig.root.position.y = meta.pos[1] + Math.sin(elapsed * 1.8 + a.phase) * 0.65;
        rig.root.rotation.y = -ang;
        const flap = Math.sin(elapsed * 11 + a.phase) * 0.58;
        if (rig.wings[0]) rig.wings[0].rotation.z = flap;
        if (rig.wings[1]) rig.wings[1].rotation.z = -flap;
        break;
      }
      default:
        break;
    }
  }

  _updateBubbles(delta) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = w <= 760;
    const topSafe = isMobile ? 78 : 76;
    const bottomSafe = isMobile ? 150 : 140;

    const visible = [];

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += delta;
      if (b.age >= b.duration) {
        b.el.remove();
        this.bubbles.splice(i, 1);
        continue;
      }
      this._projVec.copy(b.animal.rig.root.position);
      this._projVec.y += b.animal.bubbleHeight;
      this._projVec.project(this.camera);

      if (this._projVec.z > 1) {
        b.el.style.opacity = '0';
        continue;
      }

      const bw = b.el.offsetWidth || 180;
      const bh = b.el.offsetHeight || 44;
      const halfW = Math.min(w * 0.46, Math.max(84, bw * 0.5 + 10));
      const minY = topSafe + bh;
      const maxY = Math.max(minY, h - bottomSafe);

      const rawX = (this._projVec.x * 0.5 + 0.5) * w;
      const rawY = (-this._projVec.y * 0.5 + 0.5) * h - Math.min(14, b.age * 9);
      const sx = THREE.MathUtils.clamp(rawX, halfW, Math.max(halfW, w - halfW));
      const sy = THREE.MathUtils.clamp(rawY, minY, maxY);

      const fade =
        b.age < 0.22
          ? b.age / 0.22
          : b.age > b.duration - 0.45
          ? (b.duration - b.age) / 0.45
          : 1;

      visible.push({ b, sx, sy, bw, bh, minY, maxY, fade });
    }

    // 多宠同时说话气泡自动防重叠：优先保持下方/近景气泡原位，将重叠气泡平滑向上错开约 44px（并严守顶部安全线）
    visible.sort((a, b) => b.sy - a.sy || a.b.age - b.b.age);
    const placed = [];

    for (const item of visible) {
      let targetY = item.sy;

      for (let pass = 0; pass < 6; pass++) {
        let collided = false;
        for (const prev of placed) {
          const horizOverlap = Math.abs(item.sx - prev.sx) < (item.bw + prev.bw) * 0.5 + 12;
          const vertOverlap = targetY > prev.y - prev.bh - 8 && targetY - item.bh < prev.y + 8;
          if (horizOverlap && vertOverlap) {
            collided = true;
            const upY = Math.min(targetY - 44, prev.y - prev.bh - 10);
            if (upY >= item.minY) {
              targetY = upY;
            } else {
              const downY = Math.max(targetY + 44, prev.y + item.bh + 10);
              targetY = Math.min(item.maxY, downY);
            }
          }
        }
        if (!collided) break;
      }

      targetY = THREE.MathUtils.clamp(targetY, item.minY, item.maxY);
      const desiredOffset = targetY - item.sy;
      if (item.b.smoothOffsetY === undefined) {
        item.b.smoothOffsetY = desiredOffset;
      } else {
        item.b.smoothOffsetY = THREE.MathUtils.lerp(
          item.b.smoothOffsetY,
          desiredOffset,
          Math.min(1, delta * 12)
        );
      }

      const finalY = THREE.MathUtils.clamp(item.sy + item.b.smoothOffsetY, item.minY, item.maxY);
      placed.push({ sx: item.sx, y: finalY, bw: item.bw, bh: item.bh });

      item.b.el.style.opacity = String(Math.max(0, Math.min(1, item.fade)));
      item.b.el.style.transform = `translate3d(${item.sx}px, ${finalY}px, 0) translate(-50%, -100%)`;
    }
  }

  _lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }
}
