## MODIFIED Requirements

### Requirement: 匯入功能的隱私界線

新版 SHALL 在 JAN 欄位附近顯示查詢範圍，服務與資料流詳列於 README.md。舊版保留原使用說明。送出內容 MUST 僅限於 JAN 代碼、amiami 的商品編號與公開網址。使用者自己的照片、遮罩編輯、構圖調整與輸出結果 MUST NOT 以任何形式離開瀏覽器。

#### Scenario: 新版的匯入提示

- **WHEN** 新版 JAN 欄位待機
- **THEN** 顯示對外查詢的資料範圍並關聯輸入欄位與匯入鍵，進度或錯誤優先顯示，不需展開說明區塊

#### Scenario: 舊版的說明

- **WHEN** 展開舊版使用說明
- **THEN** 仍可讀到經過的外部服務與照片不會送出之說明
