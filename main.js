// 超商店員模擬器：方塊原型（第 3 輪）
// 結構：BootScene（標題）→ ShiftScene（一班；正式模式 3 分鐘，練習模式不限時）→ 結算畫面（同一個 scene 內的覆蓋層）
// 第 3 輪核心：多工（機器同時跑）＋找東西／記東西（取貨末三碼）＋眼明手快（看到載具才掃）
{
const W = 960, H = 540;
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC","WenQuanYi Zen Hei",sans-serif';
const SHIFT_SECONDS = 180;      // 一班的長度（真實秒數）
const TARGET_SALES = 1500;      // 營業額目標
const MAX_QUEUE = 5;            // 排隊上限
const CODE_SHOW_SECONDS = 3;    // 取貨客報末三碼後，泡泡顯示幾秒

// 會自己跑的機器：微波爐、咖啡機。客人放進去後會走到等候區
const MACHINES = {
  micro:  { name: '微波爐', seconds: 10, y: 228, waitX: 180, key: 'D', takeKey: 'E', ask: '幫我微波～' },
  coffee: { name: '咖啡機', seconds: 8,  y: 112, waitX: 252, key: 'F', takeKey: 'R', ask: '咖啡好了叫我～' },
};

// ---------- 資料：商品與客人 ----------
const SNACKS = [
  { n: '礦泉水', p: 20 }, { n: '綠茶', p: 25 }, { n: '御飯糰', p: 35 }, { n: '茶葉蛋', p: 13 },
  { n: '洋芋片', p: 35 }, { n: '泡麵', p: 39 }, { n: '鮮奶', p: 45 }, { n: '口香糖', p: 25 },
];
const MEALS = [ { n: '雞腿便當', p: 89 }, { n: '義大利麵', p: 69 }, { n: '滷肉飯', p: 59 } ];
const COFFEES = [ { n: '熱拿鐵', p: 55 }, { n: '冰美式', p: 45 } ];

// mobile：用手機付的機率；carrier：會亮出載具條碼的機率；parcel：來取貨的客人
const TYPES = {
  student: { name: '學生', color: 0x4a90d9, weight: 3, patience: 40, items: [1, 2], meal: 0, coffee: 0.15, mobile: 0.6, carrier: 0.2,
    hi: '我要這些～', angry: '算了不買了' },
  office: { name: '上班族', color: 0x7b8794, weight: 3, patience: 45, items: [0, 1], meal: 0.5, coffee: 0.7, mobile: 0.9, carrier: 0.5,
    hi: '結帳，謝謝', angry: '我要遲到了啦！' },
  uncle: { name: '阿伯', color: 0xa0785a, weight: 2, patience: 60, items: [1, 2], meal: 0, coffee: 0.25, mobile: 0.1, carrier: 0,
    hi: '少年仔，結帳', angry: '現在的年輕人喔…' },
  courier: { name: '外送員', color: 0x2fb36d, weight: 2, patience: 28, items: [1, 1], meal: 0, coffee: 0, mobile: 1, carrier: 0.3,
    hi: '快點快點！', angry: '我的單要超時了！' },
  parcel: { name: '取貨客', color: 0x9b6fd1, weight: 2, patience: 40, parcel: true, mobile: 1, carrier: 0,
    hi: '取貨', angry: '找個包裹找這麼久…' },
  karen: { name: '奧客', color: 0xd9534f, weight: 1, patience: 30, items: [1, 2], meal: 0.5, coffee: 0.3, mobile: 0, carrier: 0.3,
    hi: '動作快一點好不好', angry: '我要客訴你！' },
};
const TYPE_KEYS = Object.keys(TYPES);

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function pickType() {
  const total = TYPE_KEYS.reduce((s, k) => s + TYPES[k].weight, 0);
  let r = Math.random() * total;
  for (const k of TYPE_KEYS) { r -= TYPES[k].weight; if (r <= 0) return k; }
  return TYPE_KEYS[0];
}

// ---------- 聲音：用瀏覽器內建的合成器做，不需要音效檔 ----------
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
  cash() { this.tone(1320, 0.08, 'triangle', 0.08); this.tone(1980, 0.15, 'triangle', 0.08, 0.08); },
  ding() { this.tone(1568, 0.5, 'sine', 0.1); this.tone(2093, 0.6, 'sine', 0.06, 0.05); },
  bad() { this.tone(180, 0.25, 'sawtooth', 0.05); },
  coin() { this.tone(2400, 0.05, 'triangle', 0.05); },
  combo(n) { for (let i = 0; i < 3; i++) this.tone(880 + n * 40 + i * 220, 0.08, 'triangle', 0.06, i * 0.06); },
  babble(pitch = 1) { // 小小兵式的嘰哩咕嚕
    const n = randInt(3, 6);
    for (let i = 0; i < n; i++) this.tone(rand(380, 720) * pitch, 0.06, 'square', 0.035, i * 0.07);
  },
};

