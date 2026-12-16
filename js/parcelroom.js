// 貨區：包裹架（A～C 三排，每排 4 格），每格一個不重複的末三碼。
const ParcelRoom = {
  drawParcelRoom() {
    const ox = OX[PARCEL];
    const lab = { fontFamily: FONT, fontSize: '17px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, H / 2, W, H, 0xcfc6b0);
    this.add.text(ox + 180, 480, '貨區：點那一格（鍵盤：排＋格，例如 B 再按 3）', lab);
    this.shelfTyped = this.add.text(ox + 640, 480, '', { ...lab, color: '#b0761a', fontStyle: 'bold' });
    this.shelf = [];
    const rows = 'ABC';
    for (let r = 0; r < 3; r++) {
      this.add.text(ox + 120, 150 + r * 120, rows[r], { fontFamily: FONT, fontSize: '30px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.rectangle(ox + 520, 196 + r * 120, 720, 10, 0x6b4a2a);
    }
    for (let col = 0; col < 4; col++) this.add.text(ox + 250 + col * 170, 92, String(col + 1), { fontFamily: FONT, fontSize: '24px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
    for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) {
      const rr = this.add.rectangle(0, 0, 140, 84, 0xc9a26b).setStrokeStyle(2, 0x5a4022);
      const t = this.add.text(0, 18, '', { fontFamily: FONT, fontSize: '16px', color: '#2b1d0e' }).setOrigin(0.5);
      const box = this.add.container(ox + 250 + col * 170, 150 + r * 120, [rr, t]).setSize(140, 84).setInteractive({ useHandCursor: true });
      const slot = { box, rr, t, code: '', loc: rows[r] + (col + 1) };
      box.on('pointerdown', () => this.grabParcel(slot));
      this.shelf.push(slot);
    }
  },

  fillShelf() {
    const used = new Set(this.shelf.map(s => s.code).filter(Boolean));
    for (const s of this.shelf) {
      if (s.code) continue;
      let code; do { code = String(randInt(100, 999)); } while (used.has(code));
      used.add(code); s.code = code; s.t.setText(`…${code}`); s.rr.setAlpha(1);
    }
  },

  grabParcel(slot) {
    if (this.view !== PARCEL || !slot.code) return;
    if (this.hand.some(h => h.kind === 'parcel')) { this.float('手上已經有一個包裹', 480, 90, '#ffe08a'); return; }
    this.hand.push({ kind: 'parcel', code: slot.code, slot }); Sfx.pickup();
    slot.code = ''; slot.t.setText(''); slot.rr.setAlpha(0.3);
    this.time.delayedCall(8000, () => { if (this.running) { this.fillShelf(); this.refreshUI(); } }); // 之後補上新到的包裹
    this.refreshUI();
  },

  // 拿錯的包裹放回原位
  returnParcel(p) { if (p.slot && !p.slot.code) { p.slot.code = p.code; p.slot.t.setText(`…${p.code}`); p.slot.rr.setAlpha(1); } },

  typeShelf(d) {
    if (this.typed.length !== 1 || d < '1' || d > '4') { this.typed = ''; this.refreshUI(); return; }
    const slot = this.shelf.find(s => s.loc === this.typed + d);
    this.typed = '';
    if (slot) this.grabParcel(slot);
    this.refreshUI();
  },
  typeRow(r) { this.typed = r; Sfx.coin(); this.refreshUI(); },

  refreshParcel() { this.shelfTyped.setText(this.view === PARCEL && this.typed ? `輸入：${this.typed} _` : ''); },
};
