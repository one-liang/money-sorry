# Spec Delta

## ADDED Requirements

### Requirement: 使用者自備的 jina key

`studio.html` SHALL 提供填寫、更換與移除 jina key 的地方，並附上取得 key 的連結。key MUST 只保存在使用者的瀏覽器，MUST NOT 寫死在原始碼中——靜態頁的原始碼等於公開。工具 MUST NOT 自動申請或輪替 key。

儲存前 SHALL 向 jina 確認 key 是否有效。無效的 key MUST NOT 被儲存，也 MUST NOT 蓋掉原本的 key；暫時連不上 jina 時 SHALL 照常儲存並說明尚未確認。

key SHALL 只附在需要它的請求（amiami.com 的資料）上，MUST NOT 附在 amiami.jp 的請求上。畫面 MUST NOT 顯示完整的 key。

未設定 key MUST NOT 影響 amiami.jp 查得到的商品。

#### Scenario: 填入後即可匯入

- **WHEN** 使用者因缺少 key 匯入失敗，填入有效的 key 後再次匯入同一個 JAN
- **THEN** 匯入成功，且重新開啟頁面後不需要重填

#### Scenario: 填入無效的 key

- **WHEN** 使用者填入 jina 不認得的 key
- **THEN** 工具說明 key 無效，原本儲存的 key 維持不變

#### Scenario: 移除 key

- **WHEN** 使用者移除 key 後重新整理頁面
- **THEN** 狀態為未設定，瀏覽器中不再保有該 key

#### Scenario: 沒有 key 而 jp 查得到

- **WHEN** 使用者未設定 key，且 amiami.jp 的搜尋與商品頁都正常取得
- **THEN** 匯入照常完成，MUST NOT 要求填寫 key

### Requirement: jina 額度提示

已設定 key 時，工具 SHALL 以**約可再匯入的件數**呈現剩餘額度，並在展開後提供實際的剩餘 tokens。剩餘不多時 SHALL 提醒，用完時 SHALL 明確指出並提供加值的連結。

額度 SHALL 在儲存 key、展開該區塊，以及用到 key 的匯入結束後更新。查詢失敗或回應中沒有額度時，工具 MUST NOT 將其視為額度用完，也 MUST NOT 影響匯入結果。

#### Scenario: 額度充足

- **WHEN** key 剩餘 9,996,551 tokens
- **THEN** 顯示已設定與約可再匯入 2,499 件

#### Scenario: 額度快用完

- **WHEN** 匯入完成後，剩餘額度不足 50 件
- **THEN** 匯入照常完成，額度提示改為醒目的提醒並寫出剩餘件數

#### Scenario: 加值後恢復

- **WHEN** 額度用完後使用者完成加值，重新展開 key 區塊
- **THEN** 顯示更新後的件數

#### Scenario: 查不到額度

- **WHEN** jina 沒有回報剩餘額度
- **THEN** 只顯示已設定，MUST NOT 顯示額度用完

## MODIFIED Requirements

### Requirement: 由 JAN 代碼匯入商品素材

`studio.html` SHALL 提供一個 JANコード 輸入入口。輸入後工具依序完成三件事：以該 JAN 於 amiami 搜尋出商品、擷取商品頁的圖片與內文、將圖片以位元組形式加入清單。

由於需要跨網域取得資料，此功能 MUST 透過外部代理服務：amiami.jp 的頁面經 `r.jina.ai`，以其**預設的 markdown 格式**取得；amiami.com 的資料經 `r.jina.ai` 向 `api.amiami.com` 取得 JSON，並以代理的 `customHeader` 參數附上 amiami 前端使用的 `X-User-Key` 標頭——代理要求使用此參數時提供其 API key，由使用者自備（見「使用者自備的 jina key」需求）；圖片位元組經 `images.weserv.nl`。工具 MUST NOT 要求代理以 HTML 格式回傳頁面——實測該格式對未曾抓取過的網址一律只得到 Cloudflare 挑戰頁，而同一時間 markdown 格式第一次就取得內容。工具 MUST NOT 以渲染 amiami.com 頁面的方式取資料——實測其前端向 API 要資料多半被擋，只得到系統錯誤頁。工具 MUST NOT 直接對 `amiami.jp`、`amiami.com`、`api.amiami.com` 或其圖片網域發出請求——該路徑已確認被 CORS 與 Cloudflare 阻擋，且取得的圖片會汙染 canvas 而使 `toBlob` 失敗。

