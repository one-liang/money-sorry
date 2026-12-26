/**
 * amiami.com 查詢中繼（Cloudflare Worker）。
 *
 * 為什麼需要它：查 amiami.com 要靠 jina 的 customHeader，而 customHeader 需要 API key。
 * key 放進網頁就等於公開，所以放在這裡——網頁只說「要查哪個 JAN」，key 不離開 Cloudflare。
 * 不能省掉 jina 直接問 api.amiami.com：2026-12-26 實測，從 Worker 送出的請求
 * 3/3 都收到 Cloudflare 的真人驗證頁。
 *
 * 網址是公開的，誰都能呼叫，所以守住的是「呼叫了也做不了別的事」：
 *   只收 JAN 或 gcode      要抓的網址在這裡組，呼叫端指定不了，不會變成任意代理
 *   只收自家網頁的 Origin  擋其他網站直接套用（瀏覽器以外可以偽造，所以還要下兩道）
 *   每個 IP 每分鐘上限     擋單一來源狂按
 *   全站每日上限           擋不住的時候，額度也不會一天內被用光
 *
 * 成功時原樣轉交 jina 的內容，判讀（驗證頁、查無、解析）都留在 lib/amiami.js。
 * 失敗時只回 { kind }，不轉交 jina 的錯誤內文——內文不保證不含帳號資訊。
 */
const JINA = 'https://r.jina.ai/';
const API  = 'https://api.amiami.com/api/v1.0/';
/** amiami.com 自己的前端寫死、公開送出的值，不是我們的帳號 */
const API_KEY = 'amiami_dev';

const JAN   = /^\d{8,14}$/;
const GCODE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,60}$/;
const LANGS = ['eng', 'cn'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/** 低於這個數就算「快用完」：一次匯入約 4,000 tokens，還夠約 250 件 */
const LOW_TOKENS = 1_000_000;

const reply = (status, body, cors) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' },
});

/** 要抓的 amiami.com 網址；參數不合規則時回 null */
function target(url) {
  const lang = url.searchParams.get('lang');
  if (!LANGS.includes(lang)) return null;
  if (url.pathname === '/search') {
    const jan = url.searchParams.get('jan') || '';
    return JAN.test(jan) ? `${API}items?pagemax=20&lang=${lang}&s_keywords=${jan}` : null;
  }
  if (url.pathname === '/item') {
    const gcode = url.searchParams.get('gcode') || '';
    return GCODE.test(gcode) ? `${API}item?gcode=${encodeURIComponent(gcode)}&lang=${lang}` : null;
  }
  return null;
}

/** 貼 key 時常夾帶空白或換行 */
const auth = env => {
  const key = (env.JINA_KEY || '').trim();
  return key ? { Authorization: 'Bearer ' + key } : {};
};

/**
 * jina 的 401／402 是 key 的哪一種問題（代碼取自 r.jina.ai/openapi.json）：
 *   401  40103 沒帶 key；40102 key 無效
 *   402  40203 額度用完；40202 方案不含這個功能
 */
async function keyKind(res) {
  let code = 0;
  try { code = JSON.parse(await res.text()).status; } catch (e) { /* 不是 JSON：只看狀態碼 */ }
  if (res.status === 401) return code === 40103 ? 'needKey' : 'badKey';
  return code === 40202 ? 'keyTier' : 'noBalance';
}

/** 額度狀態。問的是 jina 的首頁端點，不耗額度；只回等級，不回數字 */
async function status(env, cors) {
  if (!auth(env).Authorization) return reply(200, { level: 'needKey' }, cors);
  let res;
  try { res = await fetch(JINA, { headers: { Accept: 'application/json', ...auth(env) } }); }
  catch (e) { return reply(200, { level: 'unknown' }, cors); }
  if (res.status === 401 || res.status === 402) return reply(200, { level: await keyKind(res) }, cors);
  let left;
  try { left = (await res.json()).data.balanceLeft; } catch (e) { /* 讀不到就是不知道，不可當成 0 */ }
  if (!res.ok || typeof left !== 'number') return reply(200, { level: 'unknown' }, cors);
  return reply(200, { level: left <= 0 ? 'noBalance' : left < LOW_TOKENS ? 'low' : 'ok' }, cors);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const known = origin === env.ALLOWED_ORIGIN || LOCAL.test(origin);
    const cors = known ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};

    if (request.method !== 'GET') return reply(405, { kind: 'badRequest' }, cors);
    const isStatus = url.pathname === '/status';
    // /status 給每日檢查用，那不是瀏覽器、沒有 Origin；它不碰額度，也只回一個等級
    if (!known && !isStatus) return reply(403, { kind: 'origin' }, cors);
    const page = isStatus ? null : target(url);
    if (!page && !isStatus) return reply(400, { kind: 'badRequest' }, cors);

    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    if (!(await env.PER_IP.limit({ key: ip })).success) return reply(429, { kind: 'busy' }, cors);
    if (isStatus) return status(env, cors);

    const day = new Date().toISOString().slice(0, 10);
    const budget = env.BUDGET.get(env.BUDGET.idFromName('all'));
    const { ok } = await (await budget.fetch('https://budget/', {
      method: 'POST', body: JSON.stringify({ day, limit: Number(env.DAILY_LIMIT) }),
    })).json();
    if (!ok) return reply(429, { kind: 'daily' }, cors);

    let res;
    try {
      res = await fetch(JINA, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', ...auth(env),
          // jina 連驗證頁也快取，所以重抓時要能繞過
          ...(url.searchParams.get('fresh') === '1' ? { 'x-no-cache': 'true' } : {}),
        },
        body: JSON.stringify({ url: page, customHeader: { 'X-User-Key': API_KEY } }),
      });
    } catch (e) { return reply(502, { kind: 'proxy' }, cors); }

    if (res.status === 401 || res.status === 402) return reply(503, { kind: await keyKind(res) }, cors);
    if (res.status === 429) return reply(502, { kind: 'proxyLimit' }, cors);
    if (res.status >= 500)  return reply(502, { kind: 'proxy' }, cors);
    if (!res.ok)            return reply(424, { kind: 'http', status: res.status }, cors);
    return new Response(res.body, {
      headers: { ...cors, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  },
};

/**
 * 全站每日用量。用 Durable Object 是因為要一個全球唯一的計數——
 * Rate Limiting 綁定各機房各算各的，而且最長只能算 60 秒。
 * 以 UTC 換日（台灣早上 8 點），與免費方案的重置時間一致。
 */
export class DailyBudget {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    const { day, limit } = await request.json();
    const saved = (await this.storage.get('used')) || {};
    const count = saved.day === day ? saved.count : 0;
    if (count >= limit) return Response.json({ ok: false });
    await this.storage.put('used', { day, count: count + 1 });
    return Response.json({ ok: true });
  }
}
