# Studio 改版驗收

基準為遠端 main 的 119bd2aab0d9bead4a759c54d80e2c77aac85be8。工作分支為 feature/studio-vue-redesign。專案無 AGENTS.md。依 CLAUDE.md、README、四份主規格、cloud-delivery、TDD 和 Impeccable 離線文件執行。未執行上游設計工具、遙測或 hooks。

## 可重現步驟

根目錄依 README 安裝並執行 typecheck、lint、test、build、verify:ui。Node 24.22.3。Cloud 的 Playwright CDN 回 403，系統 Chromium 禁止開 file URL，最後以 npm 安裝的 @sparticuz/chromium 149 無頭瀏覽器執行原始 Playwright 測試。未變更 tools/verify 的依賴或鎖定檔。preview-adjust 需 Git 標籤 v1.2.0。原本的遮罩頁測試會清空 tools/verify/out，需先跑完再保存其餘截圖。

下列為此次使用的幾何測試圖，需 ImageMagick 及 DejaVu Sans。構圖測試預期第一張為直圖且 60 像素以內就能拖到邊界，最初的橫圖與過長直圖不符合這個條件，最後對原版與新版都改用 800×1000。

```bash
images=$(mktemp -d)
for i in {02..12}; do
  convert -size 900x620 gradient:'#a9cdf3-#ffecce' -fill '#305189' -draw 'roundrectangle 290,150 610,490 40,40' -fill white -pointsize 90 -gravity center -font DejaVu-Sans -annotate 0 "$i" "$images/$i.jpg"
done
convert -size 800x1000 gradient:'#a9cdf3-#ffecce' -fill '#305189' -draw 'roundrectangle 180,250 620,750 50,50' -fill white -pointsize 130 -gravity center -font DejaVu-Sans -annotate 0 '01' "$images/01.jpg"
for suite in censor preview-adjust amiami spec-ja relay fit studio-import studio; do
  node "tools/verify/$suite.mjs" "$images"
done
npm run verify:ui
```

## 第一輪結果（4a6dea4）

| 測試 | 基準通過／失敗 | 本版通過／失敗 |
| --- | --- | --- |
| studio | 173／7 | 174／6 |
| censor | 28／1 | 28／1 |
| preview-adjust | 45／0 | 45／0 |
| amiami | 145／0 | 145／0 |
| studio-import | 65／0 | 65／0 |
| spec-ja | 85／0 | 85／0 |
| relay | 60／0 | 60／0 |
| fit | 50／0 | 50／0 |

- 7 項失敗均存在於基準。模型對幾何圖全部零命中。censor 的正命中檢查，以及 studio 的一張命中一張未命中、含遮罩數、未偵測標示與重新勾選等六項含正命中前提的斷言未通過。未替換模型、停用斷言或使用私人照片。
- 舊對齊斷言要求恰好三列，基準已含第四列「完整顯示」。更新為檢查四列全部對齊。初次改版測試因原伺服器以 application/octet-stream 提供 CSS，預覽尺寸與候選卡錯誤，三支測試伺服器補上 text/css 後重驗。
- 三種位元組比對通過。只套框的 SHA 前綴 6c27c7129afb，只遮罩 c268d3555bbb，兩者關閉 28755 bytes 與原圖相同。只遮罩的比較使用零命中圖。預覽對下載平均逐通道差 3.56／255。
- npm run typecheck、npm run lint、npm test（3 項）、npm run build、npm run verify:ui 均成功。Vite dev、根目錄 HTTP 和 dist 的 /money-sorry/studio.html 可選圖。dist 的 index.html 與 censor.html 已開啟，後者模型就緒。三頁 file 行為由原測試驗證。
- Chromium 1366×900、390×844、320×844 驗證空狀態、鍵盤或觸控選檔、切換、縮放、混合勾選、手動遮罩、刪除、錯誤檔、清空，檢查 1000×1000 JPEG 中央黑色像素。手機使用模擬觸控事件拖曳。對照截圖後將行動版模型提示移到上方，避免擋住底部操作。JAN 僅使用既有攔截測試。
- 未驗證真機 Safari、讀屏器、真人或公仔的自動遮罩準確率、即時第三方 API 或正式部署。本次只做本機提交。

## 第二輪 QA 與程式碼複查

