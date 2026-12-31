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

## 結果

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
