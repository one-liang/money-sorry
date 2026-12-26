# Proposal

## Why

使用者在正式站匯入 JAN `4545784070642` 得到「搜尋失敗（所有站）：amiami.jp：Cloudflare 驗證未通過；amiami.com（英文站）：代理回報無法取得頁面（401）；amiami.com（中文站）：…（401）」，但該商品在 amiami.com 搜得到（`FIGURE-213373`）。

2026-12-26 實測查明是兩件獨立的事同時發生：

- **jina 不再讓匿名使用者用 `customHeader`。** 這是 `amiami-com-api` 取得 amiami.com 資料的唯一途徑，2026-10-13 實測時還免 key，現在一律 401（40103），連 example.com 也一樣。沒有公告。
- **amiami.jp 的 Cloudflare 擋下 jina**，連首頁都是驗證頁，有沒有 key 都一樣。

帶上免費的 jina key 之後，英文站與中文站都恢復。

## What Changes

- `studio.html` 的匯入卡新增 **jina key** 區塊：使用者填自己的 key，只存在該瀏覽器；儲存前先向 jina 確認有效。
- 顯示**額度提示**：以剩餘 tokens 換算「約可再匯入幾件」，快用完與用完時改變顯示。
- key 的問題（沒填、無效、額度用完、方案不支援）各有明確訊息，直接停止、不換站，並打開填寫處。
- key 只附在 amiami.com 的請求上；amiami.jp 的請求維持匿名。

## Capabilities

### New Capabilities
<!-- 無 -->

### Modified Capabilities
- `amiami-import`: amiami.com 的取得需要使用者自備的 jina key；新增 key 的保存、驗證與額度提示；key 問題的失敗處理；隱私界線納入 key。

## Impact

- `lib/amiami.js`：`opts.key`、`keyErrorKind`、`jinaBalance`、`site: 'key'` 的錯誤。
- `studio.html`：匯入卡的 key 區塊與狀態、使用說明。
- `tools/verify/`：兩支匯入驗證的假 jina 改為沒帶 key 就回 401；新增三個 jina 錯誤樣本。
- `README.md`、`CLAUDE.md`。
- 外部服務不變，仍為 `r.jina.ai` 與 `images.weserv.nl`。
