/**
 * 纯 Web Audio API 治愈系音效与八音盒/尤克里里背景音乐引擎（零外部音频文件依赖）
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.24;
    this.bgmGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.78;
    this.sfxGain.connect(this.masterGain);

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.unlocked = true;
    this.startBgm();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.72, now + 0.12);
    }
    return this.muted;
  }

  // ========== 轻柔八音盒 + 尤克里里循环 BGM ==========
  startBgm() {
    if (this.bgmTimer) return;
    // 吉卜力治愈风 F Major / C Major 五声旋律（频率 Hz）
    const melody = [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 659.25, 0,      587.33, 0,
      440.0,  523.25, 659.25, 783.99, 880.0, 1046.5, 880.0,  783.99,
      659.25, 587.33, 523.25, 587.33, 523.25, 0,     0,      0,
    ];
    const chords = [
      [261.63, 329.63, 392.0], // C
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ];

    const stepMs = 460;
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = melody[this.bgmStep % melody.length];

      // 1. 八音盒清脆单音
      if (note > 0) {
        this._playMusicBoxNote(note, now, 0.34);
      }

      // 2. 每 4 拍扫一次轻柔尤克里里分解和弦
      if (this.bgmStep % 4 === 0) {
        const chordIdx = Math.floor((this.bgmStep % 16) / 4) % chords.length;
        chords[chordIdx].forEach((freq, i) => {
          this._playUkulelePluck(freq, now + i * 0.045, 0.14);
        });
      }
      this.bgmStep++;
    }, stepMs);
  }

  _playMusicBoxNote(freq, startTime, vol) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.18;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.85);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.bgmGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + 0.9);
    overtone.stop(startTime + 0.9);
  }

  _playUkulelePluck(freq, startTime, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, startTime);
    filter.frequency.exponentialRampToValueAtTime(420, startTime + 0.65);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.72);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc.start(startTime);
    osc.stop(startTime + 0.75);
  }

  // ========== 萌系动物与交互音效 ==========
  playAnimalSound(type) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;

    switch (type) {
      case 'cat_soft':
      case 'cat_cute':
        this._meow(now, type === 'cat_cute' ? 680 : 580, 0.36);
        break;
      case 'cat_purr':
        this._meow(now, 610, 0.28);
        this._purr(now + 0.14, 0.95);
        break;
      case 'dog_bark_loud':
        // 大胆标志性连环“汪！汪！汪！”
        this._bark(now, 210, 0.32);
        this._bark(now + 0.22, 230, 0.35);
        this._bark(now + 0.45, 215, 0.32);
        break;
      case 'puppy_yip':
        // 豆豆小奶狗欢快连叫
        this._bark(now, 470, 0.24);
        this._bark(now + 0.17, 520, 0.22);
        break;
      case 'puppy_shy':
        // 小胆软萌小奶音
        this._whimper(now, 420);
        break;
      case 'elephant':
        this._elephantTrumpet(now);
        break;
      case 'water_bubble':
        this._bubbles(now);
        break;
      case 'duck_quack':
        this._quack(now);
        this._quack(now + 0.18);
        break;
      case 'penguin_honk':
        this._honk(now, 370);
        break;
      case 'seal_clap':
        this._clap(now);
        this._clap(now + 0.14);
        this._clap(now + 0.28);
        break;
      case 'owl_hoot':
        this._owlHoot(now);
        break;
      case 'lion_purr':
        this._lionGrowl(now);
        break;
      case 'panda_bleat':
        this._meow(now, 460, 0.28);
        break;
      case 'bird_chirp':
      case 'cute_squeak':
        this._chirp(now, type === 'bird_chirp' ? 1450 : 980);
        break;
      default:
        this.playHeartDing();
        break;
    }
  }

  _meow(t, baseFreq, dur, short = false) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 0.85, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (short ? 1.15 : 1.32), t + dur * 0.38);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, t + dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq * 2.1, t);
    filter.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _purr(t, dur) {
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, t);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, t);
    lfoGain.gain.value = 0.12;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.12);
    gain.gain.linearRampToValueAtTime(0.18, t + dur - 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.03);
    lfo.stop(t + dur + 0.03);
  }

  _bark(t, freq, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 1.4, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t + 0.14);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.5, t);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.18);
  }

  _whimper(t, freq) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.28);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  _elephantTrumpet(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.22);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  _bubbles(t) {
    [0, 0.11, 0.22].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f = 320 + i * 95;
      osc.frequency.setValueAtTime(f, t + offset);
      osc.frequency.exponentialRampToValueAtTime(f * 2.1, t + offset + 0.09);

      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(0.22, t + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.1);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.11);
    });
  }

  _quack(t) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.linearRampToValueAtTime(260, t + 0.12);

    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 3;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  _honk(t, freq) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.15);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  _clap(t) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.26;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(t);
  }

  _owlHoot(t) {
    [0, 0.26].forEach((off, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 440 : 390, t + off);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 400 : 340, t + off + 0.2);
      gain.gain.setValueAtTime(0.001, t + off);
      gain.gain.linearRampToValueAtTime(0.2, t + off + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.24);
    });
  }

  _lionGrowl(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.42);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.48);
  }

  _chirp(t, f) {
    [0, 0.1].forEach((off) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + off);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + off + 0.06);
      gain.gain.setValueAtTime(0.001, t + off);
      gain.gain.linearRampToValueAtTime(0.18, t + off + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.08);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.09);
    });
  }

  // 爱心叮咚声（抚摸 / 投喂）
  playHeartDing(golden = false) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    const notes = golden ? [587.33, 739.99, 880.0, 1174.66] : [659.25, 880.0, 1046.5];
    notes.forEach((n, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.38);
    });
  }

  // 拍立得快门声
  playCameraShutter() {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    this._clap(now);
    this._clap(now + 0.07);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1280, now + 0.09);
    gain.gain.setValueAtTime(0.001, now + 0.09);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now + 0.09);
    osc.stop(now + 0.24);
  }

  // 集齐 5/5 VIP 浪漫烟花和弦
  playCelebrationFanfare() {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}
