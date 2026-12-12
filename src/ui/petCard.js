import { SNACKS } from '../../config/texts.js';
import { ZOO_ZONES } from '../../config/zooAnimals.js';
import { resolvePhotoUrl } from './photoResolver.js';

/**
 * 动物聚焦档案卡 & 「园长 Yao 专属欢迎卡」（奶油毛玻璃风）
 * - 切图 / 摸摸头 / 天气切换均采用局部 DOM 差量更新，绝不整卡重写 innerHTML（零滚动回顶、零图片闪烁！）
 * - 手机端打开卡片时自动切换 body.card-open 避让底部导航栏，确保 390×844 零遮挡、零截断
 */
export class PetCardUI {
  constructor(containerEl, animalManager, handlers) {
    this.el = containerEl;
    this.animalManager = animalManager;
    this.handlers = handlers;
    this.currentAnimal = null;
    this.photoIndex = 0;
  }

  open(animal) {
    const isSame = this.currentAnimal && this.currentAnimal.id === animal.id && !this.el.classList.contains('hidden');
    this.currentAnimal = animal;
    if (isSame) {
      this.refresh();
      return;
    }
    this.photoIndex = 0;
    this.render();
    this.el.classList.remove('hidden');
    document.body.classList.add('card-open');
  }

  close() {
    const hadAnimal = Boolean(this.currentAnimal);
    this.currentAnimal = null;
    this.el.classList.add('hidden');
    document.body.classList.remove('card-open');
    if (hadAnimal && this.handlers.onClose) {
      this.handlers.onClose();
    }
  }

  /**
   * 局部更新动态数值（好感度、心情、雪地徽章、Yao 打卡计数），保留当前滚动位置与照片不闪烁！
   */
  refresh() {
    const a = this.currentAnimal;
    if (!a || this.el.classList.contains('hidden')) return;

    if (a.isYao) {
      const stats = this.animalManager.getStats();
      const sub = this.el.querySelector('.yao-crest-sub');
      if (sub) {
        sub.textContent = `✨ Yao 的秘密花园 · VIP 毛孩子打卡 ${stats.vipCount} / ${stats.vipTotal} ✨`;
      }
      return;
    }

    const affection = this.animalManager.getAffection(a.id);
    const strongEl = this.el.querySelector('.affection-row strong');
    if (strongEl) strongEl.textContent = `${affection} / 100`;

    const fillEl = this.el.querySelector('.affection-bar-fill');
    if (fillEl) fillEl.style.width = `${affection}%`;

    const moodEl = this.el.querySelector('.mood-line');
    if (moodEl) moodEl.textContent = `当前心情：${this._computeMoodText(a, affection)}`;

    const snowBadgeEl = this.el.querySelector('.badge-snow');
    if (snowBadgeEl) {
      snowBadgeEl.textContent = this._computeSnowBadgeLabel(a);
    }
  }

  /**
   * 仅局部切换轮播照片、文案、页码与激活圆点，杜绝整卡重绘导致的闪烁与滚动回顶
   */
  stepPhoto(delta) {
    const photos = this.currentAnimal?.config?.photos || [];
    if (photos.length <= 1) return;
    this.photoIndex = (this.photoIndex + delta + photos.length) % photos.length;
    this._updatePhotoDom();
  }

  goToPhoto(index) {
    const photos = this.currentAnimal?.config?.photos || [];
    if (photos.length <= 1) return;
    this.photoIndex = ((index % photos.length) + photos.length) % photos.length;
    this._updatePhotoDom();
  }

