// 超商店員模擬器：方塊原型（第 4 輪）
// 結構：BootScene（標題）→ ShiftScene（一班；正式模式 3 分鐘，練習模式不限時）→ 結算畫面（同一個 scene 內的覆蓋層）
// 第 4 輪：第一人稱「轉頭」。世界是三個並排的視角：後櫃（菸櫃＋微波＋咖啡）｜櫃台｜貨區，鏡頭左右滑動切換。
// 轉過去的時候看不到櫃台，客人照樣在等，這就是壓力來源。
{
const W = 960, H = 540;
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC","WenQuanYi Zen Hei",sans-serif';
const SHIFT_SECONDS = 180;      // 一班的長度（真實秒數）
const TARGET_SALES = 1500;      // 營業額目標
const MAX_QUEUE = 5;            // 排隊上限
const SAY_SECONDS = 3;          // 客人報號碼（菸、取貨末三碼）只講幾秒
const VIEWS = ['後櫃', '櫃台', '貨區'];
const BACK = 0, COUNTER = 1, PARCEL = 2;
const OX = [0, 960, 1920];      // 每個視角在世界裡的左邊界
const CIG_PRICE = 125;

// 後櫃的機器：東西先放進「待處理」，機器空了才放得進去
const MACHINES = {
  micro:  { name: '微波爐', seconds: 10, x: 820, key: 'D', takeKey: 'E', color: 0x555c66 },
  coffee: { name: '咖啡機', seconds: 8,  x: 640, key: 'F', takeKey: 'R', color: 0x7a4a2e },
};

// ---------- 資料：商品與客人 ----------
const SNACKS = [
  { n: '礦泉水', p: 20 }, { n: '綠茶', p: 25 }, { n: '御飯糰', p: 35 }, { n: '茶葉蛋', p: 13 },
  { n: '洋芋片', p: 35 }, { n: '泡麵', p: 39 }, { n: '鮮奶', p: 45 }, { n: '口香糖', p: 25 },
];
const MEALS = [ { n: '雞腿便當', p: 89 }, { n: '義大利麵', p: 69 }, { n: '滷肉飯', p: 59 } ];
const COFFEES = [ { n: '熱拿鐵', p: 55 }, { n: '冰美式', p: 45 } ];

// mobile：用手機付的機率；carrier：會亮出載具條碼的機率；parcel：取貨客；cig：買菸客
const TYPES = {
  student: { name: '學生', color: 0x4a90d9, weight: 3, patience: 40, items: [1, 2], meal: 0, coffee: 0.15, mobile: 0.6, carrier: 0.2,
    hi: '我要這些～', angry: '算了不買了' },
  office: { name: '上班族', color: 0x7b8794, weight: 3, patience: 45, items: [0, 1], meal: 0.5, coffee: 0.7, mobile: 0.9, carrier: 0.5,
    hi: '結帳，謝謝', angry: '我要遲到了啦！' },
  uncle: { name: '阿伯', color: 0xa0785a, weight: 2, patience: 60, items: [1, 2], meal: 0, coffee: 0.25, mobile: 0.1, carrier: 0,
    hi: '少年仔，結帳', angry: '現在的年輕人喔…' },
  courier: { name: '外送員', color: 0x2fb36d, weight: 2, patience: 28, items: [1, 1], meal: 0, coffee: 0, mobile: 1, carrier: 0.3,
    hi: '快點快點！', angry: '我的單要超時了！' },
  smoker: { name: '買菸', color: 0x5c6b7a, weight: 2, patience: 40, items: [0, 1], meal: 0, coffee: 0.2, mobile: 0.5, carrier: 0.1, cig: true,
    hi: '', angry: '拿個菸拿這麼久' },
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
  swoosh() { this.tone(500, 0.08, 'sine', 0.03); this.tone(700, 0.08, 'sine', 0.03, 0.04); },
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
  btn.enabled = true; btn.bg = bg;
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
    const t = scene.add.text(W / 2, 90, '偵測到中文輸入法：按一下 Shift 切成英文，按鍵會更靈敏', { fontFamily: FONT, fontSize: '16px', color: '#1d1d1d', backgroundColor: '#f2c14e', padding: { x: 12, y: 6 } }).setOrigin(0.5).setDepth(100).setScrollFactor(0);
    scene.time.delayedCall(6000, () => t.destroy());
  });
}

