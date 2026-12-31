# Studio A 經典暖白｜整合與驗收

起點為 feature/studio-vue-redesign 的 2702dfb0e1a8c0db862ac35d131259102667b166。完整分支以 119bd2aab0d9bead4a759c54d80e2c77aac85be8 為基底。工作區無 AGENTS.md。依 CLAUDE、README、OpenSpec、cloud-delivery 和離線 Impeccable 的 operate、layout、typeset、colorize、audit、adapt、polish 指引。未啟動線上設計工具、hooks 或遙測。

## 驗收結論

Node 24.22.3、既有鎖定檔、Playwright Chromium、合成圖。修改前 Vitest 3/3 與原 workspace 通過。整合後 npm run typecheck、npm run lint、npm test（3 檔共 4 測試）、npm run build、npm run verify:ui、npm run verify:controlled、npm run verify:privacy、npm run verify:theme 均成功。原八套測試 652 通過、7 失敗，與前次相同合成資料結果一致。受控命中與真實命中分開計算。

| 原測試（tools/verify/*.mjs） | 通過 | 失敗 | 驗收 |
|---|---:|---:|---|
| studio |174|6|主功能、逐位元、排序、勾選、下載、錯誤與版面。正命中未通過 |
| censor |28|1|本機載入、手動編輯。正命中未通過 |
| preview-adjust |45|0|構圖、觸控、還原、與 v1.2.0 比對 |
| fit |50|0|完整顯示與取樣像素 |
| studio-import |65|0|獨立攔截的 JAN 流程與錯誤 |
| amiami |145|0|搜尋、解析、站點備援 |
| spec-ja |85|0|日文對照與保留英文 |
| relay |60|0|離線中繼合約，沒有使用真實金鑰 |

重現方式見 README 及同目錄 verification.md 的合成圖說明。舊版 Studio 第 509、510、522、594、821、842 行及 censor 第 115 行的斷言仍失敗。幾何圖均為零框，因此兩張測例有兩張零命中、含遮罩計數和下載後標記不符、三張零命中、單張無框無法驗證取消後保留。censor 批次 12 張共 0 框。原始基準同樣失敗。受控 ORT 對照七項均通過並檢查像素，不能推論真實模型效果。需要授權安全資料，原順序前三張需已知命中（第 1 張直幅），第 4 張需零命中。未取用私人照片或外部敏感素材。

## 介面和網路

- 320、390、768、1366 各跑明暗及系統切換、重載、原圖對照、切換套框、錯誤回饋、鍵盤焦點。手機用 Chromium 觸控模擬。四寬無頁面水平溢位。無儲存權限由 Vitest 模擬。
- verify:theme 由 DOM 計算 86 組顏色取樣，包括重複寬度。淺色與暗色最低文字分別 6.32 和 7.00，必要非文字最低 4.89 和 5.39，焦點分別 7.54 和 8.51。門檻 4.5 和 3。未把停用例外算入，未對全站認證。
- verify:ui 與受控版本皆驗證三頁。四寬選檔、切換、縮放、取消、手動畫框、鍵盤移動及調整、清空與壞檔。實際下載 1000×1000，中心 RGBA 為 0、0、0、255。
- 網路設計參考 one-liang/toolsliang develop 的 tests/e2e/support/tool-content-boundary.ts（blob 91174ea1c6f3e3922d8cead33988c5cd47c67cb0）。以自己的 Studio 靜態 GET 白名單、WASM 與模型大小 HEAD、阻擋 Service Worker 與 WebSocket、隨機合成檔名及標頭標記測試，本機下載同名 ZIP 內 2 張。刻意注入的查詢字串、POST、自訂標頭、額外路徑與 WebSocket 均被擋，診斷不印內容。JAN 另以 page.route 回應 fixture，context 對漏接請求拒絕放行。此為測試防線，正式 JAN 仍依使用者操作連外。
- 實測 EXIF 6 旋轉成上下紅藍，取樣 RGB 分別為 254/0/0、0/0/254。橫直兩張白邊圖均有去邊標記。30 張 4000×3000 合成 JPEG 批次產生 30 筆 ZIP，無頁面例外，未量測峰值記憶體。

## 檢視與部署

程式檢視確認 Vue 的按鈕沿用現有影像開關，不改模型、構圖、命名、遮罩或 ZIP 演算法。修正原本兩欄批次計數未對齊，回復桌面同一左緣，重測通過。原圖隱藏編輯舞台的測試改驗 DOM 存在且不可見。首次網路攔截測試揭示進度用 HEAD，確認源碼後僅開放兩個必要檔案。縮放列搬至圖下並隔離雙擊和滾輪，避免按鈕連按重置構圖。lint 抓到全形空格並修正。

依 README，Pages 為 main 的根目錄，無 Pages 發布工作流。唯一既有排程檢查 Jina 額度，未變更或觸發。Vite 相對路徑、版控 studio-ui 及 .nojekyll 均保留。以本機 HTTP 分別掛載倉庫根目錄和 dist 至 /money-sorry/，根網址、index.html、studio.html、censor.html 均成功；逐檔比對公開資產。Vite dev 入口及 file 協定下 index 可處理、Studio 和 censor 顯示防呆均通過。比對原始基底，其他兩頁、lib、assets、models、vendor、relay、.github 和 .nojekyll 無異動。未讀取或變更遠端 Pages 設定，未部署。未測 Safari、真機、讀屏軟體、正式 JAN 服務及真實正命中。

## 既有 64 條需求與證據索引

以下為需求層級對照。各列標示覆蓋來源，不等同該需求所有情境均已自動驗證。JAN 均使用 fixture。extra 和 static 是本次本機補測，證據包收錄紀錄。

### unified-studio

| 需求 | 測試或限制 |
|---|---|
| 整合工作台頁面 | studio 1–2 |
| 每張照片的套框與遮罩開關 | studio 2、6b、theme |
| 一鍵全開與全關 | studio 6b |
| 遮罩全關的復原 | studio 6b、11e |
| 含遮罩張數反映實際效果 | 受限 studio 6c、8、11d，受控通過 |
| 兩個開關的輸出組合 | studio 3、4、7、8，正命中另列 |
| 遮罩座標換算 | 手動像素與受控比對，真實命中受限 |
| 雙模式預覽 | studio 8、workspace |
| 輸出命名與資料夾結構 | studio 5 |
| 序號規則 | studio 5、6、9 |
| 清單拖曳排序 | studio 6 |
| 選檔追加與清空 | studio 6、workspace |
| 遮罩面積警示的計算基準 | 部分，檢視 maskedRatio，未窮舉面積邊界 |
| 偵測模型延遲載入 | studio 2、7、privacy |
| 共用模組 | 靜態逐檔比對、原模組未改 |
| 無法解碼的檔案 | studio 9、workspace |
| 逐張選取要不要下載 | studio 11 |
| 未選取項目的呈現 | studio 11 |
| 一鍵全選與全不選 | studio 11b |
| 一鍵區的作用域不隨選取變動 | studio 11、11b |
| 偵測不受選取影響 | 受限 studio 11d，受控通過 |
| 模型載入狀態不得推動版面 | studio 7、13 |
| 側欄在長清單下固定跟隨 | studio 13b |
| 預覽提示的三個層級 | studio 6c、10、11f，正命中受限 |
| 左欄的功能分區 | studio 13 |
| 匯入進度呈現於觸發它的按鈕上 | studio 13d |
| 內容長度不得改變版面寬度 | studio 13e、theme |
| 清空一併重置匯入輸入 | studio 12、13d |
| 商品說明區塊的內容與層級 | studio 13c、studio-import |

### photo-framing

| 需求 | 測試或限制 |
|---|---|
| 多檔選取 | workspace、30 張批次 |
| cover 置中裁切 | fit、preview-adjust |
| 外框疊合 | studio 3、workspace |
| EXIF 方向修正 | extra EXIF 6 |
| 即時預覽 | workspace、theme |
| 批次輸出與下載 | studio 5、extra |
| ZIP 打包格式 | studio 5、privacy、censor |
| 部分失敗仍可輸出 | studio 9 |
| 記憶體控管 | 部分，30 張批次完成，未量峰值或逐筆釋放時間 |
| 不支援格式的錯誤處理 | workspace 壞檔，未測 HEIC 真機 |
| 純色留白邊偵測與移除 | extra 左右與上下白邊，未窮舉閾值 |
| 去邊結果的介面回饋 | extra 去邊徽章 |

### nudity-censoring

| 需求 | 測試或限制 |
|---|---|
| 獨立的遮罩頁面 | censor、static |
| 應遮部位的偵測 | 未通過，合成圖 0 命中 |
| 遮罩框的合併與膨脹 | 部分，受控後處理，未獨立量測膨脹比例 |
| 幾何補框 | 受限，無真實命中可供推算驗證 |
| 偵測不可靠時的警示 | 部分，零命中及失敗警告，未窮舉推算情境 |
| 遮罩的人工調整 | censor、workspace |
| 遮罩的繪製與輸出 | workspace、受控像素 |
| 部分失敗仍可繼續 | studio 9、10 |
| 首次載入的進度回饋 | censor、privacy |

### amiami-import

| 需求 | 測試或限制 |
|---|---|
| 由 JAN 代碼匯入商品素材 | studio-import |
| JAN 搜尋結果的歧義由使用者裁決 | studio-import 候選選擇 |
| 同商品的重複上架 | amiami |
| 圖片來源與順序 | amiami、studio-import |
| 匯入項目與選檔項目同構 | studio-import |
| 內文擷取規則 | amiami、spec-ja |
| 內文的頁面落點 | studio-import |
| 商品名可填入輸出命名 | studio-import |
| Cloudflare 挑戰頁必須被辨識並重試 | amiami、studio-import |
| 外部相依的失敗處理 | studio-import、relay |
| 匯入功能的隱私界線 | privacy、studio-import 攔截 |
| 多站備援 | amiami、studio-import |
| 備援站規格以用語對照表轉為日文 | spec-ja、studio-import |
| amiami.com 經查詢中繼取得 | relay、studio-import |
