/**
 * studio.html 的 JAN 匯入 UI 驗證（多站備援、站別訊息、來源標示）。
 *
 *   node tools/verify/studio-import.mjs
 *
 * 不碰真實網路：r.jina.ai、查詢中繼與 images.weserv.nl 的請求全部以 Playwright 攔截，
 * 依 fixtures/ 的樣本回應；圖片是頁面內現畫的小 JPEG。所以這支不需要 test/ 測試圖，
 * 也不受 amiami 或代理當下是否可用的影響。
 *
 * lib 的解析規則由 amiami.mjs 驗；這裡驗的是「lib 回來的東西，畫面有沒有照規格講清楚」：
 * 哪一站、哪一步、查無與失敗分開、備援站的規格有標示、沒有直接打 amiami 的請求。
 */

import { guardStudio } from './studio-boundary.mjs';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const FIX = path.join(HERE, 'fixtures');
const PORT = 3114;
const studioFile = process.argv.includes("--legacy") ? "studio-legacy.html" : "studio.html";

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
  '.png': 'image/png', '.jpg': 'image/jpeg',
};

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`);
  ok ? pass++ : fail++;
};

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  const file = path.join(ROOT, rel || 'index.html');
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT);

const fixture = n => fs.readFileSync(path.join(FIX, n), 'utf8');
const JAN = '4570000000001';
const RELAY = /const RELAY\s+= '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'lib/amiami.js'), 'utf8'))[1];
const S = {
  jp:  `https://www.amiami.jp/top/search/list?s_keywords=${JAN}`,
  eng: `${RELAY}search?lang=eng&jan=${JAN}`,
  cn:  `${RELAY}search?lang=cn&jan=${JAN}`,
};
const D = (gcode, site) => ({
  jp:  `https://www.amiami.jp/top/detail/detail?gcode=${gcode}`,
  eng: `${RELAY}item?lang=eng&gcode=${gcode}`,
  cn:  `${RELAY}item?lang=cn&gcode=${gcode}`,
})[site];

// x-no-cache 標頭會觸發 CORS 預檢；真的 jina 會放行，這裡照樣回
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET',
};

const browser = await chromium.launch();

// 一張真的解得開的小 JPEG：accept() 會量測它，假資料會變成「無法解碼」
const JPEG = await (async () => {
  const p = await browser.newPage();
  const b64 = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 120; c.height = 90;
    const g = c.getContext('2d');
    g.fillStyle = '#c86'; g.fillRect(0, 0, 120, 90);
    g.fillStyle = '#235'; g.fillRect(30, 20, 60, 50);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  await p.close();
  return Buffer.from(b64, 'base64');
})();

/**
 * 開一個 studio，裝上路由表（目標網址 → 依序回應的陣列）並執行一次匯入。
 * 回傳：狀態列歷來出現過的所有文字、最終狀態、對外請求清單（jp 為目標網址、com 為
 * 中繼網址）、直接打 amiami 的請求。oldKey 模擬 1.10.0 時使用者存過的 key。
 */
