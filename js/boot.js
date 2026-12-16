// 標題畫面
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 56, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 98, '方塊原型 · 第 7 輪', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '1. 拿起條碼機刷商品，明細會出現在收銀機螢幕上（刷到便當會問要不要微波）',
      '2. 客人說要咖啡：在收銀機按「咖啡」點他要的那杯',
      '3. 客人拿著手機條碼＝要載具，用條碼機點他',
      '4. 按「結帳」→ 看客人拿出什麼：現金點錢收下再點找零、手機刷付款碼、信用卡按「信用卡」',
      '5. 沒載具要把發票給他（或丟垃圾桶）。咖啡、便當結帳後到後櫃做（咖啡要選對口味）',
      '6. 取貨：收銀機按「取貨」打末三碼，到貨區拿，回來刷包裹',
      '點畫面兩側的箭頭轉頭。鍵盤也能玩（按鈕上的 [ ]）',
    ];
    this.add.text(W / 2, 262, how.join('\n'), { fontFamily: FONT, fontSize: '16px', color: '#f3f1e8', lineSpacing: 9 }).setOrigin(0.5);
    const go = practice => { Sfx.init(); this.scene.start('shift', { practice }); };
    const b1 = makeButton(this, W / 2 - 140, 470, 240, 56, `開始上班（${DAY_SECONDS / 60} 分鐘）[Enter]`, () => go(false), 0xf2c14e, 17);
    const b2 = makeButton(this, W / 2 + 140, 470, 240, 56, '練習模式（不限時）[P]', () => go(true), 0xbfe3f2, 17);
    imeHint(this);
    bindKeys(this, code => { if (code === 'Enter') return b1.press(); if (code === 'KeyP') return b2.press(); return false; });
  }
}
