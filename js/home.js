// 下班回家：看存款、在商店買東西、看自己買過的東西，然後明天繼續上班。
// 這個畫面只讀寫生涯資料（career.js），完全不碰上班的程式。
class HomeScene extends Phaser.Scene {
  constructor() { super('home'); }

  create() {
    if (!career) career = Career.fresh();
    const txt = (x, y, s, size = 16, color = '#f3f1e8', bold = false) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' });

    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    txt(W / 2, 40, '下班回家', 32, '#f2c14e', true).setOrigin(0.5);
    txt(W / 2, 80, `明天是第 ${career.day} 天・存款 $${career.money}`, 20).setOrigin(0.5);

    // ===== 左邊：商店 =====
    txt(40, 112, '網購', 18, '#bcd3c4', true);
    SHOP_ITEMS.forEach((item, i) => {
      const y = 170 + i * 92;
      const owned = Career.owns(career, item.id), enough = career.money >= item.price;
      this.add.rectangle(280, y, 480, 80, 0xf3f1e8).setStrokeStyle(2, 0x0b120e);
      this.add.rectangle(80, y, 56, 56, item.color).setStrokeStyle(2, 0x222222);
      txt(122, y - 28, item.name, 19, '#1d1d1d', true);
      txt(122, y + 2, item.note, 14, '#555');
      txt(122, y + 20, `$${item.price}・大約 ${Math.ceil(item.price / (HOURLY_WAGE * SHIFT_HOURS))} 天薪水`, 13, '#777');
      const label = owned ? '已擁有' : enough ? '買' : '錢不夠';
      const btn = makeButton(this, 460, y, 100, 44, label, () => this.buy(item), owned ? 0x9be29b : 0xf2c14e, 17);
      if (owned || !enough) btn.setEnabled(false);
      if (owned) btn.setAlpha(1);
    });

    // ===== 右邊：我的東西 =====
    this.add.rectangle(740, 300, 380, 360, 0x2a3a32).setStrokeStyle(2, 0x0b120e);
    txt(560, 112, '我的東西', 18, '#bcd3c4', true);
    const mine = SHOP_ITEMS.filter(it => Career.owns(career, it.id));
    if (!mine.length) txt(740, 300, '還什麼都沒有\n努力上班吧', 16, '#9fb3a8').setOrigin(0.5).setAlign('center');
    // 機車畫大一點，其他東西排在上面
    if (Career.owns(career, 'scooter')) {
      const sx = 740, sy = 370;
      this.add.rectangle(sx, sy, 200, 60, 0x4a90d9).setStrokeStyle(2, 0x111111);
      this.add.circle(sx - 70, sy + 36, 24, 0x222222);
      this.add.circle(sx + 70, sy + 36, 24, 0x222222);
      txt(sx, sy, '我的機車', 16, '#ffffff', true).setOrigin(0.5);
    }
    mine.filter(it => it.id !== 'scooter').forEach((it, i) => {
      const x = 630 + i * 110, y = 200;
      this.add.rectangle(x, y, 80, 80, it.color).setStrokeStyle(2, 0x111111);
      txt(x, y + 56, it.name, 14).setOrigin(0.5);
    });
    txt(740, 462, `總共賺了 $${career.totalEarned}・服務過 ${career.served} 位客人`, 13, '#9fb3a8').setOrigin(0.5);

    if (this.saveFailed) txt(W / 2, 486, '（這個視窗不能存檔：關掉網頁進度會不見）', 13, '#f2b8b8').setOrigin(0.5);

    const go = makeButton(this, W / 2 - 110, 512, 260, 44, `明天上班（第 ${career.day} 天）[Enter]`, () => this.scene.start('shift', { practice: false }), 0xf2c14e, 16);
    makeButton(this, W / 2 + 140, 512, 160, 44, '回標題', () => this.scene.start('boot'), 0xbfe3f2, 16);
    imeHint(this);
    bindKeys(this, code => (code === 'Enter' ? go.press() : false));
  }

  buy(item) {
    if (!Career.buy(career, item)) { Sfx.bad(); return; }
    Sfx.cash();
    this.saveFailed = !Save.write(career);
    this.scene.restart();
  }
}
