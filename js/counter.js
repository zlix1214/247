// 櫃台：檯面上的商品、條碼機、收銀機的反應、付款、找零、發票、袋子、菸酒查證件、交餐。
// 操作規則：實體東西用「拖」的，收銀機螢幕上的按鈕用「點」的。
const Counter = {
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
    this.add.text(ox + 120, 312, '檯面：把條碼機拖過商品＝刷', lab);

    // 袋子架：拖一個袋子給客人
    this.bagStack = this.add.container(ox + 60, 352, [
      this.add.rectangle(0, 0, 54, 50, 0xf3f1e8).setStrokeStyle(2, 0x777777),
      this.add.rectangle(0, -20, 30, 8, 0x000000, 0).setStrokeStyle(2, 0x777777),
      this.add.text(0, 6, '袋子\n[H]', { fontFamily: FONT, fontSize: '12px', color: '#333', align: 'center' }).setOrigin(0.5),
    ]).setSize(54, 50);
    this.makeDraggable(this.bagStack, () => ({ kind: 'bag', label: '袋子', color: 0xf3f1e8, w: 44, h: 40 }));

    // 垃圾桶
    this.add.rectangle(ox + 60, 456, 56, 72, 0x5b6770).setStrokeStyle(3, 0x2b3238);
    this.add.rectangle(ox + 60, 418, 66, 10, 0x2b3238);
    this.add.text(ox + 60, 460, '垃圾桶\n[B]', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', align: 'center' }).setOrigin(0.5);

    // 條碼機：拖起來，經過商品就刷；拖到客人身上刷載具／付款碼。放開就自己回座子
    this.add.rectangle(ox + 410, 478, 70, 24, 0x222831);
    this.scannerGun = this.add.container(ox + 410, 456, [
      this.add.rectangle(0, 0, 54, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(-14, 20, 16, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(26, 0, 6, 18, 0xe05555),
    ]).setSize(70, 60);
    this.makeDraggable(this.scannerGun, () => ({
      kind: 'scanner', label: '條碼機', color: 0x2f3640, textColor: '#ffffff', w: 62, h: 30,
      hide: v => this.scannerGun.setVisible(!v),
      onMove: (wx, wy) => this.hoverScan(wx, wy),
    }));
    this.add.text(ox + 410, 503, '條碼機', lab).setOrigin(0.5);

    // 發票機出口（在收銀機左上）
    this.add.rectangle(ox + 440, 318, 40, 8, 0x111111);
    this.add.text(ox + 440, 306, '發票', lab).setOrigin(0.5);
    this.drawerRect = this.add.rectangle(ox + 710, 530, 200, 12, 0x6b7a72).setStrokeStyle(2, 0x0b120e);

    // 待微波：結帳完要微波的便當放這裡，拖到手上帶去後櫃
    this.add.text(ox + 104, 516, '待\n微波', { ...lab, fontSize: '12px', align: 'center' }).setOrigin(0.5);
    this.pendingFood = []; this.pendingBoxes = [];

    // 收銀機
    this.pos = new Pos(this, ox + 480, 302);
    this.setupCounterDrops();
  },

  // 櫃台上能「放東西」的地方
  setupCounterDrops() {
    const ox = OX[COUNTER];
    // 客人（櫃台前那位，或等候區的人）
    this.addDrop({
      view: COUNTER,
      hit: (px, py, wx, wy) => this.customerAt(wx, wy),
      accepts: thing => ['scanner', 'change', 'receipt', 'bag', 'carry'].includes(thing.kind),
      drop: (thing, c) => this.dropOnCustomer(thing, c),
    });
    // 收銀機：把現金拖進來
    this.addDrop({
      view: COUNTER,
      hit: (px, py, wx, wy) => this.inRect(wx, wy, ox + 710, 416, 460, 228),
      accepts: thing => thing.kind === 'bill',
      drop: thing => this.takeCash(thing.c),
    });
    // 垃圾桶：發票、拿錯／用不到的菸和包裹
    this.addDrop({
      view: COUNTER,
      hit: (px, py, wx, wy) => this.inRect(wx, wy, ox + 60, 452, 70, 90),
      accepts: thing => thing.kind === 'receipt' || (thing.kind === 'carry' && ['cig', 'parcel'].includes(thing.obj.kind)),
      drop: thing => {
        if (thing.kind === 'receipt') return this.trashReceipt(thing.rc);
        this.takeFromHand(thing.from);
        if (thing.obj.kind === 'parcel') { this.returnParcel(thing.obj); this.float('包裹放回貨區了', 300, 120, '#ffe08a'); }
        else this.float('菸放回去了', 300, 120, '#ffe08a');
        Sfx.trash();
      },
    });
    // 檯面：從後面拿來的菸／包裹放上來，再刷
    this.addDrop({
      view: COUNTER,
      hit: (px, py, wx, wy) => this.inRect(wx, wy, ox + 240, 410, 330, 170),
      accepts: thing => thing.kind === 'carry' && ['cig', 'parcel'].includes(thing.obj.kind),
      drop: thing => this.placeOnCounter(thing.from),
    });
  },

  // 收銀機停在其他畫面（問微波、查證件…）時，不能刷東西
  posBusy(quiet) {
    if (this.pos.mode === 'main') return false;
    if (this.pos.mode === 'coffee' || this.pos.mode === 'parcel') { this.pos.setMode('main'); return false; } // 選單開著時刷東西：自動回主畫面
    if (!quiet) this.float('先完成收銀機上的步驟', 700, 290, '#ffe08a');
    return true;
  },

  // ===== 檯面上的商品 =====
  renderItems(c) {
    this.clearCounter();
    c.items.forEach((it, i) => {
      const x = OX[COUNTER] + 160 + (i % 3) * 82, y = 352 + Math.floor(i / 3) * 58;
      const fill = { meal: 0xf7e1b5, cig: 0xd9d9d9, parcel: 0xc9a26b, alcohol: 0xd8e8f8 }[it.kind] || 0xffffff;
      const r = this.add.rectangle(0, 0, 76, 50, it.scanned ? 0x9be29b : fill).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '14px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 12, it.p ? `$${it.p}` : '', { fontFamily: FONT, fontSize: '12px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(76, 50).setInteractive().setAlpha(it.scanned ? 0.45 : 1);
      box.on('pointerdown', () => { if (!it.scanned) this.float('把條碼機拖過來刷', 300, 300, '#ffe08a'); });
      it.box = box;
      this.itemBoxes.push(box);
    });
  },

  clearCounter() { this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; },

  // 拖著條碼機經過商品：刷一下
  hoverScan(wx, wy) {
    const c = this.front(); if (!c) return;
    const it = c.items.find(x => !x.scanned && x.box && this.inRect(wx, wy, x.box.x, x.box.y, 76, 50));
    if (it) this.scanItem(c, it, true);
  },

  scanNext() {
    const c = this.front(); if (!c) return;
    const it = c.items.find(x => !x.scanned);
    if (it) this.scanItem(c, it);
  },

  scanItem(c, it, quiet) {
    if (this.view !== COUNTER || this.front() !== c || it.scanned || !['items', 'parcel'].includes(c.stage)) return;
    if (this.posBusy(quiet)) return;
    if (it.kind === 'parcel') return this.scanParcel(c, it);
    if (it.kind === 'cig' && it.num !== c.cig) {
      c.items = c.items.filter(x => x !== it); this.renderItems(c);
      return this.oops(c, c.cig ? `不是這個啦，我要 ${c.cig} 號` : '我沒有要買菸啊', 6);
    }
    it.scanned = true;
    const line = { n: it.n, p: it.p, ref: it };
    this.pos.add(line);
    it.box.list[0].setFillStyle(0x9be29b);
    this.tweens.add({ targets: it.box, alpha: 0.45, duration: 150 });
    if (it.kind === 'meal') { this.pendingMeal = line; this.pos.setMode('micro'); }
    else if ((it.kind === 'cig' || it.kind === 'alcohol') && !c.ageOk) { this.pendingAge = line; this.pos.setMode('age'); }
    this.refreshUI();
  },

  // 刷到包裹：核對是不是這位客人的；到付的要收錢
  scanParcel(c, it) {
    if (it.code !== c.parcel) {
      c.items = c.items.filter(x => x !== it); this.renderItems(c);
      this.returnParcel(it);
      return this.oops(c, '這不是我的包裹！', 6);
    }
    it.scanned = true;
    it.box.list[0].setFillStyle(0x9be29b); it.box.setAlpha(0.45);
    if (it.cod) {
      this.pos.add({ n: `取貨付款…${it.code}`, p: it.cod, ref: it, cod: true });
      this.pos.say(`貨到付款 $${it.cod}\n→ 按「結帳」收錢`);
      c.stage = 'items';
      this.refreshUI(); return;
    }
    this.hideRequest(c);
    this.pos.add({ n: `取件…${it.code}`, p: 0 });
    this.pos.say('已付款，取件完成');
    this.calmQueue(c); this.scoreCombo(c); this.served++;
    this.say(c, '謝啦', 1000);
    this.time.delayedCall(500, () => { if (c.stage === 'resolving') this.leave(c); });
    c.stage = 'resolving';
    this.refreshUI();
  },

  // ===== 拖東西到客人身上 =====
  dropOnCustomer(thing, c) {
    const atFront = this.front() === c;
    if (thing.kind === 'scanner') {
      if (!atFront || !['items', 'paying'].includes(c.stage)) return;
      if (c.hasCarrier && !this.pos.carrier) return this.scanCarrier(c); // 先刷載具（左手）
      if (c.stage === 'paying' && c.pay === 'mobile') return this.scanPhone(c); // 再刷付款碼（右手）
      return this.scanCarrier(c); // 沒有要載具卻去刷他 → 客人會說他沒有
    }
    if (thing.kind === 'change') {
      if (thing.c !== c) { this.say(c, '這不是我的錢', 1000); Sfx.bad(); return; }
      return this.giveChange(c);
    }
    if (thing.kind === 'receipt') return this.giveReceipt(c, thing.rc);
    if (thing.kind === 'bag') return atFront ? this.giveBag(c) : undefined;
    if (thing.kind === 'carry') return this.giveCarry(c, thing.from);
  },

  // 從手上欄位交給客人：咖啡／便當交給等候區的人
  giveCarry(c, i) {
    const o = this.slots[i]; if (!o) return;
    if (o.kind !== 'food') {
      if (this.front() === c && ['cig', 'parcel'].includes(o.kind)) return this.placeOnCounter(i); // 菸／包裹：放檯面上再刷
      this.say(c, '給我這個幹嘛？', 1000); Sfx.bad(); return;
    }
    if (o.owner !== c) { this.say(c, '這不是我的', 1000); Sfx.bad(); return; }
    if (!this.waiting.includes(c)) return;
    this.takeFromHand(i);
    if (o.want && o.food !== o.want) { // 咖啡做錯口味：客人退回，要重做
      this.oops(c, `我點的是${o.want}耶`, 5);
      this.tray.push({ kind: 'coffee', food: o.want, owner: c });
      return;
    }
    Sfx.pickup();
    this.deliverJob(c);
  },
  // 鍵盤 [F]：把手上第一份做好的東西交給它的主人
  giveFoodKey() {
    const i = this.slots.findIndex(o => o && o.kind === 'food' && this.waiting.includes(o.owner));
    if (i >= 0) this.giveCarry(this.slots[i].owner, i);
  },

  // 菸／包裹從手上放到檯面，變成要刷的商品
  placeOnCounter(i) {
    const c = this.front(), o = this.slots[i];
    if (!o) return;
    if (!c || !['items', 'parcel'].includes(c.stage)) { this.float('現在沒有客人在結帳', 300, 300, '#ffe08a'); return; }
    this.takeFromHand(i);
    if (o.kind === 'cig') c.items.push({ n: `${o.num} 號菸`, p: CIG_PRICE, kind: 'cig', num: o.num });
    else c.items.push({ n: `包裹…${o.code}`, p: 0, kind: 'parcel', code: o.code, slot: o.slot, cod: o.cod });
    Sfx.pickup(); this.renderItems(c);
    this.pos.say('放在檯面上了：拿條碼機刷一下');
  },
  placeKey() { const i = this.slots.findIndex(o => o && ['cig', 'parcel'].includes(o.kind)); if (i >= 0) this.placeOnCounter(i); },

  // 袋子：客人要才給，給了收 $2
  giveBag(c) {
    if (c.stage !== 'items') return;
    if (c.bagGiven) { this.say(c, '一個就夠了', 900); return; }
    if (!c.wantBag) return this.oops(c, '我不用袋子', 2);
    c.bagGiven = true;
    this.pos.add({ n: '購物袋', p: BAG_PRICE, bag: true });
  },
  bagKey() { const c = this.front(); if (c) this.giveBag(c); },

  // 載具：結帳前、付款中都可以刷（付完錢就來不及了）
  scanCarrier(c) {
    if (this.pos.carrier) return;
    if (!c.hasCarrier) return this.oops(c, '我沒有要載具啊');
    this.pos.carrier = true; Sfx.beep(); this.pos.refresh();
    this.tweens.add({ targets: c.phone, alpha: 0, duration: 300 });
  },
  scanCarrierKey() { const c = this.front(); if (c && ['items', 'paying'].includes(c.stage)) this.scanCarrier(c); },

  // ===== 收銀機按鈕的反應 =====
  posMicro(yes) {
    const c = this.front(), line = this.pendingMeal;
    if (!c || !line) return this.pos.setMode('main');
    line.micro = yes;
    if (yes !== c.wantMicro) { this.oops(c, c.wantMicro ? '要微波啦！' : '我說不用微波', 2); line.micro = c.wantMicro; }
    line.note = line.micro ? '(微波)' : '';
    this.pendingMeal = null;
    this.pos.setMode('main');
  },

  // 菸酒：直接賣，或先查證件
  posAge(action) {
    const c = this.front(), line = this.pendingAge;
    if (!c || !line) return this.pos.setMode('main');
    if (action === 'check') {
      if (c.age >= 30) { c.patience -= 2; this.paintBar(c); this.say(c, `我看起來像未成年嗎？（證件：${c.age} 歲）`, 2200); }
      else this.say(c, `（證件：${c.age} 歲）`, 2200);
      this.pos.say(`證件：${c.age} 歲`);
      this.pos.setMode('age2');
      return;
    }
    if (action === 'refuse') {
      if (c.age >= 18) { this.oops(c, '我都幾歲了！', 5); this.pos.say('他成年了，照賣'); return this.agePass(c); }
      // 未成年：拿掉菸酒
      this.pos.lines = this.pos.lines.filter(l => l.ref && !['cig', 'alcohol'].includes(l.ref.kind) || !l.ref);
      c.items = c.items.filter(i => !['cig', 'alcohol'].includes(i.kind));
      c.cig = null; this.pendingAge = null;
      this.renderItems(c); this.pos.say('未成年，不能賣菸酒 ✓');
      this.float('拒賣成功', 700, 290, '#9be29b');
      this.pos.setMode('main');
      if (!c.items.length) { this.say(c, c.t.angry, 1200); this.scoreCombo(c); this.served++; c.stage = 'resolving'; this.time.delayedCall(800, () => this.leave(c)); }
      else this.say(c, '哼…那其他的結帳', 1500);
      return;
    }
    // 賣
    if (c.age < 18) {
      this.lost += MINOR_FINE; c.mistake = true; this.changeRating(-1); Sfx.bad();
      this.float(`賣菸酒給未成年！罰 $${MINOR_FINE}`, 600, 260, '#ff8a8a');
      if (this.view === COUNTER) this.cameras.main.shake(150, 0.005);
    }
    this.agePass(c);
  },
  agePass(c) { c.ageOk = true; this.pendingAge = null; this.pos.setMode('main'); },

  posCoffee(cf) {
    const c = this.front();
    if (!c || c.stage !== 'items') { this.pos.setMode('main'); return; }
    this.pos.add({ n: cf.n, p: cf.p, coffee: true });
    this.pos.setMode('main');
  },

  posVoid() {
    const c = this.front(); if (!c || c.stage !== 'items' || !this.pos.lines.length) return;
    const l = this.pos.removeLast(); Sfx.tap();
    if (l.bag) c.bagGiven = false;
    if (l.ref) { l.ref.scanned = false; this.renderItems(c); }
  },

  posDigit(d) {
    this.pos.typed += d; Sfx.coin();
    if (this.pos.typed.length >= 3) {
      const code = this.pos.typed; this.pos.typed = '';
      const slot = this.shelf.find(s => s.code === code);
      this.pos.msg = slot ? `…${code} 在貨區 ${slot.loc[0]}-${slot.loc[1]}（▶）${slot.cod ? `\n到付 $${slot.cod}` : '\n已付款'}` : `…${code} 查無此包裹`;
      if (slot) { Sfx.beep(); this.pos.setMode('main'); return; } // 查到了就回主畫面，位置留在螢幕上
      Sfx.bad();
    }
    this.pos.refresh();
  },

  // 結帳：先核對有沒有漏刷、咖啡有沒有點對、袋子，沒問題客人才拿出錢／手機／信用卡
  posCheckout() {
    const c = this.front(); if (!c || c.stage !== 'items') return;
    if (c.parcel && !c.items.some(i => i.kind === 'parcel' && i.scanned)) return this.oops(c, '我的包裹呢？');
    if (c.items.some(i => !i.scanned)) return this.oops(c, '還有東西沒刷喔');
    if (c.cig && !c.items.some(i => i.kind === 'cig' && i.scanned)) return this.oops(c, `我的 ${c.cig} 號呢？`);
    const cl = this.pos.lines.filter(l => l.coffee);
    if (c.coffee && !cl.length) return this.oops(c, `我的${c.coffee.n}沒算到`);
    if (!c.coffee && cl.length) return this.oops(c, '我沒有點咖啡啊');
    if (c.coffee && (cl.length > 1 || cl[0].n !== c.coffee.n)) return this.oops(c, `我是點${c.coffee.n}啦`);
    if (c.wantBag && !c.bagGiven) return this.oops(c, '我要袋子啦', 2);
    if (!this.pos.lines.length) return;
    c.stage = 'paying'; c.total = this.pos.total();
    this.pos.setMode('pay');
    if (c.pay === 'mobile') { c.payPhone.setVisible(true); this.say(c, '我用手機付', 1500); this.pos.say('客人拿出付款碼\n→ 把條碼機拖到他的手機'); }
    else if (c.pay === 'card') { c.card.setVisible(true); this.say(c, '刷卡', 1500); this.pos.say('客人拿出信用卡\n→ 按「信用卡」讓他感應'); }
    else {
      const bill = c.total > 500 ? 1000 : c.total > 100 ? 500 : 100;
      c.bill = bill;
      c.billObj = this.add.container(OX[COUNTER] + 330, 298, [
        this.add.rectangle(0, 0, 54, 26, bill === 1000 ? 0x8fb3d9 : bill === 500 ? 0xc79a6b : 0xd98f8f).setStrokeStyle(1, 0x333333),
        this.add.text(0, 0, `$${bill}`, { fontFamily: FONT, fontSize: '12px', color: '#111' }).setOrigin(0.5)]).setSize(58, 30);
      this.makeDraggable(c.billObj, () => c.billObj && ({ kind: 'bill', c, label: `$${bill}`, color: 0xc79a6b, w: 54, h: 26, hide: v => c.billObj && c.billObj.setVisible(!v) }));
      this.say(c, `給你 ${bill}`, 1500);
      this.pos.say('客人給現金\n→ 把錢拖進收銀機');
    }
    this.refreshUI();
  },

  // 付款畫面按返回：回到明細（例如發現漏刷）
  posPayBack() {
    const c = this.front();
    if (c && c.stage === 'paying' && !c.cashTaken) {
      c.stage = 'items'; c.payPhone.setVisible(false); c.card.setVisible(false);
      this.clearPayObjects(c);
      this.pos.msg = '';
    }
    this.pos.setMode('main');
  },

  clearPayObjects(c) {
    if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
    if (c.changeObj) { c.changeObj.destroy(); c.changeObj = null; }
  },

  // 現金第 1 步：錢拖進收銀機 → 錢櫃彈開，找的錢放到檯面上
  takeCash(c) {
    if (this.view !== COUNTER || this.front() !== c || c.stage !== 'paying' || c.cashTaken) return;
    c.cashTaken = true; Sfx.drawer();
    this.tweens.add({ targets: this.drawerRect, y: this.drawerRect.y + 8, duration: 120, yoyo: true, hold: 300 });
    if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
    const change = c.bill - c.total;
    if (change <= 0) { this.pos.say(`收 $${c.bill}，剛好`); this.completePayment(c); return; }
    this.pos.say(`收 $${c.bill}，找 $${change}\n→ 把零錢拖給客人`);
    c.changeObj = this.add.container(OX[COUNTER] + 372, 298, [
      this.add.rectangle(0, 0, 76, 28, 0xf2d675).setStrokeStyle(2, 0x6b5a1a),
      this.add.text(0, 0, `找 $${change}`, { fontFamily: FONT, fontSize: '13px', color: '#111', fontStyle: 'bold' }).setOrigin(0.5)]).setSize(80, 32);
    this.makeDraggable(c.changeObj, () => c.changeObj && ({ kind: 'change', c, label: `找 $${change}`, color: 0xf2d675, w: 76, h: 28, hide: v => c.changeObj && c.changeObj.setVisible(!v) }));
  },

  // 現金第 2 步：零錢拖給客人 → 付款完成
  giveChange(c) {
    if (this.front() !== c || c.stage !== 'paying' || !c.changeObj) return;
    Sfx.coin(); c.changeObj.destroy(); c.changeObj = null;
    this.completePayment(c);
  },

  // 鍵盤 [C]：收錢，再按一次把找零給他
  cashKey() {
    const c = this.front(); if (!c || c.stage !== 'paying' || c.pay !== 'cash') return;
    if (!c.cashTaken) this.takeCash(c); else this.giveChange(c);
  },

  // 信用卡：按一下，客人自己感應
  posCard() {
    const c = this.front(); if (!c || c.stage !== 'paying') return;
    if (c.pay !== 'card') return this.oops(c, c.pay === 'mobile' ? '我是要用手機付啦' : '我是給你現金耶');
    if (c.cardTapping) return;
    c.cardTapping = true; Sfx.tap(); this.pos.say('請感應…');
    this.tweens.add({ targets: c.card, x: -20, y: 20, duration: 250, yoyo: true });
    this.time.delayedCall(650, () => { if (c.stage === 'paying') { Sfx.beep(); c.card.setVisible(false); this.completePayment(c); } });
  },

  scanPhone(c) {
    if (c.stage !== 'paying' || c.pay !== 'mobile') return;
    Sfx.beep(); c.payPhone.setVisible(false);
    this.completePayment(c);
  },
  scanPhoneKey() { const c = this.front(); if (c) { if (c.hasCarrier && !this.pos.carrier && c.stage === 'paying') return; this.scanPhone(c); } },

  completePayment(c) {
    // 取貨付款是幫賣家代收的錢，不算店裡的營業額
    const collect = this.pos.lines.filter(l => l.cod).reduce((a, l) => a + l.p, 0);
    this.sales += c.total - collect; Sfx.cash();
    this.float(collect ? `代收 $${collect}` + (c.total > collect ? `・+$${c.total - collect}` : '') : `+$${c.total}`, 700, 290, '#9be29b');
    this.calmQueue(c);
    this.hideRequest(c);
    // 咖啡：單子送到後櫃「待處理」；要微波的便當：放到檯面「待微波」區，要自己拿去後櫃
    for (const l of this.pos.lines) {
      if (l.coffee) { this.tray.push({ kind: 'coffee', food: l.n, owner: c }); c.jobs++; }
      if (l.micro) { this.pendingFood.push({ kind: 'meal', food: l.n, owner: c, label: l.n, color: 0xf7e1b5 }); c.jobs++; }
    }
    if (this.pendingFood.length) this.renderPending();
    this.pos.say(c.jobs ? `付款完成・${c.jobs} 份要做` : '付款完成');
    if (c.key === 'karen' && c.pay === 'cash' && Math.random() < 0.6) {
      c.stage = 'dispute'; this.pos.setMode('dispute');
      this.time.delayedCall(600, () => { if (c.stage === 'dispute') this.say(c, '我明明給你一千！', 4000); });
      this.refreshUI(); return;
    }
    this.pos.setMode('main');
    this.toReceipt(c);
  },

  posDispute(giveIn) {
    const c = this.front(); if (!c || c.stage !== 'dispute') return;
    if (giveIn) { this.lost += 500; this.float('-$500', 700, 290, '#ff8a8a'); Sfx.bad(); this.say(c, '這還差不多'); }
    else this.say(c, '哼，算你記性好');
    c.stage = 'resolving'; this.pos.setMode('main');
    this.time.delayedCall(700, () => this.toReceipt(c));
  },

  // ===== 待微波的便當 =====
  renderPending() {
    this.pendingBoxes.forEach(b => b.destroy()); this.pendingBoxes = [];
    this.pendingFood.slice(0, 3).forEach((o, i) => {
      const box = this.add.container(OX[COUNTER] + 160 + i * 74, 516, [
        this.add.rectangle(0, 0, 68, 34, o.color).setStrokeStyle(2, 0x8a6d1a),
        this.add.text(0, 0, o.food, { fontFamily: FONT, fontSize: '12px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5),
      ]).setSize(68, 34);
      this.makeDraggable(box, () => ({ kind: 'meal', carryable: o, label: o.food, color: o.color, w: 66, h: 34,
        hide: v => box.setAlpha(v ? 0.3 : 1), taken: () => this.removePending(o) }));
      this.pendingBoxes.push(box);
    });
  },
  removePending(o) { this.pendingFood = this.pendingFood.filter(x => x !== o); this.renderPending(); },
  // 鍵盤 [M]：第一份待微波的便當拿到手上
  pendingKey() { const o = this.pendingFood[0]; if (o && this.putInHand(o)) { Sfx.pickup(); this.removePending(o); } },

  // ===== 發票 =====
  toReceipt(c) {
    if (this.pos.carrier) { this.say(c, '謝謝', 900); this.finish(c); return; } // 有載具：不印發票
    this.printReceipt(c);
    if (c.hasCarrier) { this.oops(c, '欸！我手機拿那麼久，載具呢？發票給我啦', 0); this.changeRating(-0.2); }
    else if (c.noReceipt) { this.say(c, '發票不用了', 1500); this.finish(c); return; }
    c.stage = 'receipt'; c.receiptLeft = RECEIPT_WAIT;
    this.refreshUI();
  },

  printReceipt(c) {
    Sfx.printer();
    const i = this.receipts.length;
    const obj = this.add.container(OX[COUNTER] + 440, 318, [
      this.add.rectangle(0, 0, 30, 44, 0xffffff).setStrokeStyle(1, 0x666666),
      this.add.text(0, -4, '發票', { fontFamily: FONT, fontSize: '10px', color: '#333' }).setOrigin(0.5),
      this.add.text(0, 10, `$${c.total}`, { fontFamily: FONT, fontSize: '9px', color: '#333' }).setOrigin(0.5),
    ]).setSize(34, 48);
    const rc = { obj, owner: c };
    this.makeDraggable(obj, () => ({ kind: 'receipt', rc, label: '發票', color: 0xffffff, w: 30, h: 42, hide: v => obj.setVisible(!v) }));
    this.tweens.add({ targets: obj, y: 350 + Math.min(i, 3) * 8, x: OX[COUNTER] + 440 + Math.min(i, 3) * 6, duration: 400 });
    this.receipts.push(rc);
  },

  removeReceipt(rc) {
    this.receipts = this.receipts.filter(r => r !== rc);
    rc.obj.destroy();
  },

  giveReceipt(c, rc) {
    if (rc.owner !== c || c.stage !== 'receipt') {
      if (c.stage !== 'gone') this.say(c, rc.owner === c ? '我說不用了啦' : '這不是我的發票', 1200);
      Sfx.bad(); return;
    }
    Sfx.pickup(); this.removeReceipt(rc);
    this.say(c, '謝謝～', 900);
    this.finish(c);
  },
  giveReceiptKey() {
    const c = this.front(); if (!c || c.stage !== 'receipt') return;
    const rc = this.receipts.find(r => r.owner === c); if (rc) this.giveReceipt(c, rc);
  },

  // 丟垃圾桶：拖進去；鍵盤 [B] 丟最舊、沒人在等的那張
  trashReceipt(rc) {
    if (!rc) rc = this.receipts.find(r => r.owner.stage !== 'receipt');
    if (!rc) return;
    if (rc.owner.stage === 'receipt') { this.say(rc.owner, '欸，那是我的發票！', 1500); rc.owner.mistake = true; Sfx.bad(); }
    Sfx.trash(); this.trashed++;
    this.removeReceipt(rc);
    this.refreshUI();
  },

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
      this.float(`${this.combo} 連擊！小費 +$${tip}`, 600, 260, '#f2c14e');
      Sfx.combo(this.combo);
      this.tweens.add({ targets: this.comboText, scale: 1.3, duration: 120, yoyo: true });
    }
  },
};
