// 客人：產生、排隊、需求便條、說話、等候區、生氣、離開。
// 每位客人身上有一個 stage（現在走到哪一步）：
//   queue 排隊 → 走到櫃台 → （你面對櫃台才開口）items 結帳中／parcel 取貨中
//   → paying 付款中 →（奧客）dispute → receipt 等發票 → waitPrep 在等候區等咖啡／便當 → gone 離開
const Customers = {
  spawnCustomer() {
    if (this.queue.length >= MAX_QUEUE) return;
    let key = pickType(), t = TYPES[key];
    let parcel = null, cod = 0;
    if (t.parcel) {
      const taken = new Set([...this.queue.map(q => q.parcel), ...this.slots.filter(Boolean).map(o => o.code)].filter(Boolean));
      const free = this.shelf.filter(s => s.code && !taken.has(s.code));
      if (free.length) { const sl = pick(free); parcel = sl.code; cod = sl.cod; }
      else { key = 'student'; t = TYPES[key]; }
    }
    const items = [];
    let cig = null, coffee = null, wantMicro = false;
    if (!parcel) {
      const n = randInt(t.items[0], t.items[1]);
      for (let i = 0; i < n; i++) items.push({ ...pick(SNACKS), kind: 'snack' });
      if (t.cig || (t.teenCig && Math.random() < t.teenCig)) cig = pick(this.cigs).num;
      if (Math.random() < t.beer) items.push({ ...BEER, kind: 'alcohol' });
      if (Math.random() < t.meal) { items.push({ ...pick(MEALS), kind: 'meal' }); wantMicro = Math.random() < t.micro; }
      if (Math.random() < t.coffee) coffee = pick(COFFEES);
      if (!items.length && !cig && !coffee) items.push({ ...pick(SNACKS), kind: 'snack' });
    }
    const hasCarrier = (!parcel || cod > 0) && Math.random() < t.carrier; // 已付款的包裹不用結帳，也就不用載具
    const c = {
      key, t, items, parcel, cod, cig, coffee, wantMicro,
      age: randInt(t.age[0], t.age[1]),
      wantBag: !parcel && Math.random() < t.bag, bagGiven: false,
      pay: (r => r < t.mobile ? 'mobile' : r < t.mobile + t.card ? 'card' : 'cash')(Math.random()),
      hasCarrier, noReceipt: !hasCarrier && Math.random() < t.noReceipt,
      stage: 'queue', atFront: false, presented: false, mistake: false,
      patience: t.patience, maxPatience: t.patience, waited: 0, jobs: 0,
    };
    this.drawCustomer(c);
    this.queue.push(c);
    this.layoutQueue();
  },

  drawCustomer(c) {
    const t = c.t;
    const parts = [
      this.add.rectangle(0, 0, 64, 96, t.color).setStrokeStyle(2, 0x222222),
      this.add.circle(0, -66, 22, 0xf4d6b8).setStrokeStyle(2, 0x222222),
      this.add.text(0, 0, t.name, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5),
      this.add.rectangle(0, -100, 60, 7, 0x333333),
    ];
    c.bar = this.add.rectangle(-30, -100, 60, 7, 0x6fd36f).setOrigin(0, 0.5);
    parts.push(c.bar);
    if (c.hasCarrier) { // 左手：載具條碼（一條一條的）
      const lines = [-5, -2, 1, 4].map(dx => this.add.rectangle(-44 + dx, 4, 1.5, 18, 0x111111));
      c.phone = this.add.container(0, 0, [this.add.rectangle(-44, 4, 20, 34, 0x222222), this.add.rectangle(-44, 4, 14, 26, 0xffffff), ...lines]);
      parts.push(c.phone);
    }
    // 右手：付款碼（方格）或信用卡，結帳時才拿出來
    const q = [];
    for (let i = 0; i < 9; i++) if (i % 2 === 0) q.push(this.add.rectangle(44 + (i % 3) * 4, Math.floor(i / 3) * 4, 3.5, 3.5, 0x111111));
    c.payPhone = this.add.container(0, 0, [this.add.rectangle(48, 4, 20, 34, 0x222222), this.add.rectangle(48, 4, 14, 26, 0xffffff), ...q]).setVisible(false);
    c.card = this.add.container(0, 0, [this.add.rectangle(50, 6, 34, 22, 0x3c6fb0).setStrokeStyle(1, 0x111111), this.add.rectangle(42, 2, 8, 6, 0xe0c341)]).setVisible(false);
    parts.push(c.payPhone, c.card);
    c.timerText = this.add.text(0, -116, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 4, y: 1 } }).setOrigin(0.5).setVisible(false);
    parts.push(c.timerText);
    c.view = this.add.container(OX[COUNTER] + 1000, 232, parts);
  },

  queueX(i) { return OX[COUNTER] + (i === 0 ? 400 : 470 + i * 100); },

  layoutQueue() {
    this.queue.forEach((c, i) => {
      const x = this.queueX(i);
      if (c.view.x === x) return;
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x, duration: 500, ease: 'Sine.easeOut', onComplete: () => {
        if (i === 0 && this.queue[0] === c) c.atFront = true;
      } });
    });
  },

  layoutWaiting() {
    this.waiting.forEach((c, i) => {
      this.tweens.killTweensOf(c.view);
      this.tweens.add({ targets: c.view, x: OX[COUNTER] + 110 + i * 58, scale: 0.72, duration: 400 });
    });
  },

  // 滑鼠底下是哪位客人（櫃台前那位，或等候區的人）
  customerAt(wx, wy) {
    const list = [this.front(), ...this.waiting].filter(Boolean);
    return list.find(c => Math.abs(wx - c.view.x) <= 45 * c.view.scale && wy >= c.view.y - 90 * c.view.scale && wy <= c.view.y + 50 * c.view.scale);
  },

  // 客人說出需求。只在他輪到、而且你面對櫃台時才會被呼叫
  presentCustomer(c) {
    c.presented = true;
    c.patience = Math.max(c.patience, c.maxPatience * 0.6); this.paintBar(c);
    this.pos.reset();
    this.renderItems(c);
    c.stage = c.parcel ? 'parcel' : 'items';
    this.showRequest(c);
    Sfx.babble(c.key === 'uncle' ? 0.7 : c.key === 'student' ? 1.3 : 1);
    this.refreshUI();
  },

  // 客人的需求（頭上的黃色便條，付完錢才消失）
  requestText(c) {
    if (c.parcel) return `取貨，末三碼 ${c.parcel}`;
    const parts = [];
    if (c.cig) parts.push(`${c.cig} 號一包`);
    else if (c.t.hi) parts.push(c.t.hi);
    if (c.items.some(i => i.kind === 'meal')) parts.push(c.wantMicro ? '便當幫我微波' : '便當不用微波');
    if (c.coffee) parts.push(`再一杯${c.coffee.n}`);
    if (c.wantBag) parts.push('要袋子');
    return parts.join('，');
  },

  showRequest(c) {
    this.hideRequest(c);
    const tx = this.add.text(0, 0, this.requestText(c), { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', fontStyle: 'bold', wordWrap: { width: 190 }, align: 'center' }).setOrigin(0.5);
    const bw = Math.max(90, tx.width + 20), bh = tx.height + 14;
    c.req = this.add.container(0, -136 - bh / 2, [this.add.rectangle(0, 0, bw, bh, 0xfff3b0).setStrokeStyle(2, 0x8a6d1a), tx]);
    c.view.add(c.req);
  },
  hideRequest(c) { if (c.req) { c.req.destroy(); c.req = null; } },

  // 臨時說的話（白色泡泡）。說話時先把需求便條藏起來，講完再出現
  say(c, text, ms = 2200) {
    if (c.bubble) c.bubble.destroy();
    const tx = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', wordWrap: { width: 180 } }).setOrigin(0.5);
    const bw = Math.max(80, tx.width + 20), bh = tx.height + 14;
    const bg = this.add.rectangle(0, 0, bw, bh, 0xffffff).setStrokeStyle(2, 0x222222);
    c.bubble = this.add.container(0, -136 - bh / 2, [bg, tx]);
    c.view.add(c.bubble);
    if (c.req) c.req.setVisible(false);
    if (this.view === COUNTER) Sfx.babble(c.key === 'uncle' ? 0.7 : c.key === 'student' ? 1.3 : 1);
    const mine = c.bubble;
    this.time.delayedCall(ms, () => {
      if (c.bubble === mine) { mine.destroy(); c.bubble = null; if (c.req) c.req.setVisible(true); }
    });
  },

  // 失誤：扣耐心、斷連擊
  oops(c, text, cost = 3) {
    c.patience -= cost; c.mistake = true; Sfx.bad();
    if (text) this.say(c, text, 1800);
    this.paintBar(c);
  },

  paintBar(c) {
    const r = Math.max(0, c.patience / c.maxPatience);
    c.bar.width = 60 * r;
    c.bar.setFillStyle(r > 0.5 ? 0x6fd36f : r > 0.25 ? 0xf2c14e : 0xe05555);
  },

  calmQueue(c) { this.queue.forEach(q => { if (q !== c) { q.patience = Math.min(q.maxPatience, q.patience + 6); this.paintBar(q); } }); },

  // 服務完成：有咖啡／便當要做的，去等候區；其他人離開
  finish(c) {
    this.hideRequest(c);
    this.scoreCombo(c);
    if (c.jobs > 0) {
      c.stage = 'waitPrep'; c.patience = c.maxPatience; this.paintBar(c);
      c.timerText.setText('等待中').setBackgroundColor('#ffffff').setVisible(true);
      this.queue = this.queue.filter(x => x !== c);
      this.clearCounter();
      this.waiting.push(c);
      this.layoutWaiting(); this.layoutQueue(); this.refreshUI();
      return;
    }
    this.served++;
    this.leave(c);
  },

  // 等候區：交給他一份，全部拿到才離開
  deliverJob(c) {
    c.jobs--;
    if (c.jobs > 0) { this.say(c, '還有一份喔', 1000); return; }
    this.waiting = this.waiting.filter(x => x !== c);
    this.served++; c.timerText.setVisible(false);
    this.say(c, '謝謝～', 1200); this.walkOut(c); this.layoutWaiting();
  },

  angry(c) {
    this.angryCount++; this.changeRating(-0.5); Sfx.bad();
    if (this.combo >= 3) this.float('連擊中斷', W - 260, 52, '#ff8a8a');
    this.combo = 0;
    c.timerText.setVisible(false); c.payPhone.setVisible(false); c.card.setVisible(false);
    this.hideRequest(c); this.clearPayObjects(c);
    this.say(c, c.t.angry, 1500);
    if (this.view === COUNTER) this.cameras.main.shake(120, 0.004);
    if (this.waiting.includes(c)) {
      this.waiting = this.waiting.filter(x => x !== c);
      this.cancelJobsOf(c);
      this.walkOut(c); this.layoutWaiting(); this.refreshUI();
    } else this.leave(c);
  },

  leave(c) {
    const wasFront = this.queue[0] === c;
    this.queue = this.queue.filter(x => x !== c);
    if (wasFront) { this.clearCounter(); this.pos.reset(); this.clearPayObjects(c); }
    this.walkOut(c);
    this.layoutQueue(); this.refreshUI();
  },

  walkOut(c) {
    c.stage = 'gone';
    this.hideRequest(c);
    this.tweens.killTweensOf(c.view);
    this.tweens.add({ targets: c.view, x: OX[COUNTER] + 1040, alpha: 0, delay: 700, duration: 700, onComplete: () => c.view.destroy() });
  },

  tickCustomers(dt) {
    const head = this.queue[0];
    if (head && head.atFront && !head.presented && this.view === COUNTER) this.presentCustomer(head);

    for (const c of [...this.queue]) {
      if (c.stage === 'gone' || c.stage === 'resolving') continue;
      if (c.stage === 'receipt') {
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

    for (const c of [...this.waiting]) {
      const st = this.orderStatus(c);
      c.patience -= dt * (st.ready ? 1 : 0.4);
      c.timerText.setText(st.text).setBackgroundColor(st.ready ? '#f2c14e' : '#ffffff');
      this.paintBar(c);
      if (c.patience <= 0) this.angry(c);
    }
  },
};
