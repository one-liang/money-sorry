## ADDED Requirements

### Requirement: amiami.com 經查詢中繼取得

`studio.html` SHALL 經由專案自己的查詢中繼取得 amiami.com 的資料；需要的 jina key MUST 只存在中繼的機密設定中，MUST NOT 出現在 repo、網頁或中繼的任何回應裡。使用者 MUST NOT 需要取得、填寫或得知 key。

中繼的網址是公開的，因此 MUST 只接受 JAN 代碼或商品編號並自行組出要抓取的網址，MUST NOT 讓呼叫端指定網址；SHALL 只接受自家網頁與本機開發的來源，並限制單一來源的頻率與全站每日的總次數。被擋下的請求 MUST NOT 送往 jina。

中繼成功時 SHALL 原樣轉交內容；失敗時 SHALL 只回傳錯誤種類，MUST NOT 轉交 jina 的錯誤內文。

key 的更換 SHALL 由管理者手動進行且不需重新部署，MUST NOT 自動申請。額度快用完、用完或 key 失效時 SHALL 主動通知管理者。

amiami.jp 的請求 MUST NOT 經過中繼——它不需要 key，經過只會消耗次數。

#### Scenario: 使用者不需要 key

- **WHEN** 使用者第一次使用，amiami.jp 查不到而 amiami.com 有該商品
- **THEN** 不需要填寫任何東西即匯入成功，畫面上沒有任何與 key 有關的操作

#### Scenario: 先前存過的 key

- **WHEN** 使用者在先前版本把 key 存在瀏覽器裡，之後開啟新版頁面
- **THEN** 該 key 從瀏覽器中移除

#### Scenario: 被拿去抓別的網址

- **WHEN** 有人以任意網址、夾帶其他參數的 JAN，或從別的網站呼叫中繼
- **THEN** 中繼拒絕，且不向 jina 送出任何請求

#### Scenario: 當日次數用完

- **WHEN** 全站當日查詢次數達到上限
- **THEN** 中繼不再向 jina 送出請求，直到隔日重新計算

#### Scenario: 額度快用完

- **WHEN** 每日檢查發現剩餘額度偏低、用完或 key 失效
- **THEN** 管理者收到通知；問不到額度時 MUST NOT 視為用完

## MODIFIED Requirements

### Requirement: 外部相依的失敗處理

匯入依賴兩個外部公共服務與自己的查詢中繼。任一環節失敗時，工具 SHALL 顯示明確的失敗原因、所處階段，以及**失敗發生在哪一個站（amiami.jp、amiami.com 英文站、amiami.com 中文站）**，MUST NOT 表現為「匯入成功但沒有內容」。

經備援仍全數失敗時，訊息 SHALL 逐站列出各自的失敗原因，MUST NOT 只呈現最後一站的錯誤——否則使用者無從判斷是單一站的問題還是代理本身的問題。

amiami.com 的資料 API 拒絕存取（金鑰失效）時，訊息 SHALL 明確指出可能是金鑰被更換，與其他 API 錯誤區分——這是維護者唯一需要動手修正的情況。

**失敗 MUST NOT 對同一站自動重試**——對限流中的服務重試只會使情況惡化。此處的「失敗」指錯誤回應、逾時與限流；Cloudflare 挑戰頁**不屬於失敗**，其處置見上一條需求。兩者 MUST 分別處理。對**不同站**的切換不屬於重試。

代理服務本身的錯誤（如 jina 回應限流或錯誤狀態碼）與 amiami 各站無關，換站也無法改善；此類錯誤 SHALL 直接停止並回報，MUST NOT 觸發切站。

查詢中繼的問題與 amiami 各站無關，且各備援站走同一個中繼；此類錯誤 SHALL 直接停止並回報，MUST NOT 觸發切站，也 MUST NOT 顯示為查無商品——此時 amiami.com 尚未查詢。訊息 SHALL 列出先前各站的結果，並依使用者能做的事區分：

- 只有管理者能處理的（金鑰未設定、失效、權限不足、額度用完）：說明原因並請使用者通知網站管理者，MUST NOT 要求使用者取得或填寫 key
- 等待即可的（查詢太頻繁、當日次數用完、代理限流）：說明何時可以再試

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

#### Scenario: 額度用完

- **WHEN** amiami.jp 取不到資料，且中繼回報額度用完
- **THEN** 工具顯示 amiami.jp 的失敗原因、amiami.com 暫時無法查詢（額度用完）與請通知網站管理者，MUST NOT 再試中文站，清單維持原狀

#### Scenario: 未設定 key 而需要備援站

- **WHEN** amiami.jp 取不到資料，且中繼還沒有放入 key
- **THEN** 工具顯示 amiami.jp 的失敗原因與請通知網站管理者，MUST NOT 要求使用者填寫 key，MUST NOT 再試中文站

#### Scenario: jp 查無且未設定 key

- **WHEN** amiami.jp 明確回報零筆，且中繼還沒有放入 key 或回報其他錯誤
- **THEN** 工具回報 amiami.com 無法查詢，MUST NOT 將結果顯示為查無商品

#### Scenario: 超過次數限制

- **WHEN** 中繼回報查詢太頻繁或當日次數用完
- **THEN** 訊息說明多久後可以再試，MUST NOT 請使用者通知管理者

### Requirement: 匯入功能的隱私界線

專案的核心承諾是使用者的照片不離開瀏覽器。匯入功能會向第三方服務發出請求，此界線 SHALL 在頁面的使用說明區塊與 `README.md` 明確說明。

送出的內容 MUST 僅限於 JAN 代碼、amiami 的商品編號與公開網址。使用者自己的照片、遮罩編輯、構圖調整與輸出結果 MUST NOT 以任何形式離開瀏覽器。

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

- **WHEN** 中繼代查 amiami.com
- **THEN** key 只出現在中繼送往 `r.jina.ai` 的請求標頭；瀏覽器發出的任何請求與收到的任何回應皆不含 key

#### Scenario: 送往中繼的內容

- **WHEN** 匯入改查 amiami.com
- **THEN** 送往中繼的請求只含語言與 JAN 或商品編號，MUST NOT 含任何 key 或其他使用者資料

#### Scenario: 開啟頁面不連線

- **WHEN** 使用者開啟頁面但未使用匯入
- **THEN** 工具 MUST NOT 對外發出任何請求

## REMOVED Requirements

### Requirement: 使用者自備的 jina key

**Reason**: 要每位使用者、每台裝置各自取得並貼上 key，使用者不該需要知道 key 的存在。
**Migration**: key 改存在查詢中繼，由管理者設定一次。瀏覽器裡存過的 key 會在開啟頁面時移除。

### Requirement: jina 額度提示

**Reason**: 額度是管理者的事；使用者看了也無法處理。
**Migration**: 由每日檢查通知管理者，或開啟中繼的 `/status` 查看。