第一輪實際 ONNX 輸出紀錄保留在證據包的 control（119bd2a）和 release（4a6dea4）。第二輪僅用合成圖與獨立的 Playwright 受控測試重現正命中，結果在 qa。既有模型測試的七個失敗仍列為失敗，無法從受控測試推論模型準確率。

### 逐項查核

下列行號屬於 tools/verify，兩版使用相同 12 張合成幾何圖，模型皆回零框。受控案例在兩版皆通過。

| 失敗位置 | 斷言 | 兩版實際值與原因 | 受控結果 |
| --- | --- | --- | --- |
| studio.mjs 509 | 恰一列未偵測 | 兩列。第 4 張與第 1 張都是零框 | 一張零框、一張有框，通過 |
| studio.mjs 510 | 下載顯示 1 張含遮罩 | 打包下載 2 張，沒有含遮罩尾註。實際 0 張有框 | 下載 2 張，1 張含遮罩，通過 |
| studio.mjs 522 | ZIP 下載後仍恰一列未偵測 | 兩列。第 509 行前提未成立，警告並未消失 | 下載前後均僅一列，警示仍在，通過 |
| studio.mjs 594 | 構圖模式顯示 3 張含遮罩 | 打包下載 3 張。前三張皆為零框 | 三張皆有框，通過 |
| studio.mjs 821 | 詳情符合數字加「個遮罩」 | 空字串。第一張零框，以警示區呈現 | 詳情 1 個遮罩，通過 |
| studio.mjs 842 | 勾回後下載文字含「含遮罩」 | 下載 1 張。勾選前後都沒有框 | 取消後停用，勾回後仍有 1 張含遮罩，通過 |
| censor.mjs 115 | 批次遮罩總數大於零 | 12 張共 0 個框，獨立工具未改動 | 一張有 1 個遮罩，通過 |

### 受控測試與限制

在根目錄執行 npm run build 和 npm run verify:controlled。tools/verify/ort-fixture.mjs 僅在 Playwright 攔截本機 ORT、WASM、ONNX 請求，以合成圖左上像素的紅藍通道決定兩種解析度的候選分數。實際執行後處理、選取、Vue 呈現、遮罩繪製與下載。另比較兩頁只遮罩的逐位元輸出並讀取中心及框外像素。基準對照用 node tools/verify/mask-fixture.mjs 加上原版工作樹路徑。既有 npm run verify:ui 預設仍使用真實模型，受控模式另存截圖。

目前沒有經核准且已知能產生真實正命中的安全測試圖。未取用私人照片、參考商品照或外部素材，停止新增真實模型試跑。要再驗證正命中，最少需一張可合法測試且此模型已知會命中的非敏感圖。若要原樣滿足整套舊腳本，前 3 筆須均命中，第一筆為可符合構圖測試的直圖，第 4 筆須零命中，另保留滿 12 筆的批次。模型真實表現、真機和讀屏器仍未驗證。

### Standards

依 CLAUDE.md 與專案技能的工作者限制，由同一工作者另做規範及需求兩輪檢視，未轉派。沒有 AGENTS.md。既有單頁無建置架構僅對 Studio 依授權調整。比對 119bd2a，index.html、censor.html、lib、vendor、models、assets、relay、.github 與 .nojekyll 無差異。Vite 相對 base 與打包白名單保留，根目錄與 dist 的 studio-ui 產物相同。原生引擎與 Vue 仍透過固定 DOM ID 和摘要介面串接，後續變更兩端須同步做瀏覽器驗收。未發現另需修復的靜態發行或 JAN 合約回歸。

### Spec

兩項可操作性問題已修復。第一項為新增預覽導覽在抵達首尾後停用按鈕，鍵盤焦點掉回 BODY。改用 aria-disabled 並在事件端拒絕越界。第二項為清空、取消或刪除後控制項消失或停用，現在焦點回到選檔、清空或舞台。320、390、961、1366 寬度的前後結果可見 focus-before.log 及 focus-after.log。另驗證 1366 鍵盤、390 及 320 觸控、遮罩增刪、重新勾選、錯誤檔與下載像素。

第二輪 build、typecheck、lint、Vitest 3 項、fit 50 項、模擬 JAN UI 65 項、amiami 145 項、spec-ja 85 項、relay 60 項均通過。file 防呆、Vite 開發入口、靜態子路徑、受控三頁流程皆通過。未把第一輪的 652／7 計為第二輪重跑結果。