// ---------- 標題畫面 ----------
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 62, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 105, '方塊原型 · 第 4 輪（轉頭版）', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '按 ← → 轉頭：後櫃（菸櫃、微波、咖啡）｜櫃台｜貨區（↓ 直接回櫃台）',
      '櫃台：嗶條碼 [空白鍵] → 結帳 [A]；客人拿手機條碼＝要載具 [W]',
      '便當、咖啡：結帳後自動放到後櫃「待處理」，轉過去放進機器，做好拿著轉回櫃台就會交給客人',
      '買菸：客人報號碼（只講一次！），轉到後櫃拿那一格',
      '取貨：在櫃台打末三碼查位置，轉到貨區拿那一格，拿回櫃台交給他',
      '轉頭的時候看不到櫃台，客人一樣在等喔',
    ];
    this.add.text(W / 2, 255, how.join('\n'), { fontFamily: FONT, fontSize: '17px', color: '#f3f1e8', lineSpacing: 11, align: 'center' }).setOrigin(0.5);
    const go = practice => { Sfx.init(); this.scene.start('shift', { practice }); };
    const b1 = makeButton(this, W / 2 - 140, 455, 240, 56, `開始上班（${SHIFT_SECONDS / 60} 分鐘）[Enter]`, () => go(false), 0xf2c14e, 17);
    const b2 = makeButton(this, W / 2 + 140, 455, 240, 56, '練習模式（不限時）[P]', () => go(true), 0xbfe3f2, 17);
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
    this.queue = []; this.waiting = []; this.itemBoxes = []; this.running = true;
    this.typed = ''; this.view = COUNTER;
    this.tray = [];   // 待處理：還沒放進機器的便當／咖啡
    this.hand = [];   // 手上拿著、還沒交給客人的東西
    this.nextSpawn = 1.5; this.uiTick = 0;
    this.machines = {};
    for (const k of Object.keys(MACHINES)) this.machines[k] = { busy: false, done: false, left: 0, order: null };

    this.cameras.main.scrollX = OX[COUNTER];
    this.drawBack();
    this.drawCounter();
    this.drawParcelRoom();
    this.drawHud();
    this.fillShelf();
    this.setupKeys();
    this.refreshUI();
  }

  // 固定在螢幕上、不跟著鏡頭轉的東西（上方狀態列、按鈕等）
  fixed(obj) { obj.setScrollFactor(0); return obj; }

  // ===== 畫面：後櫃 =====
  drawBack() {
    const ox = OX[BACK];
    const lab = { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, 180, W, 280, 0xd9d4c4);
    this.add.rectangle(ox + W / 2, 330, W, 24, 0x8a5a3b);
    this.add.rectangle(ox + W / 2, 440, W, 200, 0x3d4f46);
    // 菸櫃：號碼＝排數×10＋格數（11～38），跟真的超商一樣客人會報號碼
    this.add.text(ox + 40, 352 + 160, '菸櫃：點那一格，或直接打兩位數號碼', { ...lab, color: '#bcd3c4' });
    this.cigTyped = this.add.text(ox + 300, 512, '', { ...lab, color: '#b0761a', fontStyle: 'bold' });
    const packColors = [0xc94c4c, 0x3c6fb0, 0xe0c341, 0x3f9b62, 0x8d5cb8, 0xe08a3c, 0x666666, 0xf2f2f2];
    this.cigs = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 8; col++) {
      const num = (r + 1) * 10 + col + 1;
      const x = ox + 70 + col * 56, y = 112 + r * 74;
      const pack = this.add.rectangle(0, 0, 44, 58, pick(packColors)).setStrokeStyle(2, 0x222222);
      const tag = this.add.rectangle(0, 22, 44, 16, 0xffffff);
      const t = this.add.text(0, 22, String(num), { fontFamily: FONT, fontSize: '13px', color: '#111', fontStyle: 'bold' }).setOrigin(0.5);
      const box = this.add.container(x, y, [pack, tag, t]).setSize(48, 62).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => this.grabCig(num));
      this.cigs.push({ num, box });
    }
    // 待處理（便當、咖啡在這裡排隊等機器）
    this.add.text(ox + 40, 352, '待處理（結帳後的便當／咖啡）', { ...lab, color: '#bcd3c4' });
    this.trayText = this.add.text(ox + 40, 376, '', { fontFamily: FONT, fontSize: '16px', color: '#f3f1e8', lineSpacing: 6 });
    // 機器
    for (const [k, m] of Object.entries(MACHINES)) {
      const x = ox + m.x;
      this.add.text(x, 92, `${m.name}（取出 [${m.takeKey}]）`, lab).setOrigin(0.5);
      const box = this.add.rectangle(x, 180, 150, 120, m.color).setStrokeStyle(3, 0x22262b).setInteractive({ useHandCursor: true });
      this.add.rectangle(x - 6, 176, 118, 84, 0x1f2328);
      const text = this.add.text(x - 6, 176, '空', { fontFamily: FONT, fontSize: '15px', color: '#9be29b', align: 'center' }).setOrigin(0.5);
      const bar = this.add.rectangle(x - 75, 234, 0, 7, 0x9be29b).setOrigin(0, 0.5);
      box.on('pointerdown', () => this.takeFromMachine(k));
      Object.assign(this.machines[k], { box, text, bar });
    }
    this.btnMicro = makeButton(this, ox + MACHINES.micro.x, 290, 150, 40, '放進微波 [D]', () => this.loadMachine('micro'), 0xf0a868);
    this.btnCoffee = makeButton(this, ox + MACHINES.coffee.x, 290, 150, 40, '煮咖啡 [F]', () => this.loadMachine('coffee'), 0xd9a77a);
  }

  // ===== 畫面：櫃台 =====
  drawCounter() {
    const ox = OX[COUNTER];
    this.add.rectangle(ox + W / 2, 170, W, 260, 0xe8e4d8);
    this.add.rectangle(ox + W / 2, 290, W, 24, 0x8a5a3b);
    this.add.rectangle(ox + W / 2, 420, W, 236, 0x3d4f46);
    this.add.rectangle(ox + 925, 190, 60, 180, 0x9fc5b0).setStrokeStyle(3, 0x5e7d6c);
    this.add.text(ox + 925, 92, '門口', { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' }).setOrigin(0.5);
    this.add.rectangle(ox + 150, 266, 220, 22, 0xf6e7a8).setStrokeStyle(2, 0xc9a93a);
    this.add.text(ox + 150, 266, '等候區', { fontFamily: FONT, fontSize: '13px', color: '#7a6420', fontStyle: 'bold' }).setOrigin(0.5);

    const lab = { fontFamily: FONT, fontSize: '13px', color: '#bcd3c4' };
    this.add.text(ox + 20, 308, '櫃台上的商品（點一下或按 [空白鍵]＝嗶條碼）', lab);
    this.btnCarrier = makeButton(this, ox + 75, 470, 120, 42, '掃載具 [W]', () => this.scanCarrier(), 0xbfe3f2);
    this.btnPay = makeButton(this, ox + 205, 470, 120, 42, '結帳 [A]', () => this.checkout());
    this.btnRepeat = makeButton(this, ox + 140, 518, 250, 40, '「可以再說一次嗎？」[T]', () => this.repeatAsk(), 0xd9d2b8, 15);

    // 收銀機
    this.add.rectangle(ox + 480, 420, 190, 190, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(ox + 390, 330, '收銀機', lab);
    this.regText = this.add.text(ox + 395, 350, '', { fontFamily: FONT, fontSize: '16px', color: '#9be29b', lineSpacing: 6, wordWrap: { width: 175 } });
    this.btnRefuse = makeButton(this, ox + 480, 452, 175, 38, '他給的是 500 [J]', () => this.resolveDispute(false), 0xbfe3f2).setVisible(false);
    this.btnGiveIn = makeButton(this, ox + 480, 498, 175, 38, '好啦補給你 [K]', () => this.resolveDispute(true), 0xf2b8b8).setVisible(false);

    // 取貨系統：打末三碼，查出包裹在貨區哪一格
    this.add.rectangle(ox + 750, 420, 300, 190, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(ox + 610, 330, '取貨系統（直接打末三碼，⌫ 清除）', lab);
    this.lookupText = this.add.text(ox + 615, 356, '', { fontFamily: FONT, fontSize: '18px', color: '#9be29b', lineSpacing: 8 });
  }

  // ===== 畫面：貨區 =====
  drawParcelRoom() {
    const ox = OX[PARCEL];
    const lab = { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, H / 2, W, H, 0xcfc6b0);
    this.add.text(ox + 180, 480, '貨區：點那一格，或打 排＋格（例如 B 再按 3）', { ...lab, fontSize: '17px' });
    this.shelfTyped = this.add.text(ox + 600, 480, '', { ...lab, color: '#b0761a', fontStyle: 'bold' });
    this.shelf = [];
    const rows = 'ABC';
    for (let r = 0; r < 3; r++) {
      this.add.text(ox + 120, 150 + r * 120, rows[r], { fontFamily: FONT, fontSize: '30px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.rectangle(ox + 520, 196 + r * 120, 720, 10, 0x6b4a2a);
    }
    for (let col = 0; col < 4; col++) this.add.text(ox + 250 + col * 170, 88, String(col + 1), { fontFamily: FONT, fontSize: '24px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
    for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) {
      const x = ox + 250 + col * 170, y = 150 + r * 120;
      const rr = this.add.rectangle(0, 0, 140, 84, 0xc9a26b).setStrokeStyle(2, 0x5a4022);
      const t = this.add.text(0, 18, '', { fontFamily: FONT, fontSize: '16px', color: '#2b1d0e' }).setOrigin(0.5);
      const box = this.add.container(x, y, [rr, t]).setSize(140, 84).setInteractive({ useHandCursor: true });
      const slot = { box, rr, t, code: '', loc: rows[r] + (col + 1) };
      box.on('pointerdown', () => this.grabParcel(slot));
      this.shelf.push(slot);
    }
  }

  drawHud() {
    this.fixed(this.add.rectangle(W / 2, 20, W, 40, 0x1d2a24)).setDepth(40);
    const st = { fontFamily: FONT, fontSize: '17px', color: '#f3f1e8' };
    this.clockText = this.fixed(this.add.text(16, 10, '', st)).setDepth(41);
    this.salesText = this.fixed(this.add.text(W / 2 - 40, 10, '', st).setOrigin(0.5, 0)).setDepth(41);
    this.comboText = this.fixed(this.add.text(W - 200, 10, '', { ...st, color: '#f2c14e' }).setOrigin(1, 0)).setDepth(41);
    this.ratingText = this.fixed(this.add.text(W - 16, 10, '', st).setOrigin(1, 0)).setDepth(41);
    // 視角分頁
    this.tabs = VIEWS.map((name, i) => this.fixed(makeButton(this, 50 + i * 82, 60, 76, 30, name, () => this.setView(i), 0xe8e4d8, 15)).setDepth(41));
    this.fixed(this.add.text(258, 50, '← → 轉頭', { fontFamily: FONT, fontSize: '14px', color: '#555' })).setDepth(41);
    this.handText = this.fixed(this.add.text(340, 50, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', backgroundColor: '#f6e7a8', padding: { x: 6, y: 3 } })).setDepth(41);
    this.counterInfo = this.fixed(this.add.text(W - 160, 50, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#3d4f46', padding: { x: 6, y: 3 } }).setOrigin(1, 0)).setDepth(41);
    if (this.practice) this.btnEnd = this.fixed(makeButton(this, W - 70, 62, 120, 32, '下班結算 [Esc]', () => this.endShift(), 0xf2b8b8, 14)).setDepth(41);
  }

  // 包裹架補滿：每格一個不重複的三位數
  fillShelf() {
    const used = new Set(this.shelf.map(s => s.code).filter(Boolean));
    for (const s of this.shelf) {
      if (s.code) continue;
      let code; do { code = String(randInt(100, 999)); } while (used.has(code));
      used.add(code); s.code = code; s.t.setText(`…${code}`); s.rr.setAlpha(1);
    }
    this.refreshUI();
  }

  setupKeys() {
    const common = {
      ArrowLeft: () => this.setView(Math.max(0, this.view - 1)),
      ArrowRight: () => this.setView(Math.min(2, this.view + 1)),
      ArrowDown: () => this.setView(COUNTER),
      Backspace: () => { this.typed = ''; this.refreshUI(); },
      Escape: () => { if (this.btnEnd) this.btnEnd.press(); },
    };
    const perView = [
      { KeyD: () => this.btnMicro.press(), KeyF: () => this.btnCoffee.press(),
        KeyE: () => this.takeFromMachine('micro'), KeyR: () => this.takeFromMachine('coffee') },
      { Space: () => this.scanNext(), KeyW: () => this.btnCarrier.press(), KeyA: () => this.btnPay.press(),
        KeyT: () => this.btnRepeat.press(), KeyJ: () => this.btnRefuse.press(), KeyK: () => this.btnGiveIn.press() },
      { KeyA: () => this.typeRow('A'), KeyB: () => this.typeRow('B'), KeyC: () => this.typeRow('C') },
    ];
    imeHint(this);
    bindKeys(this, code => {
      if (!this.running) { if (code === 'Enter' && this.btnAgain) { this.btnAgain.press(); return true; } return false; }
      const digit = /^(Digit|Numpad)(\d)$/.exec(code);
      if (digit) { this.typeDigit(digit[2]); return true; }
      const f = perView[this.view][code] || common[code];
      if (f) { f(); return true; } return false;
    });
  }

  // ===== 轉頭 =====
  setView(v) {
    if (v === this.view) return;
    this.view = v; this.typed = '';
    Sfx.swoosh();
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollX: OX[v], duration: 220, ease: 'Sine.easeInOut', onComplete: () => { if (this.view === COUNTER) this.deliverHand(); } });
    this.refreshUI();
  }

  // 拿著東西回到櫃台：自動交給對的人
  deliverHand() {
    if (!this.hand.length) return;
    const keep = [];
    for (const h of this.hand) {
      if (h.kind === 'food') {
        const c = h.owner;
        if (!this.waiting.includes(c)) continue; // 人已經走了
        this.waiting = this.waiting.filter(x => x !== c);
        this.served++; c.timerText.setVisible(false);
        this.say(c, '謝謝～', 1200); this.walkOut(c);
        continue;
      }
      const c = this.front();
      if (h.kind === 'cig') {
        if (!c || !c.cig || c.cigGot) { if (c) this.say(c, '我沒有要菸啊'); Sfx.bad(); continue; }
        if (h.num !== c.cig) {
          c.patience -= 3; c.mistake = true; Sfx.bad();
          this.say(c, `不是這個啦，我要 ${c.cig} 號`, 1600); // 拿錯會再講一次號碼，但很不爽
          continue;
        }
        c.cigGot = true; Sfx.beep();
        c.items.push({ n: `${h.num} 號香菸`, p: CIG_PRICE });
        this.renderItems(c);
        if (c.stage === 'pay') c.stage = 'items';
      } else if (h.kind === 'parcel') {
        if (!c || c.stage !== 'parcel') { keep.push(h); continue; }
        if (h.code !== c.parcel) {
          c.patience -= 3; c.mistake = true; Sfx.bad();
          this.say(c, '這不是我的包裹！', 1500);
          this.returnParcel(h); continue;
        }
        Sfx.beep();
        this.calmQueue(c); this.scoreCombo(c); this.served++;
        this.say(c, '謝啦', 1000);
        this.leave(c);
      }
    }
    this.hand = keep;
    this.refreshUI();
  }

  // ===== 客人 =====
  spawnCustomer() {
    if (this.queue.length >= MAX_QUEUE) return;
    let key = pickType(), t = TYPES[key];
    const items = [];
    let prep = null, parcel = null, cig = null;
    if (t.parcel) {
      const taken = new Set([...this.queue.map(q => q.parcel), ...this.hand.map(h => h.code)].filter(Boolean));
      const free = this.shelf.filter(s => s.code && !taken.has(s.code));
      if (free.length) parcel = pick(free).code;
      else { key = 'student'; t = TYPES[key]; }
    }
    if (!parcel) {
      const nSnacks = randInt(t.items[0], t.items[1]);
      for (let i = 0; i < nSnacks; i++) items.push({ ...pick(SNACKS) });
      if (t.cig) cig = pick(this.cigs).num;
      if (Math.random() < t.meal) { prep = 'micro'; items.push({ ...pick(MEALS), prep }); }
      else if (Math.random() < t.coffee) { prep = 'coffee'; items.push({ ...pick(COFFEES), prep }); }
      if (!items.length && !cig) items.push({ ...pick(SNACKS) });
    }
    const c = {
      key, t, items, prep, parcel, cig, cigGot: false, pay: Math.random() < t.mobile ? 'mobile' : 'cash',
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
      const phone = this.add.rectangle(-44, 4, 20, 34, 0x222222);
      const scr = this.add.rectangle(-44, 4, 14, 26, 0xffffff);
      const lines = [-5, -2, 1, 4].map(dx => this.add.rectangle(-44 + dx, 4, 1.5, 18, 0x111111));
      c.phone = this.add.container(0, 0, [phone, scr, ...lines]);
      parts.push(c.phone);
    }
    c.timerText = this.add.text(0, -116, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 4, y: 1 } }).setOrigin(0.5).setVisible(false);
    parts.push(c.timerText);
    c.view = this.add.container(OX[COUNTER] + 1000, 232, parts);
    c.bar = bar;
    this.queue.push(c);
    this.layoutQueue();
  }

  queueX(i) { return OX[COUNTER] + (i === 0 ? 360 : 440 + i * 90); }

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

  layoutWaiting() {
    this.waiting.forEach((c, i) => {
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x: OX[COUNTER] + 70 + i * 58, scale: 0.72, duration: 400 });
    });
  }

  presentCustomer(c) {
    c.arrived = true;
    c.patience = Math.max(c.patience, c.maxPatience * 0.6); this.paintBar(c);
    this.typed = '';
    if (c.parcel) {
      c.stage = 'parcel'; c.loc = null;
      this.clearCounter();
      this.say(c, `取貨，末三碼 ${c.parcel}`, SAY_SECONDS * 1000);
      this.refreshUI(); return;
    }
    c.stage = 'items';
    this.renderItems(c);
    if (c.cig) this.say(c, `${c.cig} 號一包`, SAY_SECONDS * 1000);
    else this.say(c, c.prep === 'micro' ? '結帳，便當幫我微波' : c.prep === 'coffee' ? '還要一杯咖啡' : c.t.hi);
    this.updateStage(c);
    this.refreshUI();
  }

  renderItems(c) {
    this.clearCounter();
    c.items.forEach((it, i) => {
      const x = OX[COUNTER] + 70 + i * 100, y = 360;
      const fill = it.prep === 'micro' ? 0xf7e1b5 : it.prep === 'coffee' ? 0xe8d2bf : 0xffffff;
      const r = this.add.rectangle(0, 0, 90, 58, it.scanned ? 0x9be29b : fill).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 14, `$${it.p}`, { fontFamily: FONT, fontSize: '13px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(90, 58).setInteractive({ useHandCursor: true }).setAlpha(it.scanned ? 0.45 : 1);
      box.on('pointerdown', () => this.scan(c, it, box, r));
      it.box = box; it.rect = r;
      this.itemBoxes.push(box);
    });
  }

  // 商品全部嗶完、菸也拿來了，才能結帳
  updateStage(c) {
    if (c.stage === 'items' && c.items.every(x => x.scanned) && (!c.cig || c.cigGot)) c.stage = 'pay';
  }

  say(c, text, ms = 2200) {
    if (c.bubble) c.bubble.destroy();
    const tx = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', wordWrap: { width: 170 } }).setOrigin(0.5);
    const bw = Math.max(80, tx.width + 20), bh = tx.height + 14;
    const bg = this.add.rectangle(0, 0, bw, bh, 0xffffff).setStrokeStyle(2, 0x222222);
    c.bubble = this.add.container(0, -136 - bh / 2, [bg, tx]);
    c.view.add(c.bubble);
    if (this.view === COUNTER) Sfx.babble(c.key === 'uncle' ? 0.7 : c.key === 'student' ? 1.3 : 1);
    const mine = c.bubble;
    this.time.delayedCall(ms, () => { if (c.bubble === mine) { mine.destroy(); c.bubble = null; } });
  }

  // 飄字（螢幕座標，不跟鏡頭動）
  float(text, x, y, color = '#ffffff') {
    const t = this.fixed(this.add.text(x, y, text, { fontFamily: FONT, fontSize: '18px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(50));
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  front() { const c = this.queue[0]; return c && c.arrived ? c : null; }

  // ===== 櫃台動作 =====
  scanNext() {
    const c = this.front(); if (!c || c.stage !== 'items') return;
    const it = c.items.find(x => !x.scanned);
    if (it) this.scan(c, it, it.box, it.rect);
  }

  scan(c, it, box, r) {
    if (this.view !== COUNTER || this.front() !== c || c.stage !== 'items' || it.scanned) return;
    it.scanned = true; Sfx.beep();
    r.setFillStyle(0x9be29b);
    this.tweens.add({ targets: box, alpha: 0.45, duration: 150 });
    this.updateStage(c);
    this.refreshUI();
  }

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
    const total = c.items.reduce((s, it) => s + it.p, 0);
    this.sales += total; Sfx.cash();
    this.float(`+$${total}`, 480, 330, '#9be29b');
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

  calmQueue(c) { this.queue.forEach(q => { if (q !== c) { q.patience = Math.min(q.maxPatience, q.patience + 4); this.paintBar(q); } }); }

  scoreCombo(c) {
    if (c.mistake) {
      if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
      this.combo = 0; return;
    }
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo >= 3) {
      const tip = 5 * Math.min(this.combo - 2, 6);
      this.tips += tip; this.sales += tip;
      this.float(`${this.combo} 連擊！小費 +$${tip}`, 480, 290, '#f2c14e');
      Sfx.combo(this.combo);
      this.tweens.add({ targets: this.comboText, scale: 1.3, duration: 120, yoyo: true });
    }
  }

  resolveDispute(giveIn) {
    const c = this.front(); if (!c || c.stage !== 'dispute') return;
    if (giveIn) { this.lost += 500; this.float('-$500', 480, 330, '#ff8a8a'); Sfx.bad(); this.say(c, '這還差不多'); }
    else { this.say(c, '哼，算你記性好'); }
    this.time.delayedCall(700, () => this.afterPay(c));
    c.stage = 'resolving'; this.refreshUI();
  }

  // 付完錢：要加熱／煮咖啡的，東西放到後櫃「待處理」、人去等候區；櫃台直接接下一位
  afterPay(c) {
    if (c.prep) {
      const it = c.items.find(x => x.prep === c.prep);
      this.tray.push({ kind: c.prep, food: it ? it.n : '', owner: c });
      c.stage = 'waitPrep'; c.patience = c.maxPatience; this.paintBar(c);
      c.timerText.setText('排隊中').setBackgroundColor('#ffffff').setVisible(true);
      this.queue.shift(); this.clearCounter();
      if (c.bubble) { c.bubble.destroy(); c.bubble = null; }
      this.waiting.push(c);
      this.layoutWaiting(); this.layoutQueue(); this.refreshUI();
      this.time.delayedCall(450, () => { if (c.stage === 'waitPrep') this.say(c, c.prep === 'micro' ? '好了叫我～' : '咖啡好了叫我～', 1500); });
      return;
    }
    this.served++;
    this.time.delayedCall(900, () => { if (c.view.active) this.say(c, '謝謝～', 1000); });
    this.leave(c);
  }

  // 「可以再說一次嗎？」：菸的號碼、取貨的末三碼都適用，但會扣耐心
  repeatAsk() {
    const c = this.front(); if (!c) return;
    const text = c.stage === 'parcel' ? `（嘆氣）${c.parcel} 啦` : c.cig && !c.cigGot ? `（嘆氣）${c.cig} 號啦` : null;
    if (!text) return;
    c.patience -= 4; c.mistake = true; Sfx.bad();
    this.say(c, text, SAY_SECONDS * 1000);
  }

  // 數字鍵：在櫃台＝取貨系統打末三碼；在後櫃＝菸的號碼；在貨區＝格數
  typeDigit(d) {
    if (this.view === COUNTER) {
      const c = this.front(); if (!c || c.stage !== 'parcel') return;
      this.typed += d; Sfx.coin();
      if (this.typed.length >= 3) {
        const slot = this.shelf.find(s => s.code === this.typed);
        if (slot) { c.loc = slot.loc; c.lookCode = this.typed; Sfx.beep(); }
        else { c.loc = '查無'; Sfx.bad(); }
        this.typed = '';
      }
    } else if (this.view === BACK) {
      this.typed += d; Sfx.coin();
      if (this.typed.length >= 2) {
        const num = Number(this.typed); this.typed = '';
        if (this.cigs.some(x => x.num === num)) this.grabCig(num);
        else { this.float('沒有這一格', 480, 90, '#ff8a8a'); Sfx.bad(); }
      }
    } else {
      if (this.typed.length !== 1 || d < '1' || d > '4') { this.typed = ''; this.refreshUI(); return; }
      const slot = this.shelf.find(s => s.loc === this.typed + d);
      this.typed = '';
      if (slot) this.grabParcel(slot);
    }
    this.refreshUI();
  }

  typeRow(r) { this.typed = r; Sfx.coin(); this.refreshUI(); }

  // ===== 後櫃動作 =====
  grabCig(num) {
    if (this.view !== BACK) return;
    if (this.hand.filter(h => h.kind === 'cig').length >= 2) { this.float('手上拿太多了', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'cig', num }); Sfx.beep();
    const box = this.cigs.find(x => x.num === num).box;
    this.tweens.add({ targets: box, y: box.y - 8, duration: 80, yoyo: true });
    this.refreshUI();
  }

  loadMachine(kind) {
    const m = this.machines[kind];
    if (m.busy) { this.float(`${MACHINES[kind].name}還在用`, 480, 90, '#ffe08a'); return; }
    const i = this.tray.findIndex(o => o.kind === kind);
    if (i < 0) return;
    const order = this.tray.splice(i, 1)[0];
    Object.assign(m, { busy: true, done: false, left: MACHINES[kind].seconds, order });
    Sfx.beep(); this.refreshUI();
  }

  takeFromMachine(kind) {
    const m = this.machines[kind];
    if (!m.busy) return;
    if (!m.done) { this.float('還沒好', 480, 90, '#ffe08a'); return; }
    if (m.order.owner.stage !== 'gone') this.hand.push({ kind: 'food', food: m.order.food, owner: m.order.owner });
    this.resetMachine(kind); Sfx.beep();
    this.refreshUI();
  }

  resetMachine(kind) { Object.assign(this.machines[kind], { busy: false, done: false, left: 0, order: null }); }

  // ===== 貨區動作 =====
  grabParcel(slot) {
    if (this.view !== PARCEL || !slot.code) return;
    if (this.hand.some(h => h.kind === 'parcel')) { this.float('手上已經有一個包裹', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'parcel', code: slot.code, slot }); Sfx.beep();
    slot.code = ''; slot.t.setText(''); slot.rr.setAlpha(0.3);
    this.refreshUI();
  }

  // 拿錯的包裹放回原位
  returnParcel(h) { if (h.slot && !h.slot.code) { h.slot.code = h.code; h.slot.t.setText(`…${h.code}`); h.slot.rr.setAlpha(1); } }

  changeRating(d) {
    this.rating = Phaser.Math.Clamp(this.rating + d, 0, 5);
    this.float(`評價 ${d > 0 ? '+' : ''}${d.toFixed(1)}`, W - 80, 50, d < 0 ? '#ff8a8a' : '#9be29b');
  }

  angry(c) {
    this.angryCount++; this.changeRating(-0.5); Sfx.bad();
    if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
    this.combo = 0;
    c.timerText.setVisible(false);
    this.say(c, c.t.angry, 1500);
    if (this.view === COUNTER) this.cameras.main.shake(120, 0.004);
    if (this.waiting.includes(c)) {
      // 等餐等到生氣：他的單作廢
      this.waiting = this.waiting.filter(x => x !== c);
      this.tray = this.tray.filter(o => o.owner !== c);
      for (const k of Object.keys(this.machines)) if (this.machines[k].order && this.machines[k].order.owner === c) this.resetMachine(k);
      this.hand = this.hand.filter(h => h.owner !== c);
      this.walkOut(c); this.layoutWaiting(); this.refreshUI();
    } else this.leave(c);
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
    this.tweens.add({ targets: c.view, x: OX[COUNTER] + 1040, alpha: 0, delay: 700, duration: 700, onComplete: () => c.view.destroy() });
  }

  clearCounter() { this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; if (this.view === COUNTER) this.typed = ''; }

  // 等候區客人頭上：他的單現在在哪裡
  orderStatus(c) {
    if (this.hand.some(h => h.owner === c)) return { text: '好了！拿回櫃台', ready: true };
    for (const [k, m] of Object.entries(this.machines)) {
      if (m.order && m.order.owner === c) return m.done ? { text: `好了！[${MACHINES[k].takeKey}]`, ready: true } : { text: `${Math.ceil(Math.max(0, m.left))} 秒`, ready: false };
    }
    return { text: '排隊中', ready: false };
  }

  // ===== 每一幀 =====
  update(_, deltaMs) {
    if (!this.running) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      const p = this.elapsed / SHIFT_SECONDS;
      const range = this.practice ? [5, 8] : p < 0.2 ? [6, 9] : p < 0.55 ? [5, 8] : p < 0.8 ? [3.5, 5] : [7, 10];
      this.nextSpawn = rand(range[0], range[1]);
      this.spawnCustomer();
    }

    for (const c of [...this.queue]) {
      if (c.stage === 'gone' || c.stage === 'resolving') continue;
      if (c === this.queue[0] && c.arrived) c.patience -= dt;
      else {
        c.waited += dt;
        const pos = this.queue.indexOf(c);
        if (c.waited > 10) c.patience -= dt * 0.35 / Math.max(1, pos);
      }
      this.paintBar(c);
      if (c.patience <= 0) this.angry(c);
    }

    for (const m of Object.values(this.machines)) {
      if (m.busy && !m.done) {
        m.left -= dt;
        if (m.left <= 0) { m.done = true; Sfx.ding(); this.tweens.add({ targets: m.box, alpha: 0.5, duration: 200, yoyo: true, repeat: 3 }); }
      }
    }

    // 等候區：排隊中慢慢扣；東西做好了還沒拿給他，扣比較快
    for (const c of [...this.waiting]) {
      const st = this.orderStatus(c);
      c.patience -= dt * (st.ready ? 1.2 : 0.5);
      c.timerText.setText(st.text).setBackgroundColor(st.ready ? '#f2c14e' : '#ffffff');
      this.paintBar(c);
      if (c.patience <= 0) this.angry(c);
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
    this.salesText.setText(`營業額 $${this.sales - this.lost} / 目標 $${TARGET_SALES}`);
    this.comboText.setText(this.combo >= 2 ? `${this.combo} 連擊` : '');
    this.ratingText.setText(`評價 ${this.rating.toFixed(1)} ★`);

    this.tabs.forEach((b, i) => b.bg.setFillStyle(i === this.view ? 0xf2c14e : 0xe8e4d8));
    const handNames = this.hand.map(h => h.kind === 'cig' ? `${h.num} 號菸` : h.kind === 'parcel' ? `包裹…${h.code}` : h.food);
    this.handText.setText(handNames.length ? `手上：${handNames.join('、')}` : '').setVisible(handNames.length > 0);

    const c = this.front();
    const s = c ? c.stage : 'none';
    if (this.view !== COUNTER) {
      const r = c ? c.patience / c.maxPatience : 1;
      const mood = !c ? '沒人' : r > 0.5 ? '還好' : r > 0.25 ? '有點急' : '快生氣了！';
      const ready = this.waiting.filter(w => this.orderStatus(w).ready).length;
      this.counterInfo.setText(`櫃台：${this.queue.length} 人排隊・前面的人${mood}${this.waiting.length ? `・等候 ${this.waiting.length} 人` : ''}${ready ? `（${ready} 份待交）` : ''}`)
        .setBackgroundColor(c && r <= 0.25 ? '#b23b3b' : '#3d4f46').setVisible(true);
    } else this.counterInfo.setVisible(false);

    // 收銀機
    const lines = [];
    if (c && s === 'parcel') lines.push('取貨', '→ 右邊系統打末三碼');
    else if (c) {
      const scanned = c.items.filter(i => i.scanned);
      lines.push(`品項 ${scanned.length}/${c.items.length}`);
      lines.push(`總計 $${scanned.reduce((a, i) => a + i.p, 0)}`);
      if (c.cig && !c.cigGot) lines.push('還要拿菸', '（← 後櫃）');
      if (s === 'pay') lines.push(c.pay === 'mobile' ? '手機付款' : '現金付款', '→ 按「結帳」');
      if (s === 'dispute') lines.push('客人有意見…');
      if (c.carrierScanned) lines.push('載具 ✓');
    } else lines.push('等待客人');
    this.regText.setText(lines.join('\n'));
    this.regText.setVisible(s !== 'dispute');

    // 取貨系統
    if (s === 'parcel') {
      const res = c.loc === '查無' ? '查無此包裹' : c.loc ? `…${c.lookCode} 在貨區 ${c.loc[0]}-${c.loc[1]}\n→ 轉到貨區拿` : '';
      this.lookupText.setText(`末三碼：${(this.typed + '___').slice(0, 3).split('').join(' ')}\n${res}`);
    } else this.lookupText.setText('（取貨客來了再用）');

    this.btnCarrier.setEnabled(!!(c && ['items', 'pay'].includes(s) && !c.carrierScanned));
    this.btnPay.setEnabled(s === 'pay');
    this.btnRepeat.setEnabled(s === 'parcel' || !!(c && c.cig && !c.cigGot));
    this.btnRefuse.setVisible(s === 'dispute'); this.btnGiveIn.setVisible(s === 'dispute');

    // 後櫃
    this.cigTyped.setText(this.view === BACK && this.typed ? `輸入：${this.typed}_` : '');
    const trayLines = this.tray.map(o => `${o.kind === 'micro' ? '微波' : '咖啡'}｜${o.food}（${o.owner.t.name}）`);
    this.trayText.setText(trayLines.length ? trayLines.slice(0, 5).join('\n') : '（沒有）');
    this.btnMicro.setEnabled(!this.machines.micro.busy && this.tray.some(o => o.kind === 'micro'));
    this.btnCoffee.setEnabled(!this.machines.coffee.busy && this.tray.some(o => o.kind === 'coffee'));
    for (const [k, m] of Object.entries(this.machines)) {
      if (!m.busy) { m.text.setText('空'); m.bar.width = 0; }
      else if (m.done) { m.text.setText(`${m.order.food}\n好了！點我`); m.bar.width = 150; }
      else { m.text.setText(`${m.order.food}\n${Math.ceil(m.left)} 秒`); m.bar.width = 150 * (1 - m.left / MACHINES[k].seconds); }
    }

    // 貨區
    this.shelfTyped.setText(this.view === PARCEL && this.typed ? `輸入：${this.typed} _` : '');
  }

  endShift() {
    if (!this.running) return;
    this.running = false;
    this.tweens.killAll();
    const net = this.sales - this.lost;
    const pass = net >= TARGET_SALES;
    const f = o => this.fixed(o);
    f(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setInteractive().setDepth(60));
    f(this.add.rectangle(W / 2, H / 2, 520, 420, 0xf3f1e8).setStrokeStyle(4, 0x1d2a24).setDepth(61));
    const title = this.practice ? '練習結束' : pass ? '下班！達成目標' : '下班…沒達到目標';
    f(this.add.text(W / 2, 110, title, { fontFamily: FONT, fontSize: '30px', color: this.practice || pass ? '#2f7d4a' : '#b23b3b', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62));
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
    f(this.add.text(W / 2, 265, stats.join('\n'), { fontFamily: FONT, fontSize: '19px', color: '#1d1d1d', lineSpacing: 8, align: 'center' }).setOrigin(0.5).setDepth(62));
    this.btnAgain = f(makeButton(this, W / 2 - 110, 430, 190, 50, '再一班 [Enter]', () => this.scene.restart({ practice: this.practice })).setDepth(62));
    f(makeButton(this, W / 2 + 110, 430, 190, 50, '回標題', () => this.scene.start('boot'), 0xbfe3f2).setDepth(62));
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
