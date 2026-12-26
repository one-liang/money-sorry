# amiami-import Specification

## Purpose
TBD - created by archiving change add-jan-import. Update Purpose after archive.

## Requirements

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

### Requirement: JAN 搜尋結果的歧義由使用者裁決

工具 SHALL 自 amiami 搜尋頁的搜尋結果區塊取出商品代碼（`gcode`），MUST NOT 將頁面上的推薦商品誤判為搜尋結果。

同一個 JAN 可能對應多筆商品（予約、再販、中古、限定特典版）。結果為多筆時，工具 SHALL 列出候選供使用者選擇，MUST NOT 自行選取其中一筆——選錯的後果要到上架後才會顯現，使用者當下無從察覺。

候選清單 SHALL 讓使用者**看得出差別**：每筆候選 MUST 顯示縮圖、**完整**的商品名（MUST NOT 以省略號截斷——差異常常就在被截掉的那一段）、商品代碼，以及來源提供時的價格與狀態。各筆名稱只有部分不同時，工具 SHALL 標示出每筆獨有的那一段。每筆候選 SHALL 明顯呈現為可點選的項目，並提供不選任何一筆的取消動作。候選清單在窄欄（手機寬度）MUST NOT 溢出或擠壓變形。

#### Scenario: 唯一結果

- **WHEN** 該 JAN 只搜到 1 筆商品
- **THEN** 工具直接以該商品繼續，不打斷使用者

#### Scenario: 多筆結果

- **WHEN** 該 JAN 搜到 3 筆商品
- **THEN** 工具列出 3 筆候選（各含縮圖與商品名）並等待使用者選擇，MUST NOT 自動取第一筆

#### Scenario: 只差一段名稱的兩筆

- **WHEN** 兩筆候選的名稱為 `【あみあみ限定特典】<商品名>` 與 `<商品名>`
- **THEN** 兩筆皆顯示完整名稱，`【あみあみ限定特典】` 被標示為第一筆獨有的部分，兩筆各自顯示代碼與價格

#### Scenario: 名稱完全相同的兩筆

- **WHEN** 兩筆候選的名稱完全相同
- **THEN** 工具不標示任何名稱片段，使用者可由代碼、價格與狀態分辨

#### Scenario: 窄欄不變形

- **WHEN** 頁面寬度為 400px 時列出候選
- **THEN** 每筆候選撐滿欄寬、縮圖在名稱旁，名稱與卡片皆無溢出

#### Scenario: 查無商品

- **WHEN** 該 JAN 搜不到任何商品
- **THEN** 工具顯示明確的「查無商品」訊息，MUST NOT 顯示為匯入成功但 0 張

#### Scenario: 不誤判推薦商品

- **WHEN** 搜尋結果頁同時含有 1 筆搜尋結果與多個推薦商品區塊
- **THEN** 工具只取出該 1 筆搜尋結果

### Requirement: 同商品的重複上架

工具 SHALL 排除已停售的上架項目，使搜尋結果與 amiami 搜尋頁的預設呈現一致。

同一件商品在 amiami 常有兩筆上架（新品與中古、或現役與停售），名稱完全相同，`gcode` 以 `-R` 尾碼區別。amiami 自己的搜尋頁預設不列停售的那筆；若工具照單全收，使用者會對著兩個看起來一模一樣的選項被迫猜測，而其中一個根本買不到。

判準 MUST 為**狀態**而非代號。`-R` 尾碼 MUST NOT 被用來判斷該保留哪一筆——實測兩個 JAN 的答案剛好相反：一個該留無尾碼的新品，另一個該留帶 `-R` 的中古。amiami.jp 的狀態取自搜尋結果中的停售字樣；amiami.com 的狀態取自其資料的停售旗標（`order_closed_flg`）。

若所有項目皆為停售，工具 SHALL 保留全部，MUST NOT 排到零筆——那會變成假的「查無商品」，而該商品在 amiami 上明明找得到。

保留下來的項目帶有狀態標示時，SHALL 在候選清單中標示出來；來源有中古標示時（amiami.com 資料的中古旗標 `condition_flg`），亦 SHALL 標示為中古。amiami.jp 經代理取得的搜尋結果不含中古標示（實測），此時工具 MUST NOT 以 `-R` 尾碼或其他代號推測中古。候選清單顯示的名稱 MUST NOT 混入折扣與價格。

