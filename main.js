// 超商店員模擬器：方塊原型（第 5 輪：寫實滑鼠版）
// 結構：BootScene（標題）→ ShiftScene（一天；正式模式 8 分鐘，練習模式不限時）→ 結算畫面（同一個 scene 內的覆蓋層）
// 世界是三個並排的視角：後櫃（菸櫃＋微波＋咖啡）｜櫃台｜貨區，鏡頭左右滑動切換（畫面兩側的箭頭）。
// 第 5 輪：節奏放慢、操作寫實。拿起條碼機逐件刷 → 刷載具 → 結帳 → 選手機／現金 → 發票給客人或丟垃圾桶。
// 客人只在你面對櫃台、輪到他時才開口。滑鼠為主，鍵盤保留當備用。
{
const W = 960, H = 540;
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC","WenQuanYi Zen Hei",sans-serif';
const SHIFT_SECONDS = 480;      // 一天的長度（真實秒數），畫面時鐘 07:00 → 15:00
const TARGET_SALES = 1800;      // 營業額目標
const MAX_QUEUE = 4;            // 排隊上限
const SAY_SECONDS = 3;          // 客人報號碼（菸、取貨末三碼）只講幾秒
const RECEIPT_WAIT = 7;         // 付完錢後，客人等發票幾秒
const VIEWS = ['後櫃', '櫃台', '貨區'];
const BACK = 0, COUNTER = 1, PARCEL = 2;
const OX = [0, 960, 1920];      // 每個視角在世界裡的左邊界
const CIG_PRICE = 125;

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

// mobile：用手機付的機率；carrier：會亮出載具條碼的機率；noReceipt：沒載具時說「發票不用」的機率
const TYPES = {
  student: { name: '學生', color: 0x4a90d9, weight: 3, patience: 80, items: [1, 3], meal: 0, coffee: 0.15, mobile: 0.6, carrier: 0.2, noReceipt: 0.5,
    hi: '我要這些～', angry: '算了不買了' },
  office: { name: '上班族', color: 0x7b8794, weight: 3, patience: 90, items: [1, 2], meal: 0.5, coffee: 0.6, mobile: 0.9, carrier: 0.5, noReceipt: 0.3,
    hi: '結帳，謝謝', angry: '我要遲到了啦！' },
  uncle: { name: '阿伯', color: 0xa0785a, weight: 2, patience: 120, items: [1, 3], meal: 0, coffee: 0.25, mobile: 0.1, carrier: 0, noReceipt: 0,
    hi: '少年仔，結帳', angry: '現在的年輕人喔…' },
  courier: { name: '外送員', color: 0x2fb36d, weight: 2, patience: 60, items: [1, 2], meal: 0, coffee: 0, mobile: 1, carrier: 0.3, noReceipt: 0.7,
    hi: '快點快點！', angry: '我的單要超時了！' },
  smoker: { name: '買菸', color: 0x5c6b7a, weight: 2, patience: 80, items: [0, 1], meal: 0, coffee: 0.2, mobile: 0.5, carrier: 0.1, noReceipt: 0.5, cig: true,
    hi: '', angry: '拿個菸拿這麼久' },
  parcel: { name: '取貨客', color: 0x9b6fd1, weight: 2, patience: 80, parcel: true, mobile: 1, carrier: 0, noReceipt: 0,
    hi: '取貨', angry: '找個包裹找這麼久…' },
  karen: { name: '奧客', color: 0xd9534f, weight: 1, patience: 60, items: [1, 3], meal: 0.5, coffee: 0.3, mobile: 0, carrier: 0.3, noReceipt: 0,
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

// ---------- 小工具：按鈕（label 後面的 [X] 是鍵盤快捷鍵） ----------
function makeButton(scene, x, y, w, h, label, onClick, color = 0xf2c14e, size = 16) {
  const bg = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(2, 0x2b2b2b);
  const tx = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: `${size}px`, color: '#1d1d1d', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, tx]).setSize(w, h);
  btn.setInteractive({ useHandCursor: true });
  btn.enabled = true; btn.bg = bg; btn.tx = tx;
  btn.press = () => { if (!btn.enabled || !btn.visible) return false; scene.tweens.add({ targets: btn, scale: 0.94, duration: 60, yoyo: true }); onClick(); return true; };
  btn.on('pointerdown', btn.press);
  btn.setEnabled = on => { btn.enabled = on; btn.setAlpha(on ? 1 : 0.35); return btn; };
  return btn;
}

// ---------- 鍵盤（備用）：直接聽瀏覽器的按鍵事件，中文輸入法開著時改在放開按鍵時觸發 ----------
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
    this.add.text(W / 2, 58, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 100, '方塊原型 · 第 5 輪（寫實滑鼠版）', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '1. 點「條碼機」拿起來，再點商品逐件刷',
      '2. 客人手上拿著手機條碼＝要載具，用條碼機點他',
      '3. 收銀機按「結帳」→ 看客人拿手機還是拿錢，選「手機」或「現金」',
      '   （手機要再用條碼機刷他的付款碼）',
      '4. 沒載具會印發票：點發票拿起來，點客人給他；他說不用或走了，就丟垃圾桶',
      '5. 便當、咖啡、菸、包裹都在後面：點畫面兩側的箭頭轉頭',
      '鍵盤也可以玩（按鈕上的 [ ]），← → 轉頭',
    ];
    this.add.text(W / 2, 258, how.join('\n'), { fontFamily: FONT, fontSize: '17px', color: '#f3f1e8', lineSpacing: 9 }).setOrigin(0.5);
    const go = practice => { Sfx.init(); this.scene.start('shift', { practice }); };
    const b1 = makeButton(this, W / 2 - 140, 465, 240, 56, `開始上班（${SHIFT_SECONDS / 60} 分鐘）[Enter]`, () => go(false), 0xf2c14e, 17);
    const b2 = makeButton(this, W / 2 + 140, 465, 240, 56, '練習模式（不限時）[P]', () => go(true), 0xbfe3f2, 17);
    imeHint(this);
    bindKeys(this, code => { if (code === 'Enter') return b1.press(); if (code === 'KeyP') return b2.press(); return false; });
  }
}

