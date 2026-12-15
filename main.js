// 超商店員模擬器：第 1 週方塊原型
// 結構：BootScene（標題）→ ShiftScene（一班 3 分鐘）→ 結算畫面（同一個 scene 內的覆蓋層）
{
const W = 960, H = 540;
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC","WenQuanYi Zen Hei",sans-serif';
const SHIFT_SECONDS = 180;      // 一班的長度（真實秒數）
const TARGET_SALES = 1500;      // 營業額目標
const MICRO_SECONDS = 10;       // 微波時間
const MAX_QUEUE = 5;            // 排隊上限

// ---------- 資料：商品與客人 ----------
const SNACKS = [
  { n: '礦泉水', p: 20 }, { n: '綠茶', p: 25 }, { n: '御飯糰', p: 35 }, { n: '茶葉蛋', p: 13 },
  { n: '洋芋片', p: 35 }, { n: '泡麵', p: 39 }, { n: '鮮奶', p: 45 }, { n: '口香糖', p: 25 },
];
const MEALS = [ { n: '雞腿便當', p: 89 }, { n: '義大利麵', p: 69 }, { n: '滷肉飯', p: 59 } ];

const TYPES = {
  student: { name: '學生', color: 0x4a90d9, weight: 3, patience: 40, items: [1, 2], meal: 0, mobile: 0.1, member: 0.1, carrier: 0.1,
    hi: '我要這些～', angry: '算了不買了' },
  office: { name: '上班族', color: 0x7b8794, weight: 3, patience: 45, items: [0, 1], meal: 1, mobile: 0.8, member: 0.5, carrier: 0.8,
    hi: '結帳，謝謝', angry: '我要遲到了啦！' },
  uncle: { name: '阿伯', color: 0xa0785a, weight: 2, patience: 60, items: [1, 2], meal: 0, mobile: 0, member: 0.6, carrier: 0,
    hi: '少年仔，結帳', angry: '現在的年輕人喔…', bill: 1000 },
  courier: { name: '外送員', color: 0x2fb36d, weight: 2, patience: 28, items: [1, 1], meal: 0, mobile: 1, member: 0, carrier: 0.5,
    hi: '快點快點！', angry: '我的單要超時了！' },
  karen: { name: '奧客', color: 0xd9534f, weight: 1, patience: 30, items: [1, 2], meal: 0.5, mobile: 0, member: 0.3, carrier: 0.3,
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
  babble(pitch = 1) { // 小小兵式的嘰哩咕嚕
    const n = randInt(3, 6);
    for (let i = 0; i < n; i++) this.tone(rand(380, 720) * pitch, 0.06, 'square', 0.035, i * 0.07);
  },
};

// ---------- 小工具：按鈕 ----------
function makeButton(scene, x, y, w, h, label, onClick, color = 0xf2c14e) {
  const bg = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(2, 0x2b2b2b);
  const tx = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: '17px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, tx]).setSize(w, h);
  btn.setInteractive({ useHandCursor: true });
  btn.enabled = true;
  btn.on('pointerdown', () => { if (btn.enabled) { scene.tweens.add({ targets: btn, scale: 0.94, duration: 60, yoyo: true }); onClick(); } });
  btn.setEnabled = on => { btn.enabled = on; btn.setAlpha(on ? 1 : 0.35); };
  btn.setLabel = s => tx.setText(s);
  return btn;
}

// ---------- 標題畫面 ----------
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 90, '超商店員模擬器', { fontFamily: FONT, fontSize: '46px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 140, '方塊原型 · 第 1 週', { fontFamily: FONT, fontSize: '18px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '1. 點櫃台上的商品，逐一「嗶」條碼',
      '2. 看客人說要付現金還是手機，按對的按鈕',
      '3. 付現金要從錢櫃找零，找完按「找零完成」',
      '4. 記得在結帳前問「會員」和「載具」',
      '5. 便當要微波：結完帳按「微波」，好了點微波爐拿給客人',
      `一班 ${SHIFT_SECONDS / 60} 分鐘，營業額達到 $${TARGET_SALES} 就過關`,
    ];
    this.add.text(W / 2, 290, how.join('\n'), { fontFamily: FONT, fontSize: '19px', color: '#f3f1e8', lineSpacing: 10 }).setOrigin(0.5);
    makeButton(this, W / 2, 460, 220, 56, '開始上班', () => { Sfx.init(); this.scene.start('shift'); });
  }
}

