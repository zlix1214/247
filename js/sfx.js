// 聲音：用瀏覽器內建的合成器即時做出來，不需要音效檔。之後換成真的音效，只要改這個檔案。
const Sfx = {
  ctx: null,
  init() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } } },
  tone(freq, dur, type = 'square', vol = 0.06, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  beep() { this.tone(1760, 0.08); },
  tap() { this.tone(1200, 0.03, 'sine', 0.04); },
  cash() { this.tone(1320, 0.08, 'triangle', 0.08); this.tone(1980, 0.15, 'triangle', 0.08, 0.08); },
  drawer() { this.tone(300, 0.06, 'square', 0.05); this.tone(2400, 0.05, 'triangle', 0.05, 0.12); this.tone(2600, 0.05, 'triangle', 0.05, 0.2); },
  printer() { for (let i = 0; i < 6; i++) this.tone(900 + (i % 2) * 120, 0.04, 'square', 0.025, i * 0.05); },
  ding() { this.tone(1568, 0.5, 'sine', 0.1); this.tone(2093, 0.6, 'sine', 0.06, 0.05); },
  bad() { this.tone(180, 0.25, 'sawtooth', 0.05); },
  coin() { this.tone(2400, 0.05, 'triangle', 0.05); },
  pickup() { this.tone(660, 0.05, 'sine', 0.05); },
  trash() { this.tone(220, 0.1, 'triangle', 0.06); this.tone(160, 0.12, 'triangle', 0.05, 0.06); },
  swoosh() { this.tone(500, 0.08, 'sine', 0.03); this.tone(700, 0.08, 'sine', 0.03, 0.04); },
  combo(n) { for (let i = 0; i < 3; i++) this.tone(880 + n * 40 + i * 220, 0.08, 'triangle', 0.06, i * 0.06); },
  babble(pitch = 1) { // 小小兵式的嘰哩咕嚕
    const n = randInt(3, 6);
    for (let i = 0; i < n; i++) this.tone(rand(380, 720) * pitch, 0.06, 'square', 0.035, i * 0.07);
  },
};