匯入過程 SHALL 顯示逐步進度。整個流程 MUST NOT 阻斷頁面既有功能，且失敗時 MUST NOT 變更既有清單。

#### Scenario: 成功匯入

- **WHEN** 使用者輸入 `6979272330921` 並執行匯入
- **THEN** 工具搜尋出對應商品，取得其全部商品圖與內文，圖片追加至清單末端，內文顯示於內文面板

#### Scenario: 只在 amiami.com 上架的商品

- **WHEN** 使用者已設定有效的 jina key，輸入 `4571623518150`（amiami.jp 查無、amiami.com 有）並執行匯入
- **THEN** 工具經英文站取得該商品的全部圖片、商品名與規格並完成匯入，MUST NOT 顯示查無商品

#### Scenario: 未曾抓取過的 JAN 第一次即成功

- **WHEN** 使用者輸入一個此前從未被任何人查詢過的 JAN
- **THEN** 工具在不需等待背景通關的情況下取得搜尋結果，MUST NOT 顯示驗證逾時

#### Scenario: 進度可見

- **WHEN** 匯入進行中
- **THEN** 工具顯示目前處於搜尋、擷取或下載哪一個階段，以及正在使用哪一個站，MUST NOT 只呈現無說明的等待狀態

#### Scenario: 失敗不動既有清單

- **WHEN** 匯入因任何原因失敗
- **THEN** 清單中既有項目的數量、順序、開關與遮罩編輯 MUST 全部維持原狀

### Requirement: 外部相依的失敗處理

匯入依賴兩個外部公共服務。任一環節失敗時，工具 SHALL 顯示明確的失敗原因、所處階段，以及**失敗發生在哪一個站（amiami.jp、amiami.com 英文站、amiami.com 中文站）**，MUST NOT 表現為「匯入成功但沒有內容」。

經備援仍全數失敗時，訊息 SHALL 逐站列出各自的失敗原因，MUST NOT 只呈現最後一站的錯誤——否則使用者無從判斷是單一站的問題還是代理本身的問題。

amiami.com 的資料 API 拒絕存取（金鑰失效）時，訊息 SHALL 明確指出可能是金鑰被更換，與其他 API 錯誤區分——這是維護者唯一需要動手修正的情況。

**失敗 MUST NOT 對同一站自動重試**——對限流中的服務重試只會使情況惡化。此處的「失敗」指錯誤回應、逾時與限流；Cloudflare 挑戰頁**不屬於失敗**，其處置見上一條需求。兩者 MUST 分別處理。對**不同站**的切換不屬於重試。

代理服務本身的錯誤（如 jina 回應限流或錯誤狀態碼）與 amiami 各站無關，換站也無法改善；此類錯誤 SHALL 直接停止並回報，MUST NOT 觸發切站。

jina key 的問題（未設定、無效、額度用完、方案不支援）與 amiami 各站無關，且各備援站使用同一組 key；此類錯誤 SHALL 直接停止並回報，MUST NOT 觸發切站。訊息 SHALL 說明是哪一種問題、該怎麼處理，並列出先前各站的結果；MUST NOT 只顯示狀態碼，也 MUST NOT 顯示為查無商品——此時 amiami.com 尚未查詢。

圖片下載 MUST NOT 有任何重試。

部分圖片下載失敗時，成功的圖片 SHALL 照常入列，失敗的張數 SHALL 明確回報，MUST NOT 中止整批匯入。

#### Scenario: 代理服務不可用

