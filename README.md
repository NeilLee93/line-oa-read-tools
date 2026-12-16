# LINE OA 已讀工具

給 LINE 官方帳號網頁版（`https://chat.line.biz/*`）使用的 Userscript，協助客服人員管理已讀狀態、查看誰在幾點已讀，並提醒尚未回覆的聊天室。

---

## 功能特色

- **隱藏已讀**：點開聊天室時攔截 `markAsRead`。工具列的「隱藏已讀」按鈕顯示目前狀態並可切換，需要時按「送出已讀」；齒輪選單的「檢查不讀」可驗證。
- **送出訊息自動已讀**：主動送出訊息後自動送出已讀，避免「已回覆但客戶仍看到未讀」；預設開啟，可在齒輪選單開關。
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
| `lra:autoReadOnSend` | 送出訊息自動已讀開關 |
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

## 資安與資料處理說明

### 一句話結論

腳本只在使用者自己的瀏覽器裡執行，只和 LINE 自己的伺服器連線，**不連到 Claude、Anthropic 或任何第三方網站**，也不含任何 AI 功能。

### 與 AI（Claude）的關係

- Claude 只是**開發時**用來協助撰寫程式碼的工具，跟用編輯器寫程式一樣；寫好的腳本裡沒有任何呼叫 AI 的程式碼。
- 同事安裝、使用腳本時，客戶訊息**不會**傳給 Claude 或其他 AI 服務。
- 開發測試時，曾由 AI 操作瀏覽器登入**測試用官方帳號**，確認功能是否正常。這段期間 AI 看得到該測試帳號畫面上的內容（聊天室列表與測試訊息）。正式帳號、正式客戶的對話不在測試範圍內。

### 腳本會連到哪裡

腳本只有下列網路請求，全部是 LINE 官方帳號網頁本來就會呼叫的 LINE API，沿用使用者自己的登入狀態：

| 請求 | 用途 | 何時發生 |
|---|---|---|
| `GET chat.line.biz/api/v1/csrfToken` | 取得 LINE 網頁的防偽 token | 建立即時連線、送出已讀前 |
| `POST chat.line.biz/api/v1/bots/{帳號}/streamingApiToken` | 取得即時事件連線的憑證（LINE 網頁本身也這樣做） | 開啟網頁時 |
| `chat-streaming-api.line.biz/api/v2/sse`（EventSource） | 接收已讀、新訊息、收回等即時事件 | 網頁開著時 |
| `GET chat.line.biz/api/v1/bots/{帳號}/chats/{聊天室}` | 讀取聊天室最後已讀時間 | 按「檢查不讀」時 |
| `GET chat.line.biz/api/v1/bots/{帳號}/chats/{聊天室}/members` | 讀取群組成員名稱 | 開啟群組時 |
| `GET chat.line.biz/api/v3/bots/{帳號}/chats/{聊天室}/messages` | 讀取最近訊息，判斷是否已回覆、已讀到哪 | 開啟聊天室、列表更新時 |
| `PUT chat.line.biz/api/v2/bots/{帳號}/chats/{聊天室}/markAsRead` | 送出已讀 | 使用者按「送出已讀」時，或「送出訊息自動已讀」開啟且使用者主動送出訊息時 |

腳本不會傳送訊息、不會修改客戶資料或帳號設定，也沒有任何程式碼把資料送到 `line.biz` 以外的網域。

另外，腳本會**攔截** LINE 網頁本身的 `markAsRead` 請求（這就是「隱藏已讀」），改回傳假的成功結果。這只會讓請求不送出，不會多送任何東西。

### 資料存在哪裡

- 所有資料都存在**使用者這台電腦的瀏覽器** `localStorage`（各 key 見上方「本機儲存」表），不會上傳，同事之間也不共用。
- 「保存收回內容」會在本機暫存客戶訊息文字：一般訊息保留 48 小時，已收回的保留 30 天。不需要時可從齒輪選單關閉，關閉後就不再記錄新訊息。
- 能使用這台電腦、這個瀏覽器設定檔的人，可以透過開發者工具看到這些資料，安全程度等同 LINE 網頁本身的登入狀態。共用電腦請注意。
- 要清除全部資料：在 `chat.line.biz` 開啟開發者工具（F12）→ Application → Local Storage，刪除 `lra:` 開頭的項目。

### 權限

- `@match https://chat.line.biz/*`：只在 LINE 官方帳號網頁執行，其他網站完全不載入。
- `@grant none`：不使用 Tampermonkey 的特殊權限（例如跨網域請求 `GM_xmlhttpRequest`）。腳本受瀏覽器同源政策限制，權限和 LINE 網頁本身相同。

### 如何自行查證

1. **看原始碼**：全部程式碼在單一檔案 `line-oa-read-tools.user.js`，未壓縮、未混淆，可直接閱讀。搜尋 `fetch`、`EventSource`、`XMLHttpRequest`、`http` 就能找出所有網路行為。
2. **看實際連線**：開啟 `chat.line.biz` → F12 → Network 分頁，使用一段時間。所有請求的網域都應該是 `line.biz` 相關網域。

### 自動更新的風險與控管

- 腳本設有 `@updateURL`，Tampermonkey 會定期從本 GitHub repo 下載新版。也就是說，**能修改這個 repo 的人就能改變所有人執行的程式碼**。
- 控管方式（擇一）：
  - 在 Tampermonkey 中關閉本腳本的「檢查更新」，每次由主管或 IT 審閱新版程式碼後再手動更新。
  - 由公司 fork 本 repo 到公司帳號，安裝公司版本，改版需經內部審核才合併。
- 每次改版的內容都記錄在 [CHANGELOG.md](CHANGELOG.md)，也可以在 GitHub 的 commit 紀錄逐行比對差異。

---

## 相依套件 / 技術棧

| 名稱 | 用途 |
|---|---|
| Tampermonkey / Violentmonkey | 執行 Userscript |
| LINE OA Chat 內部 API（`/api/v1`、`/api/v3`） | 讀取聊天室、成員與訊息 |
| Server-Sent Events（`chat-streaming-api.line.biz`） | 接收已讀、收回等即時事件 |

版本變更請見 [CHANGELOG.md](CHANGELOG.md)。
