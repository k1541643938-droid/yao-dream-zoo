import './styles/main.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ZOO_ZONES } from '../config/zooAnimals.js';
import { SNACKS, SITE_TEXTS, WISH_LANTERN_BLESSINGS } from '../config/texts.js';
import { SoundEngine } from './audio/soundEngine.js';
import { buildZooWorld } from './scene/world.js';
import { SkyAndWeatherSystem } from './scene/skyAndWeather.js';
import { SightseeingTrain } from './scene/train.js';
import { ParticleSystem } from './scene/particles.js';
import { AnimalManager } from './animals/animalManager.js';
import { CameraController } from './controls/cameraController.js';
import { PetCardUI } from './ui/petCard.js';
import { ModalManager } from './ui/albumModal.js';
import { HudController } from './ui/hud.js';
import { resolvePhotoUrl } from './ui/photoResolver.js';

/**
 * 3D 专属梦幻动物园主入口
 */
class DreamZooApp {
  constructor() {
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.selectedAnimal = null;
    this.isEntered = false;
    this.lanternBlessingIdx = 0;

    this._setLoadingProgress(12, '正在铺设吉卜力草坪与暖阳…');
    this._initRenderer();

    // 使用短帧切片推进加载进度条，让首次进入丝滑有仪式感
    window.requestAnimationFrame(() => this._buildSceneStage1());
  }

  _setLoadingProgress(percent, statusText) {
    const titleEl = document.getElementById('loading-title');
    const subEl = document.getElementById('loading-subtitle');
    const barEl = document.getElementById('loading-bar');
    const statusEl = document.getElementById('loading-status');
    if (titleEl) titleEl.textContent = SITE_TEXTS.appTitle;
    if (subEl) subEl.textContent = SITE_TEXTS.loadingSubtitle;
    if (barEl) barEl.style.width = `${percent}%`;
    if (statusEl) statusEl.textContent = `${statusText} · ${percent}%`;
  }