#### Scenario: 現役與停售並存

- **WHEN** 某 JAN 同時有現役與「販売停止中」兩筆上架
- **THEN** 只呈現現役那筆，MUST NOT 要求使用者從兩個同名項目中選擇

#### Scenario: 該留的是帶 -R 的那筆

- **WHEN** 某 JAN 的無尾碼項目為停售、帶 `-R` 的中古項目為現役
- **THEN** 保留帶 `-R` 的中古項目

#### Scenario: 停售項目帶有價格

- **WHEN** 停售的項目上同時顯示折扣與價格
- **THEN** 仍依狀態將其排除，MUST NOT 因為有價格而判定為可購買

#### Scenario: 全部都停售

- **WHEN** 某 JAN 的所有上架項目皆為停售
- **THEN** 全部保留並標示其狀態，MUST NOT 顯示為查無商品

#### Scenario: 候選名稱不含價格

- **WHEN** 候選清單列出某項目
- **THEN** 顯示的名稱為商品名本身，MUST NOT 混入折扣百分比或價格數字

#### Scenario: 不以代號推測中古

- **WHEN** amiami.jp 的搜尋結果中有一筆 `-R` 項目，且內容未標示中古
- **THEN** 候選清單 MUST NOT 將其標示為中古

#### Scenario: amiami.com 依旗標判斷

- **WHEN** amiami.com 的搜尋結果中，同名的兩筆一筆停售旗標為 1、另一筆中古旗標為 1
- **THEN** 只保留中古那筆並標示為中古

### Requirement: 圖片來源與順序

工具 SHALL 匯入商品的主圖與全部圖庫圖片。主圖 MUST 排在第一位，圖庫圖片依其在來源（頁面或資料）中的原始順序接續其後。重複的圖片網址 MUST 去除。

圖庫圖片 MUST 取**大圖**。當代理回傳的內容只含圖庫縮圖網址時，工具 SHALL 將其換算為同一張圖的大圖網址，MUST NOT 以縮圖充數。

每張圖片 SHALL 經代理取得**位元組**並包裝為 `File`，MUST NOT 以圖片網址直接餵給預覽或合成——後者會使 canvas 被汙染，導致輸出時 `toBlob` 拋出 `SecurityError`。

圖片下載 SHALL 限制並發數量，避免突發請求觸發公共服務的限流。

#### Scenario: 主圖優先

- **WHEN** 某商品有 1 張主圖與 10 張圖庫圖片
- **THEN** 清單中匯入 11 張，主圖為第一張，其餘依來源原順序排列

#### Scenario: 圖庫為大圖

- **WHEN** 代理回傳的商品頁內容中，圖庫只以縮圖網址出現
- **THEN** 匯入的圖庫圖片為對應的大圖，MUST NOT 為縮圖

#### Scenario: 取得的是位元組

- **WHEN** 匯入完成後，使用者對某張匯入的圖片啟用套框並輸出
- **THEN** 合成與 `toBlob` 正常完成，MUST NOT 發生 `SecurityError`

#### Scenario: 非正方形圖片

- **WHEN** 匯入的圖片為 800×750 等非正方形尺寸
- **THEN** 該圖片與一般選檔加入的照片一樣，由既有的自動裁切邏輯處理，MUST NOT 因來源不同而有不同行為

### Requirement: 匯入項目與選檔項目同構

匯入的圖片 SHALL 透過與選檔、拖放相同的入列路徑加入清單。匯入項目與選檔項目 MUST 在資料結構上沒有差別，因此既有的每張開關、一鍵全開全關、拖曳排序、輸出命名與序號、遮罩偵測、面積警示、四格輸出矩陣 MUST 全部原樣適用。

工具 MUST NOT 為匯入項目建立獨立的處理路徑或例外規則。

匯入的檔案 SHALL 具有穩定的重複判定依據，使同一個商品被匯入兩次時能與既有的重複標示機制一致地被標示。

#### Scenario: 一鍵套框適用於匯入項目