// ---------- 一天 ----------
class ShiftScene extends Phaser.Scene {
  constructor() { super('shift'); }

  init(data) { this.practice = !!(data && data.practice); }

  create() {
    this.elapsed = 0; this.sales = 0; this.tips = 0; this.rating = 5; this.served = 0; this.angryCount = 0; this.lost = 0;
    this.combo = 0; this.bestCombo = 0; this.trashed = 0;
    this.queue = []; this.waiting = []; this.itemBoxes = []; this.running = true;
    this.typed = ''; this.view = COUNTER;
    this.tray = [];      // 待處理：還沒放進機器的便當／咖啡
    this.hand = [];      // 從後面拿、還沒交給客人的東西
    this.receipts = [];  // 檯面上印出來的發票
    this.tool = null;    // 滑鼠上拿著的東西：'scanner' 或某張發票
    this.nextSpawn = 2; this.uiTick = 0;
    this.machines = {};
    for (const k of Object.keys(MACHINES)) this.machines[k] = { busy: false, done: false, left: 0, order: null };

    this.cameras.main.scrollX = OX[COUNTER];
    this.drawBack();
    this.drawCounter();
    this.drawParcelRoom();
    this.drawHud();
    this.fillShelf();
    this.setupKeys();
    this.input.on('pointermove', p => this.toolSprite.setPosition(p.x + 14, p.y + 14));
    this.refreshUI();
  }

  fixed(obj) { obj.setScrollFactor(0); return obj; }

