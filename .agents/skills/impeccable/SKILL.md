---
name: impeccable
description: "在 money-sorry 使用 Impeccable 離線指引，規劃或檢視既有網頁、評估可用性與無障礙、改善介面文案、版面、色彩、動態及操作狀態。"
metadata:
  version: "4.13.22-local.1"
---

# Impeccable（money-sorry 離線修改版）

改寫自 pbakaus/impeccable 的 Codex 版 4.13.22。來源與授權見專案根目錄的
`.agents/impeccable/`。只用本機參考文件，由你直接分析。不要執行 Impeccable
命令、安裝工具、連外、傳送資料、啟用掛鉤或委派代理。參考文件中的程式碼是範例。
遇到需要上游引擎的要求，說明限制，別代為下載或聲稱已掃描。

先確認目標頁、操作流程與授權範圍，閱讀 CLAUDE.md、README.md 和相關程式。
這是操作工具，優先保留熟悉的控制項和清楚的狀態。讀取 `reference/operate.md`，
再依需求從下表選讀本目錄下的 `reference/<名稱>.md`。未指定名稱時按意圖選擇。

| 使用者需求 | 名稱與做法 |
| --- | --- |
| 釐清需求 | shape，沿用現有視覺方向，回覆簡報並停止，不寫程式 |
| 技術檢視 | audit，逐項檢查無障礙、效能、主題與響應式配置 |
| 可用性評估 | critique，讀取 critique-rubric.md，依任務檢視認知負荷與操作障礙 |
| 改善操作 | clarify 改文案、distill 精簡流程、harden 補齊例外狀態 |
| 調整呈現 | layout 版面、adapt 響應式、typeset 排版、colorize 色彩、animate 動態 |
| 調整強度與收尾 | bolder 強調、quieter 收斂、polish 檢查整條操作路徑 |

規劃、評估或僅要求建議時保持唯讀。按影響排序，列出檔案位置、操作情境、證據與改善建議。
只有明確要求實作才修改指定範圍。保留 index.html 單檔離線能力、照片隱私與輸出不變量。
參考文件中的 polish 指回上表的本機檢查。以可用的離線測試和合成素材驗證修改，
分開說明原始碼推論、實測結果與未驗證項目。用繁體中文回覆。
