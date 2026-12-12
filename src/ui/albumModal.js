import { ALBUM_PHOTOS, VIP_PETS } from '../../config/vipPets.js';
import { WILD_SPECIES, ZOO_ZONES } from '../../config/zooAnimals.js';
import { SECRET_CELEBRATION } from '../../config/texts.js';
import { resolvePhotoUrl } from './photoResolver.js';

/**
 * 弹窗系统：
 * 1. VIP 真实照片拍立得手账纪念相册（全部 22 张毛孩子写真 + 打卡戳 + 一键飞跃去见它）
 * 2. 全园动物探索图鉴弹窗（35 种动物打卡进度）
 * 3. 集齐全部 5/5 VIP 毛孩子触发的写给 Yao 的浪漫隐藏彩蛋弹窗
 * 4. 真实照片高清原图灯箱（支持多图左右切换）
 */
export class ModalManager {
  constructor(backdropEl, animalManager, handlers) {
    this.backdrop = backdropEl;
    this.animalManager = animalManager;
    this.handlers = handlers;
    this._keyHandler = null;

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
  }

  close() {
    if (this._keyHandler) {
      window.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    this.backdrop.classList.add('hidden');
    this.backdrop.innerHTML = '';
  }

  openAlbum() {
    const stats = this.animalManager.getStats();
    const unlockedLetter = stats.vipCount >= stats.vipTotal;

    const cardsHtml = ALBUM_PHOTOS.map((item, idx) => {
      const pet = this.animalManager.byId.get(item.petId);
      const displayName = pet ? this.animalManager.getDisplayName(pet) : item.title;
      const checked = this.animalManager.saved.checkedInVips.has(item.petId);
      const url = resolvePhotoUrl(item.src);
      const tilt = ((idx % 3) - 1) * 1.05;

      return `
        <article class="album-polaroid" style="--tilt:${tilt}deg">
          <div class="album-photo-box" data-album-idx="${idx}">
            <img src="${url}" alt="${this._esc(item.title)}" class="object-cover ${item.zoomClass || ''}" style="object-position:${item.cropPos || '50% 50%'}" loading="lazy" />
            <span class="stamp-badge ${checked ? 'stamped' : ''}">${checked ? '🐾 已打卡' : '待探访'}</span>
          </div>
          <div class="album-meta">
            <div class="album-date">${this._esc(item.dateLabel)}</div>
            <h3 class="album-item-title">${this._esc(item.title)}</h3>
            <p class="album-story">${this._esc(item.story)}</p>
            <button class="album-visit-btn" data-visit-pet="${item.petId}" type="button">📍 去花园见 ${this._esc(displayName)}</button>
          </div>
        </article>
      `;
    }).join('');

    this.backdrop.innerHTML = `
      <div class="modal-sheet album-sheet glass-panel">
        <div class="modal-header">
          <div>
            <h2>📔 VIP 毛孩子拍立得纪念相册</h2>
            <p class="modal-sub">共收录 ${ALBUM_PHOTOS.length} 张珍贵真实写真 · 已打卡 ${stats.vipCount} / ${stats.vipTotal} 只 VIP 毛孩子</p>
          </div>
          <button class="card-close-btn" id="modal-close-btn" type="button">✕</button>
        </div>

        ${
          unlockedLetter
            ? `<div class="egg-banner">
                <span>🎉 已集齐全部 ${stats.vipTotal} 只 VIP 毛孩子打卡！</span>
                <button id="reopen-secret-btn" class="egg-banner-btn" type="button">💌 重温写给 Yao 的浪漫彩蛋</button>
              </div>`
            : `<div class="egg-progress-hint">✨ 和秘密花园里全部 ${stats.vipTotal} 只 VIP 毛孩子互动打卡（还差 ${stats.vipTotal - stats.vipCount} 只），即可解锁写给 Yao 的专属浪漫彩蛋！</div>`
        }

        <div class="album-grid">${cardsHtml}</div>
      </div>
    `;

    this.backdrop.classList.remove('hidden');
    this.backdrop.querySelector('#modal-close-btn')?.addEventListener('click', () => this.close());
    this.backdrop.querySelector('#reopen-secret-btn')?.addEventListener('click', () => this.openCelebration());

    this.backdrop.querySelectorAll('[data-visit-pet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const petId = btn.getAttribute('data-visit-pet');
        this.close();
        if (this.handlers.onVisitAnimal) this.handlers.onVisitAnimal(petId);
      });
    });

    const albumSlides = ALBUM_PHOTOS.map((item) => ({
      src: resolvePhotoUrl(item.src),
      title: item.title,
      caption: item.story,
    }));

    this.backdrop.querySelectorAll('[data-album-idx]').forEach((box) => {
      box.addEventListener('click', () => {
        const idx = Number(box.getAttribute('data-album-idx')) || 0;
        this.openLightboxGallery(albumSlides, idx);
      });
    });
  }

  openEncyclopedia() {
    const stats = this.animalManager.getStats();

    const sectionsHtml = ZOO_ZONES.map((zone) => {
      const items =
        zone.id === 'secret-garden'
          ? VIP_PETS.map((p) => ({
              speciesId: p.id,
              targetId: p.id,
              name: p.name,
              tag: p.tags[0],
              isVip: true,
            }))
          : WILD_SPECIES.filter((w) => w.zoneId === zone.id).map((w) => ({
              speciesId: w.speciesId,
              targetId: `${w.speciesId}_0`,
              name: w.name,
              tag: w.tags[0],
              isVip: false,
            }));

      return `
        <div class="ency-zone">
          <div class="ency-zone-head">
            <span>${zone.icon} ${zone.name}</span>
            <button class="ency-fly-btn" data-fly-zone="${zone.id}" type="button">飞往园区 →</button>
          </div>
          <div class="ency-chips">
            ${items
              .map((it) => {
                const found = this.animalManager.saved.discoveredSpecies.has(it.speciesId);
                return `
                  <button class="ency-chip ${found ? 'found' : ''} ${it.isVip ? 'vip' : ''}" data-visit-animal="${it.targetId}" type="button">
                    <span class="ency-check">${found ? '✅' : '❔'}</span>
                    <span class="ency-name">${this._esc(it.name)}</span>
                    <span class="ency-tag">${this._esc(it.tag)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }).join('');

    this.backdrop.innerHTML = `
      <div class="modal-sheet album-sheet glass-panel">
        <div class="modal-header">
          <div>
            <h2>📖 Yao 的梦幻动物园探索图鉴</h2>
            <p class="modal-sub">已认识 ${stats.discovered} / ${stats.totalSpecies} 种动物 · VIP 打卡 ${stats.vipCount} / ${stats.vipTotal}</p>
          </div>
          <button class="card-close-btn" id="modal-close-btn" type="button">✕</button>
        </div>
        <div class="ency-body">${sectionsHtml}</div>
      </div>
    `;

    this.backdrop.classList.remove('hidden');
    this.backdrop.querySelector('#modal-close-btn')?.addEventListener('click', () => this.close());
    this.backdrop.querySelectorAll('[data-fly-zone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zid = btn.getAttribute('data-fly-zone');
        this.close();
        if (this.handlers.onVisitZone) this.handlers.onVisitZone(zid);
      });
    });
    this.backdrop.querySelectorAll('[data-visit-animal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const aid = btn.getAttribute('data-visit-animal');
        this.close();
        if (this.handlers.onVisitAnimal) this.handlers.onVisitAnimal(aid);
      });
    });
  }

  openCelebration() {
    const confettiEmojis = ['💖', '✨', '🌸', '🐾', '🎉', '💛', '⭐'];
    const floaters = Array.from({ length: 24 }, (_, i) => {
      const left = (i * 19) % 96;
      const delay = (i % 7) * 0.35;
      const dur = 3.2 + (i % 4) * 0.7;
      const emoji = confettiEmojis[i % confettiEmojis.length];
      return `<span class="confetti-item" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s">${emoji}</span>`;
    }).join('');

    this.backdrop.innerHTML = `
      <div class="confetti-layer" aria-hidden="true">${floaters}</div>
      <div class="modal-sheet celebration-sheet glass-panel">
        <div class="celeb-badge">${this._esc(SECRET_CELEBRATION.badge)}</div>
        <h2 class="celeb-title">${this._esc(SECRET_CELEBRATION.title)}</h2>
        <div class="celeb-letter">
          ${SECRET_CELEBRATION.paragraphs.map((p) => `<p>${this._esc(p)}</p>`).join('')}
        </div>
        <div class="celeb-signature">${this._esc(SECRET_CELEBRATION.signature)}</div>
        <button id="celeb-close-btn" class="enter-zoo-btn celeb-btn" type="button">${this._esc(SECRET_CELEBRATION.closeBtn)}</button>
      </div>
    `;
    this.backdrop.classList.remove('hidden');
    this.backdrop.querySelector('#celeb-close-btn')?.addEventListener('click', () => this.close());
  }

  openLightboxGallery(slides, startIdx = 0) {
    if (!slides || !slides.length) return;
    let cur = ((startIdx % slides.length) + slides.length) % slides.length;
    const hasMulti = slides.length > 1;

    const renderSlide = () => {
      const s = slides[cur];
      this.backdrop.innerHTML = `
        <div class="lightbox-card glass-panel">
          <button class="card-close-btn lightbox-close" id="lightbox-close-btn" type="button">✕</button>
          <div class="lightbox-stage" id="lightbox-stage">
            <img src="${s.src}" alt="${this._esc(s.title)}" class="lightbox-img" draggable="false" />
            ${
              hasMulti
                ? `
                  <span class="carousel-counter">${cur + 1} / ${slides.length}</span>
                  <button class="carousel-arrow prev" id="lb-prev" type="button" aria-label="上一张">‹</button>
                  <button class="carousel-arrow next" id="lb-next" type="button" aria-label="下一张">›</button>
                `
                : ''
            }
          </div>
          <div class="lightbox-meta">
            <h3>${this._esc(s.title)}</h3>
            <p>${this._esc(s.caption)}</p>
          </div>
        </div>
      `;
      this.backdrop.classList.remove('hidden');
      this.backdrop.querySelector('#lightbox-close-btn')?.addEventListener('click', () => this.close());
      this.backdrop.querySelector('#lb-prev')?.addEventListener('click', () => {
        cur = (cur - 1 + slides.length) % slides.length;
        renderSlide();
      });
      this.backdrop.querySelector('#lb-next')?.addEventListener('click', () => {
        cur = (cur + 1) % slides.length;
        renderSlide();
      });

      const stage = this.backdrop.querySelector('#lightbox-stage');
      if (stage && hasMulti) {
        let sx = 0;
        stage.addEventListener('touchstart', (e) => {
          if (e.touches.length === 1) sx = e.touches[0].clientX;
        }, { passive: true });
        stage.addEventListener('touchend', (e) => {
          if (e.changedTouches.length === 1) {
            const dx = e.changedTouches[0].clientX - sx;
            if (Math.abs(dx) > 36) {
              cur = (cur + (dx < 0 ? 1 : -1) + slides.length) % slides.length;
              renderSlide();
            }
          }
        });
      }
    };

    if (this._keyHandler) {
      window.removeEventListener('keydown', this._keyHandler);
    }
    this._keyHandler = (e) => {
      if (e.key === 'Escape') {
        this.close();
      } else if (hasMulti && e.key === 'ArrowLeft') {
        cur = (cur - 1 + slides.length) % slides.length;
        renderSlide();
      } else if (hasMulti && e.key === 'ArrowRight') {
        cur = (cur + 1) % slides.length;
        renderSlide();
      }
    };
    window.addEventListener('keydown', this._keyHandler);

    renderSlide();
  }

  _esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