// ---------- 一班 ----------
class ShiftScene extends Phaser.Scene {
  constructor() { super('shift'); }

  create() {
    this.elapsed = 0; this.sales = 0; this.rating = 5; this.served = 0; this.angryCount = 0; this.lost = 0;
    this.queue = []; this.pickup = null; this.itemBoxes = []; this.given = 0; this.running = true;
    this.nextSpawn = 1.5; this.uiTick = 0;
    this.micro = { busy: false, done: false, left: 0, food: '' };

    this.drawStore();
    this.drawHud();
    this.drawWorkspace();
    this.refreshUI();
  }

  // ===== 畫面 =====
  drawStore() {
    this.add.rectangle(W / 2, 170, W, 260, 0xe8e4d8);            // 店內牆面
    this.add.rectangle(W / 2, 290, W, 24, 0x8a5a3b);             // 櫃台檯面
    this.add.rectangle(W / 2, 420, W, 236, 0x3d4f46);            // 櫃台內側工作區
    this.add.rectangle(925, 190, 60, 180, 0x9fc5b0).setStrokeStyle(3, 0x5e7d6c); // 自動門
    this.add.text(925, 92, '門口', { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' }).setOrigin(0.5);
    // 微波爐
    this.microBox = this.add.rectangle(85, 225, 130, 90, 0x555c66).setStrokeStyle(3, 0x22262b).setInteractive({ useHandCursor: true });
    this.add.rectangle(70, 225, 86, 60, 0x1f2328);
    this.microText = this.add.text(70, 225, '空', { fontFamily: FONT, fontSize: '15px', color: '#9be29b', align: 'center' }).setOrigin(0.5);
    this.add.text(85, 168, '微波爐', { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' }).setOrigin(0.5);
    this.microBar = this.add.rectangle(25, 262, 0, 6, 0x9be29b).setOrigin(0, 0.5);
    this.microBox.on('pointerdown', () => this.takeFromMicro());
  }

  drawHud() {
    this.add.rectangle(W / 2, 20, W, 40, 0x1d2a24);
    const st = { fontFamily: FONT, fontSize: '18px', color: '#f3f1e8' };
    this.clockText = this.add.text(16, 10, '', st);
    this.salesText = this.add.text(W / 2, 10, '', st).setOrigin(0.5, 0);
    this.ratingText = this.add.text(W - 16, 10, '', st).setOrigin(1, 0);
  }

  drawWorkspace() {
    const lab = { fontFamily: FONT, fontSize: '13px', color: '#bcd3c4' };
    this.add.text(20, 308, '櫃台上的商品（點一下＝嗶條碼）', lab);
    // 問句與付款按鈕
    this.btnMember = makeButton(this, 75, 470, 120, 42, '問會員', () => this.ask('member'), 0xbfe3f2);
    this.btnCarrier = makeButton(this, 205, 470, 120, 42, '問載具', () => this.ask('carrier'), 0xbfe3f2);
    this.btnCash = makeButton(this, 75, 518, 120, 40, '收現金', () => this.takeCash());
    this.btnMobile = makeButton(this, 205, 518, 120, 40, '掃手機付款', () => this.takeMobile());
    this.btnMicro = makeButton(this, 340, 494, 120, 88, '微波', () => this.startMicro(), 0xf0a868);

    // 收銀機螢幕
    this.add.rectangle(560, 420, 190, 190, 0x14201a).setStrokeStyle(3, 0x0b120e);
    this.add.text(470, 330, '收銀機', lab);
    this.regText = this.add.text(475, 350, '', { fontFamily: FONT, fontSize: '17px', color: '#9be29b', lineSpacing: 6 });

    // 奧客爭議按鈕（平常隱藏）
    this.btnRefuse = makeButton(this, 560, 452, 175, 38, '他給的是 500', () => this.resolveDispute(false), 0xbfe3f2).setVisible(false);
    this.btnGiveIn = makeButton(this, 560, 498, 175, 38, '好啦補給你', () => this.resolveDispute(true), 0xf2b8b8).setVisible(false);

    // 錢櫃
    this.add.text(680, 330, '錢櫃（點鈔票或硬幣找零）', lab);
    const denoms = [500, 100, 50, 10, 5, 1];
    this.denomBtns = denoms.map((d, i) => makeButton(this, 720 + (i % 3) * 78, 375 + Math.floor(i / 3) * 52, 70, 44, `$${d}`,
      () => this.addChange(d), d >= 100 ? 0xa7d4a0 : 0xd9d2b8));
    this.btnClear = makeButton(this, 735, 500, 100, 40, '清除', () => { this.given = 0; Sfx.coin(); this.refreshUI(); }, 0xd9d2b8);
    this.btnDone = makeButton(this, 860, 500, 140, 40, '找零完成', () => this.finishChange());
  }

  // ===== 客人 =====
  spawnCustomer() {
    if (this.queue.length >= MAX_QUEUE) return;
    const key = pickType(), t = TYPES[key];
    const items = [];
    const nSnacks = randInt(t.items[0], t.items[1]);
    for (let i = 0; i < nSnacks; i++) items.push({ ...pick(SNACKS) });
    const needsMeal = Math.random() < t.meal;
    if (needsMeal) items.push({ ...pick(MEALS), meal: true });
    if (!items.length) items.push({ ...pick(SNACKS) });
    const total = items.reduce((s, it) => s + it.p, 0);
    const mobile = Math.random() < t.mobile;
    const bill = t.bill || [100, 500, 1000].find(b => b >= total);

    const c = {
      key, t, items, total, needsMeal, pay: mobile ? 'mobile' : 'cash', bill,
      hasMember: Math.random() < t.member, hasCarrier: Math.random() < t.carrier,
      asked: { member: false, carrier: false }, stage: 'queue', arrived: false,
      patience: t.patience, maxPatience: t.patience, waited: 0,
    };
    const body = this.add.rectangle(0, 0, 64, 96, t.color).setStrokeStyle(2, 0x222222);
    const head = this.add.circle(0, -66, 22, 0xf4d6b8).setStrokeStyle(2, 0x222222);
    const label = this.add.text(0, 0, t.name, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    const barBg = this.add.rectangle(0, -100, 60, 7, 0x333333);
    const bar = this.add.rectangle(-30, -100, 60, 7, 0x6fd36f).setOrigin(0, 0.5);
    c.view = this.add.container(1000, 232, [body, head, label, barBg, bar]);
    c.bar = bar;
    this.queue.push(c);
    this.layoutQueue();
  }

  queueX(i) { return i === 0 ? 330 : 400 + i * 95; }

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
    c.arrived = true; c.stage = 'items';
    // 輪到他時，耐心至少回到 6 成：排隊等久只影響「會不會中途離開」，不會讓櫃台前直接爆掉
    c.patience = Math.max(c.patience, c.maxPatience * 0.6); this.paintBar(c);
    this.say(c, c.needsMeal ? '結帳，便當幫我微波' : c.t.hi);
    this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = [];
    c.items.forEach((it, i) => {
      const x = 70 + i * 100, y = 360;
      const r = this.add.rectangle(0, 0, 90, 58, it.meal ? 0xf7e1b5 : 0xffffff).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 14, `$${it.p}`, { fontFamily: FONT, fontSize: '13px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(90, 58).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => this.scan(c, it, box, r));
      this.itemBoxes.push(box);
    });
    this.refreshUI();
  }

  say(c, text, ms = 2200) {
    if (c.bubble) c.bubble.destroy();
    const tx = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', wordWrap: { width: 170 } }).setOrigin(0.5);
    const bw = Math.max(80, tx.width + 20), bh = tx.height + 14;
    const bg = this.add.rectangle(0, 0, bw, bh, 0xffffff).setStrokeStyle(2, 0x222222);
    c.bubble = this.add.container(0, -128 - bh / 2, [bg, tx]);
    c.view.add(c.bubble);
    Sfx.babble(c.key === 'uncle' ? 0.7 : c.key === 'student' ? 1.3 : 1);
    const mine = c.bubble;
    this.time.delayedCall(ms, () => { if (c.bubble === mine) { mine.destroy(); c.bubble = null; } });
  }

  float(text, x, y, color = '#ffffff') {
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '18px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  front() { const c = this.queue[0]; return c && c.arrived ? c : null; }

  // ===== 動作 =====
  scan(c, it, box, r) {
    if (this.front() !== c || c.stage !== 'items' || it.scanned) return;
    it.scanned = true; Sfx.beep();
    r.setFillStyle(0x9be29b);
    this.tweens.add({ targets: box, alpha: 0.45, duration: 150 });
    if (c.items.every(x => x.scanned)) {
      c.stage = 'pay';
      this.time.delayedCall(250, () => { if (c.stage === 'pay') this.say(c, c.pay === 'cash' ? `用現金（$${c.bill}）` : '我用手機付'); });
    }
    this.refreshUI();
  }

  ask(kind) {
    const c = this.front();
    if (!c || !['items', 'pay', 'change'].includes(c.stage) || c.asked[kind]) return;
    c.asked[kind] = true;
    const has = kind === 'member' ? c.hasMember : c.hasCarrier;
    if (has) { this.say(c, kind === 'member' ? '有，掃這個' : '有，載具在這'); this.time.delayedCall(300, () => Sfx.beep()); }
    else this.say(c, kind === 'member' ? '沒有' : '不用');
    this.refreshUI();
  }

  takeCash() {
    const c = this.front(); if (!c || c.stage !== 'pay') return;
    if (c.pay !== 'cash') { this.say(c, '我要用手機付啦'); c.patience -= 2; Sfx.bad(); return; }
    c.stage = 'change'; this.given = 0; Sfx.coin();
    this.refreshUI();
  }

  takeMobile() {
    const c = this.front(); if (!c || c.stage !== 'pay') return;
    if (c.pay !== 'mobile') { this.say(c, '我要付現金啦'); c.patience -= 2; Sfx.bad(); return; }
    Sfx.beep(); this.completePayment(c);
  }

  addChange(d) {
    const c = this.front(); if (!c || c.stage !== 'change') return;
    this.given += d; Sfx.coin(); this.refreshUI();
  }

  finishChange() {
    const c = this.front(); if (!c || c.stage !== 'change') return;
    const need = c.bill - c.total;
    if (this.given < need) { this.say(c, `少找我 ${need - this.given} 元喔`); c.patience -= 3; Sfx.bad(); return; }
    if (this.given > need) {
      const over = this.given - need; this.lost += over;
      this.float(`多找了 $${over}`, 560, 330, '#ff8a8a');
    }
    this.completePayment(c);
  }

  completePayment(c) {
    this.sales += c.total; Sfx.cash();
    // 結帳順利 → 後面排隊的人鬆一口氣，耐心回一點（讓失誤後救得回來）
    this.queue.forEach(q => { if (q !== c) { q.patience = Math.min(q.maxPatience, q.patience + 4); this.paintBar(q); } });
    this.float(`+$${c.total}`, 560, 360, '#9be29b');
    let forgot = null;
    if (c.hasCarrier && !c.asked.carrier) forgot = '欸？你沒問我載具！';
    else if (c.hasMember && !c.asked.member) forgot = '我有會員欸，怎麼沒問？';
    if (forgot) { this.changeRating(-0.2); this.time.delayedCall(200, () => this.say(c, forgot)); }

    if (c.key === 'karen' && c.pay === 'cash' && Math.random() < 0.6) {
      c.stage = 'dispute';
      this.time.delayedCall(forgot ? 1600 : 300, () => { if (c.stage === 'dispute') this.say(c, '我明明給你一千！', 4000); });
      this.refreshUI(); return;
    }
    this.afterPay(c);
  }

  resolveDispute(giveIn) {
    const c = this.front(); if (!c || c.stage !== 'dispute') return;
    if (giveIn) { this.lost += 500; this.float('-$500', 560, 330, '#ff8a8a'); Sfx.bad(); this.say(c, '這還差不多'); }
    else { this.say(c, '哼，算你記性好'); }
    this.time.delayedCall(700, () => this.afterPay(c));
    c.stage = 'resolving'; this.refreshUI();
  }

  afterPay(c) {
    if (c.needsMeal) { c.stage = 'micro'; this.time.delayedCall(400, () => { if (c.stage === 'micro') this.say(c, '幫我微波～'); }); this.refreshUI(); return; }
    this.served++;
    this.time.delayedCall(250, () => this.say(c, '謝謝～', 1200));
    this.leave(c, true);
  }

  startMicro() {
    const c = this.front(); if (!c || c.stage !== 'micro' || this.micro.busy) return;
    const meal = c.items.find(it => it.meal);
    Object.assign(this.micro, { busy: true, done: false, left: MICRO_SECONDS, food: meal ? meal.n : '便當' });
    Sfx.beep();
    c.stage = 'waitMicro'; c.patience = c.maxPatience; c.bar.setFillStyle(0x6fd36f);
    this.queue.shift(); this.pickup = c;
    this.clearCounter();
    this.tweens.add({ targets: c.view, x: 205, scale: 0.85, duration: 400 });
    this.layoutQueue(); this.refreshUI();
  }

  takeFromMicro() {
    if (!this.micro.busy) return;
    if (!this.micro.done) { this.float('還沒好', 85, 190, '#ffe08a'); return; }
    const c = this.pickup;
    this.resetMicro();
    if (c) { this.served++; this.say(c, '謝謝～', 1200); this.pickup = null; this.walkOut(c); }
    this.refreshUI();
  }

  resetMicro() { Object.assign(this.micro, { busy: false, done: false, left: 0, food: '' }); }

  changeRating(d) {
    this.rating = Phaser.Math.Clamp(this.rating + d, 0, 5);
    this.float(`評價 ${d > 0 ? '+' : ''}${d.toFixed(1)}`, W - 80, 50, d < 0 ? '#ff8a8a' : '#9be29b');
  }

  angry(c) {
    this.angryCount++; this.changeRating(-0.5); Sfx.bad();
    this.say(c, c.t.angry, 1500);
    this.cameras.main.shake(120, 0.004);
    if (c === this.pickup) { this.pickup = null; this.resetMicro(); this.walkOut(c); }
    else this.leave(c, false);
  }

  leave(c, happy) {
    const wasFront = this.queue[0] === c;
    this.queue = this.queue.filter(x => x !== c);
    c.stage = 'gone';
    if (wasFront) this.clearCounter();
    this.walkOut(c);
    this.layoutQueue(); this.refreshUI();
  }

  walkOut(c) {
    c.stage = 'gone';
    this.tweens.add({ targets: c.view, x: 1040, alpha: 0, delay: 600, duration: 700, onComplete: () => c.view.destroy() });
  }

  clearCounter() {
    this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; this.given = 0;
  }

  // ===== 每一幀 =====
  update(_, deltaMs) {
    if (!this.running) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    // 來客節奏：開頭清閒 → 正常 → 尖峰 → 收尾
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      const p = this.elapsed / SHIFT_SECONDS;
      const range = p < 0.2 ? [5, 8] : p < 0.55 ? [4, 7] : p < 0.8 ? [2, 3.5] : [6, 9];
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
    if (this.pickup && this.micro.done) {
      this.pickup.patience -= dt * 1.5; this.paintBar(this.pickup);
      if (this.pickup.patience <= 0) this.angry(this.pickup);
    }

    // 微波爐
    if (this.micro.busy && !this.micro.done) {
      this.micro.left -= dt;
      if (this.micro.left <= 0) { this.micro.done = true; Sfx.ding(); this.tweens.add({ targets: this.microBox, alpha: 0.5, duration: 200, yoyo: true, repeat: 3 }); }
    }

    this.uiTick -= dt;
    if (this.uiTick <= 0) { this.uiTick = 0.2; this.refreshUI(); }

    if (this.elapsed >= SHIFT_SECONDS) this.endShift();
  }

  paintBar(c) {
    const r = Math.max(0, c.patience / c.maxPatience);
    c.bar.width = 60 * r;
    c.bar.setFillStyle(r > 0.5 ? 0x6fd36f : r > 0.25 ? 0xf2c14e : 0xe05555);
  }

  refreshUI() {
    const mins = Math.floor(this.elapsed / SHIFT_SECONDS * 180);
    const hh = 7 + Math.floor(mins / 60), mm = mins % 60;
    this.clockText.setText(`第 1 天  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    const net = this.sales - this.lost;
    this.salesText.setText(`營業額 $${net} / 目標 $${TARGET_SALES}`);
    this.ratingText.setText(`評價 ${this.rating.toFixed(1)} ★`);

    const c = this.front();
    const s = c ? c.stage : 'none';
    const lines = [];
    if (c) {
      const scanned = c.items.filter(i => i.scanned);
      lines.push(`品項 ${scanned.length}/${c.items.length}`);
      lines.push(`總計 $${scanned.reduce((a, i) => a + i.p, 0)}`);
      if (s === 'change') {
        lines.push(`客人付 $${c.bill}`, `應找 $${c.bill - c.total}`, `已找 $${this.given}`);
      } else if (s === 'pay') lines.push('等待付款');
      else if (s === 'micro') lines.push('已付款', '→ 按「微波」');
      else if (s === 'dispute') lines.push('客人有意見…');
      const flags = [c.asked.member ? '會員✓' : '', c.asked.carrier ? '載具✓' : ''].filter(Boolean).join(' ');
      if (flags && s !== 'change') lines.push(flags);
    } else lines.push('等待客人');
    this.regText.setText(lines.join('\n'));

    const canAsk = c && ['items', 'pay', 'change'].includes(s);
    this.btnMember.setEnabled(!!(canAsk && !c.asked.member));
    this.btnCarrier.setEnabled(!!(canAsk && !c.asked.carrier));
    this.btnCash.setEnabled(s === 'pay');
    this.btnMobile.setEnabled(s === 'pay');
    this.btnMicro.setEnabled(s === 'micro' && !this.micro.busy);
    this.denomBtns.forEach(b => b.setEnabled(s === 'change'));
    this.btnClear.setEnabled(s === 'change');
    this.btnDone.setEnabled(s === 'change');
    this.btnRefuse.setVisible(s === 'dispute'); this.btnGiveIn.setVisible(s === 'dispute');
    this.regText.setVisible(s !== 'dispute');

    if (!this.micro.busy) { this.microText.setText('空'); this.microBar.width = 0; }
    else if (this.micro.done) { this.microText.setText(`${this.micro.food}\n好了！點我`); this.microBar.width = 120; }
    else {
      this.microText.setText(`${this.micro.food}\n${Math.ceil(this.micro.left)} 秒`);
      this.microBar.width = 120 * (1 - this.micro.left / MICRO_SECONDS);
    }
  }

  endShift() {
    this.running = false;
    this.tweens.killAll();
    const net = this.sales - this.lost;
    const pass = net >= TARGET_SALES;
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72).setInteractive(); // 擋住後面的按鈕
    this.add.rectangle(W / 2, H / 2, 520, 380, 0xf3f1e8).setStrokeStyle(4, 0x1d2a24);
    this.add.text(W / 2, 130, pass ? '下班！達成目標' : '下班…沒達到目標', { fontFamily: FONT, fontSize: '30px', color: pass ? '#2f7d4a' : '#b23b3b', fontStyle: 'bold' }).setOrigin(0.5);
    const stats = [
      `營業額  $${net}（目標 $${TARGET_SALES}）`,
      `多找／被凹  $${this.lost}`,
      `服務客人  ${this.served} 位`,
      `生氣離開  ${this.angryCount} 位`,
      `評價  ${this.rating.toFixed(1)} ★`,
    ];
    this.add.text(W / 2, 265, stats.join('\n'), { fontFamily: FONT, fontSize: '20px', color: '#1d1d1d', lineSpacing: 10, align: 'center' }).setOrigin(0.5);
    makeButton(this, W / 2, 400, 200, 52, '再上一班', () => this.scene.restart());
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
