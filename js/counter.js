// 櫃台：檯面上的商品、條碼機、收銀機的反應、付款、發票、垃圾桶。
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
    this.add.text(ox + 110, 310, '檯面（拿著條碼機點商品＝刷）', lab);

    // 垃圾桶
    const can = this.add.rectangle(ox + 70, 470, 56, 76, 0x5b6770).setStrokeStyle(3, 0x2b3238).setInteractive({ useHandCursor: true });
    this.add.rectangle(ox + 70, 430, 66, 10, 0x2b3238);
    this.add.text(ox + 70, 474, '垃圾桶\n[B]', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    can.on('pointerdown', () => this.trashReceipt());

    // 條碼機：點一下拿起來；拿著時點座子放回去
    this.add.rectangle(ox + 420, 470, 90, 70, 0x000000, 0.001).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => { if (this.tool === 'scanner') this.toggleScanner(); });
    this.add.rectangle(ox + 420, 478, 70, 24, 0x222831);
    this.scannerGun = this.add.container(ox + 420, 456, [
      this.add.rectangle(0, 0, 54, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(-14, 20, 16, 26, 0x2f3640).setStrokeStyle(2, 0x111111),
      this.add.rectangle(26, 0, 6, 18, 0xe05555),
    ]).setSize(70, 60).setInteractive({ useHandCursor: true });
    this.scannerGun.on('pointerdown', () => this.toggleScanner());
    this.add.text(ox + 420, 503, '條碼機（點座子放回）', lab).setOrigin(0.5);

    // 發票機出口（在收銀機左上）
    this.add.rectangle(ox + 440, 318, 40, 8, 0x111111);
    this.add.text(ox + 440, 306, '發票', lab).setOrigin(0.5);
    this.drawerRect = this.add.rectangle(ox + 710, 530, 200, 12, 0x6b7a72).setStrokeStyle(2, 0x0b120e);

    // 收銀機
    this.pos = new Pos(this, ox + 480, 302);
  },

  // ===== 滑鼠上的工具（條碼機／發票）=====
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
  },

  toggleScanner() {
    if (this.view !== COUNTER) return;
    if (this.tool === 'scanner') this.setTool(null); else { Sfx.pickup(); this.setTool('scanner'); }
  },

  needScanner() {
    if (this.tool === 'scanner') return true;
    this.float('先點條碼機拿起來，再點這個刷一下', 420, 410, '#ffe08a'); return false;
  },

  // 收銀機停在其他畫面（問微波、選咖啡…）時，不能刷東西
  posBusy() {
    if (this.pos.mode === 'main') return false;
    if (this.pos.mode === 'coffee' || this.pos.mode === 'parcel') { this.pos.setMode('main'); return false; } // 選單開著時刷東西：自動回主畫面
    this.float('先完成收銀機上的步驟', 700, 290, '#ffe08a'); return true;
  },

  // ===== 檯面上的商品 =====
  renderItems(c) {
    this.clearCounter();
    c.items.forEach((it, i) => {
      const x = OX[COUNTER] + 160 + (i % 3) * 84, y = 360 + Math.floor(i / 3) * 66;
      const fill = it.kind === 'meal' ? 0xf7e1b5 : it.kind === 'cig' ? 0xd9d9d9 : it.kind === 'parcel' ? 0xc9a26b : 0xffffff;
      const r = this.add.rectangle(0, 0, 78, 56, it.scanned ? 0x9be29b : fill).setStrokeStyle(2, 0x222222);
      const tx = this.add.text(0, -8, it.n, { fontFamily: FONT, fontSize: '14px', color: '#1d1d1d' }).setOrigin(0.5);
      const pr = this.add.text(0, 13, it.p ? `$${it.p}` : '', { fontFamily: FONT, fontSize: '12px', color: '#555' }).setOrigin(0.5);
      const box = this.add.container(x, y, [r, tx, pr]).setSize(78, 56).setInteractive({ useHandCursor: true }).setAlpha(it.scanned ? 0.45 : 1);
      box.on('pointerdown', () => { if (this.needScanner()) this.scanItem(c, it); });
      it.box = box;
      this.itemBoxes.push(box);
    });
  },

  clearCounter() { this.itemBoxes.forEach(b => b.destroy()); this.itemBoxes = []; },

  scanNext() {
    const c = this.front(); if (!c) return;
    const it = c.items.find(x => !x.scanned);
    if (it) this.scanItem(c, it);
  },

  scanItem(c, it) {
    if (this.view !== COUNTER || this.front() !== c || it.scanned || !['items', 'parcel'].includes(c.stage)) return;
    if (this.posBusy()) return;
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
    this.refreshUI();
  },

  // 刷到包裹：核對是不是這位客人的
  scanParcel(c, it) {
    if (it.code !== c.parcel) {
      c.items = c.items.filter(x => x !== it); this.renderItems(c);
      this.returnParcel(it);
      return this.oops(c, '這不是我的包裹！', 6);
    }
    this.pos.add({ n: `取件…${it.code}`, p: 0 });
    this.pos.say('取件完成');
    this.calmQueue(c); this.scoreCombo(c); this.served++;
    this.say(c, '謝啦', 1000);
    this.time.delayedCall(500, () => { if (c.stage === 'resolving') this.leave(c); });
    c.stage = 'resolving';
    this.refreshUI();
  },

  // 拿條碼機點客人：結帳前＝刷載具；選了行動支付後＝刷付款碼。拿著發票點客人＝給他
  clickCustomer(c) {
    if (this.view !== COUNTER) return;
    if (this.tool && this.tool !== 'scanner') { this.giveReceipt(c, this.tool); return; }
    if (this.front() !== c || !this.needScanner()) return;
    if (c.stage === 'paying' && c.chosen === 'mobile') this.scanPhone(c);
    else if (c.stage === 'items') this.scanCarrier(c);
  },

  scanCarrier(c) {
    if (this.pos.carrier) return;
    if (!c.hasCarrier) return this.oops(c, '我沒有要載具啊');
    this.pos.carrier = true; Sfx.beep(); this.pos.refresh();
    this.tweens.add({ targets: c.phone, alpha: 0, duration: 300 });
  },
  scanCarrierKey() { const c = this.front(); if (c && c.stage === 'items') this.scanCarrier(c); },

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

  posCoffee(cf) {
    const c = this.front();
    if (!c || c.stage !== 'items') { this.pos.setMode('main'); return; }
    this.pos.add({ n: cf.n, p: cf.p, coffee: true });
    this.pos.setMode('main');
  },

  posVoid() {
    const c = this.front(); if (!c || c.stage !== 'items' || !this.pos.lines.length) return;
    const l = this.pos.removeLast(); Sfx.tap();
    if (l.ref) { l.ref.scanned = false; this.renderItems(c); }
  },

  posRepeat() {
    const c = this.front(); if (!c || !['items', 'parcel'].includes(c.stage)) return;
    this.oops(c, null, 6);
    this.say(c, '（嘆氣）' + this.requestText(c), SAY_SECONDS * 1000);
  },

  posDigit(d) {
    this.pos.typed += d; Sfx.coin();
    if (this.pos.typed.length >= 3) {
      const code = this.pos.typed; this.pos.typed = '';
      const slot = this.shelf.find(s => s.code === code);
      this.pos.msg = slot ? `…${code} 在貨區 ${slot.loc[0]}-${slot.loc[1]}（▶）` : `…${code} 查無此包裹`;
      if (slot) { Sfx.beep(); this.pos.setMode('main'); return; } // 查到了就回主畫面，位置留在螢幕上
      Sfx.bad();
    }
    this.pos.refresh();
  },

  // 結帳：先核對有沒有漏刷、咖啡有沒有點對，沒問題才讓客人付錢
  posCheckout() {
    const c = this.front(); if (!c || c.stage !== 'items') return;
    if (c.items.some(i => !i.scanned)) return this.oops(c, '還有東西沒刷喔');
    if (c.cig && !c.items.some(i => i.kind === 'cig' && i.scanned)) return this.oops(c, `我的 ${c.cig} 號呢？`);
    const cl = this.pos.lines.filter(l => l.coffee);
    if (c.coffee && !cl.length) return this.oops(c, `我的${c.coffee.n}沒算到`);
    if (!c.coffee && cl.length) return this.oops(c, '我沒有點咖啡啊');
    if (c.coffee && (cl.length > 1 || cl[0].n !== c.coffee.n)) return this.oops(c, `我是點${c.coffee.n}啦`);
    if (!this.pos.lines.length) return;
    c.stage = 'paying'; c.chosen = null; c.total = this.pos.total();
    this.pos.setMode('pay');
    if (c.pay === 'mobile') { c.payPhone.setVisible(true); this.say(c, '我用手機付', 1500); }
    else {
      const bill = c.total > 500 ? 1000 : c.total > 100 ? 500 : 100;
      c.bill = bill;
      c.billObj = this.add.container(OX[COUNTER] + 330, 298, [
        this.add.rectangle(0, 0, 54, 26, bill === 1000 ? 0x8fb3d9 : bill === 500 ? 0xc79a6b : 0xd98f8f).setStrokeStyle(1, 0x333333),
        this.add.text(0, 0, `$${bill}`, { fontFamily: FONT, fontSize: '12px', color: '#111' }).setOrigin(0.5)]);
      this.say(c, `給你 ${bill}`, 1500);
    }
    this.refreshUI();
  },

  // 付款畫面按返回：回到明細（例如發現漏刷）
  posPayBack() {
    const c = this.front();
    if (c && c.stage === 'paying' && !c.chosen) {
      c.stage = 'items'; c.payPhone.setVisible(false);
      if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
    }
    this.pos.setMode('main');
  },

  posPay(kind) {
    const c = this.front(); if (!c || c.stage !== 'paying' || c.chosen) return;
    if (kind !== c.pay) return this.oops(c, c.pay === 'mobile' ? '我是要用手機付啦' : '我是給你現金耶');
    c.chosen = kind;
    if (kind === 'cash') {
      // 現金：一鍵完成，收錢、彈出錢櫃、找零（之後換成動畫）
      Sfx.drawer();
      this.tweens.add({ targets: this.drawerRect, y: this.drawerRect.y + 8, duration: 120, yoyo: true, hold: 300 });
      if (c.billObj) { c.billObj.destroy(); c.billObj = null; }
      if (c.bill > c.total) this.pos.say(`收 $${c.bill}，找 $${c.bill - c.total}`);
      this.time.delayedCall(450, () => { if (c.stage === 'paying') this.completePayment(c); });
    } else { this.pos.say('請刷客人的付款碼'); Sfx.tap(); }
  },

  scanPhone(c) {
    if (c.stage !== 'paying' || c.chosen !== 'mobile') return;
    Sfx.beep(); c.payPhone.setVisible(false);
    this.completePayment(c);
  },
  scanPhoneKey() { const c = this.front(); if (c) this.scanPhone(c); },

  completePayment(c) {
    this.sales += c.total; Sfx.cash();
    this.float(`+$${c.total}`, 700, 290, '#9be29b');
    this.calmQueue(c);
    // 要做的東西送到後櫃「待處理」
    for (const l of this.pos.lines) {
      if (l.coffee) { this.tray.push({ kind: 'coffee', food: l.n, owner: c }); c.jobs++; }
      if (l.micro) { this.tray.push({ kind: 'micro', food: l.n, owner: c }); c.jobs++; }
    }
    if (c.jobs) this.pos.say(`付款完成・${c.jobs} 份要去後櫃做`);
    else this.pos.say('付款完成');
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
    ]).setSize(34, 48).setInteractive({ useHandCursor: true });
    const rc = { obj, owner: c };
    obj.on('pointerdown', () => { if (this.view === COUNTER) { Sfx.pickup(); this.setTool(rc); } });
    this.tweens.add({ targets: obj, y: 350 + Math.min(i, 3) * 8, x: OX[COUNTER] + 440 + Math.min(i, 3) * 6, duration: 400 });
    this.receipts.push(rc);
  },

  removeReceipt(rc) {
    if (this.tool === rc) this.setTool(null);
    this.receipts = this.receipts.filter(r => r !== rc);
    rc.obj.destroy();
  },

  giveReceipt(c, rc) {
    if (rc.owner !== c || c.stage !== 'receipt') {
      if (c.stage !== 'gone') this.say(c, rc.owner === c ? '我說不用了啦' : '這不是我的發票', 1200);
      this.setTool(null); Sfx.bad(); return;
    }
    Sfx.pickup(); this.removeReceipt(rc);
    this.say(c, '謝謝～', 900);
    this.finish(c);
  },
  giveReceiptKey() {
    const c = this.front(); if (!c || c.stage !== 'receipt') return;
    const rc = this.receipts.find(r => r.owner === c); if (rc) this.giveReceipt(c, rc);
  },

  // 丟垃圾桶：手上拿著發票就丟那張；鍵盤 [B] 丟最舊、沒人在等的那張
  trashReceipt(byKey) {
    let rc = this.tool && this.tool !== 'scanner' ? this.tool : null;
    if (!rc && byKey) rc = this.receipts.find(r => r.owner.stage !== 'receipt');
    if (!rc) return;
    if (rc.owner.stage === 'receipt') { this.say(rc.owner, '欸，那是我的發票！', 1500); rc.owner.mistake = true; Sfx.bad(); }
    Sfx.trash(); this.trashed++;
    this.removeReceipt(rc);
    this.refreshUI();
  },

  // ===== 從後面拿回來的東西 =====
  // 咖啡／便當：交給等候區的客人；菸／包裹：放到檯面上，要再刷
  deliverHand() {
    if (!this.hand.length) return;
    const keep = [];
    const c = this.front();
    let placed = false;
    for (const h of this.hand) {
      if (h.kind === 'food') { if (this.waiting.includes(h.owner)) this.deliverJob(h.owner); continue; }
      if (!c || !['items', 'parcel'].includes(c.stage)) { keep.push(h); continue; }
      if (h.kind === 'cig') c.items.push({ n: `${h.num} 號菸`, p: CIG_PRICE, kind: 'cig', num: h.num });
      else c.items.push({ n: `包裹…${h.code}`, p: 0, kind: 'parcel', code: h.code, slot: h.slot });
      placed = true;
    }
    this.hand = keep;
    if (placed) {
      Sfx.pickup(); this.renderItems(c);
      this.pos.say(c.stage === 'parcel' ? '包裹放在檯面上了：拿條碼機刷一下＝完成取件' : '菸放在檯面上了：拿條碼機刷一下');
    }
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
