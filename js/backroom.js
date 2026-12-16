// 後櫃：菸櫃、微波爐、咖啡機，以及「待處理」的咖啡單。
// 菸：從櫃子拖到手上。便當：從手上拖進微波爐，好了再拖回手上。咖啡：按按鈕選口味，好了拖到手上。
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
      const x = ox + 90 + col * 56, y = 150 + r * 72;
      const color = pick(packColors);
      const box = this.add.container(x, y, [
        this.add.rectangle(0, 0, 44, 58, color).setStrokeStyle(2, 0x222222),
        this.add.rectangle(0, 22, 44, 16, 0xffffff),
        this.add.text(0, 22, String(num), { fontFamily: FONT, fontSize: '13px', color: '#111', fontStyle: 'bold' }).setOrigin(0.5),
      ]).setSize(48, 62);
      this.makeDraggable(box, () => ({ kind: 'cig', label: `${num} 號`, color: 0xd9d9d9, w: 50, h: 40, carryable: this.cigObj(num) }));
      this.cigs.push({ num, box });
    }
    this.add.text(ox + 60, 352, '待處理（結帳後要做的咖啡）', { ...lab, color: '#bcd3c4' });
    this.trayText = this.add.text(ox + 60, 376, '', { fontFamily: FONT, fontSize: '16px', color: '#f3f1e8', lineSpacing: 6 });
    this.add.text(ox + 60, 512, '菸：拖到上面的「手上」（鍵盤：打兩位數號碼）', { ...lab, color: '#bcd3c4' });
    this.cigTyped = this.add.text(ox + 420, 512, '', { ...lab, color: '#f2c14e', fontStyle: 'bold' });
    for (const [k, m] of Object.entries(MACHINES)) {
      const x = ox + m.x;
      const box = this.add.rectangle(x, 180, 150, 120, m.color).setStrokeStyle(3, 0x22262b);
      this.add.rectangle(x - 6, 176, 118, 84, 0x1f2328);
      this.add.text(x - 6, 146, m.name, { fontFamily: FONT, fontSize: '13px', color: '#bcd3c4' }).setOrigin(0.5);
      const text = this.add.text(x - 6, 184, '空', { fontFamily: FONT, fontSize: '15px', color: '#9be29b', align: 'center' }).setOrigin(0.5);
      const bar = this.add.rectangle(x - 75, 234, 0, 7, 0x9be29b).setOrigin(0, 0.5);
      // 做好了：從機器拖出來放到手上
      this.makeDraggable(box, () => {
        const mm = this.machines[k];
        if (!mm.busy) { if (k === 'micro') this.float('把便當從「手上」拖進來', 480, 120, '#ffe08a'); return null; }
        if (!mm.done) { this.float('還沒好', 480, 120, '#ffe08a'); return null; }
        return { kind: 'out', label: mm.made, color: 0xffd27a, w: 66, h: 34, carryable: this.machineOutput(k), taken: () => this.resetMachine(k) };
      });
      Object.assign(this.machines[k], { box, text, bar });
    }
    // 微波爐：把手上的便當拖進去
    this.addDrop({
      view: BACK,
      hit: (px, py, wx, wy) => this.inRect(wx, wy, ox + MACHINES.micro.x, 180, 150, 120),
      accepts: thing => thing.kind === 'carry' && thing.obj.kind === 'meal',
      drop: thing => this.loadMicro(thing.from),
    });
    this.add.text(ox + MACHINES.micro.x, 270, '便當拖進來 [D]', { ...lab, fontSize: '13px' }).setOrigin(0.5);
    // 咖啡機：選要煮哪一種（照待處理清單上寫的）
    const keys = ['Z', 'X', 'C', 'V'];
    this.coffeeBtns = COFFEES.map((cf, i) => makeButton(this, ox + MACHINES.coffee.x + (i % 2 ? 39 : -39), 270 + Math.floor(i / 2) * 32, 76, 29,
      `${cf.n} [${keys[i]}]`, () => this.brewCoffee(cf.n), 0xd9a77a, 12));
    this.add.text(ox + 730, 352, '做好了：從機器拖到「手上」（微波 [E]、咖啡 [R]）', { ...lab, fontSize: '13px', color: '#f3f1e8' }).setOrigin(0.5);
  },

  cigObj(num) { return { kind: 'cig', num, label: `${num} 號菸`, color: 0xd9d9d9 }; },

  typeCig(d) {
    this.typed += d; Sfx.coin();
    if (this.typed.length >= 2) {
      const num = Number(this.typed); this.typed = '';
      if (this.cigs.some(x => x.num === num)) { if (this.putInHand(this.cigObj(num))) Sfx.pickup(); }
      else { this.float('沒有這一格', 480, 120, '#ff8a8a'); Sfx.bad(); }
    }
    this.refreshUI();
  },

  // 手上第 i 格的便當放進微波爐
  loadMicro(i) {
    const m = this.machines.micro, o = this.slots[i];
    if (!o || o.kind !== 'meal') return;
    if (m.busy) { this.float('微波爐還在用', 480, 120, '#ffe08a'); return; }
    this.takeFromHand(i);
    Object.assign(m, { busy: true, done: false, left: MACHINES.micro.seconds, order: { food: o.food, owner: o.owner }, made: o.food });
    Sfx.beep(); this.refreshUI();
  },
  loadMicroKey() { const i = this.slots.findIndex(o => o && o.kind === 'meal'); if (i >= 0) this.loadMicro(i); },

  // 咖啡：照待處理的第一張單煮，口味由玩家選（可能選錯）
  brewCoffee(style) {
    const m = this.machines.coffee;
    if (m.busy) { this.float('咖啡機還在用', 480, 120, '#ffe08a'); return; }
    const i = this.tray.findIndex(o => o.kind === 'coffee');
    if (i < 0) return;
    const order = this.tray.splice(i, 1)[0];
    Object.assign(m, { busy: true, done: false, left: MACHINES.coffee.seconds, order, made: style });
    Sfx.beep(); this.refreshUI();
  },

  // 機器做好的東西（放到手上的樣子）
  machineOutput(kind) {
    const m = this.machines[kind];
    return { kind: 'food', food: m.made, want: kind === 'coffee' ? m.order.food : null, owner: m.order.owner,
      label: kind === 'micro' ? `${m.made}(熱)` : m.made, color: kind === 'coffee' ? 0xd9a77a : 0xffd27a };
  },
  // 鍵盤 [E]/[R]：做好的拿到手上
  takeFromMachine(kind) {
    const m = this.machines[kind];
    if (!m.busy) return;
    if (!m.done) { this.float('還沒好', 480, 120, '#ffe08a'); return; }
    if (this.putInHand(this.machineOutput(kind))) { this.resetMachine(kind); Sfx.pickup(); }
    this.refreshUI();
  },

  resetMachine(kind) { Object.assign(this.machines[kind], { busy: false, done: false, left: 0, order: null }); },

  // 客人生氣走掉：他的單全部作廢
  cancelJobsOf(c) {
    this.tray = this.tray.filter(o => o.owner !== c);
    for (const k of Object.keys(this.machines)) if (this.machines[k].order && this.machines[k].order.owner === c) this.resetMachine(k);
    this.slots = this.slots.map(o => o && o.owner === c ? null : o); this.refreshSlots();
    if (this.pendingFood.some(o => o.owner === c)) { this.pendingFood = this.pendingFood.filter(o => o.owner !== c); this.renderPending(); }
  },

  // 等候區客人頭上顯示：他的東西現在在哪裡
  orderStatus(c) {
    if (this.slots.some(o => o && o.owner === c && o.kind === 'food')) return { text: '好了！拿給他', ready: true };
    for (const m of Object.values(this.machines)) {
      if (m.order && m.order.owner === c) return m.done ? { text: '好了！去後櫃拿', ready: true } : { text: `${Math.ceil(Math.max(0, m.left))} 秒`, ready: false };
    }
    if (this.pendingFood.some(o => o.owner === c) || this.slots.some(o => o && o.owner === c)) return { text: '等微波', ready: false };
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
    const trayLines = this.tray.map(o => `咖啡｜${o.food}（${o.owner.t.name}）`);
    this.trayText.setText(trayLines.length ? trayLines.slice(0, 5).join('\n') : '（沒有）');
    const canBrew = !this.machines.coffee.busy && this.tray.some(o => o.kind === 'coffee');
    this.coffeeBtns.forEach(btn => btn.setEnabled(canBrew));
    for (const [k, m] of Object.entries(this.machines)) {
      if (!m.busy) { m.text.setText('空'); m.bar.width = 0; }
      else if (m.done) { m.text.setText(`${m.made}\n好了！拖出來`); m.bar.width = 150; }
      else { m.text.setText(`${m.made}\n${Math.ceil(m.left)} 秒`); m.bar.width = 150 * (1 - m.left / MACHINES[k].seconds); }
    }
  },
};
