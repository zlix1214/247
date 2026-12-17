// 標題畫面：繼續上次的進度、開新遊戲，或自由練習（全部服務都開、不算薪水、不存檔）
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    const boot = document.getElementById('boot'); if (boot) boot.remove();
    this.add.rectangle(W / 2, H / 2, W, H, 0x1d2a24);
    this.add.text(W / 2, 56, '超商店員模擬器', { fontFamily: FONT, fontSize: '44px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(W / 2, 98, '方塊原型 · 第 9 輪：上班領薪水', { fontFamily: FONT, fontSize: '17px', color: '#bcd3c4' }).setOrigin(0.5);
    const how = [
      '每天上班 8 小時（遊戲裡 8 分鐘），下班領薪水存錢買東西。被凹的錢、罰款會從薪水扣',
      '規則：實體東西用「拖」的，收銀機螢幕上的按鈕用「點」的',
      '1. 把條碼機拖過商品＝刷。刷到便當問微波；刷到菸酒問要不要查證件（未滿 18 不能賣）',
      '2. 客人拿手機條碼＝要載具：把條碼機拖到他身上。要袋子：從袋子架拖一個給他',
      '3. 按「結帳」：現金拖進收銀機、找零拖回給他；手機用條碼機刷；信用卡按「信用卡」',
      '4. 跨區域拿東西靠上方的「手上」3 格：菸、包裹、便當、咖啡都先拖進手上再帶走',
      '5. 要微波的便當：櫃台「待微波」→ 手上 → 後櫃微波爐 → 好了拖回手上 → 拖給等候區的客人',
      '6. 取貨：收銀機「取貨」打末三碼 → 貨區拿包裹 → 放檯面刷，到付的要結帳收錢',
      '點兩側箭頭轉頭。鍵盤也能玩（按鈕上的 [ ]）',
    ];
    this.add.text(W / 2, 262, how.join('\n'), { fontFamily: FONT, fontSize: '15px', color: '#f3f1e8', lineSpacing: 8 }).setOrigin(0.5);

    const saved = Save.load();
    const start = c => { Sfx.init(); career = c; this.scene.start('shift', { practice: false }); };
    const practice = () => { Sfx.init(); this.scene.start('shift', { practice: true }); };
    let main, fresh;
    if (saved) {
      main = makeButton(this, W / 2 - 230, 470, 280, 56, `繼續：第 ${saved.day} 天・存款 $${saved.money} [Enter]`, () => start(saved), 0xf2c14e, 15);
      // 新遊戲會蓋掉存檔：第一次按只換字，再按一次才真的重來
      let armed = false;
      fresh = makeButton(this, W / 2 + 60, 470, 200, 56, '新遊戲 [N]', () => {
        if (!armed) { armed = true; fresh.tx.setText('會清掉存檔\n再按一次確定'); fresh.bg.setFillStyle(0xf2b8b8); return; }
        Save.clear(); start(Career.fresh());
      }, 0xe8e4d8, 15);
    } else {
      main = makeButton(this, W / 2 - 130, 470, 240, 56, '開始上班：第 1 天 [Enter]', () => start(Career.fresh()), 0xf2c14e, 16);
    }
    const prac = makeButton(this, saved ? W / 2 + 280 : W / 2 + 140, 470, 200, 56, '自由練習 [P]', practice, 0xbfe3f2, 16);
    imeHint(this);
    bindKeys(this, code => {
      if (code === 'Enter') return main.press();
      if (code === 'KeyN' && fresh) return fresh.press();
      if (code === 'KeyP') return prac.press();
      return false;
    });
  }
}
