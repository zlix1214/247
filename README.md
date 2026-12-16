# 超商店員模擬器（原型）

台灣超商店員的 2D 網頁遊戲原型，用 Phaser 3 製作，目前畫面都是方塊。

直接用瀏覽器打開 `index.html` 就能玩（需要網路載入 Phaser）。

## 程式在哪裡

| 檔案 | 負責 |
|---|---|
| `js/data.js` | 數字和清單：商品、客人種類、難度、一天多長 |
| `js/sfx.js` | 聲音（目前是程式即時合成） |
| `js/ui.js` | 按鈕、鍵盤 |
| `js/pos.js` | 收銀機觸控螢幕 |
| `js/customers.js` | 客人：排隊、說話、等候區、生氣 |
| `js/counter.js` | 櫃台：條碼機、付款、發票 |
| `js/backroom.js` | 後櫃：菸櫃、微波爐、咖啡機 |
| `js/parcelroom.js` | 貨區：包裹架 |
| `js/shift.js` | 一天的主場景，把上面組起來 |
| `js/boot.js` | 標題畫面 |
| `main.js` | 開機 |