// ---------- 小工具：按鈕（label 後面的 [X] 是鍵盤快捷鍵） ----------
function makeButton(scene, x, y, w, h, label, onClick, color = 0xf2c14e, size = 16) {
  const bg = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(2, 0x2b2b2b);
  const tx = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: `${size}px`, color: '#1d1d1d', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, tx]).setSize(w, h);
  btn.setInteractive({ useHandCursor: true });
  btn.enabled = true;
  btn.press = () => { if (!btn.enabled || !btn.visible) return false; scene.tweens.add({ targets: btn, scale: 0.94, duration: 60, yoyo: true }); onClick(); return true; };
  btn.on('pointerdown', btn.press);
  btn.setEnabled = on => { btn.enabled = on; btn.setAlpha(on ? 1 : 0.35); };
  return btn;
}

// ---------- 鍵盤：直接聽瀏覽器的按鍵事件 ----------
// 中文輸入法（注音等）開著時，按鍵按下會被輸入法攔截（key 變成 "Process"），
// 所以那種情況改在「放開按鍵」時才觸發，並提醒玩家切換成英文。
const KEY_FROM_CHAR = c => /^[a-z]$/i.test(c) ? 'Key' + c.toUpperCase() : /^[0-9]$/.test(c) ? 'Digit' + c : c === ' ' ? 'Space' : '';
function bindKeys(scene, onCode) {
  const imeDown = new Set();
  const isIme = e => e.isComposing || e.key === 'Process' || e.keyCode === 229;
  const down = e => {
    if (isIme(e)) { imeDown.add(e.code || '?'); scene.events.emit('ime'); return; }
    if (onCode(e.code || KEY_FROM_CHAR(e.key))) e.preventDefault();
  };
  const up = e => {
    const code = e.code || KEY_FROM_CHAR(e.key);
    if (imeDown.has(code) || imeDown.has('?')) { imeDown.delete(code); imeDown.delete('?'); if (onCode(code)) e.preventDefault(); }
  };
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  scene.events.once('shutdown', () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); });
}
function imeHint(scene) {
  let shown = false;
  scene.events.on('ime', () => {
    if (shown) return; shown = true;
    const t = scene.add.text(W / 2, 60, '偵測到中文輸入法：按一下 Shift 切成英文，按鍵會更靈敏', { fontFamily: FONT, fontSize: '16px', color: '#1d1d1d', backgroundColor: '#f2c14e', padding: { x: 12, y: 6 } }).setOrigin(0.5).setDepth(100);
    scene.time.delayedCall(6000, () => t.destroy());
  });
}

// ---------- 標題畫面 ----------
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 70, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 115, '方塊原型 · 第 3 輪', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '1. 點商品（或按空白鍵）嗶條碼，嗶完按「結帳」',
      '2. 客人手上拿著手機條碼＝要載具，結帳前記得掃',
      '3. 便當要微波、咖啡要煮：放進機器後客人去等候區，好了再拿給他',
      '4. 取貨客會報末三碼，只說一次！從包裹架找出來（可直接打數字）',
      '5. 連續完美服務會有連擊和小費',
      '每個按鈕上的 [ ] 是鍵盤快捷鍵，可以完全不用滑鼠',
    ];
    this.add.text(W / 2, 262, how.join('\n'), { fontFamily: FONT, fontSize: '18px', color: '#f3f1e8', lineSpacing: 10 }).setOrigin(0.5);
    const go = practice => { Sfx.init(); this.scene.start('shift', { practice }); };
    const b1 = makeButton(this, W / 2 - 140, 450, 240, 56, `開始上班（${SHIFT_SECONDS / 60} 分鐘）[Enter]`, () => go(false), 0xf2c14e, 17);
    const b2 = makeButton(this, W / 2 + 140, 450, 240, 56, '練習模式（不限時）[P]', () => go(true), 0xbfe3f2, 17);
    imeHint(this);
    bindKeys(this, code => { if (code === 'Enter') return b1.press(); if (code === 'KeyP') return b2.press(); return false; });
  }
}

// ---------- 一班 ----------
class ShiftScene extends Phaser.Scene {
  constructor() { super('shift'); }

  init(data) { this.practice = !!(data && data.practice); }

  create() {
    this.elapsed = 0; this.sales = 0; this.tips = 0; this.rating = 5; this.served = 0; this.angryCount = 0; this.lost = 0;
    this.combo = 0; this.bestCombo = 0;
    this.queue = []; this.itemBoxes = []; this.running = true; this.typed = '';
    this.nextSpawn = 1.5; this.uiTick = 0;
    this.machines = {};
    for (const k of Object.keys(MACHINES)) this.machines[k] = { busy: false, done: false, left: 0, food: '', owner: null };

    this.drawStore();
    this.drawHud();
    this.drawWorkspace();
    this.fillShelf();
    this.setupKeys();
    this.refreshUI();
  }

