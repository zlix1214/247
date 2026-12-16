// 收銀機（觸控螢幕）：櫃台的核心。
// 左半邊是這筆交易的明細和合計；右半邊是功能鍵。功能鍵會依「模式」換一組：
//   main    主畫面：咖啡、取貨、取消一筆、結帳
//   coffee  咖啡選單
//   parcel  取貨：數字鍵盤打末三碼，查出包裹在貨區哪一格
//   micro   刷到便當時跳出來問：要微波嗎？
//   age     刷到菸酒時跳出來：直接賣，還是查證件？
//   age2    看完證件：可以賣／不能賣
//   pay     付款中：現金點錢收、手機刷付款碼、信用卡按這裡讓客人感應
//   dispute 奧客說他給的是一千
// 收銀機只負責「畫面和明細」，按下去之後要做什麼，交給櫃台（counter.js）的 posXxx 方法決定。
class Pos {
  constructor(scene, x, y) {
    this.scene = scene; this.x = x; this.y = y;
    this.lines = []; this.carrier = false; this.mode = 'main'; this.msg = ''; this.typed = '';
    const s = scene;
    s.add.rectangle(x + 230, y + 114, 460, 228, 0x14201a).setStrokeStyle(4, 0x0b120e);
    s.add.rectangle(x + 128, y + 114, 244, 216, 0x1c2b23);
    s.add.text(x + 14, y + 8, '交易明細', { fontFamily: FONT, fontSize: '13px', color: '#7fae8f' });
    this.listText = s.add.text(x + 14, y + 28, '', { fontFamily: FONT, fontSize: '14px', color: '#9be29b', lineSpacing: 3 });
    this.msgText = s.add.text(x + 14, y + 138, '', { fontFamily: FONT, fontSize: '14px', color: '#f2c14e', wordWrap: { width: 226 } });
    this.totalText = s.add.text(x + 236, y + 200, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 0.5);
    this.carrierText = s.add.text(x + 14, y + 200, '', { fontFamily: FONT, fontSize: '14px', color: '#bfe3f2' }).setOrigin(0, 0.5);

    // 右半邊的按鈕位置（兩欄四列）
    const cx = [x + 310, x + 406], ry = [y + 38, y + 90, y + 142, y + 194];
    const B = (col, row, label, fn, color, w = 92, h = 44, size = 15) => makeButton(s, cx[col], ry[row], w, h, label, fn, color, size);
    const wideX = x + 358;
    const group = btns => { const g = s.add.container(0, 0, btns); g.btns = btns; return g; };
    this.groups = {
      main: group([
        B(0, 0, '咖啡 [Q]', () => this.setMode('coffee'), 0xe8d2bf),
        B(1, 0, '取貨 [E]', () => this.setMode('parcel'), 0xd9c6f0),
        makeButton(s, wideX, ry[1], 188, 44, '取消一筆 [X]', () => s.posVoid(), 0xe8e4d8, 15),
        makeButton(s, wideX, y + 168, 188, 70, '結帳 [A]', () => s.posCheckout(), 0xf2c14e, 20),
      ]),
      coffee: group([
        ...COFFEES.map((cf, i) => B(i % 2, Math.floor(i / 2), `${cf.n} [${i + 1}]`, () => s.posCoffee(cf), 0xe8d2bf, 92, 44, 14)),
        makeButton(s, wideX, ry[3], 188, 40, '返回 [Esc]', () => this.setMode('main'), 0xe8e4d8, 15),
      ]),
      parcel: group([
        ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '清', '0', '返回'].map((k, i) =>
          makeButton(s, x + 292 + (i % 3) * 64, y + 34 + Math.floor(i / 3) * 46, 58, 40, k, () => {
            if (k === '清') { this.typed = ''; this.refresh(); } else if (k === '返回') this.setMode('main'); else s.posDigit(k);
          }, k === '返回' ? 0xe8e4d8 : 0xd9d2b8, 16)),
      ]),
      micro: group([
        B(0, 1, '要微波 [Y]', () => s.posMicro(true), 0xf0a868),
        B(1, 1, '不用 [N]', () => s.posMicro(false), 0xe8e4d8),
      ]),
      age: group([
        B(0, 1, '直接賣 [Y]', () => s.posAge('sell'), 0xe8e4d8),
        B(1, 1, '查證件 [I]', () => s.posAge('check'), 0xbfe3f2),
      ]),
      age2: group([
        B(0, 1, '可以賣 [Y]', () => s.posAge('sell'), 0x9be29b),
        B(1, 1, '不能賣 [N]', () => s.posAge('refuse'), 0xf2b8b8),
      ]),
      pay: group([
        makeButton(s, wideX, y + 60, 188, 70, '信用卡 [V]', () => s.posCard(), 0xbfe3f2, 18),
        makeButton(s, wideX, ry[3], 188, 40, '返回 [Esc]', () => s.posPayBack(), 0xe8e4d8, 15),
      ]),
      dispute: group([
        makeButton(s, wideX, ry[0] + 10, 188, 54, '他給的是 500 [J]', () => s.posDispute(false), 0xbfe3f2, 15),
        makeButton(s, wideX, ry[2] - 10, 188, 54, '好啦補給你 [K]', () => s.posDispute(true), 0xf2b8b8, 15),
      ]),
    };
    // 按鈕跟著組別一起移到世界座標（container 內的座標已經是世界座標，所以組別放在 0,0）
    this.setMode('main');
  }

  // 新的一筆交易
  reset() { this.lines = []; this.carrier = false; this.msg = ''; this.typed = ''; this.setMode('main'); }

  setMode(m) {
    this.mode = m; this.typed = '';
    for (const [k, g] of Object.entries(this.groups)) g.setVisible(k === m);
    Sfx.tap();
    this.refresh();
  }

  add(line) { this.lines.push(line); Sfx.beep(); this.refresh(); }
  removeLast() { const l = this.lines.pop(); this.refresh(); return l; }
  total() { return this.lines.reduce((a, l) => a + l.p, 0); }
  say(msg) { this.msg = msg; this.refresh(); }

  // 依模式找按鈕（給鍵盤用）
  press(mode, index) { if (this.mode !== mode) return false; const b = this.groups[mode].btns[index]; return b ? b.press() : false; }

  refresh() {
    const shown = this.lines.slice(-7);
    const more = this.lines.length - shown.length;
    this.listText.setText((more > 0 ? `…（前面還有 ${more} 筆）\n` : '') + shown.map(l => `${l.n}${l.note || ''}`.padEnd(8, '　') + ` $${l.p}`).join('\n'));
    this.totalText.setText(this.lines.length ? `合計 $${this.total()}` : '');
    this.carrierText.setText(this.carrier ? '載具 ✓' : '');
    let msg = this.msg;
    if (this.mode === 'parcel') msg = `末三碼：${(this.typed + '___').slice(0, 3).split('').join(' ')}${this.msg && !this.msg.startsWith('末三碼') ? '\n' + this.msg : ''}`;
    if (this.mode === 'micro') msg = '要微波嗎？';
    if (this.mode === 'age') msg = '菸酒：未滿 18 歲不能賣\n要查證件嗎？';
    this.msgText.setText(msg);
  }
}
