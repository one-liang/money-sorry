# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概要

賣場商品照的批次處理工具：套上「お金でごめんなさい / 錢錢抱歉」外框（輸出 1000×1000 JPEG）、以 NudeNet ONNX 模型自動遮罩公仔照的裸露部位、並可貼 JANコード 從 amiami 匯入素材。**純靜態網頁，沒有 build、沒有 bundler、沒有 npm 依賴**（唯一的 `package.json` 在 `tools/verify/`，只為了 Playwright）。部署在 GitHub Pages（`main` 分支根目錄，`.nojekyll`）。

使用者層面的完整說明在 `README.md`，改動行為時要一併更新它——README 是這個專案的主要文件，寫得很細。

## 常用指令

```bash
# 本機起 server（studio.html / censor.html 必須走 http://，file:// 會擋掉模型載入）
npx serve . -l 3000          # 或雙擊 serve.cmd；開 http://localhost:3000/studio.html

# 自動驗證（第一次要先裝）
cd tools/verify && npm install && npx playwright install chromium-headless-shell && cd ../..

node tools/verify/studio.mjs           # 整合頁；含三個逐位元不變量
node tools/verify/censor.mjs           # 遮罩頁
node tools/verify/preview-adjust.mjs   # index.html 的手動構圖調整；基準取自 git tag v1.2.0
node tools/verify/amiami.mjs           # JAN 匯入的解析純函式與備援流程，離線、只用 fixtures/
node tools/verify/studio-import.mjs    # JAN 匯入的畫面，攔截 jina/中繼/weserv，不需 test/
node tools/verify/spec-ja.mjs          # 備援站英文規格的日文對照表，node:vm、不需瀏覽器
node tools/verify/relay.mjs            # 查詢中繼：key 不外洩、不能被拿去做別的事；離線、不需瀏覽器
node tools/verify/fit.mjs              # studio 的「完整顯示」與構圖縮小，現畫測試圖、不需 test/
```

- 驗證腳本會自己起靜態 server（各自固定 port），不需要先跑 `serve.cmd`。
- `studio.mjs` / `censor.mjs` / `preview-adjust.mjs` 可帶一個參數指定測試圖資料夾，預設吃 `test/`——該資料夾被 `.gitignore` 排除（素材不公開），新環境裡可能不存在，需要自備圖片。
- 產出存到 `tools/verify/out/`。Playwright 驗不了「遮罩位置對不對」，那部分需要人眼看 ZIP。
- 沒有 lint、沒有單元測試框架；每支 `.mjs` 就是一個完整的測試腳本，以 `✓/✗` 輸出並計數。

## 架構

### 三個頁面，一條刻意劃出的界線

| 頁面 | 角色 | 限制 |
|---|---|---|
| `studio.html` | 主力頁：遮罩＋套框＋JAN 匯入，是另外兩頁的超集 | 需要 http:// |
| `index.html` | 只套框 | **必須維持雙擊（`file://`）即用、可單檔寄出** |
| `censor.html` | 只遮罩 | 需要 http:// |

每頁都是單一 HTML 檔，CSS 與 JS 直接寫在裡面。由此衍生的規則：

- **`index.html` 不得引用 `lib/` 或任何外部檔案。** 它有自己內嵌的一份 ZIP 實作，外框是 `FRAME_DATA_URI` 的 base64（`file://` 下讀磁碟上的 PNG 會 taint canvas，`toBlob` 拋 `SecurityError`）。
- `studio.html` 直接讀 `assets/frame.png`。**換外框時兩處都要換**，且必須是同一張圖，否則 `studio.mjs` 的不變量會失敗。
- `lib/*.js` 是 **classic script、不是 ES module**（引入 module 等於引入 build 步驟），以 IIFE 掛在全域 `window.MS` 命名空間下（`MS.amiami`、`MS.specJa`、zip 相關函式）。
- `models/320n.onnx` 與 `vendor/`（onnxruntime-web）刻意進版控；ORT 在 studio 中是**第一次打開遮罩開關時才動態載入**，只套框的流程全程不下載模型（有驗證釘著）。推論固定 `numThreads = 1`，不需要 COOP/COEP。

