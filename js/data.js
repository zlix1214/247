// 遊戲資料：數字和清單都放這裡。
// 想調難度、加商品、加客人種類，通常只要改這個檔案。

const W = 960, H = 540;
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC","WenQuanYi Zen Hei",sans-serif';

const DAY_SECONDS = 480;     // 一天的長度（真實秒數），畫面時鐘 07:00 → 15:00
const HOURLY_WAGE = 196;     // 時薪（2026 年台灣基本時薪）
const SHIFT_HOURS = 8;       // 一班幾小時（畫面時鐘 07:00 → 15:00）
const MAX_QUEUE = 4;         // 排隊上限
const RECEIPT_WAIT = 7;      // 付完錢後，客人等發票幾秒

// 三個視角並排在同一個世界裡，鏡頭左右滑動切換
const VIEWS = ['後櫃', '櫃台', '貨區'];
const BACK = 0, COUNTER = 1, PARCEL = 2;
const OX = [0, 960, 1920];   // 每個視角在世界裡的左邊界

// 後櫃的機器
const MACHINES = {
  micro:  { name: '微波爐', seconds: 10, x: 820, color: 0x555c66 },
  coffee: { name: '咖啡機', seconds: 8,  x: 640, color: 0x7a4a2e },
};

// 商品
const SNACKS = [
  { n: '礦泉水', p: 20 }, { n: '綠茶', p: 25 }, { n: '御飯糰', p: 35 }, { n: '茶葉蛋', p: 13 },
  { n: '洋芋片', p: 35 }, { n: '泡麵', p: 39 }, { n: '鮮奶', p: 45 }, { n: '口香糖', p: 25 },
];
const MEALS = [ { n: '雞腿便當', p: 89 }, { n: '義大利麵', p: 69 }, { n: '滷肉飯', p: 59 } ];
const COFFEES = [ { n: '熱拿鐵', p: 55 }, { n: '冰拿鐵', p: 55 }, { n: '熱美式', p: 45 }, { n: '冰美式', p: 45 } ];
const CIG_PRICE = 125;
const BEER = { n: '啤酒', p: 49 };
const BAG_PRICE = 2;         // 購物袋
const HAND_SLOTS = 3;        // 手上能拿幾樣（之後可以當升級項目）
const PARCEL_COD = 0.5;      // 包裹是「取貨付款」的機率（其餘是已付款）
const MINOR_FINE = 300;      // 賣菸酒給未成年的罰款

// 下班後的商店：id 不能改（存檔用 id 記你買過什麼），名字和價錢可以隨便調
// 一天薪水大約 $1,568，價錢用「要上幾天班」來想
const SHOP_ITEMS = [
  { id: 'helmet',  name: '安全帽',     price: 1200,  color: 0xe05555, note: '騎車必備，先買這個' },
  { id: 'earbuds', name: '藍牙耳機',   price: 2500,  color: 0x7b8794, note: '通勤聽音樂' },
  { id: 'scooter', name: '二手機車',   price: 12000, color: 0x4a90d9, note: '不用再搭公車上班了' },
];

// 客人種類
// patience：在櫃台能等幾秒；items：零食件數範圍；meal／coffee：買便當／點咖啡的機率；micro：便當要微波的機率
// beer：買啤酒的機率；bag：要袋子的機率；age：年齡範圍（未滿 18 不能賣菸酒）
// mobile：用手機付的機率；card：刷信用卡的機率（其餘付現金）；carrier：亮出載具的機率；noReceipt：沒載具時說「發票不用」的機率
const TYPES = {
  student: { name: '學生', color: 0x4a90d9, weight: 3, patience: 80, items: [1, 3], meal: 0.15, micro: 0.9, coffee: 0.15, beer: 0.25, bag: 0.4, age: [19, 24], mobile: 0.6, card: 0.05, carrier: 0.2, noReceipt: 0.5,
    hi: '我要這些～', angry: '算了不買了' },
  office: { name: '上班族', color: 0x7b8794, weight: 3, patience: 90, items: [1, 2], meal: 0.5, micro: 0.8, coffee: 0.6, beer: 0.1, bag: 0.3, age: [24, 55], mobile: 0.6, card: 0.3, carrier: 0.5, noReceipt: 0.3,
    hi: '結帳，謝謝', angry: '我要遲到了啦！' },
  uncle: { name: '阿伯', color: 0xa0785a, weight: 2, patience: 120, items: [1, 3], meal: 0.3, micro: 0.5, coffee: 0.25, beer: 0.4, bag: 0.6, age: [60, 80], mobile: 0.1, card: 0.1, carrier: 0, noReceipt: 0,
    hi: '少年仔，結帳', angry: '現在的年輕人喔…' },
  courier: { name: '外送員', color: 0x2fb36d, weight: 2, patience: 60, items: [1, 2], meal: 0, micro: 0, coffee: 0, beer: 0, bag: 0.5, age: [20, 45], mobile: 1, card: 0, carrier: 0.3, noReceipt: 0.7,
    hi: '快點快點！', angry: '我的單要超時了！' },
  smoker: { name: '買菸', color: 0x5c6b7a, weight: 2, patience: 80, items: [0, 1], meal: 0, micro: 0, coffee: 0.2, beer: 0.2, bag: 0.1, age: [20, 65], mobile: 0.5, card: 0.1, carrier: 0.1, noReceipt: 0.5, cig: true,
    hi: '', angry: '拿個菸拿這麼久' },
  parcel: { name: '取貨客', color: 0x9b6fd1, weight: 2, patience: 80, parcel: true, items: [0, 0], meal: 0, micro: 0, coffee: 0, beer: 0, bag: 0, age: [20, 50], mobile: 0.4, card: 0, carrier: 0.2, noReceipt: 0.3,
    hi: '取貨', angry: '找個包裹找這麼久…' },
  karen: { name: '奧客', color: 0xd9534f, weight: 1, patience: 60, items: [1, 3], meal: 0.5, micro: 0.7, coffee: 0.3, beer: 0.2, bag: 0.5, age: [35, 60], mobile: 0, card: 0.3, carrier: 0.3, noReceipt: 0,
    hi: '動作快一點好不好', angry: '我要客訴你！' },
  // 國中生：想買菸或啤酒，但未滿 18 歲。要記得查證件！
  teen: { name: '國中生', color: 0x6bc5d2, weight: 1, patience: 60, items: [0, 1], meal: 0, micro: 0, coffee: 0, beer: 0.5, bag: 0.2, age: [14, 17], teenCig: 0.5, mobile: 0.3, card: 0, carrier: 0, noReceipt: 0.6,
    hi: '結帳', angry: '哼，去別家買' },
};
const TYPE_KEYS = Object.keys(TYPES);

// 來客節奏：一天分四段（清閒 → 正常 → 午餐尖峰 → 收尾），數字是「隔幾秒來一位」的範圍
function spawnGap(progress, practice) {
  if (practice) return [16, 24];
  return progress < 0.2 ? [20, 28] : progress < 0.55 ? [15, 22] : progress < 0.8 ? [9, 14] : [20, 28];
}

// 小工具
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function pickType() {
  const total = TYPE_KEYS.reduce((s, k) => s + TYPES[k].weight, 0);
  let r = Math.random() * total;
  for (const k of TYPE_KEYS) { r -= TYPES[k].weight; if (r <= 0) return k; }
  return TYPE_KEYS[0];
}
