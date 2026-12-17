// 生涯資料：會留到隔天的東西（第幾天、存款、買過什麼、累積紀錄）。
// 規則：上班開始時讀一次，下班時寫一次（同時存檔）。上班中途不碰它。
const Career = {
  // 全新的一份生涯資料
  fresh() {
    return { version: 1, day: 1, money: 0, totalEarned: 0, owned: [], served: 0, angry: 0 };
  },

  // 下班：把今天的薪資單加進生涯資料，換到下一天
  applyPay(career, slip) {
    career.money += slip.pay;
    career.totalEarned += slip.pay;
    career.served += slip.served;
    career.angry += slip.angry;
    career.day += 1;
  },

  owns(career, id) { return career.owned.includes(id); },

  // 買東西：錢夠而且還沒買過才會成功
  buy(career, item) {
    if (Career.owns(career, item.id) || career.money < item.price) return false;
    career.money -= item.price;
    career.owned.push(item.id);
    return true;
  },
};

// 目前這一份生涯資料（標題畫面按「繼續」或「新遊戲」時決定）
let career = null;