### 行為不變量（改動前要知道的）

`studio.mjs` 以兩個現役頁面為基準做逐位元比對，所以改 `studio.html` 的合成路徑時要保持：

- 套框開・遮罩關 → 輸出 SHA-256 等於 `index.html`
- 套框關・遮罩開 → 輸出 SHA-256 等於 `censor.html`
- 兩者皆關 → 原檔位元組原樣轉存
- 處理順序固定為**先遮罩、再套框**，且全程只做一次 JPEG 編碼（`toBlob('image/jpeg', 0.92)`）

`preview-adjust.mjs` 則要求 `index.html` 對沒動過構圖的照片，輸出與 `v1.2.0` 逐位元相同。

### 套框管線

`createImageBitmap(file, { imageOrientation: 'from-image' })` → 偵測並去除單軸純色留白邊（保守判定，寧可不裁）→ 1000×1000 canvas：白底 → 內容 cover 置中裁切（可手動拖曳/縮放覆寫；構圖可縮到 100% 以下直到 contain；studio 可逐張改為「完整顯示」＝contain 留白，`item.fitOn`，沒套框時輸出正方形透明 PNG。關閉完整顯示且 z≥1 時必須走原本的 cover 分支以守住不變量）→ 疊外框 → JPEG。多張打包成手寫 store-only ZIP 單次下載（Safari 會靜默丟棄連續程式化下載）。

### 遮罩

定位解剖部位而非判斷「露不露」。私處召回偏弱，所以有**幾何補框**（有兩個胸部框、沒下體框時依比例推算並強制補框，以黃色虛線標示）。取捨原則是**漏遮會被下架，多遮只是醜**——任何會減少遮罩的改動都要有守護（例如一鍵關閉全部遮罩有「復原」）。

### JAN 匯入（`lib/amiami.js`）

經兩個外部代理：`r.jina.ai`（穿過 amiami 的 Cloudflare）與 `images.weserv.nl`（補 CORS，避免 canvas 被汙染），以及自己的查詢中繼 `relay/`（Cloudflare Worker，只給 amiami.com 用）。要點：

