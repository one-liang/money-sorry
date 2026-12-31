## Context

依 Impeccable 離線版 operate、layout、typeset、audit 與 polish 檢視原畫面。保留外框的可可色、金黃與米白，強化文字對比。採四像素間距、一套系統字體、固定 rem 級距。空白預覽教使用者下一步，載入後收窄選檔入口。桌面左側批次動作及清單、右側黏附預覽和商品說明。手機單欄提供跳轉及逐張檢查。

## Decisions

Vue 控制選檔、整批三態、預覽導覽及下載。原有 classic script 單獨擁有 File、Canvas、排序、模型、JAN 與輸出快取，只送出摘要，避免響應式代理影響原生物件。用固定 DOM 邊界保留既有選取器。避免重新實作 JPEG、ZIP 或遠端協定。

Vite 產生本機 IIFE 與樣式，讓既有 file 防呆仍能執行。提交編譯資源以相容根目錄 Pages，並以白名單複製靜態檔至 dist。開發模式僅替換 Studio 的資源入口。回退時整筆還原，無儲存資料遷移。

## Risks

雙重渲染需避免共寫同一狀態。驗收透過元件輸入與使用者可見的計數、實際下載與既有逐位元測試。合成圖不能代表模型召回率，JAN 只驗證攔截回應。

## 經典暖白定案

選用 Studio-Brand 的 A。保留原四張功能卡、原有垂直排序與輸出計數契約，採 45:55 桌面雙欄。手機在預覽上方另給快速選圖列，完整清單仍可排序。縮放列是舞台後代，視覺上移到圖下方，避免蓋住外框。圖說保留檔名。沒有方案或裝置切換器。

ThemeSelect 只持久化顯示偏好。明暗主題使用獨立表面、文字、焦點和邊界色，照片、遮罩、輸出底色不變。原生引擎對 Vue 發布唯讀用途的 URL、檔名、可處理狀態和開關快照，快捷操作呼叫既有函式。原圖對照使編輯舞台 inert，切圖時退出，不修改影像快取。清單保留原生清單語意，用 aria-current 標示目前圖，讓巢狀核取及按鈕可被辨認。

## 雙版本入口

保留改版前原生 JS 工作台為 studio-legacy.html，與 Vue 版在同層，兩者共用本機模型、工具程式、切換按鈕樣式與原生 dialog。兩套狀態生命週期分離，切換依可觀察的清單及表單判斷，連未勾選或已下載的列也保守提示。只導覽至固定相對路徑，沒有圖片持久化或序列化。瀏覽器導覽另使用 beforeunload，pageshow 重設放行旗標。兩份編輯程式日後需同步檢查修正，兩側共用切換驗收與 JAN 測試。

## 整批套用與照片列

沿用既有左欄工作流程，參照委託提供的 [Bridge 內容面板](https://helpx.adobe.com/bridge/desktop/workspaces-and-panels/adjust-content-panel-display.html)、[Lightroom Classic 圖庫](https://helpx.adobe.com/lightroom-classic/desktop/help/library-module-basic-workflow.html) 與 [XnConvert 批次處理](https://www.xnview.com/en/how-to-batch-convert-and-batch-process/) 的縮圖辨識、目前照片與多選狀態區分、批次動作與實際輸出分組原則。沿用原本控制，不新增模式或使用偏好。

以清單為 CSS container，460px 起並列四個批次動作。

## 7. C 素材表格

沿用經典暖白外觀。Vue 負責固定欄名與原生排序對話框的結構，列仍由 Studio 維護，以免拖曳期間重建 DOM、重載照片或改變模型狀態。欄名與每列共用網格軌道。欄寬達 460px 時並列勾選、序號、完整縮圖、資訊、三個純文字狀態及把手。較窄時將序號疊在勾選上方，檔名下方顯示設定名稱。沿用原版縮圖下限和 44px 觸控區。操作名稱保留於 aria-label，逐張用 aria-pressed，批次沿用三態 aria-checked。

拖曳從六點把手開始，垂直位移超過門檻才浮起。每幀至多重排一次，以前後位置差做 FLIP，拖曳中依暫時順序更新檔名及序號，放開才提交，取消復原。減少動態效果時保留輪廓並略過動畫。鍵盤與點按對話框共用移動邏輯，順序改變後保留目前預覽的物件。
