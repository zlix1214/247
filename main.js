// 超商店員模擬器：方塊原型（第 9 輪：上班領薪水）
// 這個檔案只負責「開機」。程式依區域分在 js/ 資料夾：
//   data.js       數字和清單（商品、客人、難度、時薪、商店）
//   career.js     生涯資料（第幾天、存款、買過的東西）
//   save.js       存檔（存在瀏覽器裡）
//   sfx.js        聲音
//   ui.js         按鈕、鍵盤
//   pos.js        收銀機（觸控螢幕）
//   customers.js  客人
//   counter.js    櫃台（條碼機、付款、發票、袋子、查證件）
//   backroom.js   後櫃（菸櫃、微波、咖啡）
//   parcelroom.js 貨區（包裹架）
//   drag.js       拖曳系統＋上方「手上」欄位
//   shift.js      一天的主場景，把上面組起來；下班出薪資單
//   home.js       下班回家：商店、我的東西
//   boot.js       標題畫面
window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W, height: H,
  backgroundColor: '#1d2a24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, ShiftScene, HomeScene],
});
