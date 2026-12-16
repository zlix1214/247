// 拖曳系統：按住一個東西 → 它跟著滑鼠 → 放開時看下面是什麼，交給那個「放置點」處理。
// 規則：實體東西用拖的（商品、條碼機、錢、發票、袋子、便當、咖啡、菸、包裹），螢幕上的按鈕用點的。
//
// 「拖起來的東西」(thing) 長這樣：{ kind, label, color, w, h, ...其他資料, hide(bool), onMiss() }
// 「放置點」(drop target) 長這樣：{ view, hit(px, py, wx, wy) → 有東西就回傳, accepts(thing, hit), drop(thing, hit) }
//   view：在哪個視角才有效（不寫＝每個視角都有效，例如手上欄位）
//   px,py 是螢幕座標；wx,wy 是世界座標（三個視角並排的大畫布）
const Drag = {
  setupDrag() {
    this.dropTargets = [];
    this.dragging = null;
    this.dragGhost = this.fixed(this.add.container(-200, -200)).setDepth(96);
    this.input.on('pointermove', p => {
      if (!this.dragging) return;
      this.dragGhost.setPosition(p.x, p.y);
      if (this.dragging.onMove) this.dragging.onMove(p.x + this.cameras.main.scrollX, p.y); // 拖著經過東西時（例如條碼機刷過商品）
    });
    this.input.on('pointerup', p => this.endDrag(p));
    this.input.on('gameout', () => this.cancelDrag());
  },

  // 讓畫面上的物件可以被拖：getThing() 回傳拖起來的東西（回傳 null＝現在不能拖）
  makeDraggable(obj, getThing) {
    obj.setInteractive({ useHandCursor: true });
    obj.on('pointerdown', p => {
      if (!this.running || this.dragging) return;
      const thing = getThing(); if (thing) this.startDrag(thing, p);
    });
    return obj;
  },

  startDrag(thing, p) {
    this.dragging = thing;
    this.dragGhost.removeAll(true);
    const w = thing.w || 70, h = thing.h || 40;
    this.dragGhost.add([
      this.add.rectangle(0, 0, w, h, thing.color || 0xffffff, 0.92).setStrokeStyle(2, 0x111111),
      this.add.text(0, 0, thing.label || '', { fontFamily: FONT, fontSize: '13px', color: thing.textColor || '#111', fontStyle: 'bold', align: 'center' }).setOrigin(0.5),
    ]);
    this.dragGhost.setPosition(p.x, p.y).setScale(1.05);
    if (thing.hide) thing.hide(true);
    Sfx.pickup();
  },

  endDrag(p) {
    const thing = this.dragging; if (!thing) return;
    this.dragging = null;
    this.dragGhost.removeAll(true).setPosition(-200, -200);
    if (thing.hide) thing.hide(false);
    const wx = p.x + this.cameras.main.scrollX, wy = p.y;
    for (const t of this.dropTargets) {
      if (t.view !== undefined && t.view !== this.view) continue;
      const hit = t.hit(p.x, p.y, wx, wy);
      if (hit && t.accepts(thing, hit)) { t.drop(thing, hit); this.refreshUI(); return; }
    }
    if (thing.onMiss) thing.onMiss(p);
  },

  cancelDrag() {
    if (!this.dragging) return;
    const thing = this.dragging; this.dragging = null;
    this.dragGhost.removeAll(true).setPosition(-200, -200);
    if (thing.hide) thing.hide(false);
  },

  addDrop(t) { this.dropTargets.push(t); return t; },

  // 方便用：一個世界座標的矩形範圍（中心 x,y、寬 w、高 h）
  inRect(wx, wy, x, y, w, h) { return Math.abs(wx - x) <= w / 2 && Math.abs(wy - y) <= h / 2; },

  // ===== 手上欄位（固定在畫面上方，每個視角都看得到）=====
  drawHandSlots() {
    this.slots = new Array(HAND_SLOTS).fill(null);
    this.slotViews = [];
    this.fixed(this.add.text(78, 84, '手上', { fontFamily: FONT, fontSize: '13px', color: '#1d1d1d', fontStyle: 'bold', backgroundColor: '#f6e7a8', padding: { x: 4, y: 2 } }).setOrigin(0.5)).setDepth(41);
    for (let i = 0; i < HAND_SLOTS; i++) {
      const x = 130 + i * 66, y = 84;
      const bg = this.fixed(this.add.rectangle(x, y, 60, 42, 0xfff8dc, 0.9).setStrokeStyle(2, 0x8a6d1a, 1)).setDepth(41);
      const tx = this.fixed(this.add.text(x, y, '', { fontFamily: FONT, fontSize: '12px', color: '#1d1d1d', fontStyle: 'bold', align: 'center', wordWrap: { width: 56 } }).setOrigin(0.5)).setDepth(42);
      this.slotViews.push({ bg, tx, x, y });
      this.makeDraggable(bg, () => {
        const o = this.slots[i]; if (!o) return null;
        return { kind: 'carry', obj: o, from: i, label: o.label, color: o.color, w: 66, h: 40, hide: v => tx.setAlpha(v ? 0.2 : 1) };
      });
      this.addDrop({
        hit: (px, py) => Math.abs(px - x) <= 30 && Math.abs(py - y) <= 21,
        accepts: thing => thing.carryable && !this.slots[i] || (thing.kind === 'carry' && thing.from !== i && !this.slots[i]),
        drop: thing => {
          if (thing.kind === 'carry') { this.slots[thing.from] = null; this.slots[i] = thing.obj; }
          else { this.slots[i] = thing.carryable; if (thing.taken) thing.taken(); }
          Sfx.pickup(); this.refreshSlots();
        },
      });
    }
  },

  // 放進第一個空格；滿了回傳 false
  putInHand(obj) {
    const i = this.slots.indexOf(null);
    if (i < 0) { this.float('手上拿滿了', 300, 120, '#ffe08a'); Sfx.bad(); return false; }
    this.slots[i] = obj; this.refreshSlots(); return true;
  },
  takeFromHand(i) { const o = this.slots[i]; this.slots[i] = null; this.refreshSlots(); return o; },
  handHas(fn) { return this.slots.some(o => o && fn(o)); },

  refreshSlots() {
    this.slotViews.forEach((v, i) => {
      const o = this.slots[i];
      v.tx.setText(o ? o.label : '');
      v.bg.setFillStyle(o ? (o.color || 0xffffff) : 0xfff8dc, 0.95);
    });
  },
};
