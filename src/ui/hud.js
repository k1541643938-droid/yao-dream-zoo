import { VIP_PETS } from '../../config/vipPets.js';
import { ZOO_ZONES } from '../../config/zooAnimals.js';
import {
  SNACKS,
  TIME_PRESETS,
  WEATHER_PRESETS,
  VIEW_MODES,
  SITE_TEXTS,
} from '../../config/texts.js';

/**
 * 主 HUD 控制器：
 * - 左上角探索图鉴 & VIP 打卡实时计数（X / 5）+ 当前所在园区徽章
 * - 快捷导航栏（高亮「✨ 找到 Yao」+ 5 只 VIP 毛孩子 / 6 大园区一键平滑飞跃 + 移动端可折叠）
 * - 可折叠环境面板（昼夜 4 档 / 天气 4 档 / 3 种游览模式）
 * - 底部零食篮 & 咔嚓拍立得拍照留念
 */
export class HudController {
  constructor(animalManager, callbacks) {
    this.animalManager = animalManager;
    this.cb = callbacks;
    this.activeNavTab = 'vip';
    this.selectedSnackId = null;

    this._initEnvPanel();
    this._initNavDock();
    this._initSnackBar();
    this._initTopButtons();
    this.updateStats();
  }

  _initTopButtons() {
    document.getElementById('encyclopedia-btn')?.addEventListener('click', () => {
      this.cb.onOpenEncyclopedia();
    });
    document.getElementById('album-btn')?.addEventListener('click', () => {
      this.cb.onOpenAlbum();
    });
    document.getElementById('snapshot-btn')?.addEventListener('click', () => {
      this.cb.onTakePolaroid();
    });

    const soundBtn = document.getElementById('sound-toggle-btn');
    const soundIcon = document.getElementById('sound-icon');
    soundBtn?.addEventListener('click', () => {
      const muted = this.cb.onToggleSound();
      if (soundIcon) soundIcon.textContent = muted ? '🔇' : '🎵';
      soundBtn.classList.toggle('is-muted', muted);
      this.showToast(muted ? '已静音背景音乐与音效' : '🎵 治愈系八音盒已开启');
    });

    const envToggle = document.getElementById('env-panel-toggle');
    const envPanel = document.getElementById('env-panel');
    envToggle?.addEventListener('click', () => {
      envPanel?.classList.toggle('collapsed');
      envToggle.classList.toggle('active', !envPanel?.classList.contains('collapsed'));
    });

    document.getElementById('exit-walk-btn')?.addEventListener('click', () => {
      this.setModeActive('orbit');
      this.cb.onChangeMode('orbit');
    });
    document.getElementById('exit-train-btn')?.addEventListener('click', () => {
      this.setModeActive('orbit');
      this.cb.onChangeMode('orbit');
    });
  }

