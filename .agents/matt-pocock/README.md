# money-sorry 的 Matt Pocock 技能

來源為 [mattpocock/skills](https://github.com/mattpocock/skills/tree/558baad362af1352fb24c7998d758ba15ed8d581/skills)，固定版本 `558baad362af1352fb24c7998d758ba15ed8d581`。授權見 [LICENSE](LICENSE)。將上游 `skills/<類別>/<名稱>/` 原檔放在 `.agents/skills/<名稱>/`，保留同層技能引用及所有附檔。模板只作參考，未給執行權限。

| 上游類別 | 安裝 / 總數 | 未啟用的項目與理由 |
| --- | --- | --- |
| engineering | 19 / 20 | wizard 的範本會將輸入的 Stripe 金鑰寫入 GitHub Secrets |
| productivity | 7 / 7 | 無 |
| in-progress | 7 / 9 | claude-handoff 會把對話摘要交給 Claude 背景代理。ea 會自行委派並發佈規格及工單 |
| misc | 3 / 3 | 無 |

排除的三個目錄不放入專案。ask-matt 仍會介紹上游的 wizard，請略過該建議。software-factory 上游只有 Markdown，沒有 agents/openai.yaml。

## 使用與驗證

在包含這次提交的分支開新 Codex 任務，從專案根目錄用 `$tdd` 或 `$grill-me` 指名技能。這些檔案由 Git 追蹤，不用另跑安裝器。原本的 skills-lock.json 仍管理設計技能。若從基準分支套用本地交付的補丁，先在乾淨的新分支執行下列命令。若檔案已存在或已包含提交，請勿重套。

```sh
git apply --check /path/to/money-sorry-skills.patch &&
git apply --index /path/to/money-sorry-skills.patch
```

從專案根目錄執行 `sha256sum -c .agents/matt-pocock/SHA256SUMS`，應通過技能目錄內 107 個檔案與 MIT 授權。用 Codex app-server 的 `skills/list` 指定專案根目錄並設 `forceReload=true`，預期新增 36 個 scope 為 repo、enabled 為 true 的技能，另保留 cloud-delivery。

## 使用界線

安裝沒有授權任何外部操作。未初始化工單系統。code-review、implement-spec、to-spec、to-tickets、triage、wayfinder 等流程涉及工單時，先確認追蹤方式及授權。setup-matt-pocock-skills 可能建立遠端標籤，git-guardrails-claude-code 會設定 Claude hook，均未執行。若日後要使用，先取得對應授權。improve-codebase-architecture 的報告範本引用外部 CDN，機密資料勿直接套用。
