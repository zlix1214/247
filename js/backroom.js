// 後櫃：菸櫃、微波爐、咖啡機，以及「待處理」清單。
const BackRoom = {
  drawBack() {
    const ox = OX[BACK];
    const lab = { fontFamily: FONT, fontSize: '14px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, 180, W, 280, 0xd9d4c4);
    this.add.rectangle(ox + W / 2, 330, W, 24, 0x8a5a3b);
    this.add.rectangle(ox + W / 2, 440, W, 200, 0x3d4f46);
    // 菸櫃：號碼＝排數×10＋格數（11～38），客人會直接報號碼
    const packColors = [0xc94c4c, 0x3c6fb0, 0xe0c341, 0x3f9b62, 0x8d5cb8, 0xe08a3c, 0x666666, 0xf2f2f2];
    this.cigs = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 8; col++) {
      const num = (r + 1) * 10 + col + 1;
      const x = ox + 90 + col * 56, y = 112 + r * 74;
      const box = this.add.container(x, y, [
        this.add.rectangle(0, 0, 44, 58, pick(packColors)).setStrokeStyle(2, 0x222222),
        this.add.rectangle(0, 22, 44, 16, 0xffffff),
        this.add.text(0, 22, String(num), { fontFamily: FONT, fontSize: '13px', color: '#111', fontStyle: 'bold' }).setOrigin(0.5),
      ]).setSize(48, 62).setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => this.grabCig(num));
      this.cigs.push({ num, box });
    }
    this.add.text(ox + 60, 352, '待處理（結帳後要做的咖啡／便當）', { ...lab, color: '#bcd3c4' });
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
    // 咖啡機：選要煮哪一種（照待處理清單上寫的）
    const keys = ['Z', 'X', 'C', 'V'];
    this.coffeeBtns = COFFEES.map((cf, i) => makeButton(this, ox + MACHINES.coffee.x + (i % 2 ? 39 : -39), 270 + Math.floor(i / 2) * 32, 76, 29,
      `${cf.n} [${keys[i]}]`, () => this.loadMachine('coffee', cf.n), 0xd9a77a, 12));
    this.add.text(ox + 730, 352, '做好了點機器拿出來（微波 [E]、咖啡 [R]）', { ...lab, fontSize: '13px', color: '#f3f1e8' }).setOrigin(0.5);
  },

  grabCig(num) {
    if (this.view !== BACK) return;
    if (this.hand.filter(h => h.kind === 'cig').length >= 2) { this.float('手上拿太多了', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'cig', num }); Sfx.pickup();
    const box = this.cigs.find(x => x.num === num).box;
    this.tweens.add({ targets: box, y: box.y - 8, duration: 80, yoyo: true });
    this.refreshUI();
  },

  typeCig(d) {
    this.typed += d; Sfx.coin();
    if (this.typed.length >= 2) {
      const num = Number(this.typed); this.typed = '';
      if (this.cigs.some(x => x.num === num)) this.grabCig(num);
      else { this.float('沒有這一格', 480, 90, '#ff8a8a'); Sfx.bad(); }
    }
    this.refreshUI();
  },

  // 點機器：空的就放待處理的東西進去，做好了就拿出來
  machineClick(kind) {
    if (this.machines[kind].busy) return this.takeFromMachine(kind);
    if (kind === 'coffee') { if (this.tray.some(o => o.kind === 'coffee')) this.float('點下面的按鈕選要煮哪一種', 480, 90, '#ffe08a'); return; }
    this.loadMachine(kind);
  },

  // style：咖啡要煮哪一種（玩家自己選，可能選錯）
  loadMachine(kind, style) {
    const m = this.machines[kind];
    if (m.busy) { this.float(`${MACHINES[kind].name}還在用`, 480, 90, '#ffe08a'); return; }
    const i = this.tray.findIndex(o => o.kind === kind);
    if (i < 0) return;
    const order = this.tray.splice(i, 1)[0];
    Object.assign(m, { busy: true, done: false, left: MACHINES[kind].seconds, order, made: style || order.food });
    Sfx.beep(); this.refreshUI();
  },

  takeFromMachine(kind) {
    const m = this.machines[kind];
    if (!m.busy) return;
    if (!m.done) { this.float('還沒好', 480, 90, '#ffe08a'); return; }
    if (m.order.owner.stage !== 'gone') this.hand.push({ kind: 'food', food: m.made, want: kind === 'coffee' ? m.order.food : null, owner: m.order.owner });
    this.resetMachine(kind); Sfx.pickup();
    this.refreshUI();
  },

  resetMachine(kind) { Object.assign(this.machines[kind], { busy: false, done: false, left: 0, order: null }); },

  // 客人生氣走掉：他的單全部作廢
  cancelJobsOf(c) {
    this.tray = this.tray.filter(o => o.owner !== c);
    for (const k of Object.keys(this.machines)) if (this.machines[k].order && this.machines[k].order.owner === c) this.resetMachine(k);
    this.hand = this.hand.filter(h => h.owner !== c);
  },

  // 等候區客人頭上顯示：他的東西現在在哪裡
  orderStatus(c) {
    if (this.hand.some(h => h.owner === c)) return { text: '好了！拿回櫃台', ready: true };
    for (const m of Object.values(this.machines)) {
      if (m.order && m.order.owner === c) return m.done ? { text: '好了！去後櫃拿', ready: true } : { text: `${Math.ceil(Math.max(0, m.left))} 秒`, ready: false };
    }
    return { text: '排隊中', ready: false };
  },

  tickMachines(dt) {
    for (const m of Object.values(this.machines)) {
      if (m.busy && !m.done) {
        m.left -= dt;
        if (m.left <= 0) { m.done = true; Sfx.ding(); this.tweens.add({ targets: m.box, alpha: 0.5, duration: 200, yoyo: true, repeat: 3 }); }
      }
    }
  },

  refreshBack() {
    this.cigTyped.setText(this.view === BACK && this.typed ? `輸入：${this.typed}_` : '');
    const trayLines = this.tray.map(o => `${o.kind === 'micro' ? '微波' : '咖啡'}｜${o.food}（${o.owner.t.name}）`);
    this.trayText.setText(trayLines.length ? trayLines.slice(0, 5).join('\n') : '（沒有）');
    this.btnMicro.setEnabled(!this.machines.micro.busy && this.tray.some(o => o.kind === 'micro'));
    const canBrew = !this.machines.coffee.busy && this.tray.some(o => o.kind === 'coffee');
    this.coffeeBtns.forEach(btn => btn.setEnabled(canBrew));
    for (const [k, m] of Object.entries(this.machines)) {
      if (!m.busy) { m.text.setText('空'); m.bar.width = 0; }
      else if (m.done) { m.text.setText(`${m.made}\n好了！點我`); m.bar.width = 150; }
      else { m.text.setText(`${m.made}\n${Math.ceil(m.left)} 秒`); m.bar.width = 150 * (1 - m.left / MACHINES[k].seconds); }
    }
  },
};
