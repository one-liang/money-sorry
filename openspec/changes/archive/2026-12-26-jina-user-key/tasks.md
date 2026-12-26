# Tasks

## 1. 查明與實測

- [x] 1.1 重現 401，以 example.com 對照確認是 jina 限制 `customHeader`。驗證：design 實測一
- [x] 1.2 以免費 key 實測三站、CORS 預檢與用量。驗證：design 實測二
- [x] 1.3 確認餘額端點、無效 key 與不帶 key 的回應。驗證：design 實測三

## 2. lib/amiami.js

- [x] 2.1 `fetchPage`／`fetchOnce` 接受 key，只附在 `via: 'api'` 的請求。驗證：`amiami.mjs` 斷言各請求的 Authorization
- [x] 2.2 `keyErrorKind` 與 `site: 'key'` 錯誤，不換站、訊息補上先前各站結果。驗證：`amiami.mjs`
- [x] 2.3 `jinaBalance`，讀不到時回 `null`。驗證：`amiami.mjs`

## 3. studio.html

- [x] 3.1 key 區塊：填入、驗證、儲存、移除。驗證：`studio-import.mjs`
- [x] 3.2 額度提示：件數、快用完、用完、無效，匯入後更新。驗證：`studio-import.mjs`
- [x] 3.3 匯入因 key 失敗時打開填寫處；填好後狀態列改為下一步。驗證：`studio-import.mjs`
- [x] 3.4 使用說明

## 4. 驗證與文件

- [x] 4.1 假 jina 沒帶 key 就回 401；新增 `jina-need-key.json`、`jina-bad-key.json`、`jina-no-balance.json`
- [x] 4.2 真實網路端到端。驗證：design 附錄
- [x] 4.3 `README.md`、`CLAUDE.md`