- **WHEN** 使用者匯入 11 張圖後按下套框的「全開」
- **THEN** 11 張全部套用外框，行為與選檔加入的照片完全相同

#### Scenario: 一鍵遮罩適用於匯入項目

- **WHEN** 使用者匯入 11 張圖後按下遮罩的「全開」
- **THEN** 偵測模型開始載入並對 11 張執行偵測，行為與選檔加入的照片完全相同

#### Scenario: 匯入為追加

- **WHEN** 清單中已有 5 張選檔加入的照片，使用者接著匯入某商品的 11 張圖
- **THEN** 清單共 16 張，既有 5 張的開關與編輯完整保留

#### Scenario: 重複匯入被標示

- **WHEN** 使用者將同一個 JAN 匯入兩次
- **THEN** 第二次匯入的項目依既有規則標示為「重複」，MUST NOT 因為每次匯入產生不同的時間戳記而漏標

### Requirement: 內文擷取規則

工具 SHALL 自商品頁的說明區塊只擷取「製品仕様」的標題與內文。「解説」與其餘段落 MUST NOT 被取用——上架用得到的是規格，解説是廠商的行銷文案，貼出去只會稀釋規格。排除 MUST 發生在資料層，而不是取來之後在畫面上藏起來。站內 hashtag 標籤雲 MUST 排除。

規格段落的範圍 SHALL 自「製品仕様」標題起，至下一個段落標題或 hashtag 標籤雲為止。

來自 amiami.com 的資料 SHALL 只取其規格欄位（`spec`，與 amiami.jp 的「製品仕様」逐項對應）；製作人員欄位（`memo`，對應 amiami.jp 放在「解説」裡的內容）MUST NOT 被取用。

換行 MUST 依來源原本的逐行呈現還原。僅取純文字會使規格黏成單一長串（如 `【サイズ】全高：約140mm【素材】プラスチック`），與頁面上的逐行呈現不符。

來自 amiami.jp 的內文 SHALL **原樣保留日文**，MUST NOT 翻譯或改寫。來自備援站的內文 MUST NOT 以機器翻譯處理，其轉換規則見「備援站規格以用語對照表轉為日文」需求。

說明區塊不存在、或裡面找不到規格段落時，工具 SHALL 明確標示未取得內文，MUST NOT 悄悄產生空字串，也 MUST NOT 退而取其他段落充數。內文擷取的失敗與圖片匯入的失敗 MUST 互相獨立。

#### Scenario: 只取規格

- **WHEN** 商品頁的說明區塊同時有「製品仕様」與「解説」
- **THEN** 擷取結果只有「製品仕様」那一段，解説的內容 MUST NOT 出現在任何輸出裡

#### Scenario: 備援站只取規格欄位

- **WHEN** 規格取自 amiami.com，資料同時有規格與製作人員欄位
- **THEN** 擷取結果只有規格那一段，製作人員 MUST NOT 出現在內文中

#### Scenario: 規格逐行呈現

- **WHEN** 商品規格在頁面上為多行（尺寸、素材、內容物各一行）
- **THEN** 擷取結果同樣為多行，MUST NOT 黏成一行

#### Scenario: 排除 hashtag

- **WHEN** 規格段落之後緊接站內 hashtag 標籤雲
- **THEN** 標籤雲的內容不出現在擷取結果中

#### Scenario: hashtag 區塊不存在

- **WHEN** 取得的頁面內容中沒有 hashtag 標籤雲
- **THEN** 擷取正常完成，MUST NOT 視為失敗

#### Scenario: 內文擷取失敗但圖片成功

- **WHEN** 圖片全部匯入成功，但說明區塊擷取不到內容
- **THEN** 圖片照常入列，工具明確標示未取得內文

### Requirement: 內文的頁面落點

工具 SHALL 於頁面上提供內文面板，顯示擷取到的規格，並提供複製動作。面板是內文**唯一**的落點：內文 MUST NOT 被寫進輸出的 ZIP。它的用途是被貼進賣場的欄位，留在頁面上複製比從壓縮檔裡撈出一個檔案再開起來看更短。

