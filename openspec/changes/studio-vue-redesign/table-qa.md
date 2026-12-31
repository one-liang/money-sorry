# C 素材表格與拖曳驗收

## 已完成

任務 Studio C，分支 feature/studio-vue-redesign，起點 0a7ca83dc328ec630c109e6e43a8bed1c30104a9。未找到 AGENTS.md。核對 CLAUDE.md、README、OpenSpec 以及本機 Impeccable 與 cloud-delivery。未啟用線上設計指令、遙測或代理。

實際 Vue 工作台保留文字品牌、左選圖右預覽、純前端編輯、JAN、舊版入口與版本離開提醒。新版沒有說明區或照片本機處理常態文案。模式按鈕去除勾號，下載勾選仍保留。C 採用固定欄名、下載與序號靠左、排序靠右。列高比前一實作縮短，維持原尺寸縮圖，比 C 示意圖大。比較圖左為 12 筆示意資料，右為實際工作台的 6 張合成照片，套框已開，第二張不下載。實際縮圖、輸出檔名和遮罩數依照片狀態呈現。

## 進行中

程式及本機驗證已結束。沒有推送、合併或部署。離線包根目錄為 20 個檔案（含子目錄），供私有站另行置入 /actual/。不含其他示意頁。SHA-256 為 2da41dd7ee09d93cfb72a79c07a127ebc947c61a5f6f28321afa5c8d196a5dcd。

## 測試結果

驗收規格見 openspec/changes/studio-vue-redesign/specs/unified-studio/spec.md、design.md 及 tasks.md 第 7 節。Playwright Chromium 使用本機合成圖片與 JAN 攔截資料。以下尺寸為同一批三張照片在 /money-sorry/studio.html 量得的 CSS px，對照原起點。

|寬度|縮圖|整批高度|列高變化|整張清單卡高度變化|
|---|---|---|---|---|
|320|60|128|118 → 93|578 → 530|
|390|72|128|118 → 93|586 → 538|
|768|88|80|98 → 95|480 → 492|
|1366|88|80|98 → 95|468 → 480|

桌機三張時固定欄名增加整卡高度 12px。欄位越多、照片越多時仍可核對欄名。特殊狀態或錯誤徽章換行會增高。手機省略常駐的檔案大小與解析度列。

|驗收項|實測結果與證據|
|---|---|
|工程|npm run lint、npm run typecheck、npm test（5/5）、npm run build、git diff --check 通過。已同步 studio-ui 兩份編譯檔|
|可操作工作台|npm run verify:ui 通過四寬真實本機 ONNX 載入、選圖、預覽、縮放、取消勾選、手動遮罩、下載像素、清空與解碼錯誤。另測 index 與 censor|
|主題、原圖及觸控|npm run verify:theme 通過四寬明暗、系統偏好、重新整理、原圖及鍵盤操作。每列五顆控制逐一量測中心及左右上下各偏移 21px 的九個點。序號中心未命中按鈕。134 筆顏色取樣，正文最低 6.32，非文字最低 4.89，逐張開啟文字淺色 9.49、深色 10.19|
|版本切換、頁首|npm run verify:switch 與 node tools/verify/studio-switch.mjs --offline 各 8/8，兩版取消、確認離開、構圖、手動畫框及成品中心像素。1366 使用本機模型，其他寬度採受控 ORT。actual.log 確認離線包切換及文案|
|清單及整批|verify:theme 驗證未勾選仍在批次範圍、混合態、套框開關及不改預覽。stress.log 100 張長檔名與長命名在 320 至 1366 間 19 種寬度無橫溢|
|素材表格與動畫|npm run verify:table 四寬通過，320 為 100 張，其餘各 12 張。明暗欄名固定、格線對齊、無模式勾號、點按上下移、鍵盤、滑鼠及 CDP 觸控，檢查浮起縮放、鄰列 FLIP、取消、放開無殘留與減少動態。edge.log 另測 100 張邊緣自動捲動，停止移動 310ms 後座標及序號未跳動，Esc 取消、點擊及焦點復位|
|真實排序成品|motion.log 1366 滑鼠及 390 觸控將第 1 張移至第 3 張之後，第 2 張未勾。ZIP 各 5 張 1000×1000 JPEG，內容依序對應原 3、1、4、5、6。pixel.log 比對中央 600×600 與全部六張來源，正確來源最接近，平均逐通道絕對差最大 1.104/255|
|隱私及 JAN|npm run verify:privacy 通過指定資源、ZIP、遮罩、裁切、禁止未預期請求及 WebSocket。studio-import 攔截測試新版 65/65、舊版另測 65/65。未呼叫正式服務|
|相對入口|static.log 核對原始碼根與 dist 的 /money-sorry/、index.html、censor.html、studio.html、studio-legacy.html 及資源位元組，Vite dev 切換與 file 防呆。actual.log 離線包本機 /actual/ 在四寬雙向切換，確認限制同源 CSP、外連阻擋與停用 JAN。請解壓後照 README.txt 用 HTTP 開啟|
|原八套|658 通過，7 失敗。amiami 145/145、spec-ja 85/85、relay 60/60、fit 50/50、preview-adjust 45/45、studio-import 65/65、studio 180/186、censor 28/29。執行 node tools/verify/各測試.mjs /tmp/photos。兩項舊前導欄斷言原樣保留在舊版驗證，另加兩項新版欄序和固定欄名檢查|

## 問題與審查

- 320px 初測發現完整按鈕右側命中失敗及按鈕偽元素超寬。修正軌道間距與最小寬，原測試重跑通過。初次日誌保留為 initial-hit、initial-stress。
- 自行檢查 Vue 與原有編輯引擎的元素分工、動態主題、指標終止與取消、命名、輸出及資料界線。拖曳期間以暫時順序計算，不提前提交。使用 requestAnimationFrame、位置差動畫和局部序號更新，避免整批重建。遮罩、裁切、下載演算法、舊頁與 relay 未變動。
- 與基準相同的 7 項未過。合成圖沒有模型正命中。Studio 6c 預期兩張中一張零命中、按鈕顯示一張含遮罩、輸出後指定列仍標未偵測，實際兩張皆零命中，三項失敗。第 8 組三張含遮罩數量失敗。11d 預設有遮罩與重勾後含遮罩數量兩項失敗。censor 偵測結果 0 個框，未通過有產生遮罩斷言。原測試未降低門檻。npm run verify:controlled 以受控輸出重驗七項後續行為及輸出像素通過，無法證明真實模型正命中。
- 未測實機、Safari、實體輔具、正式部署或真實 JAN。色彩與操作為抽驗，未做全面 WCAG 認證。連續截圖用來說明位移，未做跨裝置幀率保證。

## 下一步

可由私有站管理者只更新 /actual/。其他路徑維持原狀。正式網站仍須另行授權。

## 需要決定

C 版整合無待決策。若需驗收真實正命中，尚缺合法、非私人且安全、已知能讓本機模型命中的測試樣本。