  _updatePhotoDom() {
    const a = this.currentAnimal;
    const photos = a?.config?.photos || [];
    if (!photos.length) return;

    const safeIdx = ((this.photoIndex % photos.length) + photos.length) % photos.length;
    const curPhoto = photos[safeIdx];
    const displayName = this.animalManager.getDisplayName(a);

    const imgEl = this.el.querySelector('#card-photo-stage img');
    if (imgEl) {
      imgEl.src = resolvePhotoUrl(curPhoto.src);
      imgEl.alt = `${displayName} - ${curPhoto.label}`;
      imgEl.className = `object-cover ${curPhoto.zoomClass || ''}`.trim();
      imgEl.style.objectPosition = curPhoto.cropPos || '50% 50%';
    }

    const counterEl = this.el.querySelector('.carousel-counter');
    if (counterEl) counterEl.textContent = `${safeIdx + 1} / ${photos.length}`;

    const labelEl = this.el.querySelector('.polaroid-label');
    if (labelEl) labelEl.textContent = curPhoto.label || '';

    const capEl = this.el.querySelector('.polaroid-caption');
    if (capEl) capEl.textContent = curPhoto.caption || '';

    this.el.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
      dot.classList.toggle('active', idx === safeIdx);
    });
  }

  _computeMoodText(a, affection) {
    const isSnowDay = this.animalManager.currentWeather === 'snow';
    const hasSnowEgg = a.id === 'xiaodan' || a.id === 'mimi';
    if (!a.isVip) {
      return affection >= 20 ? '和你成了好朋友，超级开心！' : '惬意地享受动物园时光中~';
    }
    if (hasSnowEgg && isSnowDay && a.config.moodSnow) return a.config.moodSnow;
    if (a.id === 'xiaodan' && a.shyTrust === 1) return '害羞地往后缩了半步，正歪头偷看你…再摸一下吧！';
    if (affection >= 30 || (a.id === 'xiaodan' && a.shyTrust >= 2)) return a.config.moodHappy;
    return a.config.moodDefault;
  }

  _computeSnowBadgeLabel(a) {
    const isSnowDay = this.animalManager.currentWeather === 'snow';
    if (a.id === 'mimi') {
      return isSnowDay ? '❄️ 轻抬小爪踩雪中' : '❄️ 切换飘雪有彩蛋';
    }
    return isSnowDay ? '❄️ 雪地撒欢彩蛋触发中' : '❄️ 切换飘雪有彩蛋';
  }

  render() {
    const a = this.currentAnimal;
    if (!a) return;

    if (a.isYao) {
      this._renderYaoWelcomeCard(a);
      return;
    }

    const displayName = this.animalManager.getDisplayName(a);
    const affection = this.animalManager.getAffection(a.id);
    const zone = ZOO_ZONES.find((z) => z.id === a.zoneId);
    const favSnackDefs = (a.config.favSnacks || [])
      .map((id) => SNACKS.find((s) => s.id === id))
      .filter(Boolean);

    let photoSectionHtml = '';
    if (a.isVip && a.config.photos && a.config.photos.length) {
      const photos = a.config.photos;
      const safeIdx = ((this.photoIndex % photos.length) + photos.length) % photos.length;
      const curPhoto = photos[safeIdx];
      const url = resolvePhotoUrl(curPhoto.src);
      const cropPos = curPhoto.cropPos || '50% 50%';
      const zoomCls = curPhoto.zoomClass || '';
      const hasMulti = photos.length > 1;

      const carouselControlsHtml = hasMulti
        ? `
          <span class="carousel-counter">${safeIdx + 1} / ${photos.length}</span>
          <button class="carousel-arrow prev" id="carousel-prev" type="button" aria-label="上一张照片">‹</button>
          <button class="carousel-arrow next" id="carousel-next" type="button" aria-label="下一张照片">›</button>
        `
        : '';

      const dotsHtml = hasMulti
        ? `
          <div class="carousel-dots" role="tablist" aria-label="照片切换">
            ${photos
              .map(
                (p, idx) =>
                  `<button class="carousel-dot ${idx === safeIdx ? 'active' : ''}" data-photo-idx="${idx}" title="${this._escape(p.label)}" type="button" aria-label="第 ${idx + 1} 张"></button>`
              )
              .join('')}
          </div>`
        : '';

      photoSectionHtml = `
        <div class="card-photo-wrap">
          <div class="polaroid-mini">
            <div class="polaroid-img-box" id="card-photo-stage" title="点击放大原图${hasMulti ? '，左右滑动切换照片' : ''}">
              <img src="${url}" alt="${this._escape(displayName)} - ${this._escape(curPhoto.label)}" class="object-cover ${zoomCls}" style="object-position:${cropPos}" draggable="false" />
              ${carouselControlsHtml}
              <span class="zoom-hint">🔍 真实照片</span>
            </div>
            <div class="polaroid-caption-row">
              <div class="polaroid-label">${this._escape(curPhoto.label)}</div>
              <div class="polaroid-caption">${this._escape(curPhoto.caption)}</div>
            </div>
            ${dotsHtml}
          </div>
        </div>
      `;
    }

    const hasSnowEgg = a.id === 'xiaodan' || a.id === 'mimi';
    const moodText = this._computeMoodText(a, affection);

    this.el.innerHTML = `
      <div class="card-header">
        <div class="card-title-group">
          <div class="card-badges">
            ${a.isVip ? '<span class="badge-vip">⭐ VIP 镇园毛孩子</span>' : `<span class="badge-zone">${zone ? `${zone.icon} ${zone.name}` : '野生动物'}</span>`}
            ${hasSnowEgg ? `<span class="badge-snow">${this._computeSnowBadgeLabel(a)}</span>` : ''}
          </div>
          <h2 class="card-name">${this._escape(displayName)}</h2>
          <div class="card-species">${this._escape(a.isVip ? a.config.species : `${a.name} · 生态图鉴`)}</div>
        </div>
        <button class="card-close-btn" id="card-close-btn" type="button" aria-label="关闭档案卡">✕</button>
      </div>

      <div class="card-scroll-body">
        ${photoSectionHtml}

        <div class="card-tags">
          ${(a.config.tags || []).map((t) => `<span class="tag-chip">#${this._escape(t)}</span>`).join('')}
        </div>

        <div class="affection-block">
          <div class="affection-row">
            <span>💗 好感度</span>
            <strong>${affection} / 100</strong>
          </div>
          <div class="affection-bar-bg">
            <div class="affection-bar-fill" style="width:${affection}%"></div>
          </div>
          <div class="mood-line">当前心情：${this._escape(moodText)}</div>
        </div>

        <p class="card-desc">${this._escape(a.isVip ? a.config.description : a.config.fact)}</p>
        ${a.isVip && a.config.heartMessage ? `<blockquote class="card-heart-note">💌 ${this._escape(a.config.heartMessage)}</blockquote>` : ''}
      </div>

      <div class="card-actions">
        <button class="action-btn primary-pet" id="card-pet-btn" type="button">
          <span>🖐️ 摸摸头</span>
        </button>
        ${favSnackDefs
          .slice(0, 2)
          .map(
            (s) => `
            <button class="action-btn feed-fav" data-feed-snack="${s.id}" type="button">
              <span>${s.icon} 喂${s.name}</span>
            </button>`
          )
          .join('')}
      </div>
    `;

    this.el.querySelector('#card-close-btn')?.addEventListener('click', () => this.close());
    this.el.querySelector('#card-pet-btn')?.addEventListener('click', () => {
      if (this.handlers.onPet) this.handlers.onPet(a);
    });

    this.el.querySelectorAll('[data-feed-snack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const snackId = btn.getAttribute('data-feed-snack');
        if (this.handlers.onFeed) this.handlers.onFeed(a, snackId);
      });
    });

    this.el.querySelector('#carousel-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepPhoto(-1);
    });
    this.el.querySelector('#carousel-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepPhoto(1);
    });
    this.el.querySelectorAll('[data-photo-idx]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.goToPhoto(Number(btn.getAttribute('data-photo-idx')) || 0);
      });
    });

    const stage = this.el.querySelector('#card-photo-stage');
    if (stage) {
      let startX = 0;
      let startY = 0;
      let swiped = false;

      const onStart = (x, y) => {
        startX = x;
        startY = y;
        swiped = false;
      };
      const onEnd = (x, y) => {
        const dx = x - startX;
        const dy = y - startY;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          swiped = true;
          this.stepPhoto(dx < 0 ? 1 : -1);
        }
      };

      stage.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (e.changedTouches.length === 1) onEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      });

      stage.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' && !e.target.closest('.carousel-arrow')) {
          onStart(e.clientX, e.clientY);
        }
      });
      stage.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch' && !e.target.closest('.carousel-arrow')) {
          onEnd(e.clientX, e.clientY);
        }
      });

      stage.addEventListener('click', (e) => {
        if (swiped || e.target.closest('.carousel-arrow')) return;
        const photos = a.config.photos || [];
        if (photos.length && this.handlers.onZoomPhoto) {
          const safeIdx = ((this.photoIndex % photos.length) + photos.length) % photos.length;
          this.handlers.onZoomPhoto(photos, safeIdx, displayName);
        }
      });
    }
  }

  /**
   * 园长 Yao 专属欢迎卡（纯文字与可爱图标排版，不放真人照片）
   */
  _renderYaoWelcomeCard(yao) {
    const cfg = yao.config;
    const stats = this.animalManager.getStats();

    this.el.innerHTML = `
      <div class="card-header">
        <div class="card-title-group">
          <div class="card-badges">
            <span class="badge-yao">${this._escape(cfg.badge)}</span>
          </div>
          <h2 class="card-name">${this._escape(cfg.title)}</h2>
          <div class="card-species">${this._escape(cfg.subtitle)}</div>
        </div>
        <button class="card-close-btn" id="card-close-btn" type="button" aria-label="关闭欢迎卡">✕</button>
      </div>

      <div class="card-scroll-body">
        <div class="yao-crest-banner" aria-hidden="true">
          <div class="yao-crest-icons">
            <span>🌸</span><span>🎀</span><span>✨</span><span>🐾</span><span>🐷</span>
          </div>
          <div class="yao-crest-sub">✨ Yao 的秘密花园 · VIP 毛孩子打卡 ${stats.vipCount} / ${stats.vipTotal} ✨</div>
        </div>

        <div class="card-tags">
          ${(cfg.tags || []).map((t) => `<span class="tag-chip yao-tag">#${this._escape(t)}</span>`).join('')}
        </div>

        <div class="yao-notes-box">
          ${(cfg.welcomeNotes || []).map((line) => `<p>${this._escape(line)}</p>`).join('')}
        </div>
      </div>

      <div class="card-actions">
        <button class="action-btn yao-firework-btn" id="yao-firework-btn" type="button">
          <span>${this._escape(cfg.fireworkBtnText)}</span>
        </button>
        <button class="action-btn feed-fav" id="yao-wave-btn" type="button">
          <span>${this._escape(cfg.waveBtnText)}</span>
        </button>
      </div>
    `;

    this.el.querySelector('#card-close-btn')?.addEventListener('click', () => this.close());
    this.el.querySelector('#yao-firework-btn')?.addEventListener('click', () => {
      if (this.handlers.onYaoFirework) this.handlers.onYaoFirework();
    });
    this.el.querySelector('#yao-wave-btn')?.addEventListener('click', () => {
      if (this.handlers.onYaoWave) this.handlers.onYaoWave();
    });
  }

  _escape(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