多次匯入時，內文 SHALL 以商品為單位累積，MUST NOT 只保留最後一次匯入的結果——清單本來就允許混合多個商品。

#### Scenario: 複製內文

- **WHEN** 使用者在內文面板按下複製
- **THEN** 內文進入剪貼簿，並給出可察覺的成功回應

#### Scenario: 多商品累積

- **WHEN** 使用者先後匯入兩個不同商品
- **THEN** 內文面板同時保留兩個商品的內文，各自成塊且之間有可見的分界

#### Scenario: 內文不進 ZIP

- **WHEN** 使用者匯入商品後輸出圖片
- **THEN** ZIP 內只有圖片，MUST NOT 出現內文檔案

### Requirement: 商品名可填入輸出命名

工具 SHALL 自商品頁取得商品名，並清除站名後綴（amiami.jp 的 `-amiami.jp-…`）。工具 SHALL 提供將該名稱填入「輸出命名」欄位的動作。

商品名 SHALL 優先取自 amiami.jp；只能取得備援站的商品名時，SHALL 使用備援站資料中的**日文名**，沒有日文名時才使用英文名——輸出命名不應因來源站不同而忽日忽英。清除後綴後若名稱為空（例如只取得站名而無商品名），工具 MUST NOT 提供空字串或站名作為填入內容。

填入的名稱 MUST 經過既有的命名消毒規則處理。此動作 MUST 由使用者觸發，MUST NOT 自動覆蓋使用者已輸入的內容。

#### Scenario: 清除站名後綴

- **WHEN** 商品頁標題為 `<商品名>-amiami.jp-あみあみオンライン本店-`
- **THEN** 取得的商品名為 `<商品名>`，不含站名後綴

#### Scenario: 只有站名

- **WHEN** 商品頁的標題只有站名、沒有商品名
- **THEN** 工具 MUST NOT 將站名當作商品名提供填入

#### Scenario: 備援站日文名優先

- **WHEN** 商品資料取自 amiami.com，且同時有英文名與日文名
- **THEN** 提供填入的是日文名

#### Scenario: 不自動覆蓋

- **WHEN** 使用者已在輸出命名欄位輸入內容，接著執行匯入
- **THEN** 該欄位的內容維持不變，除非使用者主動按下填入

### Requirement: Cloudflare 挑戰頁必須被辨識並重試

工具 SHALL 辨識 Cloudflare 的挑戰頁，MUST NOT 將其視為正常頁面解析。amiami.com 的資料 API 回傳挑戰頁時亦同。

挑戰頁上不存在搜尋結果，若不辨識，解析結果為零筆，使用者會看到與「查無商品」完全相同的訊息——一個看起來像資料問題、實際上是存取問題的假象。

辨識 MUST NOT 只依賴頁面標題，Cloudflare 的挑戰頁樣式不只一種。

取得挑戰頁時，工具 SHALL 短暫等待後重抓同一站，重抓次數與總等待時間 SHALL 有上限，且總等待 SHALL 明顯短於原先的 20 秒——實測代理已不會在背景通關，長時間等待同一站不再帶來回報。重抓 MUST 要求代理略過快取——代理會將挑戰頁快取約一小時，不略過的話重抓取得的只是同一張挑戰頁。達到上限仍為挑戰頁時，工具 SHALL 將該站視為此步驟失敗並依「多站備援」切換下一站；所有站皆失敗時，SHALL 顯示明確的驗證未通過訊息，MUST NOT 回報為查無商品。

等待期間 SHALL 顯示進度與目前的站別，使其可與當機區別。

#### Scenario: 第一次搜尋撞上挑戰頁

- **WHEN** 工具向某站搜尋時取得挑戰頁
- **THEN** 工具短暫等待後重抓同一站一次，取得真正內容則繼續，MUST NOT 顯示「查無商品」

#### Scenario: 重抓略過代理快取

- **WHEN** 工具因挑戰頁而重抓同一站
- **THEN** 該次請求要求代理略過快取；第一次請求則照常使用快取

#### Scenario: 重試上限用盡

- **WHEN** 某站達到重抓上限後取得的仍是挑戰頁
- **THEN** 工具將該站此步驟記為驗證未通過，MUST NOT 將其記為查無商品

