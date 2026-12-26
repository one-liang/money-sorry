/**
 * studio.html 的 JAN 匯入 UI 驗證（多站備援、站別訊息、來源標示）。
 *
 *   node tools/verify/studio-import.mjs
 *
 * 不碰真實網路：r.jina.ai 與 images.weserv.nl 的請求全部以 Playwright 攔截，
 * 依 fixtures/ 的樣本回應；圖片是頁面內現畫的小 JPEG。所以這支不需要 test/ 測試圖，
 * 也不受 amiami 或代理當下是否可用的影響。
 *
 * lib 的解析規則由 amiami.mjs 驗；這裡驗的是「lib 回來的東西，畫面有沒有照規格講清楚」：
 * 哪一站、哪一步、查無與失敗分開、備援站的規格有標示、沒有直接打 amiami 的請求。
 */

import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const FIX = path.join(HERE, 'fixtures');
const PORT = 3114;

const MIME = {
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
const API = 'https://api.amiami.com/api/v1.0/';
const S = {
  jp:  `https://www.amiami.jp/top/search/list?s_keywords=${JAN}`,
  eng: `${API}items?pagemax=20&lang=eng&s_keywords=${JAN}`,
  cn:  `${API}items?pagemax=20&lang=cn&s_keywords=${JAN}`,
};
const D = (gcode, site) => ({
  jp:  `https://www.amiami.jp/top/detail/detail?gcode=${gcode}`,
  eng: `${API}item?gcode=${gcode}&lang=eng`,
  cn:  `${API}item?gcode=${gcode}&lang=cn`,
})[site];

// 送 JSON body 或 x-no-cache 標頭都會觸發 CORS 預檢；真的 jina 會放行，這裡照樣回
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST',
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
 * 回傳：狀態列歷來出現過的所有文字、最終狀態、jina 請求清單、直接打 amiami 的請求。
 *
 * key 為使用者已存的 jina key（空字串＝沒填過）。與真的 jina 一樣，POST 沒帶 key 回 401。
 * balance 是餘額端點依序回應的 tokens；數字以外的值代表 key 無效。
 */
const KEY = 'jina_testkey0001';
async function importWith(routes, { jan = JAN, until = 'done', onPicks = null, key = KEY, balance = [9996551], onDone = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  const page = await ctx.newPage();
  const jinaCalls = [];
  const posts = [];
  const direct = [];
  const counts = {};
  const auths = [];        // [目標, Authorization]
  let balanceCalls = 0;

  page.on('request', r => {
    if (/^https?:\/\/(www\.|img\.|api\.)?amiami\.(jp|com)\//.test(r.url())) direct.push(r.url());
  });
  // jp：GET r.jina.ai/<網址>；com：POST r.jina.ai，目標網址在 body 的 url
  await page.route('https://r.jina.ai/**', route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const post = req.method() === 'POST';
    const auth = req.headers().authorization || '';
    if (!post && req.url() === 'https://r.jina.ai/') {
      const left = balance[Math.min(balanceCalls++, balance.length - 1)];
      return typeof left === 'number'
        ? route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ code: 200, status: 20000, data: { balanceLeft: left } }) })
        : route.fulfill({ status: 401, contentType: 'application/json', headers: CORS, body: fixture('jina-bad-key.json') });
    }
    const target = post ? req.postDataJSON().url : req.url().replace('https://r.jina.ai/', '');
    jinaCalls.push(target);
    auths.push([target, auth]);
    if (post) posts.push({ target, key: ((req.postDataJSON().customHeader) || {})['X-User-Key'] || '' });
    if (post && !auth) return route.fulfill({ status: 401, contentType: 'application/json', headers: CORS, body: fixture('jina-need-key.json') });
    const list = routes[target];
    if (!list) return route.fulfill({ status: 422, contentType: 'application/json', headers: CORS, body: fixture('jina-error.json') });
    const i = Math.min(counts[target] = (counts[target] || 0) + 1, list.length) - 1;
    return route.fulfill({
      status: list[i].status || 200,
      contentType: 'text/plain; charset=utf-8',
      headers: CORS,
      body: list[i].body,
    });
  });
  await page.route('https://images.weserv.nl/**', route => route.fulfill({
    status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPEG,
  }));

  // 「複製全部」寫進剪貼簿的文字：headless 沒有剪貼簿權限，攔下來比對
  await page.addInitScript(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } } });
  });
  // 只在還沒有值時寫入：重新整理後要看到的是頁面自己存的，不是測試塞的
  if (key) await page.addInitScript(k => { if (localStorage.getItem('ms.jinaKey') === null) localStorage.setItem('ms.jinaKey', k); }, key);
  await page.goto(`http://localhost:${PORT}/studio.html`);
  const atLoad = { balanceCalls, state: await page.textContent('#jkey-state') };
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
    keyOpen: document.getElementById('jkey').open,
    keyState: document.getElementById('jkey-state').textContent,
    keyCls: document.getElementById('jkey-state').className,
    keyMsg: document.getElementById('jkey-msg').textContent,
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
  await ctx.close();
  return { ...state, jinaCalls, posts, direct, auths, atLoad, extra, balanceCalls };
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
  check('沒有任何 amiami.com 請求', !r.jinaCalls.some(u => u.includes('amiami.com')), r.jinaCalls.join(' '));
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
  check('amiami.com 的請求都是 POST 且帶金鑰',
        r.posts.length === 2 && r.posts.every(p => p.target.startsWith(API) && p.key === 'amiami_dev'), JSON.stringify(r.posts));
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
  const ctx = await browser.newContext({ viewport: { width: 400, height: 900 } });
  const page = await ctx.newPage();
  await page.route('https://r.jina.ai/**', r => r.fulfill({
    status: 200, headers: { 'access-control-allow-origin': '*' }, body: fixture('search-two-bonus.md'),
  }));
  await page.route('https://images.weserv.nl/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG }));
  await page.goto(`http://localhost:${PORT}/studio.html`);
  await page.fill('#jan', JAN);
  await page.click('#imp-go');
  await page.waitForSelector('#imp-picks .cand');
  const m = await page.evaluate(() => [...document.querySelectorAll('#imp-picks .cand')].map(c => {
    const cn = c.querySelector('.cn');
    return { over: cn.scrollWidth - cn.clientWidth, cardOver: c.scrollWidth - c.clientWidth };
  }));
  check('400px 寬：名稱與卡片都沒有溢出', m.every(x => x.over <= 1 && x.cardOver <= 1), JSON.stringify(m));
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
const stateIs = (page, re) => page.waitForFunction(src => new RegExp(src).test(document.getElementById('jkey-state').textContent), re.source, { timeout: 5000 });

console.log('\njina key：沒填過 → 填入 → 匯入成功');
{
  const r = await importWith({ ...jpDown, ...comUp }, {
    key: '', balance: [9996551, 9993839],
    onDone: async page => {
      const before = await page.evaluate(() => ({
        msg: document.getElementById('imp-msg').textContent, open: document.getElementById('jkey').open,
        state: document.getElementById('jkey-state').textContent, rows: document.querySelectorAll('#list li').length,
        del: document.getElementById('jkey-del').hidden, type: document.getElementById('jkey-in').type,
        links: [...document.querySelectorAll('.jkey-links a')].map(a => [a.href, a.rel]),
      }));
      fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
      await page.locator('#import').screenshot({ path: path.join(HERE, 'out', 'import-key-needed.png') });
      await page.fill('#jkey-in', '  Bearer jina_testkey0002 ');
      await page.press('#jkey-in', 'Enter');
      await stateIs(page, /件/);
      const saved = await page.evaluate(() => ({
        store: localStorage.getItem('ms.jinaKey'), input: document.getElementById('jkey-in').value,
        state: document.getElementById('jkey-state').textContent, msg: document.getElementById('jkey-msg').textContent,
        imp: [document.getElementById('imp-msg').textContent, document.getElementById('imp-msg').className],
        body: document.body.innerText.includes('jina_testkey0002'),
      }));
      await page.locator('#import').screenshot({ path: path.join(HERE, 'out', 'import-key-saved.png') });
      await page.click('#imp-go');
      await page.waitForFunction(() => document.querySelectorAll('#list li').length > 0, null, { timeout: 30000 });
      await stateIs(page, /2,498/);
      return { before, saved };
    },
  });
  const { before, saved } = r.extra;
  check('錯誤訊息說明 jp 的結果與需要免費的 key',
        before.msg.includes('Cloudflare 驗證未通過') && before.msg.includes('需要 jina key（免費），請在下方填入'), before.msg);
  check('自動打開填寫處，清單不變', before.open && before.rows === 0 && before.state === '未設定' && before.del, JSON.stringify(before));
  check('輸入框遮住內容', before.type === 'password', before.type);
  check('附上取得與加值的連結，且不洩漏來源頁', before.links.length === 2 && before.links.every(([h, rel]) => h.startsWith('https://jina.ai/') && rel.includes('noopener')), JSON.stringify(before.links));
  check('儲存時去掉空白與 Bearer 前綴', saved.store === 'jina_testkey0002', saved.store);
  check('存好後清空輸入框，畫面上不出現整組 key', saved.input === '' && !saved.body && saved.msg.includes('…0002'), JSON.stringify(saved));
  check('存好後錯誤紅字換成下一步', saved.imp[0] === 'key 填好了，請再按一次「匯入」' && saved.imp[1] === '', JSON.stringify(saved.imp));
  check('顯示約可再匯入幾件', saved.state === '已設定，約可再匯入 2,499 件', saved.state);
  check('再按匯入就成功', r.rows === 4 && r.cls === 'done', `${r.rows} ${r.msg}`);
  check('匯入後更新餘額', r.keyState === '已設定，約可再匯入 2,498 件', r.keyState);
  check('key 只送給 amiami.com 的請求，jp 沒帶',
        r.auths.filter(([, a]) => a).every(([t, a]) => t.startsWith(API) && a === 'Bearer jina_testkey0002') &&
        r.auths.filter(([t]) => t.includes('amiami.jp')).every(([, a]) => !a), JSON.stringify(r.auths));
}

console.log('\njina key：已存過的 key');
{
  const r = await importWith({ [S.jp]: ok200('search-one.md'), [D('FIGURE-206235', 'jp')]: ok200('detail-full.md') }, { until: 'list' });
  check('頁面載入時不對外連線，只顯示已設定', r.atLoad.balanceCalls === 0 && r.atLoad.state === '已設定', JSON.stringify(r.atLoad));
  check('jp 就查得到時不動用 key，也不查餘額', r.balanceCalls === 0 && r.auths.every(([, a]) => !a), JSON.stringify([r.balanceCalls, r.auths]));
  check('key 區塊維持收合', !r.keyOpen);
}

console.log('\njina key：額度提示');
{
  let r = await importWith({ ...jpDown, ...comUp }, { until: 'list', balance: [120000], onDone: page => stateIs(page, /件/) });
  check('剩不多時提醒，匯入照常完成', r.cls === 'done' && r.keyCls === 'warn' && r.keyState === '額度快用完，約可再匯入 30 件', `${r.keyCls} ${r.keyState}`);

  r = await importWith({ ...jpDown, [S.eng]: [{ status: 402, body: fixture('jina-no-balance.json') }] }, {
    balance: [8000000],
    onDone: async page => {
      const failed = await page.evaluate(() => ({ state: document.getElementById('jkey-state').textContent, cls: document.getElementById('jkey-state').className }));
      // 去 jina 加值回來：收合再打開就會重新問
      await page.click('#jkey > summary');
      await page.click('#jkey > summary');
      await stateIs(page, /2,000/);
      return failed;
    },
  });
  check('額度用完：錯誤訊息明說並給出處理方式', r.cls === 'err' && r.msg.includes('額度用完了，請加值或換一組 key'), r.msg);
  check('額度用完：狀態為紅字並打開 key 區塊', r.extra.cls === 'bad' && r.extra.state.includes('額度用完') && r.keyOpen, JSON.stringify(r.extra));
  check('加值後重新打開就會更新', r.keyState === '已設定，約可再匯入 2,000 件', r.keyState);
  check('MUST NOT 顯示為查無、清單不變', !r.msg.includes('查無') && r.rows === 0, r.msg);
}

console.log('\njina key：無效與移除');
{
  let r = await importWith({ ...jpDown, [S.eng]: [{ status: 401, body: fixture('jina-bad-key.json') }] }, {
    balance: ['bad'],
    onDone: async page => {
      const s = await page.textContent('#jkey-state');
      await page.fill('#jkey-in', 'jina_wrongkey');
      await page.click('#jkey-save');
      await page.waitForFunction(() => document.getElementById('jkey-msg').className === 'err');
      const wrong = await page.evaluate(() => [localStorage.getItem('ms.jinaKey'), document.getElementById('jkey-msg').textContent]);
      await page.fill('#jkey-in', 'jina_中文');
      await page.click('#jkey-save');
      const cjk = await page.textContent('#jkey-msg');
      return { s, wrong, cjk };
    },
  });
  check('匯入時 key 無效：狀態說明要重填', r.extra.s === '這組 key 無效，請重新填入', r.extra.s);
  check('填入無效的 key 不會存，也不蓋掉原本的', r.extra.wrong[0] === KEY && r.extra.wrong[1].includes('不認得這組 key'), JSON.stringify(r.extra.wrong));
  check('夾了中文時直接指出，不會誤報連不上代理', r.extra.cjk.includes('夾了空白或其他文字'), r.extra.cjk);
}
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 900 } });
  const page = await ctx.newPage();
  await page.route('https://r.jina.ai/**', r => r.request().method() === 'OPTIONS'
    ? r.fulfill({ status: 204, headers: CORS }) : r.abort());
  await page.goto(`http://localhost:${PORT}/studio.html`);
  await page.click('#jkey > summary');
  await page.fill('#jkey-in', 'jina_testkey0003');
  await page.click('#jkey-save');
  await page.waitForFunction(() => document.getElementById('jkey-msg').textContent.includes('已儲存'));
  const m = await page.evaluate(() => ({
    msg: document.getElementById('jkey-msg').textContent, state: document.getElementById('jkey-state').textContent,
    over: document.getElementById('import').scrollWidth - document.getElementById('import').clientWidth,
  }));
  check('連不上 jina 時照樣儲存，並說明還沒確認', m.msg.includes('還沒確認能不能用') && m.state === '已設定', JSON.stringify(m));
  check('400px 寬：key 區塊沒有溢出', m.over <= 0, String(m.over));
  await page.click('#jkey-del');
  await page.reload();
  const gone = await page.evaluate(() => [localStorage.getItem('ms.jinaKey'), document.getElementById('jkey-state').textContent]);
  check('移除後重新整理仍是未設定', gone[0] === null && gone[1] === '未設定', JSON.stringify(gone));
  await ctx.close();
}

await browser.close();
server.close();

console.log(`\n${fail ? '✗' : '✓'} ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
