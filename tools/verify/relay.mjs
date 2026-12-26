/**
 * relay/index.mjs（amiami.com 查詢中繼）的驗證。
 *
 *   node tools/verify/relay.mjs
 *
 * 離線、不需要瀏覽器與 Cloudflare：直接呼叫 Worker 的 fetch，把 jina 換成假的。
 * 重點是兩件事：key 不會從任何回應漏出去，以及公開網址不能被拿去做別的事。
 */
import worker, { DailyBudget } from '../../relay/index.mjs';

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || !extra ? '' : '  ' + extra}`);
  ok ? pass++ : fail++;
};

const KEY = 'jina_test-value-not-real';
const SITE = 'https://example.github.io';
let sent = [];
let jina = () => new Response('ok');
globalThis.fetch = async (url, init = {}) => { sent.push({ url: String(url), ...init }); return jina(); };

/** 假的 Durable Object：真的跑 DailyBudget，只有 storage 是 Map */
function makeEnv(over = {}) {
  const map = new Map();
  const budget = new DailyBudget({ storage: { get: async k => map.get(k), put: async (k, v) => void map.set(k, v) } });
  return {
    JINA_KEY: KEY, ALLOWED_ORIGIN: SITE, DAILY_LIMIT: '600',
    PER_IP: { limit: async () => ({ success: true }) },
    BUDGET: { idFromName: n => n, get: () => ({ fetch: (u, i) => budget.fetch(new Request(u, i)) }) },
    ...over,
  };
}
async function call(path, { env = makeEnv(), origin = SITE, method = 'GET' } = {}) {
  sent = [];
  const res = await worker.fetch(new Request('https://relay.test' + path, { method, headers: origin ? { Origin: origin } : {} }), env);
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch (e) { /* 內容不是 JSON */ }
  return { status: res.status, text, json, cors: res.headers.get('access-control-allow-origin'), all: text + JSON.stringify([...res.headers]) };
}
const SEARCH = '/search?jan=4545784070642&lang=eng';

console.log('\n正常查詢');
{
  jina = () => new Response('Title: \n\nMarkdown Content:\n{"RSuccess":true}');
  let r = await call(SEARCH);
  const body = JSON.parse(sent[0].body);
  check('搜尋：原樣轉交 jina 的內容', r.status === 200 && r.text.endsWith('{"RSuccess":true}'));
  check('搜尋：網址由中繼組出', body.url === 'https://api.amiami.com/api/v1.0/items?pagemax=20&lang=eng&s_keywords=4545784070642', body.url);
  check('key 只放在 Authorization', sent[0].headers.Authorization === 'Bearer ' + KEY && !(sent[0].url + sent[0].body).includes(KEY));
  check('只送給 r.jina.ai，且只送一次', sent.length === 1 && sent[0].url === 'https://r.jina.ai/');
  check('沒要求重抓時不帶 x-no-cache', !('x-no-cache' in sent[0].headers));
  check('允許自家網頁讀取', r.cors === SITE);
  r = await call('/item?gcode=FIGURE-213373&lang=cn');
  check('商品：網址由中繼組出', JSON.parse(sent[0].body).url === 'https://api.amiami.com/api/v1.0/item?gcode=FIGURE-213373&lang=cn');
  await call(SEARCH + '&fresh=1');
  check('fresh=1 會繞過 jina 的快取', sent[0].headers['x-no-cache'] === 'true');
  await call(SEARCH, { env: makeEnv({ JINA_KEY: '  ' + KEY + '\n' }) });
  check('key 前後的空白與換行會去掉', sent[0].headers.Authorization === 'Bearer ' + KEY);
  check('本機開發的網頁可以用', (await call(SEARCH, { origin: 'http://localhost:3000' })).status === 200);
}

console.log('\n不能拿來做別的事（一律不送出請求）');
for (const [name, path, opt, want] of [
  ['指定任意網址', '/?url=https://example.com', {}, 400],
  ['JAN 不是數字', '/search?jan=abc&lang=eng', {}, 400],
  ['JAN 夾帶其他參數', '/search?jan=4545784070642%26x%3D1&lang=eng', {}, 400],
  ['gcode 夾帶路徑', '/item?gcode=..%2F..%2Fx&lang=eng', {}, 400],
  ['沒有 gcode', '/item?lang=eng', {}, 400],
  ['不認得的語言', '/search?jan=4545784070642&lang=jp', {}, 400],
  ['別的網站', SEARCH, { origin: 'https://evil.example' }, 403],
  ['網域開頭相似的網站', SEARCH, { origin: SITE + '.evil.example' }, 403],
  ['假冒 localhost 的網站', SEARCH, { origin: 'http://localhost.evil.example' }, 403],
  ['沒有 Origin', SEARCH, { origin: '' }, 403],
  ['POST', SEARCH, { method: 'POST' }, 405],
]) {
  const r = await call(path, opt);
  check(`${name} → ${want}`, r.status === want && sent.length === 0, `got ${r.status}, sent ${sent.length}`);
}
check('別的網站拿不到 CORS 標頭', (await call(SEARCH, { origin: 'https://evil.example' })).cors === null);

console.log('\n次數限制');
{
  jina = () => new Response('ok');
  let r = await call(SEARCH, { env: makeEnv({ PER_IP: { limit: async () => ({ success: false }) } }) });
  check('單一來源太頻繁 → busy，不送出', r.status === 429 && r.json.kind === 'busy' && sent.length === 0);
  let seen; await call(SEARCH, { env: makeEnv({ PER_IP: { limit: async o => (seen = o, { success: true }) } }) });
  check('依來源 IP 計數', typeof seen.key === 'string' && seen.key.length > 0);
  const env = makeEnv({ DAILY_LIMIT: '2' });
  const codes = [];
  for (let i = 0; i < 3; i++) codes.push((await call(SEARCH, { env })).status);
  check('到每日上限後停止', codes.join() === '200,200,429', codes.join());
  r = await call(SEARCH, { env });
  check('每日上限 → daily，不送出', r.json.kind === 'daily' && sent.length === 0);
  await call('/search?jan=abc&lang=eng', { env: Object.assign(env, { DAILY_LIMIT: '3' }) });
  check('不合規則的請求不佔每日次數', (await call(SEARCH, { env })).status === 200);
  const RealDate = Date;
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + 864e5])); } };
  r = await call(SEARCH, { env });
  globalThis.Date = RealDate;
  check('隔天重新計算', r.status === 200);
}

console.log('\njina 出錯');
const err = (status, code) => () => new Response(JSON.stringify({ status: code, message: 'leak ' + KEY }), { status });
for (const [name, make, status, kind] of [
  ['沒帶 key', err(401, 40103), 503, 'needKey'],
  ['key 無效', err(401, 40102), 503, 'badKey'],
  ['額度用完', err(402, 40203), 503, 'noBalance'],
  ['方案不含', err(402, 40202), 503, 'keyTier'],
  ['jina 限流', err(429, 42900), 502, 'proxyLimit'],
  ['jina 故障', err(503, 0), 502, 'proxy'],
  ['jina 抓不到頁面', err(422, 0), 424, 'http'],
  ['連不上 jina', () => { throw new Error('leak ' + KEY); }, 502, 'proxy'],
]) {
  jina = make;
  const r = await call(SEARCH);
  check(`${name} → ${kind}，且網頁讀得到`, r.status === status && r.json.kind === kind && r.cors === SITE, r.status + r.text);
  check(`${name}：回應裡沒有 key`, !r.all.includes(KEY));
}
jina = err(401, 40103);
await call(SEARCH, { env: makeEnv({ JINA_KEY: undefined }) });
check('還沒放 key 時不送空的 Authorization', !('Authorization' in sent[0].headers));

console.log('\n額度狀態');
const balance = n => () => new Response(JSON.stringify({ data: { balanceLeft: n } }));
for (const [name, make, level] of [
  ['充足', balance(9_000_000), 'ok'], ['快用完', balance(999_999), 'low'], ['用完', balance(0), 'noBalance'],
  ['key 無效', err(401, 40102), 'badKey'], ['讀不到餘額', () => new Response('{}'), 'unknown'],
  ['jina 故障', err(503, 0), 'unknown'], ['連不上', () => { throw new Error('x'); }, 'unknown'],
]) {
  jina = make;
  const r = await call('/status', { origin: '' });
  check(`${name} → ${level}`, r.status === 200 && r.json.level === level, r.text);
  check(`${name}：不含 key 也不含數字`, !r.all.includes(KEY) && !/\d{4,}/.test(r.text));
}
check('還沒放 key → needKey，不問 jina', (await call('/status', { origin: '', env: makeEnv({ JINA_KEY: '' }) })).json.level === 'needKey' && sent.length === 0);

console.log(`\n${pass} 通過，${fail} 失敗`);
process.exit(fail ? 1 : 0);