- jina **一律用預設的 markdown 格式**，不可送 `x-return-format: html`——實測 html 格式對未抓過的網址只拿得到驗證頁，markdown 第一次就成功（依據見 `amiami-markdown-fetch` 的 design.md）。
- 解析函式（`classify` / `parseSearch` / `parseProduct` / `parseSpec` …）是 **markdown 字串 → 資料的純函式**，靠顯示文字當錨點（`の検索結果(N 件)`、`製品仕様`…），才能用 `tools/verify/fixtures/` 的自撰樣本離線驗證。錨點缺席時**拋錯，不可回傳零筆**（會變成假的「查無商品」）。新增解析規則時要加對應的 fixture 與檢查。
- 三站備援 jp → amiami.com/eng → /cn，站別集中定義在 `SITES`（`via: 'page' | 'api'`）。搜尋在任一站成功後，商品頁**永遠先回 jp**（gcode 三站共用，只有 jp 規格是日文原文）；圖片、名稱、規格取自同一來源；備援站規格經對照表轉日文（見下一條）、UI 要標示來源；商品名日文優先（API 的 `sname_simple_j`）。
- **amiami.com 不抓頁面，打 `api.amiami.com` 的 JSON**：由中繼以 `POST r.jina.ai`、body `{ url, customHeader: { 'X-User-Key': … } }` 送出，因為 **`customHeader` 需要 jina 的 API key**（2026-12-26 起匿名一律 401／40103；依據見 `jina-user-key` 的 design.md）。中繼不可改成直接打 `api.amiami.com`：實測從 Worker 送出會收到真人驗證頁，也不可用偽裝去繞。經 jina 渲染 SPA 只會拿到「System Error Occured」，不要退回那條路（依據見 `amiami-com-api` 的 design.md）。API 回 `Invalid access`（10210）＝金鑰被換，去 amiami.com 前端 JS 找新的 `X-User-Key`，換 `relay/index.mjs` 的 `API_KEY`。
- **jina key 只存在 Cloudflare 的 Secret `JINA_KEY`**，由人在後台貼上；不可進 repo（公開）、不可進網頁、不可做成自動申請或輪替（違反 jina 條款）。**使用者不可接觸到 key**：畫面不出現與 key 有關的操作，只有管理者能處理的錯誤一律寫「請通知網站管理者」。依據見 `jina-relay` 的 design.md。
- **中繼網址是公開的**，所以只收 JAN／gcode（網址由它自己組，不可改成收任意網址）、限 `Origin`、每 IP 每分鐘與全站每日上限。失敗只回 `{ kind }`，不轉交 jina 的錯誤內文；新增 kind 時 `lib/amiami.js` 的 `RELAY_MESSAGE` 要一起加（`amiami.mjs` 會比對）。成功時原樣轉交內容，判讀都留在 lib。
- 中繼的錯誤（`site: 'relay'`）直接停止、不換站，也不可說成查無。amiami.jp 不經中繼、不耗額度。部署：在 `relay/` 執行 `npx wrangler deploy`，不會動到 Secret；它與 GitHub Pages 分開部署，改了中繼的介面要兩邊一起發佈。
- **備援站的英文規格經 `lib/spec-ja.js` 查表轉成 amiami.jp 寫法，不是機器翻譯**：逐行比對句型，**對不上就整行保留英文**（不拼湊半句），畫面以底色標出、英文原文可展開、「複製全部」只有日文。對照表只收實際與 amiami.jp 同商品對照過的寫法，用字不一取多數（依據與實測見 `spec-ja-phrasebook` 的 design.md）。新增條目要在 `tools/verify/spec-ja.mjs` 加一列。不可改接外部翻譯服務（隱私界線、金鑰藏不住、錯的日文比英文糟）。amiami.jp 來源一律原樣，不經對照表。
- jina 快取一小時、連挑戰頁也快取：挑戰頁的同站重抓**必須帶 `x-no-cache`**（經中繼時是 `fresh=1`）。
- Cloudflare 驗證頁要辨識；同站短重抓一次後換站。**代理本身**限流／5xx／連不上時直接停止、不換站；限流與錯誤不重試，圖片下載完全不重試。
- 失敗一律拋出帶 `stage` 與 `site`（`jp`/`eng`/`cn`/`proxy`/`relay`/`all`）的錯誤讓 UI 明確呈現，全站失敗帶逐站 `attempts`，不可靜默回傳空結果。
- 同商品多筆上架時依**狀態**（販売停止中／中古）篩選，不可依 `gcode` 的 `-R` 尾碼判斷。
- 除了 JAN、gcode 與 amiami 公開網址，任何使用者資料都不得離開瀏覽器。

## 開發流程

- **OpenSpec（spec-driven）**：主規格在 `openspec/specs/`（`photo-framing`、`nudity-censoring`、`unified-studio`、`amiami-import`），每次變更的 proposal / design / tasks 在 `openspec/changes/`，完成後封存到 `openspec/changes/archive/<日期>-<名稱>/`。設計決策與實測數據多半記在封存的 `design.md` 裡。可用 `/opsx:propose`、`/opsx:apply`、`/opsx:archive`、`/opsx:explore`。
- **Git flow**：`feature/*` → `develop` → `release/x.y.z` → `main`（打 tag `vX.Y.Z`）。
- **Commit 訊息**：Conventional Commits、描述用繁體中文，scope 常見 `studio`、`preview`、`ui`、`verify`、`openspec`，例如 `feat(studio): 貼 JAN 匯入 amiami 素材`、`docs(openspec): 封存 trim-explain-panel`。
- 文件、註解、UI 文案皆為繁體中文；程式碼註解傾向解釋「為什麼」與實測依據。