  // ===== 畫面 =====
  drawStore() {
    this.add.rectangle(W / 2, 170, W, 260, 0xe8e4d8);            // 店內牆面
    this.add.rectangle(W / 2, 290, W, 24, 0x8a5a3b);             // 櫃台檯面
    this.add.rectangle(W / 2, 420, W, 236, 0x3d4f46);            // 櫃台內側工作區
    this.add.rectangle(925, 190, 60, 180, 0x9fc5b0).setStrokeStyle(3, 0x5e7d6c); // 自動門
    this.add.text(925, 92, '門口', { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' }).setOrigin(0.5);
    // 等候區：地上的黃色框
    this.add.rectangle(216, 266, 140, 22, 0xf6e7a8).setStrokeStyle(2, 0xc9a93a);
    this.add.text(216, 266, '等候區', { fontFamily: FONT, fontSize: '13px', color: '#7a6420', fontStyle: 'bold' }).setOrigin(0.5);
    for (const [k, m] of Object.entries(MACHINES)) {
      const box = this.add.rectangle(75, m.y, 120, 84, k === 'micro' ? 0x555c66 : 0x7a4a2e).setStrokeStyle(3, 0x22262b).setInteractive({ useHandCursor: true });
      this.add.rectangle(70, m.y - 2, 92, 56, 0x1f2328);
      const text = this.add.text(70, m.y - 2, '空', { fontFamily: FONT, fontSize: '14px', color: '#9be29b', align: 'center' }).setOrigin(0.5);
      this.add.text(75, m.y - 52, `${m.name}（取出 [${m.takeKey}]）`, { fontFamily: FONT, fontSize: '13px', color: '#3d4f46' }).setOrigin(0.5);
      const bar = this.add.rectangle(15, m.y + 33, 0, 6, 0x9be29b).setOrigin(0, 0.5);
      box.on('pointerdown', () => this.takeFromMachine(k));
      Object.assign(this.machines[k], { box, text, bar });
    }
  }

  drawHud() {
    this.add.rectangle(W / 2, 20, W, 40, 0x1d2a24);
    const st = { fontFamily: FONT, fontSize: '17px', color: '#f3f1e8' };
    this.clockText = this.add.text(16, 10, '', st);
    this.salesText = this.add.text(W / 2 - 40, 10, '', st).setOrigin(0.5, 0);
    this.comboText = this.add.text(W - 200, 10, '', { ...st, color: '#f2c14e' }).setOrigin(1, 0);
    this.ratingText = this.add.text(W - 16, 10, '', st).setOrigin(1, 0);
    if (this.practice) this.btnEnd = makeButton(this, W - 70, 62, 120, 32, '下班結算 [Esc]', () => this.endShift(), 0xf2b8b8, 14);
  }

  drawWorkspace() {
    const lab = { fontFamily: FONT, fontSize: '13px', color: '#bcd3c4' };
    this.add.text(20, 308, '櫃台上的商品（點一下或按 [空白鍵]＝嗶條碼）', lab);
    this.btnCarrier = makeButton(this, 75, 470, 120, 42, '掃載具 [W]', () => this.scanCarrier(), 0xbfe3f2);
    this.btnPay = makeButton(this, 205, 470, 120, 42, '結帳 [A]', () => this.checkout());
    this.btnRepeat = makeButton(this, 140, 518, 250, 40, '「可以再說一次嗎？」[T]', () => this.repeatCode(), 0xd9d2b8, 15);
    this.btnMicro = makeButton(this, 340, 470, 120, 42, '微波 [D]', () => this.startMachine('micro'), 0xf0a868);
    this.btnCoffee = makeButton(this, 340, 518, 120, 40, '煮咖啡 [F]', () => this.startMachine('coffee'), 0xd9a77a);

    // 收銀機螢幕
    this.add.rectangle(560, 420, 190, 190, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(470, 330, '收銀機', lab);
    this.regText = this.add.text(475, 350, '', { fontFamily: FONT, fontSize: '17px', color: '#9be29b', lineSpacing: 6 });

    // 奧客爭議按鈕（平常隱藏）
    this.btnRefuse = makeButton(this, 560, 452, 175, 38, '他給的是 500 [J]', () => this.resolveDispute(false), 0xbfe3f2).setVisible(false);
    this.btnGiveIn = makeButton(this, 560, 498, 175, 38, '好啦補給你 [K]', () => this.resolveDispute(true), 0xf2b8b8).setVisible(false);

    // 包裹架
    this.add.text(680, 316, '包裹架（點包裹，或直接打末三碼）', lab);
    this.typedText = this.add.text(680, 334, '', { fontFamily: FONT, fontSize: '14px', color: '#f2c14e' });
    this.shelf = [];
    for (let i = 0; i < 12; i++) {
      const x = 722 + (i % 3) * 82, y = 372 + Math.floor(i / 3) * 44;
      const r = this.add.rectangle(0, 0, 76, 38, 0xc9a26b).setStrokeStyle(2, 0x5a4022);
      const t = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#2b1d0e', fontStyle: 'bold' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, t]).setSize(76, 38).setInteractive({ useHandCursor: true });
      const slot = { box, r, t, code: '' };
      box.on('pointerdown', () => this.handParcel(slot));
      this.shelf.push(slot);
    }
  }

  // 包裹架補滿：每格一個不重複的三位數
  fillShelf() {
    const used = new Set(this.shelf.map(s => s.code).filter(Boolean));
    for (const s of this.shelf) {
      if (s.code) continue;
      let code; do { code = String(randInt(100, 999)); } while (used.has(code));
      used.add(code); s.code = code; s.t.setText(code);
    }
    this.refreshUI();
  }

  setupKeys() {
    const map = {
      Space: () => this.scanNext(),
      KeyW: () => this.btnCarrier.press(), KeyA: () => this.btnPay.press(), KeyT: () => this.btnRepeat.press(),
      KeyD: () => this.btnMicro.press(), KeyF: () => this.btnCoffee.press(),
      KeyE: () => this.takeFromMachine('micro'), KeyR: () => this.takeFromMachine('coffee'),
      KeyJ: () => this.btnRefuse.press(), KeyK: () => this.btnGiveIn.press(),
      Backspace: () => { this.typed = ''; this.refreshUI(); },
      Escape: () => { if (this.btnEnd) this.btnEnd.press(); },
    };
    imeHint(this);
    bindKeys(this, code => {
      if (!this.running) { if (code === 'Enter' && this.btnAgain) { this.btnAgain.press(); return true; } return false; }
      const digit = /^(Digit|Numpad)(\d)$/.exec(code);
      if (digit) { this.typeDigit(digit[2]); return true; }
      const f = map[code]; if (f) { f(); return true; } return false;
    });
  }

  // ===== 客人 =====
  spawnCustomer() {
    if (this.queue.length >= MAX_QUEUE) return;
    let key = pickType(), t = TYPES[key];
    const items = [];
    let prep = null, parcel = null;
    if (t.parcel) {
      // 取貨客：從架上挑一個包裹（同一個包裹不會有兩個人來領；架上空了就改成一般客人）
      const taken = new Set(this.queue.map(q => q.parcel).filter(Boolean));
      const free = this.shelf.filter(s => s.code && !taken.has(s.code));
      if (free.length) parcel = pick(free).code;
      else { key = 'student'; t = TYPES[key]; }
    }
    if (!parcel) {
      const nSnacks = randInt(t.items[0], t.items[1]);
      for (let i = 0; i < nSnacks; i++) items.push({ ...pick(SNACKS) });
      // 每位客人最多需要一台機器：先看要不要便當，不要的話再看要不要咖啡
      if (Math.random() < t.meal) { prep = 'micro'; items.push({ ...pick(MEALS), prep }); }
      else if (Math.random() < t.coffee) { prep = 'coffee'; items.push({ ...pick(COFFEES), prep }); }
      if (!items.length) items.push({ ...pick(SNACKS) });
    }
    const total = items.reduce((s, it) => s + it.p, 0);
    const c = {
      key, t, items, total, prep, parcel, pay: Math.random() < t.mobile ? 'mobile' : 'cash',
      hasCarrier: Math.random() < t.carrier, carrierScanned: false,
      stage: 'queue', arrived: false, mistake: false,
      patience: t.patience, maxPatience: t.patience, waited: 0,
    };
    const body = this.add.rectangle(0, 0, 64, 96, t.color).setStrokeStyle(2, 0x222222);
    const head = this.add.circle(0, -66, 22, 0xf4d6b8).setStrokeStyle(2, 0x222222);
    const label = this.add.text(0, 0, t.name, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    const barBg = this.add.rectangle(0, -100, 60, 7, 0x333333);
    const bar = this.add.rectangle(-30, -100, 60, 7, 0x6fd36f).setOrigin(0, 0.5);
    const parts = [body, head, label, barBg, bar];
    if (c.hasCarrier) {
      // 手上拿著手機，螢幕上是載具條碼
      const phone = this.add.rectangle(-44, 4, 20, 34, 0x222222);
      const scr = this.add.rectangle(-44, 4, 14, 26, 0xffffff);
      const lines = [-5, -2, 1, 4].map(dx => this.add.rectangle(-44 + dx, 4, 1.5, 18, 0x111111));
      c.phone = this.add.container(0, 0, [phone, scr, ...lines]);
      parts.push(c.phone);
    }
    c.timerText = this.add.text(0, -116, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 4, y: 1 } }).setOrigin(0.5).setVisible(false);
    parts.push(c.timerText);
    c.view = this.add.container(1000, 232, parts);
    c.bar = bar;
    this.queue.push(c);
    this.layoutQueue();
  }

  queueX(i) { return i === 0 ? 340 : 410 + i * 95; }

  layoutQueue() {
    this.queue.forEach((c, i) => {
      const x = this.queueX(i);
      if (c.view.x === x) return;
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x, duration: 450, ease: 'Sine.easeOut', onComplete: () => {
        if (i === 0 && this.queue[0] === c && !c.arrived) this.presentCustomer(c);
      } });
    });
  }