  // ===== 畫面：後櫃 =====
  drawBack() {
    const ox = OX[BACK];
    const lab = { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, 180, W, 280, 0xd9d4c4);
    this.add.rectangle(ox + W / 2, 330, W, 24, 0x8a5a3b);
    this.add.rectangle(ox + W / 2, 440, W, 200, 0x3d4f46);
    const packColors = [0xc94c4c, 0x3c6fb0, 0xe0c341, 0x3f9b62, 0x8d5cb8, 0xe08a3c, 0x666666, 0xf2f2f2];
    this.cigs = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 8; col++) {
      const num = (r + 1) * 10 + col + 1;
      const x = ox + 90 + col * 56, y = 112 + r * 74;
      const pack = this.add.rectangle(0, 0, 44, 58, pick(packColors)).setStrokeStyle(2, 0x222222);
      const tag = this.add.rectangle(0, 22, 44, 16, 0xffffff);
      const t = this.add.text(0, 22, String(num), { fontFamily: FONT, fontSize: '13px', color: '#111', fontStyle: 'bold' }).setOrigin(0.5);
      const box = this.add.container(x, y, [pack, tag, t]).setSize(48, 62).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => this.grabCig(num));
      this.cigs.push({ num, box });
    }
    this.add.text(ox + 60, 352, '待處理（結帳後的便當／咖啡）', { ...lab, color: '#bcd3c4' });
    this.trayText = this.add.text(ox + 60, 376, '', { fontFamily: FONT, fontSize: '16px', color: '#f3f1e8', lineSpacing: 6 });
    this.add.text(ox + 60, 512, '菸櫃：點那一格（鍵盤：打兩位數號碼）', { ...lab, color: '#bcd3c4' });
    this.cigTyped = this.add.text(ox + 360, 512, '', { ...lab, color: '#f2c14e', fontStyle: 'bold' });
    for (const [k, m] of Object.entries(MACHINES)) {
      const x = ox + m.x;
      this.add.text(x, 92, m.name, lab).setOrigin(0.5);
      const box = this.add.rectangle(x, 180, 150, 120, m.color).setStrokeStyle(3, 0x22262b).setInteractive({ useHandCursor: true });
      this.add.rectangle(x - 6, 176, 118, 84, 0x1f2328);
      const text = this.add.text(x - 6, 176, '空', { fontFamily: FONT, fontSize: '15px', color: '#9be29b', align: 'center' }).setOrigin(0.5);
      const bar = this.add.rectangle(x - 75, 234, 0, 7, 0x9be29b).setOrigin(0, 0.5);
      box.on('pointerdown', () => this.machineClick(k));
      Object.assign(this.machines[k], { box, text, bar });
    }
    this.btnMicro = makeButton(this, ox + MACHINES.micro.x, 290, 150, 40, '放進微波 [D]', () => this.loadMachine('micro'), 0xf0a868);
    this.btnCoffee = makeButton(this, ox + MACHINES.coffee.x, 290, 150, 40, '煮咖啡 [F]', () => this.loadMachine('coffee'), 0xd9a77a);
    this.add.text(ox + 730, 352, '做好了點機器拿出來（[E] [R]）', { ...lab, fontSize: '13px', color: '#f3f1e8' }).setOrigin(0.5);
  }

  // ===== 畫面：櫃台 =====
  drawCounter() {
    const ox = OX[COUNTER];
    this.add.rectangle(ox + W / 2, 170, W, 260, 0xe8e4d8);
    this.add.rectangle(ox + W / 2, 290, W, 24, 0x8a5a3b);
    this.add.rectangle(ox + W / 2, 420, W, 236, 0x3d4f46);
    this.add.rectangle(ox + 880, 190, 60, 180, 0x9fc5b0).setStrokeStyle(3, 0x5e7d6c);
    this.add.text(ox + 880, 92, '門口', { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' }).setOrigin(0.5);
    this.add.rectangle(ox + 190, 266, 220, 22, 0xf6e7a8).setStrokeStyle(2, 0xc9a93a);
    this.add.text(ox + 190, 266, '等候區', { fontFamily: FONT, fontSize: '13px', color: '#7a6420', fontStyle: 'bold' }).setOrigin(0.5);

    const lab = { fontFamily: FONT, fontSize: '13px', color: '#bcd3c4' };
    this.add.text(ox + 110, 310, '檯面（拿著條碼機點商品＝刷）', lab);

    // 垃圾桶
    const can = this.add.rectangle(ox + 70, 470, 56, 76, 0x5b6770).setStrokeStyle(3, 0x2b3238).setInteractive({ useHandCursor: true });
    this.add.rectangle(ox + 70, 430, 66, 10, 0x2b3238);
    this.add.text(ox + 70, 474, '垃圾桶\n[B]', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    can.on('pointerdown', () => this.trashReceipt());

    // 條碼機（放在座上；點一下拿起來／放回去）
    // 座子也可以點：手上拿著條碼機時點這裡＝放回原位
    this.add.rectangle(ox + 420, 470, 90, 70, 0x000000, 0.001).setInteractive({ useHandCursor: true }).on('pointerdown', () => { if (this.tool === 'scanner') this.toggleScanner(); });
    this.add.rectangle(ox + 420, 478, 70, 24, 0x222831);
    this.scannerGun = this.add.container(ox + 420, 456, [
      this.add.rectangle(0, 0, 54, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(-14, 20, 16, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(26, 0, 6, 18, 0xe05555),
    ]).setSize(70, 60).setInteractive({ useHandCursor: true });
    this.scannerGun.on('pointerdown', () => this.toggleScanner());
    this.add.text(ox + 420, 503, '條碼機（點座子放回）', lab).setOrigin(0.5);

    // 收銀機
    this.add.rectangle(ox + 580, 405, 190, 210, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(ox + 490, 306, '收銀機', lab);
    this.regText = this.add.text(ox + 495, 322, '', { fontFamily: FONT, fontSize: '15px', color: '#9be29b', lineSpacing: 4, wordWrap: { width: 175 } });
    this.btnPay = makeButton(this, ox + 580, 432, 170, 34, '結帳 [A]', () => this.checkout());
    this.btnMobile = makeButton(this, ox + 537, 472, 84, 34, '手機 [S]', () => this.choosePay('mobile'), 0xbfe3f2, 15);
    this.btnCash = makeButton(this, ox + 623, 472, 84, 34, '現金 [C]', () => this.choosePay('cash'), 0xbfe8c4, 15);
    this.btnRefuse = makeButton(this, ox + 580, 432, 170, 34, '他給的是 500 [J]', () => this.resolveDispute(false), 0xbfe3f2, 15).setVisible(false);
    this.btnGiveIn = makeButton(this, ox + 580, 472, 170, 34, '好啦補給你 [K]', () => this.resolveDispute(true), 0xf2b8b8, 15).setVisible(false);
    this.drawerRect = this.add.rectangle(ox + 580, 518, 170, 16, 0x6b7a72).setStrokeStyle(2, 0x0b120e);
    // 發票機出口
    this.add.rectangle(ox + 705, 318, 40, 8, 0x111111);
    this.add.text(ox + 705, 306, '發票', lab).setOrigin(0.5);

    // 取貨系統＋數字小鍵盤
    this.add.rectangle(ox + 845, 405, 180, 210, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(ox + 760, 306, '取貨系統', lab);
    this.lookupText = this.add.text(ox + 765, 328, '', { fontFamily: FONT, fontSize: '14px', color: '#9be29b', lineSpacing: 3 });
    this.keypad = [];
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清', '0', '再說'];
    keys.forEach((k, i) => {
      const x = ox + 795 + (i % 3) * 50, y = 397 + Math.floor(i / 3) * 34;
      const b = makeButton(this, x, y, 46, 30, k, () => {
        if (k === '清') { this.typed = ''; this.refreshUI(); } else if (k === '再說') this.repeatAsk(); else this.typeDigit(k, true);
      }, 0xd9d2b8, 14);
      this.keypad.push(b);
    });
  }

  // ===== 畫面：貨區 =====
  drawParcelRoom() {
    const ox = OX[PARCEL];
    const lab = { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, H / 2, W, H, 0xcfc6b0);
    this.add.text(ox + 180, 480, '貨區：點那一格（鍵盤：排＋格，例如 B 再按 3）', { ...lab, fontSize: '17px' });
    this.shelfTyped = this.add.text(ox + 640, 480, '', { ...lab, fontSize: '17px', color: '#b0761a', fontStyle: 'bold' });
    this.shelf = [];
    const rows = 'ABC';
    for (let r = 0; r < 3; r++) {
      this.add.text(ox + 120, 150 + r * 120, rows[r], { fontFamily: FONT, fontSize: '30px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.rectangle(ox + 520, 196 + r * 120, 720, 10, 0x6b4a2a);
    }
    for (let col = 0; col < 4; col++) this.add.text(ox + 250 + col * 170, 92, String(col + 1), { fontFamily: FONT, fontSize: '24px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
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
    this.viewText = this.fixed(this.add.text(60, 48, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', backgroundColor: '#f2c14e', padding: { x: 6, y: 3 } })).setDepth(41);
    this.handText = this.fixed(this.add.text(120, 48, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', backgroundColor: '#f6e7a8', padding: { x: 6, y: 3 } })).setDepth(41);
    this.counterInfo = this.fixed(this.add.text(W - 150, 48, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#3d4f46', padding: { x: 6, y: 3 } }).setOrigin(1, 0)).setDepth(41);
    if (this.practice) this.btnEnd = this.fixed(makeButton(this, W - 76, 62, 116, 30, '下班結算 [Esc]', () => this.endShift(), 0xf2b8b8, 14)).setDepth(41);
    // 畫面兩側的轉頭箭頭
    this.arrowL = this.fixed(makeButton(this, 24, 190, 40, 110, '◀', () => this.turn(-1), 0xf2c14e, 22)).setDepth(41);
    this.arrowR = this.fixed(makeButton(this, W - 24, 190, 40, 110, '▶', () => this.turn(1), 0xf2c14e, 22)).setDepth(41);
    this.arrowLText = this.fixed(this.add.text(24, 258, '', { fontFamily: FONT, fontSize: '13px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5)).setDepth(41);
    this.arrowRText = this.fixed(this.add.text(W - 24, 258, '', { fontFamily: FONT, fontSize: '13px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5)).setDepth(41);
    this.toolSprite = this.fixed(this.add.container(-100, -100)).setDepth(95);
  }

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
      ArrowLeft: () => this.turn(-1), ArrowRight: () => this.turn(1), ArrowDown: () => this.setView(COUNTER),
      Backspace: () => { this.typed = ''; this.refreshUI(); },
      Escape: () => { if (this.btnEnd) this.btnEnd.press(); },
    };
    const perView = [
      { KeyD: () => this.btnMicro.press(), KeyF: () => this.btnCoffee.press(),
        KeyE: () => this.takeFromMachine('micro'), KeyR: () => this.takeFromMachine('coffee') },
      { Space: () => this.scanNext(), KeyW: () => this.scanCarrierKey(), KeyA: () => this.btnPay.press(),
        KeyS: () => { if (this.btnMobile.press()) this.scanPhoneKey(); }, KeyC: () => this.btnCash.press(),
        KeyG: () => this.giveReceiptKey(), KeyB: () => this.trashReceipt(true),
        KeyT: () => this.repeatAsk(), KeyJ: () => this.btnRefuse.press(), KeyK: () => this.btnGiveIn.press() },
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

  // ===== 滑鼠上的工具 =====
  setTool(tool) {
    this.toolSprite.removeAll(true);
    if (this.tool === 'scanner') this.scannerGun.setVisible(true);
    else if (this.tool && this.receipts.includes(this.tool)) this.tool.obj.setVisible(true);
    this.tool = tool;
    if (tool === 'scanner') {
      this.scannerGun.setVisible(false);
      this.toolSprite.add([this.add.rectangle(0, 0, 40, 20, 0x2f3640).setStrokeStyle(2, 0x111111), this.add.rectangle(-10, 14, 12, 18, 0x2f3640), this.add.rectangle(20, 0, 4, 14, 0xe05555)]);
    } else if (tool) {
      tool.obj.setVisible(false);
      this.toolSprite.add([this.add.rectangle(0, 0, 26, 38, 0xffffff).setStrokeStyle(1, 0x666666), this.add.text(0, 0, '發票', { fontFamily: FONT, fontSize: '10px', color: '#333' }).setOrigin(0.5)]);
    }
    const p = this.input.activePointer; this.toolSprite.setPosition(p.x + 14, p.y + 14);
  }

  toggleScanner() {
    if (this.view !== COUNTER) return;
    if (this.tool === 'scanner') this.setTool(null); else { Sfx.pickup(); this.setTool('scanner'); }
  }

  needScanner() {
    if (this.tool === 'scanner') return true;
    this.float('先點條碼機拿起來', 420, 410, '#ffe08a'); return false;
  }

  // ===== 轉頭 =====
  turn(d) { this.setView(Phaser.Math.Clamp(this.view + d, 0, 2)); }

  setView(v) {
    if (v === this.view) return;
    if (this.tool) this.setTool(null); // 轉頭時手上的條碼機／發票放回檯面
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
        if (!this.waiting.includes(c)) continue;
        this.waiting = this.waiting.filter(x => x !== c);
        this.served++; c.timerText.setVisible(false);
        this.say(c, '謝謝～', 1200); this.walkOut(c); this.layoutWaiting();
        continue;
      }
      const c = this.front();
      if (h.kind === 'cig') {
        if (!c || !c.cig || c.cigGot) { if (c) this.say(c, '我沒有要菸啊'); Sfx.bad(); continue; }
        if (h.num !== c.cig) {
          c.patience -= 6; c.mistake = true; Sfx.bad();
          this.say(c, `不是這個啦，我要 ${c.cig} 號`, 1800);
          continue;
        }
        c.cigGot = true; Sfx.pickup();
        c.items.push({ n: `${h.num} 號香菸`, p: CIG_PRICE });
        this.renderItems(c);
        if (c.stage === 'pay') c.stage = 'items';
      } else if (h.kind === 'parcel') {
        if (!c || c.stage !== 'parcel') { keep.push(h); continue; }
        if (h.code !== c.parcel) {
          c.patience -= 6; c.mistake = true; Sfx.bad();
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
    const hasCarrier = Math.random() < t.carrier;
    const c = {
      key, t, items, prep, parcel, cig, cigGot: false, pay: Math.random() < t.mobile ? 'mobile' : 'cash',
      hasCarrier, carrierScanned: false, noReceipt: !hasCarrier && Math.random() < t.noReceipt,
      stage: 'queue', atFront: false, presented: false, mistake: false,
      patience: t.patience, maxPatience: t.patience, waited: 0,
    };
    const body = this.add.rectangle(0, 0, 64, 96, t.color).setStrokeStyle(2, 0x222222);
    const head = this.add.circle(0, -66, 22, 0xf4d6b8).setStrokeStyle(2, 0x222222);
    const label = this.add.text(0, 0, t.name, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    const barBg = this.add.rectangle(0, -100, 60, 7, 0x333333);
    const bar = this.add.rectangle(-30, -100, 60, 7, 0x6fd36f).setOrigin(0, 0.5);
    const parts = [body, head, label, barBg, bar];
    if (hasCarrier) { // 左手：載具條碼（一條一條的）
      const lines = [-5, -2, 1, 4].map(dx => this.add.rectangle(-44 + dx, 4, 1.5, 18, 0x111111));
      c.phone = this.add.container(0, 0, [this.add.rectangle(-44, 4, 20, 34, 0x222222), this.add.rectangle(-44, 4, 14, 26, 0xffffff), ...lines]);
      parts.push(c.phone);
    }
    // 右手：付款碼（方格），結帳時才拿出來
    const q = [];
    for (let i = 0; i < 9; i++) if (i % 2 === 0) q.push(this.add.rectangle(44 + (i % 3) * 4, Math.floor(i / 3) * 4, 3.5, 3.5, 0x111111));
    c.payPhone = this.add.container(0, 0, [this.add.rectangle(48, 4, 20, 34, 0x222222), this.add.rectangle(48, 4, 14, 26, 0xffffff), ...q]).setVisible(false);
    parts.push(c.payPhone);
    c.timerText = this.add.text(0, -116, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 4, y: 1 } }).setOrigin(0.5).setVisible(false);
    parts.push(c.timerText);
    c.view = this.add.container(OX[COUNTER] + 1000, 232, parts).setSize(110, 150).setInteractive({ useHandCursor: true });
    c.view.on('pointerdown', () => this.clickCustomer(c));
    c.bar = bar;
    this.queue.push(c);
    this.layoutQueue();
  }

  queueX(i) { return OX[COUNTER] + (i === 0 ? 400 : 470 + i * 100); }

  layoutQueue() {
    this.queue.forEach((c, i) => {
      const x = this.queueX(i);
      if (c.view.x === x) return;
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x, duration: 500, ease: 'Sine.easeOut', onComplete: () => {
        if (i === 0 && this.queue[0] === c) c.atFront = true;
      } });
    });
  }

  layoutWaiting() {
    this.waiting.forEach((c, i) => {
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x: OX[COUNTER] + 110 + i * 58, scale: 0.72, duration: 400 });
    });
  }

  // 客人走到櫃台後，要等你「面對櫃台」才開口
  presentCustomer(c) {
    c.presented = true;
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
      const x = OX[COUNTER] + 160 + (i % 3) * 84, y = 360 + Math.floor(i / 3) * 66;
      const fill = it.prep === 'micro' ? 0xf7e1b5 : it.prep === 'coffee' ? 0xe8d2bf : 0xffffff;
      const r = this.add.rectangle(0, 0, 78, 56, it.scanned ? 0x9be29b : fill).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '14px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 13, `$${it.p}`, { fontFamily: FONT, fontSize: '12px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(78, 56).setInteractive({ useHandCursor: true }).setAlpha(it.scanned ? 0.45 : 1);
      box.on('pointerdown', () => { if (this.needScanner()) this.scan(c, it, box, r); });
      it.box = box; it.rect = r;
      this.itemBoxes.push(box);
    });
  }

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

  float(text, x, y, color = '#ffffff') {
    const t = this.fixed(this.add.text(x, y, text, { fontFamily: FONT, fontSize: '18px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(50));
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  front() { const c = this.queue[0]; return c && c.presented ? c : null; }

  // ===== 櫃台：刷商品 =====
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

  // 點客人：拿著發票＝給他；拿著條碼機＝刷載具（結帳前）或刷付款碼（選了手機付款後）
  clickCustomer(c) {
    if (this.view !== COUNTER) return;
    if (this.tool && this.tool !== 'scanner') { this.giveReceipt(c, this.tool); return; }
    if (this.front() !== c) return;
    if (!this.needScanner()) return;
    if (c.stage === 'paying' && c.chosen === 'mobile') this.scanPhone(c);
    else if (['items', 'pay'].includes(c.stage)) this.scanCarrier(c);
  }

  scanCarrier(c) {
    if (c.carrierScanned) return;
    if (!c.hasCarrier) { this.say(c, '我沒有要載具啊'); c.patience -= 3; c.mistake = true; Sfx.bad(); return; }
    c.carrierScanned = true; Sfx.beep();
    this.tweens.add({ targets: c.phone, alpha: 0, duration: 300 });
    this.refreshUI();
  }
  scanCarrierKey() { const c = this.front(); if (c && ['items', 'pay'].includes(c.stage)) this.scanCarrier(c); }

  // 按「結帳」：客人拿出手機或掏錢
  checkout() {
    const c = this.front(); if (!c || c.stage !== 'pay') return;
    c.stage = 'paying'; c.chosen = null; Sfx.coin();
    c.total = c.items.reduce((s, it) => s + it.p, 0);
    if (c.pay === 'mobile') { c.payPhone.setVisible(true); this.say(c, '我用手機付', 1500); }
    else {
      const bill = c.total > 500 ? 1000 : c.total > 100 ? 500 : 100;
      c.bill = bill;
      c.billObj = this.add.container(OX[COUNTER] + 330, 298, [this.add.rectangle(0, 0, 54, 26, bill === 1000 ? 0x8fb3d9 : bill === 500 ? 0xc79a6b : 0xd98f8f).setStrokeStyle(1, 0x333333),
        this.add.text(0, 0, `$${bill}`, { fontFamily: FONT, fontSize: '12px', color: '#111' }).setOrigin(0.5)]);
      this.say(c, `給你 ${bill}`, 1500);
    }
    this.refreshUI();
  }

  // 收銀機上選付款方式
  choosePay(kind) {
    const c = this.front(); if (!c || c.stage !== 'paying' || c.chosen) return;
    if (kind !== c.pay) {
      c.patience -= 3; c.mistake = true; Sfx.bad();
      this.say(c, c.pay === 'mobile' ? '我是要用手機付啦' : '我是給你現金耶', 1500);
      return;
    }
    c.chosen = kind;
    if (kind === 'cash') {
      // 現金：一鍵完成，收錢、彈出錢櫃、找零（之後換成動畫）
      Sfx.drawer();
      this.tweens.add({ targets: this.drawerRect, y: this.drawerRect.y + 10, duration: 120, yoyo: true, hold: 300 });
      if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
      if (c.bill > c.total) this.float(`找 $${c.bill - c.total}`, 580, 360, '#bfe8c4');
      this.time.delayedCall(450, () => { if (c.stage === 'paying') this.completePayment(c); });
    } else Sfx.pickup();
    this.refreshUI();
  }

  scanPhone(c) {
    if (c.stage !== 'paying' || c.chosen !== 'mobile') return;
    Sfx.beep(); c.payPhone.setVisible(false);
    this.completePayment(c);
  }
  scanPhoneKey() { const c = this.front(); if (c) this.scanPhone(c); }

  completePayment(c) {
    this.sales += c.total; Sfx.cash();
    this.float(`+$${c.total}`, 580, 330, '#9be29b');
    this.calmQueue(c);
    if (c.key === 'karen' && c.pay === 'cash' && Math.random() < 0.6) {
      c.stage = 'dispute';
      this.time.delayedCall(600, () => { if (c.stage === 'dispute') this.say(c, '我明明給你一千！', 4000); });
      this.refreshUI(); return;
    }
    this.toReceipt(c);
  }

  resolveDispute(giveIn) {
    const c = this.front(); if (!c || c.stage !== 'dispute') return;
    if (giveIn) { this.lost += 500; this.float('-$500', 580, 330, '#ff8a8a'); Sfx.bad(); this.say(c, '這還差不多'); }
    else { this.say(c, '哼，算你記性好'); }
    c.stage = 'resolving'; this.refreshUI();
    this.time.delayedCall(700, () => this.toReceipt(c));
  }

  // ===== 發票 =====
  toReceipt(c) {
    if (c.carrierScanned) { this.say(c, '謝謝', 900); this.finish(c); return; } // 有載具：不印發票
    const forgot = c.hasCarrier;
    this.printReceipt(c);
    if (forgot) { c.mistake = true; this.changeRating(-0.2); this.say(c, '欸！我手機拿那麼久，載具呢？發票給我啦', 2200); }
    else if (c.noReceipt) { this.say(c, '發票不用了', 1500); this.finish(c); return; }
    c.stage = 'receipt'; c.receiptLeft = RECEIPT_WAIT;
    this.refreshUI();
  }

  printReceipt(c) {
    Sfx.printer();
    const i = this.receipts.length;
    const obj = this.add.container(OX[COUNTER] + 705, 318, [
      this.add.rectangle(0, 0, 30, 44, 0xffffff).setStrokeStyle(1, 0x666666),
      this.add.text(0, -4, '發票', { fontFamily: FONT, fontSize: '10px', color: '#333' }).setOrigin(0.5),
      this.add.text(0, 10, `$${c.total}`, { fontFamily: FONT, fontSize: '9px', color: '#333' }).setOrigin(0.5),
    ]).setSize(34, 48).setInteractive({ useHandCursor: true });
    const rc = { obj, owner: c };
    obj.on('pointerdown', () => { if (this.view === COUNTER) { Sfx.pickup(); this.setTool(rc); } });
    this.tweens.add({ targets: obj, y: 348 + Math.min(i, 3) * 8, x: OX[COUNTER] + 705 + Math.min(i, 3) * 6, duration: 400 });
    this.receipts.push(rc);
  }

  removeReceipt(rc) {
    if (this.tool === rc) this.setTool(null);
    this.receipts = this.receipts.filter(r => r !== rc);
    rc.obj.destroy();
  }

  giveReceipt(c, rc) {
    if (rc.owner !== c || c.stage !== 'receipt') {
      if (c.stage !== 'gone') this.say(c, rc.owner === c ? '我說不用了啦' : '這不是我的發票', 1200);
      this.setTool(null); Sfx.bad(); return;
    }
    Sfx.pickup(); this.removeReceipt(rc);
    this.say(c, '謝謝～', 900);
    this.finish(c);
  }
  giveReceiptKey() {
    const c = this.front(); if (!c || c.stage !== 'receipt') return;
    const rc = this.receipts.find(r => r.owner === c); if (rc) this.giveReceipt(c, rc);
  }

  // 丟垃圾桶：手上拿著發票就丟那張；用鍵盤 [B] 則丟最舊、沒人在等的那張
  trashReceipt(byKey) {
    let rc = this.tool && this.tool !== 'scanner' ? this.tool : null;
    if (!rc && byKey) rc = this.receipts.find(r => r.owner.stage !== 'receipt');
    if (!rc) return;
    if (rc.owner.stage === 'receipt') { this.say(rc.owner, '欸，那是我的發票！', 1500); rc.owner.mistake = true; Sfx.bad(); }
    Sfx.trash(); this.trashed++;
    this.removeReceipt(rc);
    this.refreshUI();
  }

  // 結帳完成：要加熱／煮咖啡的去等候區，其他人離開
  finish(c) {
    this.scoreCombo(c);
    if (c.prep) {
      const it = c.items.find(x => x.prep === c.prep);
      this.tray.push({ kind: c.prep, food: it ? it.n : '', owner: c });
      c.stage = 'waitPrep'; c.patience = c.maxPatience; this.paintBar(c);
      c.timerText.setText('排隊中').setBackgroundColor('#ffffff').setVisible(true);
      this.queue = this.queue.filter(x => x !== c); this.clearCounter();
      this.waiting.push(c);
      this.layoutWaiting(); this.layoutQueue(); this.refreshUI();
      return;
    }
    this.served++;
    this.leave(c);
  }

  calmQueue(c) { this.queue.forEach(q => { if (q !== c) { q.patience = Math.min(q.maxPatience, q.patience + 6); this.paintBar(q); } }); }

  scoreCombo(c) {
    if (c.mistake) {
      if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
      this.combo = 0; return;
    }
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo >= 3) {
      const tip = 5 * Math.min(this.combo - 2, 6);
      this.tips += tip; this.sales += tip;
      this.float(`${this.combo} 連擊！小費 +$${tip}`, 580, 290, '#f2c14e');
      Sfx.combo(this.combo);
      this.tweens.add({ targets: this.comboText, scale: 1.3, duration: 120, yoyo: true });
    }
  }

  repeatAsk() {
    const c = this.front(); if (!c || this.view !== COUNTER) return;
    const text = c.stage === 'parcel' ? `（嘆氣）${c.parcel} 啦` : c.cig && !c.cigGot ? `（嘆氣）${c.cig} 號啦` : null;
    if (!text) return;
    c.patience -= 6; c.mistake = true; Sfx.bad();
    this.say(c, text, SAY_SECONDS * 1000);
  }

  // 數字：在櫃台＝取貨系統；在後櫃＝菸的號碼；在貨區＝格數
  typeDigit(d, fromPad) {
    if (this.view === COUNTER) {
      const c = this.front(); if (!c || c.stage !== 'parcel') { if (fromPad) this.float('取貨客來了再用', 845, 360, '#ffe08a'); return; }
      this.typed += d; Sfx.coin();
      if (this.typed.length >= 3) {
        const slot = this.shelf.find(s => s.code === this.typed);
        if (slot) { c.loc = slot.loc; Sfx.beep(); } else { c.loc = '查無'; Sfx.bad(); }
        c.lookCode = this.typed;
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

  // ===== 後櫃 =====
  grabCig(num) {
    if (this.view !== BACK) return;
    if (this.hand.filter(h => h.kind === 'cig').length >= 2) { this.float('手上拿太多了', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'cig', num }); Sfx.pickup();
    const box = this.cigs.find(x => x.num === num).box;
    this.tweens.add({ targets: box, y: box.y - 8, duration: 80, yoyo: true });
    this.refreshUI();
  }

  // 點機器：空的就放東西進去，做好了就拿出來
  machineClick(kind) { const m = this.machines[kind]; if (m.busy) this.takeFromMachine(kind); else this.loadMachine(kind); }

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
    this.resetMachine(kind); Sfx.pickup();
    this.refreshUI();
  }

  resetMachine(kind) { Object.assign(this.machines[kind], { busy: false, done: false, left: 0, order: null }); }

  // ===== 貨區 =====
  grabParcel(slot) {
    if (this.view !== PARCEL || !slot.code) return;
    if (this.hand.some(h => h.kind === 'parcel')) { this.float('手上已經有一個包裹', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'parcel', code: slot.code, slot }); Sfx.pickup();
    slot.code = ''; slot.t.setText(''); slot.rr.setAlpha(0.3);
    this.time.delayedCall(8000, () => { if (this.running) this.fillShelf(); });
    this.refreshUI();
  }

  returnParcel(h) { if (h.slot && !h.slot.code) { h.slot.code = h.code; h.slot.t.setText(`…${h.code}`); h.slot.rr.setAlpha(1); } }

  changeRating(d) {
    this.rating = Phaser.Math.Clamp(this.rating + d, 0, 5);
    this.float(`評價 ${d > 0 ? '+' : ''}${d.toFixed(1)}`, W - 80, 50, d < 0 ? '#ff8a8a' : '#9be29b');
  }

  angry(c) {
    this.angryCount++; this.changeRating(-0.5); Sfx.bad();
    if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
    this.combo = 0;
    c.timerText.setVisible(false); c.payPhone.setVisible(false);
    if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
    this.say(c, c.t.angry, 1500);
    if (this.view === COUNTER) this.cameras.main.shake(120, 0.004);
    if (this.waiting.includes(c)) {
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
    c.view.disableInteractive();
    this.tweens.killTweensOf(c.view);
    this.tweens.add({ targets: c.view, x: OX[COUNTER] + 1040, alpha: 0, delay: 700, duration: 700, onComplete: () => c.view.destroy() });
  }

  clearCounter() { this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; if (this.view === COUNTER) this.typed = ''; }

  orderStatus(c) {
    if (this.hand.some(h => h.owner === c)) return { text: '好了！拿回櫃台', ready: true };
    for (const m of Object.values(this.machines)) {
      if (m.order && m.order.owner === c) return m.done ? { text: '好了！去後櫃拿', ready: true } : { text: `${Math.ceil(Math.max(0, m.left))} 秒`, ready: false };
    }
    return { text: '排隊中', ready: false };
  }

  // ===== 每一幀 =====
  update(_, deltaMs) {
    if (!this.running) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    // 來客節奏：一天分四段（清閒 → 正常 → 午餐尖峰 → 收尾）
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      const p = this.elapsed / SHIFT_SECONDS;
      const range = this.practice ? [16, 24] : p < 0.2 ? [20, 28] : p < 0.55 ? [15, 22] : p < 0.8 ? [9, 14] : [20, 28];
      this.nextSpawn = rand(range[0], range[1]);
      this.spawnCustomer();
    }

    // 客人走到櫃台了，而且你正面對櫃台 → 他才開口
    const head = this.queue[0];
    if (head && head.atFront && !head.presented && this.view === COUNTER) this.presentCustomer(head);

    for (const c of [...this.queue]) {
      if (c.stage === 'gone' || c.stage === 'resolving') continue;
      if (c.stage === 'receipt') {
        // 等發票：等太久就自己走，發票留在檯面上
        c.receiptLeft -= dt;
        if (c.receiptLeft <= 0) { c.mistake = true; this.say(c, '發票不給我喔…算了', 1200); this.finish(c); }
        continue;
      }
      if (c === this.queue[0] && c.atFront) c.patience -= dt;
      else {
        c.waited += dt;
        const pos = this.queue.indexOf(c);
        if (c.waited > 15) c.patience -= dt * 0.3 / Math.max(1, pos);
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

    for (const c of [...this.waiting]) {
      const st = this.orderStatus(c);
      c.patience -= dt * (st.ready ? 1 : 0.4);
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
      const mins = Math.floor(this.elapsed / SHIFT_SECONDS * 480);
      const hh = 7 + Math.floor(mins / 60), mm = mins % 60;
      this.clockText.setText(`第 1 天  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    }
    this.salesText.setText(`營業額 $${this.sales - this.lost} / 目標 $${TARGET_SALES}`);
    this.comboText.setText(this.combo >= 2 ? `${this.combo} 連擊` : '');
    this.ratingText.setText(`評價 ${this.rating.toFixed(1)} ★`);

    this.viewText.setText(VIEWS[this.view]);
    const handNames = this.hand.map(h => h.kind === 'cig' ? `${h.num} 號菸` : h.kind === 'parcel' ? `包裹…${h.code}` : h.food);
    this.handText.setText(handNames.length ? `手上：${handNames.join('、')}` : '').setVisible(handNames.length > 0);
    this.arrowL.setVisible(this.view > 0); this.arrowLText.setText(this.view > 0 ? VIEWS[this.view - 1] : '');
    this.arrowR.setVisible(this.view < 2); this.arrowRText.setText(this.view < 2 ? VIEWS[this.view + 1] : '');

    const c = this.front();
    const s = c ? c.stage : 'none';
    if (this.view !== COUNTER) {
      const h = this.queue[0];
      const r = h ? h.patience / h.maxPatience : 1;
      const mood = !h ? '沒人' : r > 0.5 ? '還好' : r > 0.25 ? '有點急' : '快生氣了！';
      const ready = this.waiting.filter(w => this.orderStatus(w).ready).length;
      this.counterInfo.setText(`櫃台：${this.queue.length} 人排隊・前面的人${mood}${this.waiting.length ? `・等候 ${this.waiting.length} 人` : ''}${ready ? `（${ready} 份待交）` : ''}`)
        .setBackgroundColor(h && r <= 0.25 ? '#b23b3b' : '#3d4f46').setVisible(true);
    } else this.counterInfo.setVisible(false);

    // 收銀機
    const lines = [];
    if (c && s === 'parcel') lines.push('取貨', '→ 右邊取貨系統', '   打末三碼');
    else if (c) {
      const scanned = c.items.filter(i => i.scanned);
      lines.push(`品項 ${scanned.length}/${c.items.length}　$${scanned.reduce((a, i) => a + i.p, 0)}`);
      if (c.cig && !c.cigGot) lines.push('還要拿菸（◀ 後櫃）');
      if (c.carrierScanned) lines.push('載具 ✓');
      if (s === 'items') lines.push('刷商品中…');
      if (s === 'pay') lines.push('→ 按「結帳」');
      if (s === 'paying') lines.push(c.chosen === 'mobile' ? '請刷客人付款碼' : '客人怎麼付？');
      if (s === 'receipt') lines.push('發票 → 拿給客人');
    } else lines.push(this.queue[0] ? '客人在等你' : '等待客人');
    this.regText.setText(lines.join('\n'));
    const dispute = s === 'dispute';
    this.btnPay.setVisible(!dispute).setEnabled(s === 'pay');
    this.btnMobile.setVisible(!dispute).setEnabled(s === 'paying' && !c.chosen);
    this.btnCash.setVisible(!dispute).setEnabled(s === 'paying' && !c.chosen);
    this.btnRefuse.setVisible(dispute); this.btnGiveIn.setVisible(dispute);

    // 取貨系統
    if (s === 'parcel') {
      const res = c.loc === '查無' ? `…${c.lookCode} 查無此包裹` : c.loc ? `…${c.lookCode}\n在貨區 ${c.loc[0]}-${c.loc[1]}（▶）` : '';
      this.lookupText.setText(`末三碼：${(this.typed + '___').slice(0, 3).split('').join(' ')}\n${res}`);
    } else this.lookupText.setText('（取貨客來了再用）');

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

    this.shelfTyped.setText(this.view === PARCEL && this.typed ? `輸入：${this.typed} _` : '');
  }

  endShift() {
    if (!this.running) return;
    this.running = false;
    this.tweens.killAll();
    this.setTool(null);
    const net = this.sales - this.lost;
    const pass = net >= TARGET_SALES;
    const f = o => this.fixed(o);
    f(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setInteractive().setDepth(60));
    f(this.add.rectangle(W / 2, H / 2, 520, 450, 0xf3f1e8).setStrokeStyle(4, 0x1d2a24).setDepth(61));
    const title = this.practice ? '練習結束' : pass ? '下班！達成目標' : '下班…沒達到目標';
    f(this.add.text(W / 2, 92, title, { fontFamily: FONT, fontSize: '30px', color: this.practice || pass ? '#2f7d4a' : '#b23b3b', fontStyle: 'bold' }).setOrigin(0.5).setDepth(62));
    const s = Math.floor(this.elapsed);
    const stats = [
      `營業額  $${net}${this.practice ? `（練習 ${Math.floor(s / 60)} 分 ${s % 60} 秒）` : `（目標 $${TARGET_SALES}）`}`,
      `其中小費  $${this.tips}`,
      `被凹  $${this.lost}`,
      `服務客人  ${this.served} 位`,
      `生氣離開  ${this.angryCount} 位`,
      `丟掉的發票  ${this.trashed} 張・檯面上還有 ${this.receipts.length} 張`,
      `最高連擊  ${this.bestCombo}`,
      `評價  ${this.rating.toFixed(1)} ★`,
    ];
    f(this.add.text(W / 2, 258, stats.join('\n'), { fontFamily: FONT, fontSize: '18px', color: '#1d1d1d', lineSpacing: 7, align: 'center' }).setOrigin(0.5).setDepth(62));
    this.btnAgain = f(makeButton(this, W / 2 - 110, 440, 190, 50, '再一天 [Enter]', () => this.scene.restart({ practice: this.practice })).setDepth(62));
    f(makeButton(this, W / 2 + 110, 440, 190, 50, '回標題', () => this.scene.start('boot'), 0xbfe3f2).setDepth(62));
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
