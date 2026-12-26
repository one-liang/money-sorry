## 1. 中繼

- [x] 1.1 `relay/index.mjs`：參數白名單、來源、兩道次數限制、錯誤種類、`/status`
- [x] 1.2 `tools/verify/relay.mjs` 離線驗證
- [x] 1.3 部署，並確認能連到 jina、別的來源與任意網址被擋下

## 2. 網頁

- [x] 2.1 `lib/amiami.js` 的英文站、中文站改呼叫中繼
- [x] 2.2 `studio.html` 移除 key 欄位與額度提示，清掉存過的 key
- [x] 2.3 更新 `amiami.mjs`、`studio-import.mjs`

## 3. 維運與文件

- [x] 3.1 每日額度檢查
- [x] 3.2 `README.md`、`CLAUDE.md`

## 4. 上線

- [x] 4.1 管理者在 Cloudflare 放入 `JINA_KEY`，`/status` 回報 ok
- [x] 4.2 以真實 JAN 從網頁匯入成功（2026-12-27：4545784070642、4571623518150 各 15 張）
- [ ] 4.3 發佈 1.11.0，確認正式網站匯入成功