  presentCustomer(c) {
    c.arrived = true;
    // 輪到他時，耐心至少回到 6 成：排隊等久只影響「會不會中途離開」，不會讓櫃台前直接爆掉
    c.patience = Math.max(c.patience, c.maxPatience * 0.6); this.paintBar(c);
    this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = [];
    this.typed = '';
    if (c.parcel) {
      c.stage = 'parcel';
      this.say(c, `取貨，末三碼 ${c.parcel}`, CODE_SHOW_SECONDS * 1000);
      this.refreshUI(); return;
    }
    c.stage = 'items';
    this.say(c, c.prep === 'micro' ? '結帳，便當幫我微波' : c.prep === 'coffee' ? '還要一杯咖啡' : c.t.hi);
    c.items.forEach((it, i) => {
      const x = 70 + i * 100, y = 360;
      const fill = it.prep === 'micro' ? 0xf7e1b5 : it.prep === 'coffee' ? 0xe8d2bf : 0xffffff;
      const r = this.add.rectangle(0, 0, 90, 58, fill).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 14, `$${it.p}`, { fontFamily: FONT, fontSize: '13px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(90, 58).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => this.scan(c, it, box, r));
      it.box = box; it.rect = r;
      this.itemBoxes.push(box);
    });
    this.refreshUI();
  }

  say(c, text, ms = 2200) {
    if (c.bubble) c.bubble.destroy();
    const tx = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', wordWrap: { width: 170 } }).setOrigin(0.5);
    const bw = Math.max(80, tx.width + 20), bh = tx.height + 14;
    const bg = this.add.rectangle(0, 0, bw, bh, 0xffffff).setStrokeStyle(2, 0x222222);
    c.bubble = this.add.container(0, -136 - bh / 2, [bg, tx]);
    c.view.add(c.bubble);
    Sfx.babble(c.key === 'uncle' ? 0.7 : c.key === 'student' ? 1.3 : 1);
    const mine = c.bubble;
    this.time.delayedCall(ms, () => { if (c.bubble === mine) { mine.destroy(); c.bubble = null; } });
  }

  float(text, x, y, color = '#ffffff') {
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '18px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  front() { const c = this.queue[0]; return c && c.arrived ? c : null; }

  // ===== 動作：一般結帳 =====
  scanNext() {
    const c = this.front(); if (!c || c.stage !== 'items') return;
    const it = c.items.find(x => !x.scanned);
    if (it) this.scan(c, it, it.box, it.rect);
  }

  scan(c, it, box, r) {
    if (this.front() !== c || c.stage !== 'items' || it.scanned) return;
    it.scanned = true; Sfx.beep();
    r.setFillStyle(0x9be29b);
    this.tweens.add({ targets: box, alpha: 0.45, duration: 150 });
    if (c.items.every(x => x.scanned)) c.stage = 'pay';
    this.refreshUI();
  }

  // 載具：只有手上拿著手機條碼的客人需要掃；沒拿卻去掃，客人會覺得莫名其妙
  scanCarrier() {
    const c = this.front(); if (!c || !['items', 'pay'].includes(c.stage) || c.carrierScanned) return;
    if (!c.hasCarrier) { this.say(c, '我沒有要載具啊'); c.patience -= 2; c.mistake = true; Sfx.bad(); return; }
    c.carrierScanned = true; Sfx.beep();
    if (c.phone) this.tweens.add({ targets: c.phone, alpha: 0, duration: 300 });
    this.refreshUI();
  }

  checkout() {
    const c = this.front(); if (!c || c.stage !== 'pay') return;
    if (c.pay === 'mobile') Sfx.beep(); else Sfx.coin();
    this.completePayment(c);
  }

  completePayment(c) {
    this.sales += c.total; Sfx.cash();
    this.float(`+$${c.total}`, 560, 360, '#9be29b');
    this.calmQueue(c);
    let forgot = false;
    if (c.hasCarrier && !c.carrierScanned) { forgot = true; c.mistake = true; this.changeRating(-0.2); }
    this.time.delayedCall(150, () => this.say(c, forgot ? '欸！我手機拿那麼久，載具呢？' : c.pay === 'mobile' ? '（手機嗶一下）' : '給你現金', forgot ? 2000 : 900));
    this.scoreCombo(c);

    if (c.key === 'karen' && c.pay === 'cash' && Math.random() < 0.6) {
      c.stage = 'dispute';
      this.time.delayedCall(forgot ? 1800 : 1000, () => { if (c.stage === 'dispute') this.say(c, '我明明給你一千！', 4000); });
      this.refreshUI(); return;
    }
    this.afterPay(c);
  }

  // 結帳順利 → 後面排隊的人鬆一口氣，耐心回一點（讓失誤後救得回來）
  calmQueue(c) { this.queue.forEach(q => { if (q !== c) { q.patience = Math.min(q.maxPatience, q.patience + 4); this.paintBar(q); } }); }

  // 連擊：每位完全沒失誤的客人 +1，失誤就歸零；3 連擊起有小費
  scoreCombo(c) {
    if (c.mistake) {
      if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
      this.combo = 0; return;
    }
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo >= 3) {
      const tip = 5 * Math.min(this.combo - 2, 6);
      this.tips += tip; this.sales += tip;
      this.float(`${this.combo} 連擊！小費 +$${tip}`, 560, 300, '#f2c14e');
      Sfx.combo(this.combo);
      this.tweens.add({ targets: this.comboText, scale: 1.3, duration: 120, yoyo: true });
    }
  }

  resolveDispute(giveIn) {
    const c = this.front(); if (!c || c.stage !== 'dispute') return;
    if (giveIn) { this.lost += 500; this.float('-$500', 560, 330, '#ff8a8a'); Sfx.bad(); this.say(c, '這還差不多'); }
    else { this.say(c, '哼，算你記性好'); }
    this.time.delayedCall(700, () => this.afterPay(c));
    c.stage = 'resolving'; this.refreshUI();
  }

  afterPay(c) {
    if (c.prep) {
      c.stage = 'prep';
      this.time.delayedCall(1000, () => { if (c.stage === 'prep') this.say(c, MACHINES[c.prep].ask); });
      this.refreshUI(); return;
    }
    this.served++;
    this.time.delayedCall(900, () => { if (c.view.active) this.say(c, '謝謝～', 1000); });
    this.leave(c);
  }

  // ===== 動作：取貨 =====
  repeatCode() {
    const c = this.front(); if (!c || c.stage !== 'parcel') return;
    c.patience -= 4; c.mistake = true; Sfx.bad();
    this.say(c, `（嘆氣）${c.parcel} 啦`, CODE_SHOW_SECONDS * 1000);
  }

  typeDigit(d) {
    const c = this.front(); if (!c || c.stage !== 'parcel') return;
    this.typed += d; Sfx.coin();
    if (this.typed.length >= 3) {
      const slot = this.shelf.find(s => s.code === this.typed);
      if (slot) this.handParcel(slot);
      else { this.float('架上沒有這個號碼', 810, 340, '#ff8a8a'); Sfx.bad(); }
      this.typed = '';
    }
    this.refreshUI();
  }

  handParcel(slot) {
    const c = this.front(); if (!c || c.stage !== 'parcel' || !slot.code) return;
    if (slot.code !== c.parcel) {
      c.patience -= 3; c.mistake = true; Sfx.bad();
      this.say(c, '不是這個啦！', 1500);
      this.tweens.add({ targets: slot.box, angle: 6, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    Sfx.beep();
    slot.code = ''; slot.t.setText('');
    this.time.delayedCall(4000, () => { if (this.running) this.fillShelf(); }); // 之後會補上新到的包裹
    this.calmQueue(c);
    this.scoreCombo(c);
    this.served++;
    this.say(c, '謝啦', 1000);
    this.leave(c);
  }

  // ===== 動作：機器 =====
  // 把東西放進機器：客人走到等候區，櫃台空出來接下一位
  startMachine(kind) {
    const c = this.front(); const m = this.machines[kind];
    if (!c || c.stage !== 'prep' || m.busy) return;
    if (c.prep !== kind) { this.say(c, kind === 'micro' ? '我是要咖啡啦' : '我是要微波啦'); c.patience -= 2; Sfx.bad(); return; }
    const it = c.items.find(x => x.prep === kind);
    Object.assign(m, { busy: true, done: false, left: MACHINES[kind].seconds, food: it ? it.n : '', owner: c });
    Sfx.beep();
    c.stage = 'waitPrep'; c.patience = c.maxPatience; c.bar.setFillStyle(0x6fd36f);
    c.timerText.setText(`${MACHINES[kind].seconds} 秒`).setBackgroundColor('#ffffff').setVisible(true);
    if (c.bubble) { c.bubble.destroy(); c.bubble = null; }
    this.queue.shift();
    this.clearCounter();
    this.tweens.killTweensOf(c.view);
    this.tweens.add({ targets: c.view, x: MACHINES[kind].waitX, scale: 0.8, duration: 400 });
    this.layoutQueue(); this.refreshUI();
  }

  takeFromMachine(kind) {
    const m = this.machines[kind];
    if (!m.busy) return;
    if (!m.done) { this.float('還沒好', 75, MACHINES[kind].y - 40, '#ffe08a'); return; }
    const c = m.owner;
    this.resetMachine(kind);
    if (c) { this.served++; c.timerText.setVisible(false); this.say(c, '謝謝～', 1200); this.walkOut(c); }
    this.refreshUI();
  }

  resetMachine(kind) { Object.assign(this.machines[kind], { busy: false, done: false, left: 0, food: '', owner: null }); }

  changeRating(d) {
    this.rating = Phaser.Math.Clamp(this.rating + d, 0, 5);
    this.float(`評價 ${d > 0 ? '+' : ''}${d.toFixed(1)}`, W - 80, 50, d < 0 ? '#ff8a8a' : '#9be29b');
  }

  angry(c) {
    this.angryCount++; this.changeRating(-0.5); Sfx.bad();
    if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
    this.combo = 0;
    if (c.timerText) c.timerText.setVisible(false);
    this.say(c, c.t.angry, 1500);
    this.cameras.main.shake(120, 0.004);
    const owned = Object.keys(this.machines).find(k => this.machines[k].owner === c);
    if (owned) { this.resetMachine(owned); this.walkOut(c); }
    else this.leave(c);
  }

  leave(c) {
    const wasFront = this.queue[0] === c;
    this.queue = this.queue.filter(x => x !== c);
    if (wasFront) this.clearCounter();
    this.walkOut(c);
    this.layoutQueue(); this.refreshUI();
  }

  walkOut(c) {
    c.stage = 'gone';
    this.tweens.killTweensOf(c.view);
    this.tweens.add({ targets: c.view, x: 1040, alpha: 0, delay: 700, duration: 700, onComplete: () => c.view.destroy() });
  }

  clearCounter() { this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; this.typed = ''; }

  // ===== 每一幀 =====
  update(_, deltaMs) {
    if (!this.running) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    // 來客節奏：正式模式分四段（清閒 → 正常 → 尖峰 → 收尾）；練習模式固定正常節奏
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      const p = this.elapsed / SHIFT_SECONDS;
      const range = this.practice ? [4, 7] : p < 0.2 ? [5, 8] : p < 0.55 ? [4, 7] : p < 0.8 ? [2.5, 4] : [6, 9];
      this.nextSpawn = rand(range[0], range[1]);
      this.spawnCustomer();
    }

    // 耐心
    for (const c of [...this.queue]) {
      if (c.stage === 'gone' || c.stage === 'resolving') continue;
      if (c === this.queue[0] && c.arrived) c.patience -= dt;
      else {
        // 排隊：前 10 秒不扣，之後依排在第幾位慢慢扣（越後面越慢）
        c.waited += dt;
        const pos = this.queue.indexOf(c);
        if (c.waited > 10) c.patience -= dt * 0.35 / Math.max(1, pos);
      }
      this.paintBar(c);
      if (c.patience <= 0) this.angry(c);
    }

    // 機器：倒數；好了之後，等候區的客人開始扣耐心
    for (const [k, m] of Object.entries(this.machines)) {
      if (!m.busy) continue;
      if (!m.done) {
        m.left -= dt;
        if (m.owner) m.owner.timerText.setText(`${Math.ceil(Math.max(0, m.left))} 秒`);
        if (m.left <= 0) {
          m.done = true; Sfx.ding();
          this.tweens.add({ targets: m.box, alpha: 0.5, duration: 200, yoyo: true, repeat: 3 });
          if (m.owner) m.owner.timerText.setText(`好了！[${MACHINES[k].takeKey}]`).setBackgroundColor('#f2c14e');
        }
      } else if (m.owner) {
        m.owner.patience -= dt * 1.5; this.paintBar(m.owner);
        if (m.owner.patience <= 0) this.angry(m.owner);
      }
    }

    this.uiTick -= dt;
    if (this.uiTick <= 0) { this.uiTick = 0.2; this.refreshUI(); }

    if (!this.practice && this.elapsed >= SHIFT_SECONDS) this.endShift();
  }

  paintBar(c) {
    const r = Math.max(0, c.patience / c.maxPatience);
    c.bar.width = 60 * r;
    c.bar.setFillStyle(r > 0.5 ? 0x6fd36f : r > 0.25 ? 0xf2c14e : 0xe05555);
  }

  refreshUI() {
    if (!this.clockText) return;
    if (this.practice) {
      const s = Math.floor(this.elapsed);
      this.clockText.setText(`練習模式  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    } else {
      const mins = Math.floor(this.elapsed / SHIFT_SECONDS * 180);
      const hh = 7 + Math.floor(mins / 60), mm = mins % 60;
      this.clockText.setText(`第 1 天  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    }
    const net = this.sales - this.lost;
    this.salesText.setText(`營業額 $${net} / 目標 $${TARGET_SALES}`);
    this.comboText.setText(this.combo >= 2 ? `${this.combo} 連擊` : '');
    this.ratingText.setText(`評價 ${this.rating.toFixed(1)} ★`);

    const c = this.front();
    const s = c ? c.stage : 'none';
    const lines = [];
    if (c && s === 'parcel') lines.push('取貨', '→ 從包裹架找', '   末三碼');
    else if (c) {
      const scanned = c.items.filter(i => i.scanned);
      lines.push(`品項 ${scanned.length}/${c.items.length}`);
      lines.push(`總計 $${scanned.reduce((a, i) => a + i.p, 0)}`);
      if (s === 'pay') lines.push(c.pay === 'mobile' ? '手機付款' : '現金付款', '→ 按「結帳」');
      else if (s === 'prep') lines.push('已付款', c.prep === 'micro' ? '→ 按「微波」' : '→ 按「煮咖啡」');
      else if (s === 'dispute') lines.push('客人有意見…');
      if (c.carrierScanned) lines.push('載具 ✓');
    } else lines.push('等待客人');
    this.regText.setText(lines.join('\n'));
    this.typedText.setText(s === 'parcel' ? `輸入末三碼：${(this.typed + '___').slice(0, 3).split('').join(' ')}（⌫ 清除）` : '');

    this.btnCarrier.setEnabled(!!(c && ['items', 'pay'].includes(s) && !c.carrierScanned));
    this.btnPay.setEnabled(s === 'pay');
    this.btnRepeat.setEnabled(s === 'parcel');
    this.btnMicro.setEnabled(s === 'prep' && !this.machines.micro.busy);
    this.btnCoffee.setEnabled(s === 'prep' && !this.machines.coffee.busy);
    this.btnRefuse.setVisible(s === 'dispute'); this.btnGiveIn.setVisible(s === 'dispute');
    this.regText.setVisible(s !== 'dispute');
    for (const slot of this.shelf) slot.box.setAlpha(!slot.code ? 0.3 : s === 'parcel' ? 1 : 0.7);

    for (const [k, m] of Object.entries(this.machines)) {
      if (!m.busy) { m.text.setText('空'); m.bar.width = 0; }
      else if (m.done) { m.text.setText(`${m.food}\n好了！點我`); m.bar.width = 120; }
      else {
        m.text.setText(`${m.food}\n${Math.ceil(m.left)} 秒`);
        m.bar.width = 120 * (1 - m.left / MACHINES[k].seconds);
      }
    }
  }

  endShift() {
    if (!this.running) return;
    this.running = false;
    this.tweens.killAll();
    const net = this.sales - this.lost;
    const pass = net >= TARGET_SALES;
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setInteractive().setDepth(60); // 擋住後面的按鈕
    this.add.rectangle(W / 2, H / 2, 520, 420, 0xf3f1e8).setStrokeStyle(4, 0x1d2a24).setDepth(61);
    const title = this.practice ? '練習結束' : pass ? '下班！達成目標' : '下班…沒達到目標';
    this.add.text(W / 2, 110, title, { fontFamily: FONT, fontSize: '30px', color: this.practice || pass ? '#2f7d4a' : '#b23b3b', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
    const s = Math.floor(this.elapsed);
    const stats = [
      `營業額  $${net}${this.practice ? `（練習 ${Math.floor(s / 60)} 分 ${s % 60} 秒）` : `（目標 $${TARGET_SALES}）`}`,
      `其中小費  $${this.tips}`,
      `被凹  $${this.lost}`,
      `服務客人  ${this.served} 位`,
      `生氣離開  ${this.angryCount} 位`,
      `最高連擊  ${this.bestCombo}`,
      `評價  ${this.rating.toFixed(1)} ★`,
    ];
    this.add.text(W / 2, 265, stats.join('\n'), { fontFamily: FONT, fontSize: '19px', color: '#1d1d1d', lineSpacing: 8, align: 'center' }).setOrigin(0.5).setDepth(62);
    this.btnAgain = makeButton(this, W / 2 - 110, 430, 190, 50, '再一班 [Enter]', () => this.scene.restart({ practice: this.practice })).setDepth(62);
    makeButton(this, W / 2 + 110, 430, 190, 50, '回標題', () => this.scene.start('boot'), 0xbfe3f2).setDepth(62);
  }
}

window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W, height: H,
  backgroundColor: '#1d2a24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, ShiftScene],
});
}
