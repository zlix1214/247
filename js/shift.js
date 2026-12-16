// 一天（主要場景）：把各區域組起來，管時間、轉頭、上方狀態列、鍵盤、結算。
// 各區域的細節分別在 customers.js、counter.js、backroom.js、parcelroom.js，
// 最下面用 Object.assign 把它們的方法「裝」進這個場景。
class ShiftScene extends Phaser.Scene {
  constructor() { super('shift'); }

  init(data) { this.practice = !!(data && data.practice); }

  create() {
    this.elapsed = 0; this.sales = 0; this.tips = 0; this.rating = 5; this.served = 0; this.angryCount = 0; this.lost = 0;
    this.combo = 0; this.bestCombo = 0; this.trashed = 0;
    this.queue = [];     // 排隊中（第一位站在櫃台前）
    this.waiting = [];   // 等候區：等咖啡／便當的人
    this.itemBoxes = []; this.running = true;
    this.typed = '';     // 後櫃、貨區用的鍵盤輸入
    this.view = COUNTER;
    this.tray = [];      // 待處理：還沒放進機器的咖啡／便當
    this.hand = [];      // 從後面拿、還沒交出去的東西
    this.receipts = [];  // 檯面上印出來的發票
    this.tool = null;    // 滑鼠上拿著的東西：'scanner' 或某張發票
    this.pendingMeal = null;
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

  front() { const c = this.queue[0]; return c && c.presented ? c : null; }

  // ===== 上方狀態列與轉頭箭頭（固定在螢幕上，不跟鏡頭動）=====
  drawHud() {
    this.fixed(this.add.rectangle(W / 2, 20, W, 40, 0x1d2a24)).setDepth(40);
    const st = { fontFamily: FONT, fontSize: '17px', color: '#f3f1e8' };
    this.clockText = this.fixed(this.add.text(16, 10, '', st)).setDepth(41);
    this.salesText = this.fixed(this.add.text(W / 2 - 40, 10, '', st).setOrigin(0.5, 0)).setDepth(41);
    this.comboText = this.fixed(this.add.text(W - 200, 10, '', { ...st, color: '#f2c14e' }).setOrigin(1, 0)).setDepth(41);
    this.ratingText = this.fixed(this.add.text(W - 16, 10, '', st).setOrigin(1, 0)).setDepth(41);
    this.viewText = this.fixed(this.add.text(60, 48, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', backgroundColor: '#f2c14e', padding: { x: 6, y: 3 } })).setDepth(41);
    this.handText = this.fixed(this.add.text(120, 48, '', { fontFamily: FONT, fontSize: '15px', color: '#1d1d1d', backgroundColor: '#f6e7a8', padding: { x: 6, y: 3 } })).setDepth(41);
    this.counterInfo = this.fixed(this.add.text(W - 20, 82, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#3d4f46', padding: { x: 6, y: 3 } }).setOrigin(1, 0)).setDepth(41);
    if (this.practice) this.btnEnd = this.fixed(makeButton(this, W - 76, 62, 116, 30, '下班結算', () => this.endShift(), 0xf2b8b8, 14)).setDepth(41);
    this.arrowL = this.fixed(makeButton(this, 24, 190, 40, 110, '◀', () => this.turn(-1), 0xf2c14e, 22)).setDepth(41);
    this.arrowR = this.fixed(makeButton(this, W - 24, 190, 40, 110, '▶', () => this.turn(1), 0xf2c14e, 22)).setDepth(41);
    this.arrowLText = this.fixed(this.add.text(24, 258, '', { fontFamily: FONT, fontSize: '13px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5)).setDepth(41);
    this.arrowRText = this.fixed(this.add.text(W - 24, 258, '', { fontFamily: FONT, fontSize: '13px', color: '#1d1d1d', fontStyle: 'bold' }).setOrigin(0.5)).setDepth(41);
    this.toolSprite = this.fixed(this.add.container(-100, -100)).setDepth(95);
  }

  float(text, x, y, color = '#ffffff') {
    const t = this.fixed(this.add.text(x, y, text, { fontFamily: FONT, fontSize: '18px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(50));
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  changeRating(d) {
    this.rating = Phaser.Math.Clamp(this.rating + d, 0, 5);
    this.float(`評價 ${d > 0 ? '+' : ''}${d.toFixed(1)}`, W - 80, 50, d < 0 ? '#ff8a8a' : '#9be29b');
  }

  // ===== 轉頭 =====
  turn(d) { this.setView(Phaser.Math.Clamp(this.view + d, 0, 2)); }

  setView(v) {
    if (v === this.view) return;
    if (this.tool) this.setTool(null); // 轉頭時手上的條碼機／發票放回去
    this.view = v; this.typed = '';
    Sfx.swoosh();
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollX: OX[v], duration: 220, ease: 'Sine.easeInOut', onComplete: () => { if (this.view === COUNTER) this.deliverHand(); } });
    this.refreshUI();
  }

  // ===== 鍵盤（備用）：同一個鍵在不同視角、不同收銀機畫面有不同意思 =====
  setupKeys() {
    const P = this.pos;
    const counterKeys = {
      Space: () => { if (!this.posBusy()) this.scanNext(); },
      KeyW: () => this.scanCarrierKey(),
      KeyQ: () => P.press('main', 0), KeyE: () => P.press('main', 1), KeyX: () => P.press('main', 2),
      KeyA: () => P.press('main', 3),
      KeyY: () => P.press('micro', 0), KeyN: () => P.press('micro', 1),
      KeyC: () => this.cashKey(), KeyS: () => this.scanPhoneKey(), KeyV: () => P.press('pay', 0),
      KeyJ: () => P.press('dispute', 0), KeyK: () => P.press('dispute', 1),
      KeyG: () => this.giveReceiptKey(), KeyB: () => this.trashReceipt(true),
      Backspace: () => { P.typed = ''; P.refresh(); },
      Escape: () => { if (P.mode === 'pay') this.posPayBack(); else if (P.mode === 'coffee' || P.mode === 'parcel') P.setMode('main'); else if (this.btnEnd) this.btnEnd.press(); },
    };
    const perView = [
      { KeyD: () => this.btnMicro.press(),
        KeyZ: () => this.coffeeBtns[0].press(), KeyX: () => this.coffeeBtns[1].press(), KeyC: () => this.coffeeBtns[2].press(), KeyV: () => this.coffeeBtns[3].press(),
        KeyE: () => this.takeFromMachine('micro'), KeyR: () => this.takeFromMachine('coffee'),
        Backspace: () => { this.typed = ''; this.refreshUI(); }, Escape: () => { if (this.btnEnd) this.btnEnd.press(); } },
      counterKeys,
      { KeyA: () => this.typeRow('A'), KeyB: () => this.typeRow('B'), KeyC: () => this.typeRow('C'),
        Backspace: () => { this.typed = ''; this.refreshUI(); }, Escape: () => { if (this.btnEnd) this.btnEnd.press(); } },
    ];
    const common = { ArrowLeft: () => this.turn(-1), ArrowRight: () => this.turn(1), ArrowDown: () => this.setView(COUNTER) };
    imeHint(this);
    bindKeys(this, code => {
      if (!this.running) { if (code === 'Enter' && this.btnAgain) { this.btnAgain.press(); return true; } return false; }
      const digit = /^(Digit|Numpad)(\d)$/.exec(code);
      if (digit) { this.typeDigitKey(digit[2]); return true; }
      const f = perView[this.view][code] || common[code];
      if (f) { f(); return true; } return false;
    });
  }

  typeDigitKey(d) {
    if (this.view === BACK) return this.typeCig(d);
    if (this.view === PARCEL) return this.typeShelf(d);
    if (this.pos.mode === 'coffee') return this.pos.press('coffee', Number(d) - 1);
    if (this.pos.mode === 'parcel') return this.posDigit(d);
  }

  // ===== 每一幀 =====
  update(_, deltaMs) {
    if (!this.running) return;
    const dt = deltaMs / 1000;
    this.elapsed += dt;

    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      const [a, b] = spawnGap(this.elapsed / DAY_SECONDS, this.practice);
      this.nextSpawn = rand(a, b);
      this.spawnCustomer();
    }
    this.tickCustomers(dt);
    this.tickMachines(dt);

    this.uiTick -= dt;
    if (this.uiTick <= 0) { this.uiTick = 0.2; this.refreshUI(); }
    if (!this.practice && this.elapsed >= DAY_SECONDS) this.endShift();
  }

  refreshUI() {
    if (!this.clockText) return;
    if (this.practice) {
      const s = Math.floor(this.elapsed);
      this.clockText.setText(`練習模式  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    } else {
      const mins = Math.floor(this.elapsed / DAY_SECONDS * 480);
      this.clockText.setText(`第 1 天  ${String(7 + Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`);
    }
    this.salesText.setText(`營業額 $${this.sales - this.lost} / 目標 $${TARGET_SALES}`);
    this.comboText.setText(this.combo >= 2 ? `${this.combo} 連擊` : '');
    this.ratingText.setText(`評價 ${this.rating.toFixed(1)} ★`);

    this.viewText.setText(VIEWS[this.view]);
    const handNames = this.hand.map(h => h.kind === 'cig' ? `${h.num} 號菸` : h.kind === 'parcel' ? `包裹…${h.code}` : h.food);
    this.handText.setText(handNames.length ? `手上：${handNames.join('、')}` : '').setVisible(handNames.length > 0);
    this.arrowL.setVisible(this.view > 0); this.arrowLText.setText(this.view > 0 ? VIEWS[this.view - 1] : '');
    this.arrowR.setVisible(this.view < 2); this.arrowRText.setText(this.view < 2 ? VIEWS[this.view + 1] : '');

    // 不在櫃台時，右上角告訴你櫃台的狀況
    if (this.view !== COUNTER) {
      const h = this.queue[0];
      const r = h ? h.patience / h.maxPatience : 1;
      const mood = !h ? '沒人' : r > 0.5 ? '還好' : r > 0.25 ? '有點急' : '快生氣了！';
      const ready = this.waiting.filter(w => this.orderStatus(w).ready).length;
      const want = h && h.req ? `・要：${this.requestText(h)}` : '';
      this.counterInfo.setText(`櫃台：${this.queue.length} 人・前面的人${mood}${want}${this.waiting.length ? `・等候 ${this.waiting.length} 人` : ''}${ready ? `（${ready} 份待交）` : ''}`)
        .setBackgroundColor(h && r <= 0.25 ? '#b23b3b' : '#3d4f46').setVisible(true);
    } else this.counterInfo.setVisible(false);

    this.refreshBack();
    this.refreshParcel();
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

// 把各區域的方法裝進場景
Object.assign(ShiftScene.prototype, Customers, Counter, BackRoom, ParcelRoom);
