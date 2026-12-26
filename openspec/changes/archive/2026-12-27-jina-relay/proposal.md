## Why

2026-12-26 起 jina 的 `customHeader` 需要 API key，查 amiami.com 因此需要一組 key。1.10.0 讓使用者自己填，但每台裝置都要填一次，使用者也不該需要知道 key 是什麼。網站是公開的靜態頁，把 key 寫進網頁等於公開。

## What Changes

- 新增 `relay/`：Cloudflare Worker，保管 jina key 並代查 amiami.com
- `lib/amiami.js` 的英文站、中文站改呼叫中繼；amiami.jp 與圖片不變
- **移除** 1.10.0 的 key 填寫欄位與額度提示，並清掉瀏覽器裡存過的 key
- 每天檢查額度，快用完時由 GitHub 寄信通知管理者

## Capabilities

### Modified Capabilities

- `amiami-import`: 查 amiami.com 改經中繼、使用者不接觸 key、中繼錯誤的說法、隱私界線

## Impact

- 新增外部相依：Cloudflare Workers（免費方案）。中繼與 GitHub Pages 分開部署
- 取代尚未發佈的 `jina-key-deploy`（把 key 以 GitHub Actions 放進網頁）：那個做法的 key 仍可從網頁取出
- `index.html`、`censor.html` 不受影響
