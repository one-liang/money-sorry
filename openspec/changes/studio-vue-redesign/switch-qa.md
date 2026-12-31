# Studio 新舊版切換驗收

## 已完成

feature/studio-vue-redesign 從 d8dcd35f0cc0dd07dd7e9d437a1eb4d10d82fc57 接續。工作區沒有 AGENTS.md。依 CLAUDE.md、README、OpenSpec、cloud-delivery 及離線 Impeccable 檢查資訊層級、觸控區域、焦點、手機排版及提示，未使用線上設計服務。新版 studio.html 保留 Vue 3 經典暖白及主題，舊版 studio-legacy.html 取自 119bd2aab0d9bead4a759c54d80e2c77aac85be8 的 studio.html。保留原生編輯流程與演算法。未更動獨立工具、模型、relay 或部署設定。

## 進行中

本機驗收已結束。沒有遠端發布工作。原規格逐條對照及真實模型基準見 verification.md、classic-qa.md，這次追加雙版本規格並重跑如下。

## 測試結果

| 驗收項目 | 本輪觀察 |
|---|---|
| 靜態入口 | 原始碼和 dist 以 /money-sorry/ 本機 HTTP 測根、index、censor、新舊 Studio。框圖、模型、ORT、WASM、lib、studio-ui 及 .nojekyll 比對成功。Vite dev 雙向切換、file 協定限制符合預期 |
| 空白導覽 | Chromium 320、390、768 觸控模擬及 1366 鍵盤滑鼠。雙向、重整、歷史前後、主題保留、無水平溢位，空白未載入模型 |
| 工作保護 | 兩版輸入 JAN 後 Esc、125% 構圖取消、命名與手動遮罩取消、對話框 Delete 不刪遮罩、焦點復原、確認後清單和欄位為空。另測只剩命名仍提示、JAN 重整取消、確認不重複提示 |
| 兩版編輯 | 開啟檔案選擇器、匯入合成藍圖、縮放、手動畫框、套框及下載 1000×1000，中心 RGBA 為 0,0,0,255。正式 dist 8/8、離線版 8/8，1366 用本機 ONNX，三種窄螢幕用受控 ORT |
| 新版回歸 | verify:ui、verify:controlled、verify:theme、verify:privacy 成功。含明暗及系統偏好、顏色抽查、原圖、勾選、解碼失敗、合成 ZIP、網路邊界和反向阻擋。未做全面 WCAG 認證 |
| 原測試 | amiami 145/145、spec-ja 85/85、relay 60/60、fit 50/50、studio-import 65/65、preview-adjust 45/45、studio 174/180、censor 28/29。共 652 通過、7 失敗。舊版另跑 studio-import --legacy 65/65。JAN 均攔截，未呼叫正式 API |
| 工程 | lint、typecheck、Vitest 3 檔 4/4、Vite build 成功。版本測試沿用網路攔截器，只增列舊版 HTML 及切換 JS、CSS。沒有以登入資料或私人照片測試 |

## 問題與 Code Review

審查新舊差異後修正手機模型通知遮住切換鍵、舊版選檔區無鍵盤入口、列的 Enter 攔截子控制，以及手動遮罩後含遮罩張數未刷新。重測通過。觸控測試改用多段移動及停穩再放開，保留下載像素斷言。瀏覽器原生離頁提示需要互動且依平台而異，返回快取不保證恢復或安全抹除資料。切換自身不複製或持久化工作內容。

12 張合成幾何圖用真實模型得到零框，與基準一致。studio.mjs 509、510、522、594、821、842 的零命中張數、含遮罩摘要、列狀態、取消與重選保留前提，以及 censor.mjs 115 的產生遮罩均失敗。受控輸出只能驗證程式邏輯。未驗證實體手機、Safari、正式 Pages、真實 JAN 服務及模型正命中。

## 下一步

解壓離線 ZIP，依 README.txt 啟動僅綁定 127.0.0.1 的 Python HTTP 服務，開啟 /studio.html 或 /studio-legacy.html。離線包額外加上同源 CSP、提示及停用 JAN，正式分支保留 JAN。切換前先下載。未推送、合併或部署。

## 需使用者決定

本機切換不需再決定。若要完成模型正命中驗收，仍需安全且獲授權的已知命中測資，原測試排序前三張命中、首張直幅、第四張零命中。保留原斷言。
