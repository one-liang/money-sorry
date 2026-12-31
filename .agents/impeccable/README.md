# money-sorry 的 Impeccable 離線版

來源是 [pbakaus/impeccable 的 Codex 目錄](https://github.com/pbakaus/impeccable/tree/98b3a9d307d5e2477bac5fba66b557c8728bf3ad/.agents/skills/impeccable)，版本 4.13.22。保留上游 [Apache 2.0 授權](LICENSE) 與 [第三方聲明](NOTICE.md)。未納入原生平台指南或瀏覽器擴充套件。

在含此提交的分支開啟新 Codex 任務，輸入「$impeccable audit 請唯讀檢查 studio.html」。只有一個專案技能，15 份參考文件供不同任務使用。入口和介面設定已改寫為明確呼叫的離線版。clarify、distill、quieter 保留原文，其餘參考文件在首行標示取用範圍，去除行尾空白。

上游入口需要原生引擎，啟動器可能下載並執行檔案。此版排除腳本、引擎、掛鉤、子代理、線上目錄、遙測與更新機制。無自動偵測、即時編輯、截圖量測或 init 工作流。audit 僅供人工逐項檢閱。不要以官方安裝器覆蓋這份修改版。

## 還原與校驗

從包含此安裝的 Git 提交取回完整目錄，無須安裝依賴。在目標分支確認兩個目錄均不存在，將 REV 設為含此安裝的提交，再從專案根目錄執行。

```sh
test ! -e .agents/impeccable && test ! -e .agents/skills/impeccable &&
git restore --source="${REV:?}" --staged --worktree -- .agents/impeccable .agents/skills/impeccable &&
sha256sum -c .agents/impeccable/SHA256SUMS
```

UPSTREAM.sha256 記錄改寫或節錄前的原檔。若另有上述固定提交的官方工作樹，將 SRC 設為其絕對路徑，再比對。

```sh
manifest="$PWD/.agents/impeccable/UPSTREAM.sha256"
(cd "${SRC:?}" && sha256sum -c "$manifest")
```
