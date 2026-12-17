// 存檔：把生涯資料存在瀏覽器裡（localStorage），關掉網頁再開也還在。
// 只在下班和買東西時存。讀不到或檔案壞掉，就當作沒有存檔，絕不讓遊戲當掉。
const SAVE_KEY = 'conveni-clerk-save';

const Save = {
  load() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || typeof data.day !== 'number') return null;
      // 舊版存檔少了新欄位：用預設值補上
      const c = { ...Career.fresh(), ...data };
      if (!Array.isArray(c.owned)) c.owned = [];
      if (!(c.day >= 1) || !(c.money >= 0)) return null;
      return c;
    } catch (e) { return null; }
  },

  // 成功回傳 true；瀏覽器不讓存（例如某些預覽視窗）回傳 false
  write(c) {
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(c)); return true; } catch (e) { return false; }
  },

  clear() { try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* 存不了也刪不了，沒關係 */ } },
};