- **WHEN** 代理服務回應錯誤或逾時
- **THEN** 工具顯示明確的失敗訊息與所處階段，清單維持原狀

#### Scenario: 失敗標示站別

- **WHEN** amiami.jp 的商品頁擷取失敗
- **THEN** 訊息明確指出是 amiami.jp 的擷取步驟失敗

#### Scenario: 全數失敗逐站列出

- **WHEN** amiami.jp、英文站、中文站的搜尋都失敗
- **THEN** 訊息分別列出三個站各自的失敗原因

#### Scenario: 金鑰失效可辨識

- **WHEN** amiami.com 的資料 API 回應拒絕存取
- **THEN** 該站的失敗原因指出 API 金鑰可能已更換，MUST NOT 只顯示籠統的錯誤

#### Scenario: 代理服務限流不觸發切站

- **WHEN** 代理服務本身回應限流
- **THEN** 工具停止並回報代理服務限流，MUST NOT 改試其他站

#### Scenario: 部分圖片失敗

- **WHEN** 11 張圖中有 2 張下載失敗
- **THEN** 9 張成功入列，工具明確顯示 2 張失敗，MUST NOT 中止整批

#### Scenario: 失敗不自動重試

- **WHEN** 下載因限流或錯誤而失敗
- **THEN** 工具 MUST NOT 自行重新發出請求

#### Scenario: 未設定 key 而需要備援站

- **WHEN** amiami.jp 取不到資料，且使用者未設定 jina key
- **THEN** 工具顯示 amiami.jp 的失敗原因與需要免費的 jina key，打開填寫處，MUST NOT 再試中文站

#### Scenario: jp 查無且未設定 key

- **WHEN** amiami.jp 明確回報零筆，且使用者未設定 jina key
- **THEN** 工具回報需要 jina key 才能查 amiami.com，MUST NOT 將結果顯示為查無商品

#### Scenario: 額度用完

- **WHEN** 代理回報該 key 的額度不足
- **THEN** 訊息指出額度用完，並說明可加值或換一組 key，清單維持原狀

### Requirement: 匯入功能的隱私界線

專案的核心承諾是使用者的照片不離開瀏覽器。匯入功能會向第三方服務發出請求，此界線 SHALL 在頁面的使用說明區塊與 `README.md` 明確說明。

送出到外部服務的內容 MUST 僅限於 JAN 代碼、amiami 的公開網址，以及使用者自備的 jina key。jina key MUST 只送往 `r.jina.ai`，且 MUST 只以請求標頭送出，MUST NOT 出現在任何網址中。使用者自己的照片、遮罩編輯、構圖調整與輸出結果 MUST NOT 以任何形式離開瀏覽器。

頁面上既有的「照片全程在瀏覽器內處理」敘述 MUST 一併載明匯入的但書，否則兩處說法會互相牴觸。

#### Scenario: 頁面說明界線

- **WHEN** 使用者展開頁面的使用說明區塊
- **THEN** 說明匯入會經過哪些外部服務，且自己的照片不會被送出

#### Scenario: 既有敘述不與匯入牴觸

- **WHEN** 使用者讀到「照片全程在瀏覽器內處理」這類敘述
- **THEN** 同一處載明匯入會對外發出請求，但送出的內容不含任何照片

#### Scenario: 照片不外流

- **WHEN** 使用者匯入商品後對照片執行遮罩、套框與輸出
- **THEN** 全程 MUST NOT 有任何包含使用者照片內容的請求送往外部服務

#### Scenario: key 只送給發出它的服務

- **WHEN** 使用者設定 jina key 後匯入商品
- **THEN** key 只出現在送往 `r.jina.ai` 的請求標頭，圖片代理與其他請求皆不含 key

#### Scenario: 開啟頁面不連線

- **WHEN** 使用者已設定 jina key，開啟頁面但未使用匯入
- **THEN** 工具 MUST NOT 對外發出任何請求，包括查詢額度
