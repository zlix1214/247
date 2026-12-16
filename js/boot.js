// 標題畫面
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 56, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 98, '方塊原型 · 第 8 輪', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '規則：實體東西用「拖」的，收銀機螢幕上的按鈕用「點」的',
      '1. 把條碼機拖過商品＝刷。刷到便當問微波；刷到菸酒問要不要查證件（未滿 18 不能賣）',
      '2. 客人拿手機條碼＝要載具：把條碼機拖到他身上。要袋子：從袋子架拖一個給他',
      '3. 按「結帳」：現金拖進收銀機、找零拖回給他；手機用條碼機刷；信用卡按「信用卡」',
      '4. 跨區域拿東西靠上方的「手上」3 格：菸、包裹、便當、咖啡都先拖進手上再帶走',
      '5. 要微波的便當：櫃台「待微波」→ 手上 → 後櫃微波爐 → 好了拖回手上 → 拖給等候區的客人',
      '6. 取貨：收銀機「取貨」打末三碼 → 貨區拿包裹 → 放檯面刷，到付的要結帳收錢',
      '點兩側箭頭轉頭。鍵盤也能玩（按鈕上的 [ ]）',
    ];
    this.add.text(W / 2, 268, how.join('\n'), { fontFamily: FONT, fontSize: '15px', color: '#f3f1e8', lineSpacing: 8 }).setOrigin(0.5);
    const go = practice => { Sfx.init(); this.scene.start('shift', { practice }); };
    const b1 = makeButton(this, W / 2 - 140, 470, 240, 56, `開始上班（${DAY_SECONDS / 60} 分鐘）[Enter]`, () => go(false), 0xf2c14e, 17);
    const b2 = makeButton(this, W / 2 + 140, 470, 240, 56, '練習模式（不限時）[P]', () => go(true), 0xbfe3f2, 17);
    imeHint(this);
    bindKeys(this, code => { if (code === 'Enter') return b1.press(); if (code === 'KeyP') return b2.press(); return false; });
  }
}
