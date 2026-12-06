# LINE OA 已讀工具

給 LINE 官方帳號網頁版（`https://chat.line.biz/*`）使用的 Userscript，協助管理已讀狀態、群組已讀成員與未回覆提醒。

## 一鍵安裝 / 自動更新

1. 在瀏覽器安裝 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)。
2. 點擊下方連結即可安裝（腳本已設定 `@downloadURL` / `@updateURL`，日後發布新版本會自動更新）：

👉 **[點此安裝 `line-oa-read-tools.user.js`](https://raw.githubusercontent.com/NeilLee93/line-oa-read-tools/main/line-oa-read-tools.user.js)**

## 功能

- **隱藏已讀**：點開聊天室時攔截 `markAsRead`，可於標題列隨時切換「隱藏已讀：開／關」、按「檢查不讀」驗證，或手動按「送出已讀」。
- **群組「讀到這裡」標記**：監聽 SSE 已讀事件，在群組訊息下方標示誰已讀到該則訊息。
- **聊天室列表「點開未回」提醒**：
  - 客戶最後一則訊息已讀但尚未回覆時，顯示紅標「點開未回」。
  - 客戶僅回貼圖或「謝謝／收到／了解」等道謝確認類訊息時，改顯示灰標「可能不用回」。
  - 可於聊天室標題列點「解除紅標」手動略過提醒（客戶再傳新訊息會自動恢復）。
- **同事名單管理（本機儲存，不進程式碼）**：
  - 群組中若已有同事用個人 LINE 回覆，即不顯示「點開未回」。
  - 點擊標題列 **「同事名單 (N)」** 可編輯、**匯入檔案**（`.json` 或每行一個名稱的 `.txt`）或 **匯出檔案**（`line-oa-staff-names.json`）。
  - 名單僅儲存於瀏覽器本機 `localStorage`，更新腳本不會清除。

## 同事名單檔案格式

支援 JSON 物件、JSON 陣列，或純文字（每行一個名稱）：

```json
{
  "staffNames": [
    "同事A",
    "同事B"
  ]
}
```