async function importWith(routes, { jan = JAN, until = 'done', onPicks = null, oldKey = '', onDone = null } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1400, height: 950 } });
  const guard = await guardStudio(ctx, `http://localhost:${PORT}/`);
  const page = await ctx.newPage();
  const jinaCalls = [];
  const relayed = [];
  const direct = [];
  const counts = {};

  page.on('request', r => {
    if (/^https?:\/\/(www\.|img\.|api\.)?amiami\.(jp|com)\//.test(r.url())) direct.push(r.url());
  });
  // jp：GET r.jina.ai/<網址>；com：GET 中繼，重抓時多一個 fresh=1
  const answer = route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const target = req.url().replace('https://r.jina.ai/', '').replace(/&fresh=1$/, '');
    jinaCalls.push(target);
    if (req.url().startsWith(RELAY)) relayed.push({ url: req.url(), method: req.method(), auth: req.headers().authorization || '' });
    const list = routes[target];
    if (!list) return route.fulfill({ status: 422, contentType: 'application/json', headers: CORS, body: fixture('jina-error.json') });
    const i = Math.min(counts[target] = (counts[target] || 0) + 1, list.length) - 1;
    return route.fulfill({
      status: list[i].status || 200,
      contentType: 'text/plain; charset=utf-8',
      headers: CORS,
      body: list[i].body,
    });
  };
  await page.route('https://r.jina.ai/**', answer);
  await page.route(RELAY + '**', answer);
  await page.route('https://images.weserv.nl/**', route => route.fulfill({
    status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPEG,
  }));

  // 「複製全部」寫進剪貼簿的文字：headless 沒有剪貼簿權限，攔下來比對
  await page.addInitScript(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } } });
  });
  if (oldKey) await page.addInitScript(k => localStorage.setItem('ms.jinaKey', k), oldKey);
  await page.goto(`http://localhost:${PORT}/${studioFile}`);
  const atLoad = { calls: jinaCalls.length, key: await page.evaluate(() => localStorage.getItem('ms.jinaKey')) };
  // 狀態列是一行會被覆寫的文字；中途的「改試…」只能靠觀察者收集
  await page.evaluate(() => {
    window.__msgs = [];
    const el = document.getElementById('imp-msg');
    new MutationObserver(() => window.__msgs.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await page.fill('#jan', jan);
  await page.click('#imp-go');
  // 匯入結束＝按鈕解除 disabled
  await page.waitForFunction(() => !document.getElementById('imp-go').disabled, null, { timeout: 60000 });
  // 多筆候選：交給呼叫端量版面、挑一筆，之後再等第二段匯入結束
  if (onPicks) {
    await onPicks(page);
    await page.waitForFunction(() => !document.getElementById('imp-go').disabled, null, { timeout: 60000 });
  }
  if (until === 'list') {
    await page.waitForFunction(() => document.querySelectorAll('#list li').length > 0, null, { timeout: 30000 });
  }

  if (await page.locator('#exp-copy').isVisible() && await page.locator('#exp-copy').isEnabled()) {
    await page.click('#exp-copy');
    await page.waitForFunction(() => window.__copied !== null, null, { timeout: 5000 });
  }
  const extra = onDone ? await onDone(page) : null;
  const state = await page.evaluate(() => ({
    panel: document.getElementById('import').innerText,
    copied: window.__copied,
    en: [...document.querySelectorAll('#exp-body .exp-b .exp-en')].map(e => e.textContent),
    orig: [...document.querySelectorAll('#exp-body .exp-orig')].map(d => ({ open: d.open, text: d.querySelector('.exp-b').textContent })),
    msgs: window.__msgs,
    msg: document.getElementById('imp-msg').textContent,
    cls: document.getElementById('imp-msg').className,
    rows: document.querySelectorAll('#list li').length,
    expHidden: document.getElementById('expanel').hidden,
    exp: document.getElementById('exp-body').innerText,
    src: [...document.querySelectorAll('#exp-body .exp-src')].map(e => e.textContent),
    nameHidden: document.getElementById('imp-name').hidden,
    name: document.querySelector('#imp-name .t') ? document.querySelector('#imp-name .t').textContent : '',
  }));
  guard.verify();
  await ctx.close();
  return { ...state, jinaCalls, relayed, direct, atLoad, extra };
}

const ok200 = f => [{ body: fixture(f) }];

console.log('\njp 正常');
{
  const r = await importWith({ [S.jp]: ok200('search-one.md'), [D('FIGURE-206235', 'jp')]: ok200('detail-full.md') },
                             { until: 'list' });
  check('匯入 4 張（主圖＋3 張圖庫）', r.rows === 4, `rows=${r.rows}`);
  check('狀態為完成且不帶來源註記', r.cls === 'done' && /已匯入 4 張/.test(r.msg) && !r.msg.includes('來源'), r.msg);
  check('進度顯示 amiami.jp', r.msgs.some(m => m.includes('（amiami.jp）')), r.msgs.join(' | '));
  check('內文面板顯示製品仕様', !r.expHidden && r.exp.includes('製品仕様') && r.exp.includes('【素材】PVC、ABS'), r.exp);
  check('jp 來源不加備援標示', r.src.length === 0, r.src.join());
  check('jp 來源不經對照表：沒有英文原文、沒有標色', r.orig.length === 0 && r.en.length === 0, JSON.stringify([r.orig, r.en]));
  check('jp 來源「複製全部」原樣', !!r.copied && r.copied.startsWith('製品仕様\n塗装済み完成品'), JSON.stringify(r.copied));
  check('不動用查詢中繼', r.relayed.length === 0, JSON.stringify(r.relayed));
  check('沒有直接打 amiami 的請求', r.direct.length === 0, r.direct.join(' '));
  check('商品名可填入', !r.nameHidden && r.name.includes('測試商品'), r.name);
}

console.log('\n只在 amiami.com 上架（jp 查無 → 英文站 API）');
{
  // 回報的案例：JAN 4571623518150 在 jp 搜尋查無、jp 商品頁是錯誤頁，英文站／中文站都有
  const r = await importWith({
    [S.jp]: ok200('search-none.md'),
    [S.eng]: ok200('api-search-one.md'),
    [D('FIGURE-206235', 'jp')]: ok200('jp-detail-error.md'),
    [D('FIGURE-206235', 'eng')]: ok200('api-item-full.md'),
  }, { until: 'list' });
  check('匯入成功：主圖＋3 張圖庫', r.rows === 4, `rows=${r.rows} ${r.msg}`);
  check('不再顯示為查無', !r.msg.includes('查無'), r.msg);
  check('搜尋時顯示「改試英文站」', r.msgs.some(m => m.includes('搜尋中：改試 amiami.com（英文站）')), r.msgs.join(' | '));
  check('商品頁仍先試 jp', r.jinaCalls.includes(D('FIGURE-206235', 'jp')), r.jinaCalls.join(' '));
  check('完成訊息註明來源站', r.cls === 'done' && r.msg.includes('來源：amiami.com（英文站）'), r.msg);
  check('內文面板標示來源、已轉為日文、保留英文的行數',
        r.src.length === 1 && r.src[0].includes('英文站') && r.src[0].includes('已依對照表轉為日文') && r.src[0].includes('1 行對不上'), r.src.join());
  check('內文已轉為日文：製品仕様、amiami.jp 寫法、不含製作人員',
        r.exp.includes('製品仕様') && r.exp.includes('【スケール】1/7') && r.exp.includes('【サイズ】全高：約280mm(台座含む)') &&
        r.exp.includes('≪あみあみ限定特典≫') && !r.exp.includes('Sculptor'), r.exp);
  check('對不上的行保留英文並以底色標出', JSON.stringify(r.en) === JSON.stringify(['"Smile" face part']), JSON.stringify(r.en));
  check('英文原文可展開對照、預設收合',
        r.orig.length === 1 && !r.orig[0].open && r.orig[0].text.startsWith('Specifications\nPre-painted Complete Figure\nScale: 1/7'),
        JSON.stringify(r.orig));
  check('「複製全部」是日文、不含來源標示與英文原文',
        !!r.copied && r.copied.startsWith('製品仕様\n塗装済み完成品\n【スケール】1/7') && r.copied.endsWith('≪あみあみ限定特典≫\n"Smile" face part') &&
        !r.copied.includes('Specifications') && !r.copied.includes('來源') && !r.copied.includes('英文原文'),
        JSON.stringify(r.copied));
  check('商品名用日文名', !r.nameHidden && r.name === 'テスト手辦 1/7スケールフィギュア', r.name);
  check('amiami.com 的請求都走中繼，只送 JAN 或商品編號，不帶 key',
        JSON.stringify(r.relayed.map(q => [q.url.replace(RELAY, ''), q.method, q.auth])) ===
        JSON.stringify([[`search?lang=eng&jan=${JAN}`, 'GET', ''], ['item?lang=eng&gcode=FIGURE-206235', 'GET', '']]), JSON.stringify(r.relayed));
  check('沒有直接打 amiami 的請求', r.direct.length === 0, r.direct.join(' '));
}

console.log('\njp 挑戰頁 → 英文站');
{
  const r = await importWith({
    [S.jp]: ok200('challenge.md'),
    [S.eng]: ok200('api-search-one.md'),
    [D('FIGURE-206235', 'jp')]: ok200('challenge.md'),
    [D('FIGURE-206235', 'eng')]: ok200('api-item-full.md'),
  }, { until: 'list' });
  check('匯入成功', r.rows === 4, `rows=${r.rows}`);
  check('等待期間顯示站別與重試', r.msgs.some(m => m.includes('amiami.jp 驗證中')), r.msgs.join(' | '));
  check('換站時顯示「改試英文站」', r.msgs.some(m => m.includes('改試 amiami.com（英文站）')), r.msgs.join(' | '));
  check('商品頁仍先試 jp', r.jinaCalls.includes(D('FIGURE-206235', 'jp')), r.jinaCalls.join(' '));
  check('完成訊息註明來源站', r.msg.includes('來源：amiami.com（英文站）'), r.msg);
  check('沒有直接打 amiami 的請求', r.direct.length === 0, r.direct.join(' '));
}

console.log('\n三站皆失敗');
{
  const r = await importWith({
    [S.jp]: ok200('challenge.md'),
    [S.eng]: ok200('api-error-access.md'),
    [S.cn]: ok200('search-one.md'),       // 不是 JSON
  });
  check('標示為錯誤', r.cls === 'err', r.cls);
  check('三個站名都出現', ['amiami.jp', '英文站', '中文站'].every(s => r.msg.includes(s)), r.msg);
  check('各站原因不同且都列出', r.msg.includes('Cloudflare') && r.msg.includes('金鑰') && r.msg.includes('格式認不出來'), r.msg);
  check('MUST NOT 顯示為查無', !r.msg.includes('查無'), r.msg);
  check('清單維持原狀', r.rows === 0, `rows=${r.rows}`);
}

console.log('\njp 查無、com 取不到');
{
  const r = await importWith({
    [S.jp]: ok200('search-none.md'),
    [S.eng]: ok200('api-error-access.md'),
    [S.cn]: ok200('api-error-access.md'),
  });
  check('顯示查無', r.msg.startsWith(`查無 ${JAN} 的商品`), r.msg);
  check('同時說明哪些站未能確認', r.msg.includes('英文站') && r.msg.includes('中文站') && r.msg.includes('未能確認'), r.msg);
}

console.log('\n三站都明確查無');
{
  const r = await importWith({
    [S.jp]: ok200('search-none.md'),
    [S.eng]: ok200('api-search-none.md'),
    [S.cn]: ok200('api-search-none.md'),
  });
  check('只說查無，不附「未能確認」', r.msg === `查無 ${JAN} 的商品` && r.cls === 'err', r.msg);
}

console.log('\n代理服務限流');
{
  const r = await importWith({ [S.jp]: [{ status: 429, body: '{"code":429}' }] });
  check('只發出 1 次請求，不換站', r.jinaCalls.length === 1, r.jinaCalls.join(' '));
  check('訊息指明是代理服務限流', r.msg.includes('r.jina.ai') && r.msg.includes('限流'), r.msg);
}

console.log('\n多筆候選的版面與挑選');
{
  // 這一段守的是一個真的發生過的 bug：候選按鈕叫 .pick，與清單列的核取方塊同名，
  // 被全域的 20×20 壓扁——名稱整個消失、縮圖疊成一直排、「取消」折成兩行
  let layout = null;
  const r = await importWith({
    [S.jp]: ok200('search-two-bonus.md'),
    [D('FIGURE-400002', 'jp')]: ok200('detail-full.md'),
  }, {
    until: 'list',
    onPicks: async page => {
      await page.waitForSelector('#imp-picks .cand');
      layout = await page.evaluate(() => {
        const box = document.getElementById('imp-picks').getBoundingClientRect();
        const cands = [...document.querySelectorAll('#imp-picks .cand')];
        const cancel = document.querySelector('#imp-picks .cand-cancel');
        return {
          msg: document.getElementById('imp-msg').textContent,
          boxW: box.width,
          cands: cands.map(c => {
            const r = c.getBoundingClientRect();
            const cn = c.querySelector('.cn');
            const img = c.querySelector('img').getBoundingClientRect();
            return {
              w: r.width, h: r.height,
              name: cn.textContent, nameW: cn.getBoundingClientRect().width,
              clipped: cn.scrollWidth > cn.clientWidth + 1,
              mark: c.querySelector('mark') ? c.querySelector('mark').textContent : '',
              meta: c.querySelector('.cm').textContent,
              go: !!c.querySelector('.go'),
              imgLeftOfName: img.right <= cn.getBoundingClientRect().left,
              label: c.getAttribute('aria-label'),
            };
          }),
          cancelH: cancel.getBoundingClientRect().height,
          cancelText: cancel.textContent,
        };
      });
      fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
      await page.locator('#import').screenshot({ path: path.join(HERE, 'out', 'import-picks.png') });
      await page.locator('#imp-picks .cand').nth(1).click();
    },
  });
  const [a, b] = layout.cands;
  check('列出 2 張候選卡', layout.cands.length === 2, String(layout.cands.length));
  check('候選卡撐滿整欄（不再被壓成 20px）',
        layout.cands.every(c => c.w >= layout.boxW - 1), layout.cands.map(c => Math.round(c.w)).join(',') + ' / ' + Math.round(layout.boxW));
  check('名稱有實際寬度且完整顯示、不被截斷',
        layout.cands.every(c => c.nameW > 150 && !c.clipped), layout.cands.map(c => Math.round(c.nameW)).join(','));
  check('縮圖在名稱左側（不是疊成一直排）', layout.cands.every(c => c.imgLeftOfName));
  check('只標出差異：限定特典那段', a.mark === '【あみあみ限定特典】' && b.mark === '', `${a.mark} | ${b.mark}`);
  check('名稱文字完整', a.name === '【あみあみ限定特典】測試手辦 1/7 完成品フィギュア', a.name);
  check('代碼與價格可見', a.meta.includes('FIGURE-400001') && a.meta.includes('¥42,470') && b.meta.includes('¥39,600'), `${a.meta} | ${b.meta}`);
  check('每張卡都說明可以匯入', layout.cands.every(c => c.go));
  check('無障礙名稱含代碼與價格', a.label.includes('FIGURE-400001') && a.label.includes('¥42,470'), a.label);
  check('取消為單行文字按鈕', layout.cancelH < 30, `h=${layout.cancelH} ${layout.cancelText}`);
  check('提示文字說明要點選', layout.msg.includes('點選'), layout.msg);
  check('點第二張匯入的是第二筆', r.jinaCalls.includes(D('FIGURE-400002', 'jp')) && !r.jinaCalls.includes(D('FIGURE-400001', 'jp')),
        r.jinaCalls.join(' '));
  check('匯入完成', r.rows === 4 && r.cls === 'done', `${r.rows} ${r.msg}`);
  console.log('  （截圖：tools/verify/out/import-picks.png）');
}

console.log('\n多筆候選：手機寬度');
{
  // 標記的那段【…】受禁則保護、不肯斷行，窄欄曾溢出 9px
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 400, height: 900 } });
  const guard = await guardStudio(ctx, `http://localhost:${PORT}/`);
  const page = await ctx.newPage();
  await page.route('https://r.jina.ai/**', r => r.fulfill({
    status: 200, headers: { 'access-control-allow-origin': '*' }, body: fixture('search-two-bonus.md'),
  }));
  await page.route('https://images.weserv.nl/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG }));
  await page.goto(`http://localhost:${PORT}/${studioFile}`);
  await page.fill('#jan', JAN);
  await page.click('#imp-go');
  await page.waitForSelector('#imp-picks .cand');
  const m = await page.evaluate(() => [...document.querySelectorAll('#imp-picks .cand')].map(c => {
    const cn = c.querySelector('.cn');
    return { over: cn.scrollWidth - cn.clientWidth, cardOver: c.scrollWidth - c.clientWidth };
  }));
  check('400px 寬：名稱與卡片都沒有溢出', m.every(x => x.over <= 1 && x.cardOver <= 1), JSON.stringify(m));
  guard.verify();
  await ctx.close();
}

