// 貨區：包裹架（A～C 三排，每排 4 格），每格一個不重複的末三碼。
// 有一半是「取貨付款」（到付），要在櫃台收錢。包裹從架上拖到「手上」帶回櫃台。
const ParcelRoom = {
  drawParcelRoom() {
    const ox = OX[PARCEL];
    const lab = { fontFamily: FONT, fontSize: '17px', color: '#3d4f46' };
    this.add.rectangle(ox + W / 2, H / 2, W, H, 0xcfc6b0);
    this.add.text(ox + 140, 492, '貨區：包裹拖到「手上」（鍵盤：排＋格，例如 B 再按 3）', lab);
    this.shelfTyped = this.add.text(ox + 720, 492, '', { ...lab, color: '#b0761a', fontStyle: 'bold' });
    this.shelf = [];
    const rows = 'ABC', rowY = r => 170 + r * 115;
    for (let r = 0; r < 3; r++) {
      this.add.text(ox + 120, rowY(r), rows[r], { fontFamily: FONT, fontSize: '30px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.rectangle(ox + 520, rowY(r) + 46, 720, 10, 0x6b4a2a);
    }
    for (let col = 0; col < 4; col++) this.add.text(ox + 250 + col * 170, 116, String(col + 1), { fontFamily: FONT, fontSize: '24px', color: '#5a4022', fontStyle: 'bold' }).setOrigin(0.5);
    for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) {
      const rr = this.add.rectangle(0, 0, 140, 80, 0xc9a26b).setStrokeStyle(2, 0x5a4022);
      const t = this.add.text(0, 8, '', { fontFamily: FONT, fontSize: '16px', color: '#2b1d0e', align: 'center' }).setOrigin(0.5);
      const box = this.add.container(ox + 250 + col * 170, rowY(r), [rr, t]).setSize(140, 80);
      const slot = { box, rr, t, code: '', cod: 0, loc: rows[r] + (col + 1) };
      this.makeDraggable(box, () => slot.code && ({ kind: 'parcel', label: `包裹…${slot.code}`, color: 0xc9a26b, w: 70, h: 40,
        carryable: this.parcelObj(slot), taken: () => this.emptySlot(slot) }));
      this.shelf.push(slot);
    }
  },

  parcelObj(slot) { return { kind: 'parcel', code: slot.code, cod: slot.cod, slot, label: `包裹\n…${slot.code}`, color: 0xc9a26b }; },

  fillShelf() {
    const used = new Set(this.shelf.map(s => s.code).filter(Boolean));
    for (const s of this.shelf) {
      if (s.code) continue;
      let code; do { code = String(randInt(100, 999)); } while (used.has(code));
      used.add(code); s.code = code;
      s.cod = Math.random() < PARCEL_COD ? randInt(10, 90) * 10 - 1 : 0; // 到付金額，例如 $299
      this.paintSlot(s);
    }
  },

  paintSlot(s) {
    s.t.setText(s.code ? `…${s.code}\n${s.cod ? '到付' : '已付'}` : '');
    s.rr.setAlpha(s.code ? 1 : 0.3);
  },

  emptySlot(slot) {
    slot.code = ''; this.paintSlot(slot);
    this.time.delayedCall(8000, () => { if (this.running) { this.fillShelf(); this.refreshUI(); } }); // 之後補上新到的包裹
  },

  // 拿錯的包裹放回原位
  returnParcel(p) { if (p.slot && !p.slot.code) { p.slot.code = p.code; p.slot.cod = p.cod || 0; this.paintSlot(p.slot); } },

  typeShelf(d) {
    if (this.typed.length !== 1 || d < '1' || d > '4') { this.typed = ''; this.refreshUI(); return; }
    const slot = this.shelf.find(s => s.loc === this.typed + d);
    this.typed = '';
    if (slot && slot.code && this.putInHand(this.parcelObj(slot))) { Sfx.pickup(); this.emptySlot(slot); }
    this.refreshUI();
  },
  typeRow(r) { this.typed = r; Sfx.coin(); this.refreshUI(); },

  refreshParcel() { this.shelfTyped.setText(this.view === PARCEL && this.typed ? `輸入：${this.typed} _` : ''); },
};