#### Scenario: 挑戰頁不得被當成零筆

- **WHEN** 取得的回應為 Cloudflare 挑戰頁
- **THEN** 工具 MUST NOT 將其解析為零筆搜尋結果

#### Scenario: 標題被更換的挑戰頁

- **WHEN** 挑戰頁的標題不是「Just a moment…」但仍含有 Cloudflare 挑戰的特徵
- **THEN** 工具仍然辨識其為挑戰頁

#### Scenario: 同站重抓上限用盡後切站

- **WHEN** amiami.jp 在重抓上限內始終回傳挑戰頁
- **THEN** 工具改試下一個備援站，MUST NOT 繼續等待 amiami.jp

#### Scenario: 全部站都是挑戰頁

- **WHEN** 所有站在各自的重抓上限內皆回傳挑戰頁
- **THEN** 工具顯示驗證未通過的明確訊息並列出各站，MUST NOT 回報為查無商品

#### Scenario: 等待期間有進度

- **WHEN** 工具正在等待挑戰通過
- **THEN** 顯示目前的等待進度與站別，MUST NOT 呈現為無說明的停滯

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

### Requirement: 多站備援

工具 SHALL 以 amiami.jp 為預設來源；amiami.jp 在某個步驟取不到資料時，SHALL 依序改試 amiami.com 英文站、amiami.com 中文站。

「取不到資料」指：挑戰頁在重抓上限內未通過、該站回應錯誤、該站回傳無法解析出資料的內容（包括 amiami.com 資料 API 的錯誤回應），以及 amiami.jp 回報該商品頁不存在。**合法的「查無商品」不屬於取不到資料**——amiami.jp 明確回報零筆時，SHALL 仍改試其他站，但全部站皆明確零筆時，工具 SHALL 顯示「查無商品」，而非失敗。

備援 SHALL 以**步驟**為單位：搜尋與商品頁擷取各自從 amiami.jp 開始嘗試。商品代碼（`gcode`）三站共用，因此無論搜尋是在哪一站成功，商品頁擷取 SHALL 仍先試 amiami.jp，以取得日文原文的規格。

同一次匯入的圖片、商品名與規格 SHALL 來自同一站的同一筆商品資料，MUST NOT 混用兩站的內容——兩站的圖庫順序與張數不保證一致，混用會產生重複或缺漏而使用者無從察覺。

來自備援站的規格 MUST NOT 以機器翻譯轉成日文——錯誤的日文比沒有日文更糟，使用者會把它當原文貼上架。備援站規格 SHALL 依「備援站規格以用語對照表轉為日文」需求處理：只轉換對照表對得上的行，其餘保留英文。內文面板 SHALL 明確標示該段規格的來源站，以及它是經對照表轉換、而非日文原文。

#### Scenario: jp 正常時不使用備援

- **WHEN** amiami.jp 的搜尋與商品頁都正常取得
- **THEN** 工具不對 amiami.com 發出任何請求

#### Scenario: jp 搜尋失敗改用英文站

- **WHEN** amiami.jp 的搜尋取不到資料，英文站的搜尋成功
- **THEN** 工具以英文站的搜尋結果繼續，並在進度中顯示已改用英文站

#### Scenario: jp 查無改用英文站

- **WHEN** amiami.jp 的搜尋明確回報零筆，英文站有該商品
- **THEN** 工具以英文站的搜尋結果繼續，MUST NOT 顯示查無商品

#### Scenario: 搜尋在備援站成功後仍回 jp 取規格

- **WHEN** 搜尋是由英文站取得 gcode
- **THEN** 商品頁擷取先以該 gcode 嘗試 amiami.jp，成功時規格為日文原文

#### Scenario: jp 沒有該商品頁

- **WHEN** 商品頁擷取時，amiami.jp 回報該 gcode 的頁面不存在
- **THEN** 工具不重抓 amiami.jp，記下「此站沒有這個商品」並改試英文站

#### Scenario: 英文站也失敗改用中文站

- **WHEN** amiami.jp 與英文站在同一步驟都取不到資料
- **THEN** 工具改試中文站

#### Scenario: 備援站系統錯誤頁