  _initEnvPanel() {
    const timeWrap = document.getElementById('time-chips');
    const weatherWrap = document.getElementById('weather-chips');
    const modeWrap = document.getElementById('mode-chips');

    if (timeWrap) {
      timeWrap.innerHTML = TIME_PRESETS.map(
        (t) =>
          `<button class="env-chip ${t.id === 'afternoon' ? 'active' : ''}" data-time="${t.id}" type="button">${t.label}</button>`
      ).join('');
      timeWrap.querySelectorAll('[data-time]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-time');
          timeWrap.querySelectorAll('.env-chip').forEach((b) => b.classList.toggle('active', b === btn));
          this.cb.onChangeTime(id);
          if (id === 'night') {
            this.showToast('🌌 星空点亮！点击夜空或「放一盏许愿灯」，看串灯、萤火虫与孔明灯吧~');
          }
        });
      });
    }

    if (weatherWrap) {
      weatherWrap.innerHTML = WEATHER_PRESETS.map(
        (w) =>
          `<button class="env-chip ${w.id === 'sakura' ? 'active' : ''}" data-weather="${w.id}" type="button">${w.label}</button>`
      ).join('');
      weatherWrap.querySelectorAll('[data-weather]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-weather');
          weatherWrap.querySelectorAll('.env-chip').forEach((b) => b.classList.toggle('active', b === btn));
          this.cb.onChangeWeather(id);
        });
      });
    }

    if (modeWrap) {
      modeWrap.innerHTML = VIEW_MODES.map(
        (m) =>
          `<button class="env-chip ${m.id === 'orbit' ? 'active' : ''}" data-mode="${m.id}" type="button">${m.label}</button>`
      ).join('');
      modeWrap.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-mode');
          this.setModeActive(id);
          this.cb.onChangeMode(id);
          // 选完游览模式在手机端自动收起环境抽屉不挡视野
          document.getElementById('env-panel')?.classList.add('collapsed');
          document.getElementById('env-panel-toggle')?.classList.remove('active');
        });
      });
    }

    document.getElementById('launch-lantern-btn')?.addEventListener('click', () => {
      if (this.cb.onLaunchLantern) this.cb.onLaunchLantern();
    });
  }

  setModeActive(modeId) {
    document.querySelectorAll('#mode-chips .env-chip').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-mode') === modeId);
    });
  }

  _initNavDock() {
    const dock = document.getElementById('nav-dock');
    const tabs = dock?.querySelectorAll('.nav-tab[data-tab]');
    const collapseBtn = document.getElementById('nav-collapse-btn');

    tabs?.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeNavTab = tab.getAttribute('data-tab');
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        dock.classList.remove('is-collapsed');
        if (collapseBtn) collapseBtn.textContent = '▾';
        this.renderNavItems();
      });
    });

    collapseBtn?.addEventListener('click', () => {
      const collapsed = dock.classList.toggle('is-collapsed');
      collapseBtn.textContent = collapsed ? '▴' : '▾';
    });

    this.renderNavItems();
  }

  renderNavItems() {
    const scroll = document.getElementById('nav-scroll');
    if (!scroll) return;

    if (this.activeNavTab === 'vip') {
      const icons = {
        mimi: '🩶',
        xiaohei: '🖤',
        doudou: '🐻',
        xiaodan: '🐶',
        dadan: '🦮',
      };
      const yaoBtnHtml = `
        <button class="nav-pill yao-pill" id="find-yao-btn" data-nav-yao="true" type="button">
          <span>✨ 找到 Yao</span>
        </button>
      `;
      scroll.innerHTML =
        yaoBtnHtml +
        VIP_PETS.map((p) => {
          const checked = this.animalManager.saved.checkedInVips.has(p.id);
          return `
            <button class="nav-pill vip-pill ${checked ? 'checked' : ''}" data-nav-pet="${p.id}" type="button">
              <span>${icons[p.id] || '🐾'}</span>
              <span>${p.name}</span>
              ${checked ? '<span class="mini-check">✓</span>' : ''}
            </button>
          `;
        }).join('');

      scroll.querySelector('#find-yao-btn')?.addEventListener('click', () => {
        if (this.cb.onSelectYao) this.cb.onSelectYao();
      });

      scroll.querySelectorAll('[data-nav-pet]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onSelectVipPet(btn.getAttribute('data-nav-pet'));
        });
      });
    } else {
      scroll.innerHTML = ZOO_ZONES.map(
        (z) => `
          <button class="nav-pill zone-pill" data-nav-zone="${z.id}" type="button">
            <span>${z.icon}</span>
            <span>${z.name}</span>
          </button>
        `
      ).join('');

      scroll.querySelectorAll('[data-nav-zone]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onSelectZone(btn.getAttribute('data-nav-zone'));
        });
      });
    }
  }

  _initSnackBar() {
    const wrap = document.getElementById('snack-items');
    if (!wrap) return;

    wrap.innerHTML = SNACKS.map(
      (s) => `
        <button class="snack-btn" data-snack-id="${s.id}" title="${s.desc}" type="button">
          <span class="snack-emoji">${s.icon}</span>
          <span class="snack-name">${s.name}</span>
        </button>
      `
    ).join('');

    wrap.querySelectorAll('.snack-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-snack-id');
        // 如果当前已经聚焦了一只动物，直接投喂给它！否则切为手持零食状态，点任何动物即投喂
        const fedDirect = this.cb.onClickSnack(sid);
        if (!fedDirect) {
          this.selectedSnackId = this.selectedSnackId === sid ? null : sid;
          this._refreshSnackSelection();
          if (this.selectedSnackId) {
            const def = SNACKS.find((x) => x.id === sid);
            this.showToast(`已拿取 ${def.icon}${def.name}，点击任意小动物即可投喂！`);
          }
        }
      });
    });
  }

  _refreshSnackSelection() {
    document.querySelectorAll('.snack-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-snack-id') === this.selectedSnackId);
    });
  }

  clearSelectedSnack() {
    this.selectedSnackId = null;
    this._refreshSnackSelection();
  }

  updateStats() {
    const s = this.animalManager.getStats();
    const discEl = document.getElementById('discovered-count');
    const totEl = document.getElementById('total-species-count');
    const vipEl = document.getElementById('vip-count');
    const vipTotEl = document.getElementById('vip-total-count');
    if (discEl) discEl.textContent = String(s.discovered);
    if (totEl) totEl.textContent = String(s.totalSpecies);
    if (vipEl) vipEl.textContent = String(s.vipCount);
    if (vipTotEl) vipTotEl.textContent = String(s.vipTotal);
    this.renderNavItems();
  }

  updateCurrentZone(focusVec) {
    let best = ZOO_ZONES[0];
    let bestDist = Infinity;
    for (const z of ZOO_ZONES) {
      const d = Math.hypot(focusVec.x - z.center[0], focusVec.z - z.center[2]);
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    const badge = document.getElementById('current-zone-badge');
    const nameEl = document.getElementById('current-zone-name');
    if (badge && nameEl && nameEl.textContent !== best.name) {
      badge.firstElementChild.textContent = best.icon;
      nameEl.textContent = best.name;
    }
    return best;
  }

  showToast(text, variant = '') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast-pill ${variant ? `tone-${variant}` : ''}`.trim();
    el.textContent = text;
    container.appendChild(el);
    const stayMs = variant === 'lantern' ? 4000 : 2700;
    window.setTimeout(() => {
      el.classList.add('fade-out');
      window.setTimeout(() => el.remove(), 350);
    }, stayMs);
  }

  /**
   * 合成高颜值拍立得照片（带相框 + 园区/毛孩子水印 + 日期），弹窗预览并支持一键下载 PNG
   */
  showPolaroidCapture(sourceCanvas, subtitleLabel) {
    const out = document.createElement('canvas');
    const photoW = 1080;
    const photoH = 810;
    const padX = 54;
    const padTop = 54;
    const padBottom = 185;
    out.width = photoW + padX * 2;
    out.height = photoH + padTop + padBottom;

    const ctx = out.getContext('2d');
    // 奶油白拍立得相纸底色
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, out.width, out.height);

    // 淡杏色内框细边
    ctx.strokeStyle = '#efe2cc';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, out.width - 36, out.height - 36);

    // 居中裁剪 4:3 绘制当前 3D 画面
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    const targetRatio = photoW / photoH;
    const srcRatio = sw / sh;
    let sx = 0, sy = 0, cropW = sw, cropH = sh;
    if (srcRatio > targetRatio) {
      cropW = sh * targetRatio;
      sx = (sw - cropW) / 2;
    } else {
      cropH = sw / targetRatio;
      sy = (sh - cropH) / 2;
    }
    ctx.drawImage(sourceCanvas, sx, sy, cropW, cropH, padX, padTop, photoW, photoH);

    // 拍立得手写感底部文字与日期水印
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    ctx.fillStyle = '#5c4b3b';
    ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`🐾 ${SITE_TEXTS.polaroidWatermarkTitle}`, padX + 8, padTop + photoH + 78);

    ctx.fillStyle = '#9c8570';
    ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${subtitleLabel || SITE_TEXTS.polaroidWatermarkSub}`, padX + 8, padTop + photoH + 128);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#c49674';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(dateStr, out.width - padX - 8, padTop + photoH + 128);

    const dataUrl = out.toDataURL('image/png');
    const backdrop = document.getElementById('polaroid-preview-backdrop');
    if (!backdrop) return;

    let blobUrl = null;
    let developTimer = null;
    const fileName = `dream-zoo-polaroid-${dateStr.replace(/\./g, '')}.png`;

    backdrop.innerHTML = `
      <div class="polaroid-preview-sheet glass-panel">
        <div class="modal-header">
          <div>
            <h2 id="polaroid-status-title">🎞️ 拍立得正在显影中…</h2>
            <p class="modal-sub" id="polaroid-status-sub">轻轻晃一晃相纸，温暖色彩正在慢慢浮现 ✨</p>
          </div>
          <button class="card-close-btn" id="polaroid-close" type="button">✕</button>
        </div>
        <img src="${dataUrl}" alt="梦幻动物园拍立得留念" class="polaroid-preview-img polaroid-developing" />
        <p class="polaroid-save-tip">📱 手机 / 平板 / 微信端可长按上方拍立得直接保存到相册</p>
        <div class="polaroid-preview-actions">
          <a id="polaroid-download-link" href="${dataUrl}" download="${fileName}" class="enter-zoo-btn" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;">
            💾 保存这张 PNG 拍立得
          </a>
        </div>
      </div>
    `;
    backdrop.classList.remove('hidden');

    // 2.0 秒真实相纸显影完成后平滑切换顶部状态文案
    developTimer = window.setTimeout(() => {
      const titleEl = backdrop.querySelector('#polaroid-status-title');
      const subEl = backdrop.querySelector('#polaroid-status-sub');
      if (titleEl) titleEl.textContent = '📷 咔嚓！拍立得纪念已冲印';
      if (subEl) subEl.textContent = '已自动套上专属拍立得相框与今日日期水印';
    }, 2000);

    // 桌面端改用轻量 Blob URL 下载，并在关闭弹窗时释放内存
    if (out.toBlob) {
      out.toBlob((blob) => {
        if (!blob || backdrop.classList.contains('hidden')) return;
        blobUrl = URL.createObjectURL(blob);
        const dl = backdrop.querySelector('#polaroid-download-link');
        if (dl) dl.href = blobUrl;
      }, 'image/png');
    }

    const closeFn = () => {
      if (developTimer) {
        window.clearTimeout(developTimer);
        developTimer = null;
      }
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        blobUrl = null;
      }
      backdrop.classList.add('hidden');
      backdrop.innerHTML = '';
    };
    backdrop.querySelector('#polaroid-close')?.addEventListener('click', closeFn);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeFn();
    };
  }
}
