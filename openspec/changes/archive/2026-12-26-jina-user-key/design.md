# Design

## Context

動機見 proposal.md。以下是 2026-12-26 的實測。

### 實測一：401 的原因

| 請求 | 結果 |
|---|---|
| `POST r.jina.ai` `{ url: example.com }` | 200；`x-ratelimit-limit: 20`、remaining 19 |
| 同上，加 `customHeader: { X-Test: 1 }` | 401，`status: 40103`「Authentication is required to use this feature (Custom headers)」 |
| 同上，帶無效的 key | 401，`status: 40102`「Invalid API key」 |
| 直接向 amiami API 查同一個 JAN（一般瀏覽器標頭＋`X-User-Key`） | 200，1 筆 |

所以不是額度、不是 amiami 拒絕，是 jina 把這個功能改成要 key。jina 維護者 2026-05-12 宣布 `customHeader` 時沒提到 key（reader issue #1172），openapi 與官方頁面至今也沒註明。

### 實測二：帶免費 key

| 請求 | 結果 | `x-usage-tokens` |
|---|---|---|
| 英文站搜尋 `4545784070642` | 200，1 筆 | 385 |
| 英文站商品 `FIGURE-213373` | 200，日文名、14 張 review、spec | 2,327 |
| 中文站搜尋 | 200，1 筆 | 388 |
| jp 搜尋（`x-no-cache`） | 驗證頁 | 58 |
| jp 搜尋另一個 JAN（`x-no-cache`） | 驗證頁 | 291 |
| 從 `https://one-liang.github.io` 的預檢，要求 `authorization,content-type,x-no-cache` | 放行 | — |

五筆合計 3,449，與餘額減少的數字完全一致。

### 實測三：餘額端點

`GET https://r.jina.ai/` 帶 key 與 `Accept: application/json` 回 `data.balanceLeft`，CORS 正常，不耗額度；key 無效時回 401（40102）；不帶 key 時回 200 但沒有 `balanceLeft`。

### 未能實測

額度用完的回應（402，40203）取自 `r.jina.ai/openapi.json` 的 `InsufficientBalanceError`，沒有實際用完一組 key 來驗證。`jina-no-balance.json` 是依該定義自撰的樣本。

## Goals / Non-Goals

**Goals:**
- 恢復 amiami.com 的匯入，維持「貼 JAN 就匯入」的流程。
- 一般使用者看得懂自己該做什麼，不必認得 401 或 token。
- 不因 key 改變 jp 優先、不混用來源等既有規則。

**Non-Goals:**
- 不解決 amiami.jp 被 Cloudflare 擋下的問題；只在 jp 上架的商品仍無法匯入。
- 不縮短 jp 失敗前的等待（兩步各重抓一次，實測整趟約 40 秒）。
- 不自動申請或輪替 key。

## Decisions

### D1. key 由使用者自己填

純靜態頁沒有地方藏 key，寫進原始碼等於公開、額度會被任何人用光。

- 替代方案：自動申請、快用完時換新的 → jina 條款 4.5 禁止以自動化方式從其網站取得資料；而且申請來的 key 仍然沒有安全的地方放。
- 替代方案：書籤工具，在 amiami.com 頁面內用使用者的瀏覽器直接呼叫 API → 可行（實測頁面內 `fetch` 拿得到完整資料）、不依賴 jina，但不能再直接貼 JAN。jina 再改規則時的下一個選項。
- 替代方案：自架代理 → 要維運與費用，違反「純靜態」的前提。

### D2. 存 `localStorage`，lib 不碰儲存

`studio.html` 負責存取，以 `opts.key` 傳進 lib，lib 才能維持離線可驗證。同一網域（`one-liang.github.io`）底下的其他頁面讀得到這個值；這是免費 key、都是自己的頁面，可接受。

`localStorage` 不可用時 key 只在當次有效並明說。畫面上只露尾碼四字。

### D3. 只附在 amiami.com 的請求

jp 帶不帶 key 都被擋（實測二），帶了只會消耗額度。這也讓 key 失效時不影響 jp 查得到的商品。

### D4. key 的問題不換站

英文站與中文站用同一組 key，換站必然得到相同結果。錯誤以 `site: 'key'` 拋出，訊息前面補上先前各站的結果。jp 明確查無但缺 key 時是**失敗**而非查無——amiami.com 還沒查。

沒有 key 時仍送出請求而不是先擋下來：多約 0.5 秒，但 jina 若重新開放匿名使用就會自動恢復。

### D5. 額度以「件」呈現

一般人不知道 token 是多少。以每件 4,000 tokens 換算（實測一件 2,712，圖庫越多越大，寧可少報），少於 50 件改為提醒、不足 1 件視為用完。實際 tokens 留在展開後。

餘額只在三個時機查：儲存 key、展開區塊、用到 key 的匯入結束後。**頁面載入時不查**——「不用匯入就沒有任何對外連線」是既有的承諾。查不到時維持原樣，不當成 0。

### D6. 儲存前先驗證

用餘額端點確認。無效就不存、也不蓋掉原本的；連不上 jina 時照存並說明尚未確認，不讓暫時的斷線擋住設定。

## Risks / Trade-offs

- [jina 可能再改規則，例如連免費 key 都不給用] → `keyTier` 與其他 401／402 都有明確訊息；屆時評估 D1 的書籤工具。
- [額度用完的回應未實測] → 402 且不是 40202 一律視為額度問題，不依賴確切代碼。
- [件數是估計值] → 文件寫明，並提供實際 tokens。

## Migration Plan

純前端改動，隨 release 部署。已在使用的人第一次需要 amiami.com 時會看到提示並填 key；jp 查得到的商品不受影響。回滾：revert 該 release，amiami.com 會回到不可用的狀態。

## 附錄：實作後的實測（2026-12-26）

本機 server ＋ Playwright，不攔截，實際經過 jina／amiami／weserv：

| JAN | 結果 | 耗時 |
|---|---|---|
| `4545784070642` | jp 驗證未通過 → 英文站；15 張（主圖＋14 張）、日文名、規格已轉日文；提示由 2,499 件變為 2,498 件；key 沒有送往 `r.jina.ai` 以外的地方 | 38.5 s |