console.log('\n商品名只有站名');
{
  const noTitle = 'Title: -amiami.jp-あみあみオンライン本店-\n\nURL Source: https://www.amiami.jp/top/detail/detail?gcode=FIGURE-206235\n\n' +
                  'Markdown Content:\n![x](https://img.amiami.jp/images/product/main/263/FIGURE-206235.jpg)\n';
  const r = await importWith({ [S.jp]: ok200('search-one.md'), [D('FIGURE-206235', 'jp')]: [{ body: noTitle }] },
                             { until: 'list' });
  check('圖片照常匯入', r.rows === 1, `rows=${r.rows}`);
  check('不提供以站名填入命名', r.nameHidden === true, r.name);
}

const jpDown = { [S.jp]: ok200('challenge.md'), [D('FIGURE-206235', 'jp')]: ok200('challenge.md') };
const comUp  = { [S.eng]: ok200('api-search-one.md'), [D('FIGURE-206235', 'eng')]: ok200('api-item-full.md') };

console.log('\n使用者完全不接觸 key');
{
  const r = await importWith({ ...jpDown, ...comUp }, { until: 'list', oldKey: 'jina_testkey0001' });
  check('什麼都不用填，改查 amiami.com 就成功', r.rows === 4 && r.cls === 'done', `${r.rows} ${r.msg}`);
  check('匯入區塊沒有任何與 key 有關的字', !/key|jina|金鑰|額度/i.test(r.panel), r.panel);
  check('開啟頁面時不對外連線', r.atLoad.calls === 0, String(r.atLoad.calls));
  check('以前存在瀏覽器裡的 key 會清掉', r.atLoad.key === null, String(r.atLoad.key));
}

console.log('\n查詢中繼不能用');
for (const [kind, status, words] of [
  ['noBalance', 503, '額度用完），請通知網站管理者'],
  ['busy', 429, '請等一分鐘再試'],
  ['daily', 429, '請在明天早上 8 點後再試'],
]) {
  const r = await importWith({ ...jpDown, [S.eng]: [{ status, body: JSON.stringify({ kind }) }] });
  check(`${kind}：說明原因與下一步`, r.cls === 'err' && r.msg.startsWith('搜尋失敗：amiami.jp：') && r.msg.includes(words), r.msg);
  check(`${kind}：不顯示為查無、清單不變`, !r.msg.includes('查無') && r.rows === 0, r.msg);
}

await browser.close();
server.close();

console.log(`\n${fail ? '✗' : '✓'} ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