  _initRenderer() {
    this.container = document.getElementById('canvas-container');
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.15,
      460
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 轻量程序化室内软箱环境贴图（RoomEnvironment）：赋予泡泡玛特/粘土人级细腻漫反射与柔和边缘光
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.46;
    roomEnv.dispose();
    pmrem.dispose();

    // 轻量梦幻泛光后处理（EffectComposer + UnrealBloomPass + OutputPass）
    // threshold 0.86 克制细腻：仅暖灯、星光、烟花、极光、萤火虫与夜晚孔明灯泛出柔光，白天草地与白衣绝不过曝
    const width = window.innerWidth;
    const height = window.innerHeight;
    const supportsWebGL2 = this.renderer.capabilities.isWebGL2;
    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: supportsWebGL2 ? 4 : 0,
    });
    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.18,
      0.55,
      1.16
    );
    const outputPass = new OutputPass();

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    });
  }

  _buildSceneStage1() {
    this._setLoadingProgress(38, '正在建造秘密花园与 6 大主题园区…');
    this.soundEngine = new SoundEngine();
    this.world = buildZooWorld(this.scene);
    this.sky = new SkyAndWeatherSystem(this.scene, this.world);
    this.train = new SightseeingTrain(this.scene);
    this.particles = new ParticleSystem(this.scene);

    window.requestAnimationFrame(() => this._buildSceneStage2());
  }

  _buildSceneStage2() {
    this._setLoadingProgress(76, '正在唤醒小园长 Yao、5 只 VIP 毛孩子与 30 种小动物…');
    const bubbleLayer = document.getElementById('bubble-layer');
    this.animalManager = new AnimalManager(
      this.scene,
      this.camera,
      this.particles,
      this.soundEngine,
      bubbleLayer
    );

    this.cameraController = new CameraController(
      this.camera,
      this.renderer.domElement,
      this.train
    );

    this._initUI();
    this._bindPointerInteractions();

    // 预渲染首帧（经由 EffectComposer 含 Bloom 与 ACESFilmic 输出），让进入遮罩淡出时立刻呈现完整梦幻世界
    this.composer.render();

    this._setLoadingProgress(100, '一切准备就绪，毛孩子们正在花园等你啦');
    const enterBtn = document.getElementById('enter-zoo-btn');
    if (enterBtn) {
      enterBtn.textContent = SITE_TEXTS.enterBtn;
      enterBtn.classList.remove('hidden');
      enterBtn.addEventListener('click', () => this._enterZoo());
    }

    // 后台柔和旋转预览渲染循环
    this._animate();
  }

  _enterZoo() {
    if (this.isEntered) return;
    this.isEntered = true;
    this.soundEngine.unlock();
    this.soundEngine.playHeartDing(true);

    document.getElementById('loading-overlay')?.classList.add('fade-out');
    document.getElementById('hud-root')?.classList.remove('hidden');

    // 开场 2.6 秒电影运镜：从花朵拱门外高处穿过拱门、掠过花丛，温柔落位到微笑挥手的 Yao 面前（拖拽触控可随时打断）
    const yao = this.animalManager.yao;
    const mimi = this.animalManager.byId.get('mimi');
    if (yao) {
      this.cameraController.playIntroCinematic(yao, 2.6);
      window.setTimeout(() => {
        this.animalManager.interactWithYao('欢迎来到专属于 Yao 的秘密动物园~ 🌸');
      }, 1150);
    }

    this.hud.showToast('🌸 欢迎来到专属于 Yao 的秘密动物园！点击 Yao 或 5 只毛孩子开始互动吧~');
    if (mimi) {
      window.setTimeout(() => {
        this.animalManager.showBubble(mimi, '喵~陪在 Yao 身边晒太阳最舒服啦！', 4.4, 'normal');
      }, 2100);
    }
  }

  _initUI() {
    const petCardEl = document.getElementById('pet-card');
    const modalBackdrop = document.getElementById('modal-backdrop');

    this.modals = new ModalManager(modalBackdrop, this.animalManager, {
      onVisitAnimal: (animalId) => this._focusAndOpenAnimal(animalId, false),
      onVisitZone: (zoneId) => this._flyToZone(zoneId),
    });

    this.petCard = new PetCardUI(petCardEl, this.animalManager, {
      onClose: () => {
        this.selectedAnimal = null;
        this.animalManager.setFocusedAnimal(null);
      },
      onPet: (animal) => this._handlePet(animal),
      onFeed: (animal, snackId) => this._handleFeed(animal, snackId),
      onYaoFirework: () => {
        this.animalManager.triggerYaoFirework();
        this.hud.showToast('🎆 专属于 Yao 的浪漫小烟花正在秘密花园上空绽放！');
      },
      onYaoWave: () => {
        this.animalManager.interactWithYao();
      },
      onZoomPhoto: (photos, startIdx, title) => {
        const slides = photos.map((p) => ({
          src: resolvePhotoUrl(p.src),
          title: `${title} · ${p.label}`,
          caption: p.caption,
        }));
        this.modals.openLightboxGallery(slides, startIdx);
      },
    });

    this.hud = new HudController(this.animalManager, {
      onOpenEncyclopedia: () => this.modals.openEncyclopedia(),
      onOpenAlbum: () => this.modals.openAlbum(),
      onTakePolaroid: () => this._capturePolaroid(),
      onToggleSound: () => this.soundEngine.toggleMute(),
      onChangeTime: (timeId) => this.sky.setTime(timeId),
      onChangeWeather: (weatherId) => {
        this.sky.setWeather(weatherId);
        this.animalManager.setWeather(weatherId);
        this.petCard.refresh();
        if (weatherId === 'snow') {
          this.hud.showToast('❄️ 下雪啦！小胆正开心撒欢，咪咪也在小心翼翼抬爪踩雪呢~');
        }
      },
      onChangeMode: (modeId) => {
        this.petCard.close();
        this.selectedAnimal = null;
        this.animalManager.setFocusedAnimal(null);
        this.cameraController.setMode(modeId);
      },
      onLaunchLantern: () => this._launchWishLantern(),
      onSelectYao: () => this._focusAndOpenAnimal('yao', true),
      onSelectVipPet: (petId) => this._focusAndOpenAnimal(petId, true),
      onSelectZone: (zoneId) => this._flyToZone(zoneId),
      onClickSnack: (snackId) => {
        if (this.selectedAnimal && !document.getElementById('pet-card')?.classList.contains('hidden')) {
          this._handleFeed(this.selectedAnimal, snackId);
          return true;
        }
        return false;
      },
    });
  }

  _flyToZone(zoneId) {
    const z = ZOO_ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    this.petCard.close();
    this.selectedAnimal = null;
    this.animalManager.setFocusedAnimal(null);
    this.hud.setModeActive('orbit');
    this.cameraController.flyTo(
      new THREE.Vector3(...z.cameraPos),
      new THREE.Vector3(...z.cameraTarget),
      1.15
    );
    this.hud.showToast(`${z.icon} 正在前往「${z.name}」…`);
  }

  _focusAndOpenAnimal(animalId, alsoGreet = true) {
    const animal = this.animalManager.byId.get(animalId);
    if (!animal) return;
    this.selectedAnimal = animal;
    this.animalManager.setFocusedAnimal(animal.id);
    this.hud.setModeActive('orbit');
    this.cameraController.focusAnimal(animal);
    this.petCard.open(animal);

    if (alsoGreet) {
      if (animal.isYao) {
        this.animalManager.interactWithYao();
      } else {
        this._handlePet(animal);
      }
    } else if (!animal.isYao) {
      const newlyAll = this.animalManager.markDiscovered(animal);
      this.hud.updateStats();
      this.petCard.refresh();
      if (newlyAll) this._triggerAllVipCelebration();
    }
  }

  _handlePet(animal) {
    this.animalManager.petAnimal(animal, ({ gain, newlyCompletedAllVips }) => {
      this.hud.updateStats();
      this.petCard.refresh();
      if (animal.id === 'xiaohei') {
        this.hud.showToast(`💗 小黑呼噜声爆棚！好感度双倍 +${gain}`);
      } else if (animal.id === 'xiaodan' && this.animalManager.currentWeather === 'snow') {
        this.hud.showToast(`❄️ 小胆在雪地里开心撒欢！好感度 +${gain}`);
      } else if (animal.id === 'mimi' && this.animalManager.currentWeather === 'snow') {
        this.hud.showToast(`❄️ 咪咪轻抬小爪踩雪花，傲娇又可爱！好感度 +${gain}`);
      }
      if (newlyCompletedAllVips) {
        this._triggerAllVipCelebration();
      }
    });
  }

  _handleFeed(animal, snackId) {
    const snackDef = SNACKS.find((s) => s.id === snackId);
    if (!snackDef) return;
    this.animalManager.feedAnimal(animal, snackDef, ({ gain, isFavorite, newlyCompletedAllVips }) => {
      this.hud.updateStats();
      this.petCard.refresh();
      const name = this.animalManager.getDisplayName(animal);
      this.hud.showToast(
        isFavorite
          ? `⭐ ${name} 吃到最爱的 ${snackDef.icon}${snackDef.name}！双倍好感度 +${gain}`
          : `💗 投喂了 ${snackDef.icon}${snackDef.name}，${name} 好感度 +${gain}`
      );
      if (newlyCompletedAllVips) {
        this._triggerAllVipCelebration();
      }
    });
  }

  _triggerAllVipCelebration() {
    this.soundEngine.playCelebrationFanfare();
    this.particles.launchCelebrationFireworks(new THREE.Vector3(0, 6.2, 0));
    window.setTimeout(() => {
      this.modals.openCelebration();
    }, 950);
  }

  /**
   * 夜晚浪漫彩蛋：放飞一盏发光 3D 许愿孔明灯并飘出写给 Yao 的温柔祝福
   */
  _launchWishLantern(customOrigin = null) {
    const origin =
      customOrigin ||
      new THREE.Vector3(
        -1.2 + (Math.random() - 0.5) * 6.8,
        1.85 + Math.random() * 0.65,
        -1.0 + (Math.random() - 0.5) * 6.0
      );
    this.particles.launchWishLantern(origin);
    this.particles.emitBurst(origin, 'sparkle', 6);
    this.soundEngine.playHeartDing(true);

    const blessing = WISH_LANTERN_BLESSINGS[this.lanternBlessingIdx % WISH_LANTERN_BLESSINGS.length];
    this.lanternBlessingIdx++;
    this.hud.showToast(blessing, 'lantern');

    const yao = this.animalManager.yao;
    if (yao) {
      this.animalManager.showBubble(yao, blessing, 4.8, 'gold');
    }
  }

  _capturePolaroid() {
    this.soundEngine.playCameraShutter();
    // 拍照前经由 EffectComposer 渲染最新一帧（保留温暖 Bloom 与电影调色）
    this.composer.render();
    const zone = this.hud.updateCurrentZone(this.cameraController.getFocusCenter());
    const label = this.selectedAnimal
      ? `与「${this.animalManager.getDisplayName(this.selectedAnimal)}」在 ${zone.name}`
      : `${zone.icon} ${zone.name} · 治愈游览留念`;
    this.hud.showPolaroidCapture(this.renderer.domElement, label);
  }

  /**
   * 3D 画布点击选中动物 / 投喂手持零食 / 长按直接抚摸（完整防双指缩放误触）
   */
  _bindPointerInteractions() {
    const dom = this.renderer.domElement;
    const activePointers = new Set();
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let longPressTimer = null;
    let longPressTriggered = false;
    let hadMultiTouch = false;

    const clearLongPress = () => {
      if (longPressTimer) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const pickAnimalAt = (clientX, clientY) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.animalManager.pickMeshes, false);
      if (!hits.length) return null;
      const nearest=hits.find(hit=>hit.object.parent.visible);
      if(!nearest) return null;
      const aid = nearest.object.userData.animalId;
      return this.animalManager.byId.get(aid) || null;
    };

    dom.addEventListener('pointerdown', (e) => {
      if (!this.isEntered || e.button === 2) return;
      activePointers.add(e.pointerId);
      if (activePointers.size > 1) {
        hadMultiTouch = true;
        clearLongPress();
        return;
      }

      hadMultiTouch = false;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
      longPressTriggered = false;

      // 单指长按动物身体 420ms 直接抚摸触发专属动作
      longPressTimer = window.setTimeout(() => {
        if (activePointers.size !== 1 || hadMultiTouch) return;
        const hit = pickAnimalAt(downX, downY);
        if (hit) {
          longPressTriggered = true;
          this.selectedAnimal = hit;
          this.animalManager.setFocusedAnimal(hit.id);
          this.petCard.open(hit);
          this._handlePet(hit);
        }
      }, 420);
    });

    dom.addEventListener('pointermove', (e) => {
      if (activePointers.size > 1) {
        hadMultiTouch = true;
        clearLongPress();
        return;
      }
      if (longPressTimer && Math.hypot(e.clientX - downX, e.clientY - downY) > 10) {
        clearLongPress();
      }
    });

    dom.addEventListener('pointercancel', (e) => {
      activePointers.delete(e.pointerId);
      clearLongPress();
      if (activePointers.size === 0) hadMultiTouch = false;
    });

    dom.addEventListener('pointerup', (e) => {
      activePointers.delete(e.pointerId);
      clearLongPress();
      if (!this.isEntered || longPressTriggered || hadMultiTouch || e.button === 2) {
        if (activePointers.size === 0) hadMultiTouch = false;
        return;
      }
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dt = performance.now() - downTime;
      if (moved > 9 || dt > 400) return;

      const hit = pickAnimalAt(e.clientX, e.clientY);
      if (!hit) {
        // 夜晚状态下点击夜空区域可直接放飞一盏许愿孔明灯！
        if (this.sky.currentTime === 'night' && e.clientY < window.innerHeight * 0.68) {
          const focus = this.cameraController.getFocusCenter();
          const origin = new THREE.Vector3(
            focus.x + (Math.random() - 0.5) * 6.5,
            2.1 + Math.random() * 0.8,
            focus.z + (Math.random() - 0.5) * 6.5
          );
          this._launchWishLantern(origin);
        }
        return;
      }

      if (this.hud.selectedSnackId) {
        const snackId = this.hud.selectedSnackId;
        this.selectedAnimal = hit;
        this.animalManager.setFocusedAnimal(hit.id);
        this.cameraController.focusAnimal(hit);
        this.petCard.open(hit);
        this._handleFeed(hit, snackId);
        this.hud.clearSelectedSnack();
      } else {
        this._focusAndOpenAnimal(hit.id, true);
      }
    });
  }

  _animate() {
    window.requestAnimationFrame(() => this._animate());

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.world.update(elapsed, delta, this.camera);
    this.train.update(delta);
    this.cameraController.update(delta);
    this.sky.update(elapsed, delta, this.cameraController.getFocusCenter(), this.camera.position);
    this.animalManager.update(elapsed, delta);
    this.particles.update(delta);

    if (this.isEntered && this.hud) {
      this.hud.updateCurrentZone(this.cameraController.getFocusCenter());
    }

    // 泛光阈值与强度随昼夜平滑联动：白天高阈值克制保通透（绝不雾蒙过曝），夜晚降至 threshold 0.86 / strength 0.48 梦幻绽放
    if (this.bloomPass) {
      const nf = this.sky.nightFactor;
      this.bloomPass.threshold = THREE.MathUtils.lerp(1.16, 0.86, nf);
      this.bloomPass.strength = THREE.MathUtils.lerp(0.18, 0.48, nf);
    }

    this.composer.render();
  }
}

new DreamZooApp();
