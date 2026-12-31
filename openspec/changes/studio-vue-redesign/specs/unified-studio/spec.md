## ADDED Requirements

### Requirement: 可操作的批次工作台

Studio SHALL 保留原四組操作、預覽和說明，並支援鍵盤選檔、逐張預覽與觸控跳轉。

#### Scenario: 空白與錯誤

- **WHEN** 尚無圖片或無法解碼
- **THEN** 空白時可用鍵盤選檔，錯誤時呈現原因，無可輸出項目時停用下載

#### Scenario: 切換與輸出

- **WHEN** 匯入多張、取消勾選並切換上一張或下一張
- **THEN** 顯示目前位置，保留構圖和遮罩，下載張數只含勾選且可處理的照片

#### Scenario: 靜態交付

- **WHEN** 以 HTTP 服務根目錄或建置結果的子路徑
- **THEN** 三頁均可開啟並使用相對資源，index.html 仍可單檔開啟，Studio 在 file 協定提供本機伺服器說明
