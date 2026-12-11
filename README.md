# LINE OA 已讀工具

給 LINE 官方帳號網頁版（`https://chat.line.biz/*`）使用的 Userscript，協助客服人員管理已讀狀態、查看誰在幾點已讀，並提醒尚未回覆的聊天室。

---

## 功能特色

- **隱藏已讀**：點開聊天室時攔截 `markAsRead`。工具列的「隱藏已讀」按鈕顯示目前狀態並可切換，需要時按「送出已讀」；齒輪選單的「檢查不讀」可驗證。
- **已讀標示與時間**：監聽 SSE 已讀事件，在訊息下方標示對方讀到哪裡、幾點讀的（一對一顯示「已讀 時間」，群組顯示「名字 時間」）。
- **聊天室列表「點開未回」提醒**：
  - 客戶最後一則訊息已讀但尚未回覆時，顯示紅標「點開未回」。
  - 客戶僅回貼圖或「謝謝／收到／了解」等道謝確認類訊息時，改顯示灰標「可能不用回」。
  - 客戶收回訊息、且已讀後，不顯示提醒。
  - 聊天室有提醒時，工具列會出現「解除紅標」，可手動略過（客戶再傳新訊息會自動恢復）。
- **同事名單管理（本機儲存，不進程式碼）**：群組中若已有同事用個人 LINE 回覆，即不顯示提醒；從齒輪選單開啟，可編輯、匯入、匯出。
- **保存收回內容**：腳本先在本機記下客戶訊息，客戶收回後，訊息仍顯示在聊天室原本的位置並標示「已收回」，可隨時關閉。
- **更新內容提示**：版本更新後首次開啟會跳出更新內容；標題列的版本按鈕可隨時查看更新紀錄。

---

## 系統需求

| 項目 | 需求 |
|---|---|
| 瀏覽器 | Chrome、Edge 或其他 Chromium 瀏覽器、Firefox |
| 擴充功能 | [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/) |
| 帳號 | 可登入 LINE 官方帳號網頁版（`chat.line.biz`）的管理員帳號 |

---

## 快速啟動

1. 在瀏覽器安裝 Tampermonkey 或 Violentmonkey。
2. 點擊下方連結安裝（腳本已設定 `@downloadURL` / `@updateURL`，日後發布新版本會自動更新）：

👉 **[點此安裝 `line-oa-read-tools.user.js`](https://raw.githubusercontent.com/NeilLee93/line-oa-read-tools/main/line-oa-read-tools.user.js)**

3. 開啟 `https://chat.line.biz/`，點進任一聊天室，標題下方會出現工具列。

---

## 設定說明

### 同事名單檔案格式

從工具列齒輪選單點 **「同事名單」** 可匯入檔案。支援 JSON 物件、JSON 陣列，或純文字（每行一個名稱）：

```json
{
  "staffNames": [
    "同事A",
    "同事B"
  ]
}
```

### 本機儲存（`localStorage`）

| Key | 用途 |
|---|---|
| `lra:hideRead` | 隱藏已讀開關 |
| `lra:staffNames` | 同事名單 |
| `lra:wm:{bot}:{chat}` | 各成員讀到的位置 |
| `lra:msg:{bot}:{chat}` | 客戶訊息暫存（供顯示收回前內容） |
| `lra:showUnsent` | 保存收回內容開關 |
| `lra:unsent:{bot}:{chat}` | 客戶收回的訊息 id |
| `lra:dismiss:{bot}:{chat}` | 手動解除紅標的時間 |
| `lra:seenVersion` | 上次看過更新內容的版本 |

更新腳本不會清除這些資料。

---

## 注意事項 / 已知限制

- **已讀時間**來自訊息 API 與即時事件，只標得到目前載入範圍內的訊息。
- **收回內容**只救得回腳本在收回前看過的訊息（收到時網頁開著，或之後補抓得到）；內容只存在本機瀏覽器，一般訊息保留 48 小時、已收回的保留 30 天。
- 已讀紀錄存在各自的瀏覽器，同事之間不共用。
- 伺服器沒有記錄是哪位管理員點開聊天室，「點開未回」只能標出時間。
- 收回訊息的判斷依 LINE 網頁版的資料格式推測；若 LINE 改版導致判斷失效，可先用「解除紅標」處理。

---

## 相依套件 / 技術棧

| 名稱 | 用途 |
|---|---|
| Tampermonkey / Violentmonkey | 執行 Userscript |
| LINE OA Chat 內部 API（`/api/v1`、`/api/v3`） | 讀取聊天室、成員與訊息 |
| Server-Sent Events（`chat-streaming-api.line.biz`） | 接收已讀、收回等即時事件 |

版本變更請見 [CHANGELOG.md](CHANGELOG.md)。
