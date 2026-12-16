// 共用的小零件：按鈕、鍵盤。

// 按鈕：label 裡的 [X] 是鍵盤快捷鍵提示。btn.press() 讓鍵盤也能「按」同一顆按鈕。
function makeButton(scene, x, y, w, h, label, onClick, color = 0xf2c14e, size = 16) {
  const bg = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(2, 0x2b2b2b);
  const tx = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: `${size}px`, color: '#1d1d1d', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, tx]).setSize(w, h);
  btn.setInteractive({ useHandCursor: true });
  btn.enabled = true; btn.bg = bg; btn.tx = tx;
  btn.press = () => {
    if (!btn.enabled || !btn.visible || (btn.parentContainer && !btn.parentContainer.visible)) return false;
    scene.tweens.add({ targets: btn, scale: 0.94, duration: 60, yoyo: true });
    onClick(); return true;
  };
  btn.on('pointerdown', btn.press);
  btn.setEnabled = on => { btn.enabled = on; btn.setAlpha(on ? 1 : 0.35); return btn; };
  return btn;
}

// 鍵盤（備用操作）：直接聽瀏覽器的按鍵事件。
// 中文輸入法開著時，按下的鍵會被輸入法攔截，所以改在「放開按鍵」時觸發，並提醒玩家切成英文。
const KEY_FROM_CHAR = c => /^[a-z]$/i.test(c) ? 'Key' + c.toUpperCase() : /^[0-9]$/.test(c) ? 'Digit' + c : c === ' ' ? 'Space' : '';
function bindKeys(scene, onCode) {
  const imeDown = new Set();
  const isIme = e => e.isComposing || e.key === 'Process' || e.keyCode === 229;
  const down = e => {
    if (isIme(e)) { imeDown.add(e.code || '?'); scene.events.emit('ime'); return; }
    if (onCode(e.code || KEY_FROM_CHAR(e.key))) e.preventDefault();
  };
  const up = e => {
    const code = e.code || KEY_FROM_CHAR(e.key);
    if (imeDown.has(code) || imeDown.has('?')) { imeDown.delete(code); imeDown.delete('?'); if (onCode(code)) e.preventDefault(); }
  };
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  scene.events.once('shutdown', () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); });
}
function imeHint(scene) {
  let shown = false;
  scene.events.on('ime', () => {
    if (shown) return; shown = true;
    const t = scene.add.text(W / 2, 90, '偵測到中文輸入法：按一下 Shift 切成英文，按鍵會更靈敏', { fontFamily: FONT, fontSize: '16px', color: '#1d1d1d', backgroundColor: '#f2c14e', padding: { x: 12, y: 6 } }).setOrigin(0.5).setDepth(100).setScrollFactor(0);
    scene.time.delayedCall(6000, () => t.destroy());
  });
}