- **WHEN** amiami.com 的資料 API 回應錯誤或無法解析的內容（以資料 API 取代頁面之後，這就是原本「系統錯誤頁」的對應情況）
- **THEN** 工具將其視為該站此步驟失敗並繼續備援，MUST NOT 解析為零筆或查無商品

#### Scenario: 規格來自備援站

- **WHEN** amiami.jp 的商品頁取不到，規格由英文站取得
- **THEN** 內文面板顯示經對照表轉換的規格，標示來源為 amiami.com 英文站且為依對照表轉換，對不上的行保留英文並標出，MUST NOT 顯示機器翻譯結果

#### Scenario: 全部站明確查無

- **WHEN** 三個站都明確回報該 JAN 零筆
- **THEN** 工具顯示「查無商品」，MUST NOT 顯示為失敗

### Requirement: 備援站規格以用語對照表轉為日文

來自 amiami.com 的英文規格 SHALL 經工具內建的用語對照表，**逐行**轉為 amiami.jp「製品仕様」的寫法。對照表 MUST 是工具內建、可離線驗證的固定規則；工具 MUST NOT 使用機器翻譯，MUST NOT 將規格送往任何翻譯服務。

逐行轉換的規則：

- 一行的**每個部分**都能對應時，整行換成日文；任一部分無法對應（例如角色名、特殊配件名、未對照過的註記），**整行 MUST 保留英文原文**，MUST NOT 混合半句日文半句英文。
- 對照表的日文 SHALL 依 amiami.jp 同商品製品仕様的實際寫法；amiami.jp 用字不一致時取多數。
- 空行 SHALL 保留，段落結構與原文一致。

轉換後的規格段落 SHALL 以「製品仕様」為標題，並保留英文原文供對照。內文面板 SHALL：

- 標示來源站，並標示規格已依對照表轉為日文；有保留英文的行時，SHALL 註明行數。
- 在內文中以有別於日文行的樣式標出保留英文的行。
- 提供可展開的英文原文，預設收合。

「複製全部」SHALL 只包含轉換後的標題與內文；來源標示、行的標色與英文原文 MUST NOT 進入複製內容。

一行都無法對應時，工具 SHALL 照舊顯示英文原文，並標示為非日文原文。來自 amiami.jp 的規格 MUST NOT 經過對照表。

#### Scenario: 模板化的規格整段轉完

- **WHEN** 備援站的規格為 `Pre-painted Complete Figure`／`Scale: 1/7`／`Size: Approx. H235mm (including base)`／`Material: Plastic`
- **THEN** 內文為 `塗装済み完成品`／`【スケール】1/7`／`【サイズ】全高：約235mm(台座含む)`／`【素材】プラスチック`，標題為「製品仕様」，面板標示已依對照表轉為日文

#### Scenario: 對不上的行保留英文

- **WHEN** 規格內容物中有一行 `"Fearless Smile" face part`
- **THEN** 該行原樣保留英文並以醒目樣式標出，面板註明有 1 行保留英文；其餘行照常轉換

#### Scenario: 只認得一半的行不拼湊

- **WHEN** 一行為 `Material: PVC (non-phthalate), ABS, Acrylic`，其中 `PVC (non-phthalate)` 不在對照表
- **THEN** 整行保留英文，MUST NOT 輸出部分轉換的結果

#### Scenario: 複製只有日文

- **WHEN** 使用者在備援站來源的規格上按下「複製全部」
- **THEN** 剪貼簿內容以「製品仕様」開頭、為轉換後的內文，MUST NOT 含來源標示或英文原文

#### Scenario: 英文原文可對照

- **WHEN** 規格經對照表轉換
- **THEN** 面板提供預設收合的英文原文，展開後可見原本的標題與逐行內文

#### Scenario: 一行都對不上

- **WHEN** 備援站的規格每一行都不在對照表
- **THEN** 面板照舊顯示英文原文並標示「非日文原文」，MUST NOT 以「製品仕様」為標題

#### Scenario: jp 來源不經對照表

- **WHEN** 規格取自 amiami.jp
- **THEN** 內文原樣保留，沒有轉換標示、標色或英文原文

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
