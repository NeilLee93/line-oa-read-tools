// ==UserScript==
// @name         LINE OA 已讀工具
// @namespace    neil.line-oa-read-tools
// @version      0.11.0
// @description  LINE 官方帳號網頁聊天：進聊天室不送出已讀（送出訊息時自動已讀，可開關）；群組訊息下方標示誰讀到這裡；聊天室列表標示「點開未回」（道謝／收到類改灰標、客戶收回訊息不提醒，支援自訂與匯入同事名單，可手動解除）；顯示對方已讀時間；可選擇群組，在檔案過期前自動下載到本機資料夾；更新後顯示更新內容。
// @author       NeilLee93
// @homepageURL  https://github.com/NeilLee93/line-oa-read-tools
// @supportURL   https://github.com/NeilLee93/line-oa-read-tools/issues
// @downloadURL  https://raw.githubusercontent.com/NeilLee93/line-oa-read-tools/main/line-oa-read-tools.user.js
// @updateURL    https://raw.githubusercontent.com/NeilLee93/line-oa-read-tools/main/line-oa-read-tools.user.js
// @match        https://chat.line.biz/*
// @run-at       document-start
// @sandbox      raw
// @grant        none
// ==/UserScript==

(function () {
  "use strict";
  if (window.__lraLoaded) return;
  window.__lraLoaded = true;

  const LS = window.localStorage;
  // 改版時同步更新 @version、VERSION 與 CHANGES（最新放最前面）
  const VERSION = "0.11.0";
  const CHANGES = [
    { v: "0.11.0", date: "2026-12-22", items: [
      "重新整理「群組檔案備份」視窗：最上方直接用開關決定要不要備份這個群組，檔案和已開啟的群組分成兩個分頁，說明收進「使用說明」",
      "檔案清單按日期分組，標出類型、時間和大小，並可只看圖片、影音或檔案",
      "已開啟的群組會顯示檔案數和占用空間，大的排前面，方便決定要停掉哪些",
    ] },
    { v: "0.10.0", date: "2026-12-22", items: [
      "「群組檔案備份」改成逐一選擇群組：只備份你開啟的群組，不再一次備份全部",
      "更新後所有群組都是未開啟，原本開著備份的人請到要備份的群組，從 ⚙ 選單重新開啟；已經存下來的檔案會保留",
    ] },
    { v: "0.9.0", date: "2026-12-22", items: [
      "新增「群組檔案備份」（預設關閉，從 ⚙ 選單開啟）：群組的檔案 1 週、圖片和影音 2 週就會過期，開啟後會趁過期前自動存到你指定的本機資料夾",
      "運作方式等於自動幫你按聊天室裡的「下載」：只下載你的帳號本來就能下載的檔案，不會取得額外資料，已經過期的也救不回來",
      "檔案直接存進資料夾，不佔用瀏覽器空間；網頁上只顯示誰、什麼時候、傳了什麼，按「開啟」就能看備份檔",
      "只在網頁開著時運作，請至少每週開一次；備份保留 1 年後自動刪除",
    ] },
    { v: "0.8.1", date: "2026-12-18", items: [
      "修正群組已讀標示偶爾出現同一人、同一時間重複兩次的問題",
    ] },
    { v: "0.8.0", date: "2026-12-16", items: [
      "新增「送出訊息自動已讀」：主動送出訊息（文字、貼圖、檔案等）後自動送出已讀，預設開啟，可在 ⚙ 選單開關",
    ] },
    { v: "0.7.2", date: "2026-12-15", items: [
      "修正我們剛送出的訊息被誤判成「客戶收回」、以收回泡泡顯示的問題（舊的誤判紀錄會自動清掉）",
      "修正收回泡泡下方多出客戶過去訊息的問題",
    ] },
    { v: "0.7.1", date: "2026-12-11", items: [
      "修正收回的訊息有時跑到當天最上方（日期列下、接著較早的訊息），不在原本位置的問題",
    ] },
    { v: "0.7.0", date: "2026-12-11", items: [
      "客戶收回訊息、且我們已讀後，聊天室列表不再顯示紅標「點開未回」",
      "訊息下方顯示對方幾點已讀（一對一聊天顯示「已讀 時間」，群組顯示「名字 時間」）",
      "更新後自動顯示這次更新內容；標題列新增版本按鈕，可隨時查看更新紀錄",
      "保存客戶訊息：客戶收回後，訊息仍顯示在聊天室原本的位置，並標示「已收回」（可用「保存收回內容」按鈕關閉）",
      "工具列重新整理：常用功能留在外面，檢查不讀、同事名單、保存收回內容、更新紀錄收進 ⚙ 選單；解除紅標只在有提醒時出現",
      "收回的訊息只留一個看得到內容的泡泡，不再重複顯示 LINE 原本的「已收回訊息」提示",
      "修正即時連線重複建立、每個事件收到兩次的問題",
    ] },
    { v: "0.6.0", date: "2026-12-06", items: [
      "新增同事名單管理：可編輯、匯入、匯出，名單只存在本機瀏覽器",
      "新增自動更新連結",
    ] },
    { v: "0.4.0", date: "2026-12-04", items: [
      "客戶只回貼圖或「謝謝／收到／了解」時改顯示灰標「可能不用回」",
      "新增「解除紅標」按鈕",
    ] },
    { v: "0.3.1", date: "2026-12-04", items: [
      "群組訊息下方標示誰已讀到這裡",
      "聊天室列表新增「點開未回」提醒",
    ] },
    { v: "0.2.0", date: "2026-12-03", items: ["初始版本：點開聊天室不送出已讀、記錄群組已讀"] },
  ];
  const KEY_HIDE = "lra:hideRead";
  const KEY_AUTO_READ = "lra:autoReadOnSend";
  const isMarkAsRead = (u) => /\/markAsRead(\?|$)/.test(String(u || ""));
  const botOfUrl = (u) => (String(u || "").match(/\/bots\/(U[0-9a-f]{32})\//) || [])[1];
  const chatOfUrl = (u) => (String(u || "").match(/\/chats\/([UCR][0-9a-f]{32})\//) || [])[1];
  const isSendMessage = (method, url) => {
    if (String(method || "GET").toUpperCase() !== "POST") return false;
    const u = String(url || "");
    if (/unsen/i.test(u)) return false;
    return /\/api\/v\d+\/bots\/U[0-9a-f]{32}(?:\/chats\/[UCR][0-9a-f]{32}\/(?:messages(?:\/[^/?]*send[^/?]*)?|send[^/?]*)|\/messages\/[^/?]*send[^/?]*)(?:\?|$)/i.test(u);
  };
  function chatOfBody(body) {
    if (!body) return null;
    if (typeof body === "string") {
      const m = body.match(/"chatId"\s*:\s*"([UCR][0-9a-f]{32})"/);
      return m ? m[1] : null;
    }
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      const v = body.get("chatId");
      if (typeof v === "string" && /^[UCR][0-9a-f]{32}$/.test(v)) return v;
      for (const val of body.values()) {
        if (typeof val === "string") {
          const m = val.match(/"chatId"\s*:\s*"([UCR][0-9a-f]{32})"/);
          if (m) return m[1];
        }
      }
      return null;
    }
    if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
      const v = body.get("chatId");
      return v && /^[UCR][0-9a-f]{32}$/.test(v) ? v : null;
    }
    return null;
  }
  function sendTarget(url, body) {
    const r = route();
    const bot = botOfUrl(url) || r?.bot;
    const chat = chatOfUrl(url) || chatOfBody(body) || r?.chat;
    return bot && chat ? { bot, chat } : null;
  }
  const hideRead = () => LS.getItem(KEY_HIDE) !== "0"; // 預設開啟
  const autoReadOnSend = () => LS.getItem(KEY_AUTO_READ) !== "0"; // 預設開啟
  const log = (...a) => console.debug("[LRA]", ...a);
  const blocked = {}; // chatId -> 本次開網頁後攔截次數

  // ---------- 擋掉 markAsRead、偵測主動送出訊息 ----------
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__lraMethod = m;
    this.__lraUrl = u;
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (hideRead() && isMarkAsRead(this.__lraUrl)) {
      const c = chatOfUrl(this.__lraUrl);
      if (c) blocked[c] = (blocked[c] || 0) + 1;
      log("blocked", this.__lraUrl);
      // 回假的 200，讓網頁以為成功
      const fake = { readyState: 4, status: 200, statusText: "OK", responseText: "{}", response: "{}" };
      for (const [k, v] of Object.entries(fake)) Object.defineProperty(this, k, { value: v, configurable: true });
      setTimeout(() => {
        for (const t of ["readystatechange", "load", "loadend"]) this.dispatchEvent(new Event(t));
      }, 0);
      return;
    }
    if (autoReadOnSend() && isSendMessage(this.__lraMethod, this.__lraUrl)) {
      const target = sendTarget(this.__lraUrl, body);
      if (target) {
        this.addEventListener("load", () => {
          if (this.status >= 200 && this.status < 300) scheduleAutoRead(target.bot, target.chat);
        }, { once: true });
      }
    }
    return origSend.apply(this, arguments);
  };
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input && input.url;
    const method = (init && init.method) || (input && typeof input !== "string" && !(input instanceof URL) && input.method) || "GET";
    if (hideRead() && isMarkAsRead(url)) {
      const c = chatOfUrl(url);
      if (c) blocked[c] = (blocked[c] || 0) + 1;
      log("blocked(fetch)", url);
      return Promise.resolve(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    }
    const target = autoReadOnSend() && isSendMessage(method, url) ? sendTarget(url, init && init.body) : null;
    const resPromise = origFetch.apply(this, arguments);
    if (target) {
      resPromise.then((res) => { if (res && res.ok) scheduleAutoRead(target.bot, target.chat); }, () => {});
    }
    return resPromise;
  };

  // ---------- 共用 ----------
  const route = () => {
    const m = location.pathname.match(/^\/(U[0-9a-f]{32})(?:\/chat\/([UCR][0-9a-f]{32}))?/);
    return m ? { bot: m[1], chat: m[2] || null } : null;
  };
  const isGroup = (chat) => chat && chat[0] !== "U";
  const api = async (path, opt = {}) => {
    const r = await origFetch(path, { credentials: "include", ...opt });
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return r.json();
  };
  const csrf = () => api("/api/v1/csrfToken");
  const fmt = (ts) => {
    const d = new Date(ts), p = (n) => String(n).padStart(2, "0");
    const today = new Date().toDateString() === d.toDateString();
    return (today ? "" : `${d.getMonth() + 1}/${d.getDate()} `) + `${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function toast(msg, ms = 2500) {
    const t = el("div", "position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#333;color:#fff;padding:8px 14px;border-radius:6px;font-size:13px;z-index:99999;max-width:80vw", msg);
    document.body.appendChild(t); setTimeout(() => t.remove(), ms);
  }

  // ---------- 群組誰已讀（SSE chatRead 帶 userId） ----------
  // 儲存：lra:wm:{bot}:{chat} = { userId: watermark }；lra:lastId:{bot} = SSE 最後事件 id
  const wmKey = (bot, chat) => `lra:wm:${bot}:${chat}`;
  const getWm = (bot, chat) => JSON.parse(LS.getItem(wmKey(bot, chat)) || "{}");
  // watermark 是對方已讀當下的時間，所以同時就是「幾點已讀」
  function saveRead(bot, chat, userId, wm) {
    if (!userId || userId === bot) return;
    const o = getWm(bot, chat);
    if (!o[userId] || o[userId] < wm) { o[userId] = wm; LS.setItem(wmKey(bot, chat), JSON.stringify(o)); }
  }

  // ---------- 客戶收回的訊息 ----------
  // 收回的訊息有時從訊息列表消失，有時留著但帶收回標記；兩種都要處理。
  // 也記下 SSE 收回事件的訊息 id：lra:unsent:{bot}:{chat} = [messageId]
  const unsentKey = (bot, chat) => `lra:unsent:${bot}:${chat}`;
  const getUnsent = (bot, chat) => new Set(JSON.parse(LS.getItem(unsentKey(bot, chat)) || "[]"));
  function saveUnsent(bot, chat, id) {
    if (!chat || !id) return;
    const s = getUnsent(bot, chat);
    s.add(String(id));
    LS.setItem(unsentKey(bot, chat), JSON.stringify([...s].slice(-50)));
  }
  const isUnsendEvent = (d) => /unsen/i.test(d.subEvent || "") || /unsen/i.test((d.payload && d.payload.type) || "");
  const unsentIdOf = (p) => p.messageId || (p.unsend && p.unsend.messageId) || (p.message && p.message.id) || p.id;
  function isUnsentMsg(m, ids) {
    const msg = m.message || {};
    if (ids.has(String(msg.id))) return true;
    // 不看訊息文字，避免客戶打的字剛好含 unsend
    const meta = JSON.stringify({ ...m, message: { ...msg, text: undefined } });
    return /unsen/i.test(meta);
  }

  // ---------- 保存收回前的內容 ----------
  // 腳本看過的客戶訊息先存在本機；之後被收回就拿存下的內容顯示。
  // 沒看過的（收到時網頁沒開、也沒補抓到）就救不回來。
  // LINE 只能收回 24 小時內的訊息，所以一般訊息只留 48 小時；已收回的留 30 天。
  // lra:msg:{bot}:{chat} = { messageId: { t: 時間, s: 傳送者 userId, x: 內容, r: 已收回 } }
  const KEY_SHOW_UNSENT = "lra:showUnsent";
  const showUnsent = () => LS.getItem(KEY_SHOW_UNSENT) !== "0"; // 預設開啟
  const msgKey = (bot, chat) => `lra:msg:${bot}:${chat}`;
  const getMsgs = (bot, chat) => { try { return JSON.parse(LS.getItem(msgKey(bot, chat)) || "{}"); } catch { return {}; } };
  function putMsgs(bot, chat, o) {
    const now = Date.now();
    for (const [id, v] of Object.entries(o)) if (now - v.t > (v.r ? 30 : 2) * 86400e3) delete o[id];
    try { LS.setItem(msgKey(bot, chat), JSON.stringify(o)); } catch (e) { log("cache full", e); }
  }
  function msgText(msg) {
    if (msg.type === "text") return String(msg.text || "").slice(0, 1000);
    const names = { sticker: "貼圖", image: "圖片", video: "影片", audio: "語音", file: "檔案", location: "位置" };
    const extra = msg.fileName || msg.title || msg.address || "";
    return `[${names[msg.type] || msg.type || "訊息"}]${extra ? " " + extra : ""}`;
  }
  // 只存客戶（非官方帳號）傳的、還沒收回的訊息
  function cacheMsgs(bot, chat, items, unsentIds) {
    if (!showUnsent() || !chat) return;
    const o = getMsgs(bot, chat);
    let changed = false;
    for (const m of items) {
      const msg = m.message;
      if (m.type !== "message" || !msg || !msg.id || o[msg.id] || isUnsentMsg(m, unsentIds)) continue;
      if (!m.source?.userId || m.source.userId === bot) continue;
      if (Date.now() - m.timestamp > 2 * 86400e3) continue;
      o[msg.id] = { t: m.timestamp, s: m.source?.userId || "", x: msgText(msg) };
      changed = true;
    }
    if (changed) putMsgs(bot, chat, o);
  }
  // 找出收回的訊息：列表裡帶收回標記的，或存過、在列表涵蓋的時間範圍內卻不見了的
  function findRecalled(bot, chat, items, unsentIds) {
    const o = getMsgs(bot, chat);
    const msgItems = items.filter((m) => m.message && m.message.id);
    if (!msgItems.length) return [];
    const ids = new Set(msgItems.map((m) => String(m.message.id)));
    const oldest = Math.min(...msgItems.map((m) => m.timestamp));
    let changed = false;
    for (const m of msgItems) {
      const id = m.message.id;
      // 舊版會把我們自己送出的訊息也存起來；列表裡看得到它其實不是客戶訊息，就刪掉
      if (o[id] && (m.type !== "message" || m.source?.userId === bot)) { delete o[id]; changed = true; continue; }
      if (o[id] && !o[id].r && isUnsentMsg(m, unsentIds)) { o[id].r = 1; changed = true; }
    }
    for (const [id, v] of Object.entries(o)) {
      if (!v.s || v.s === bot) { delete o[id]; changed = true; continue; } // 沒有傳送者或是官方帳號自己的，不是客戶訊息
      if (!v.r && (unsentIds.has(id) || (v.t >= oldest && !ids.has(id)))) { v.r = 1; changed = true; }
    }
    if (changed) putMsgs(bot, chat, o);
    return Object.entries(o).filter(([, v]) => v.r).map(([id, v]) => ({ id, ...v })).sort((a, b) => a.t - b.t);
  }

  // 伺服器只接受真實存在的事件 id 做補抓（自己算的時間戳 id 會被拒）。
  // 所以第一次安裝只能從現在開始記錄；之後用存下的 lastId 補回離線期間的事件。
  let es = null, esBot = null, retry = 0, connecting = false;
  async function connectSse(bot) {
    // 主迴圈每秒呼叫；連線建立要等 API，期間不能再開第二條，否則每個事件都會收到兩次
    if ((es || connecting) && esBot === bot) return;
    if (es) es.close();
    esBot = bot;
    connecting = true;
    try {
      const c = await csrf();
      const t = await api(`/api/v1/bots/${bot}/streamingApiToken`, {
        method: "POST", headers: { [c.headerName]: c.token, "content-type": "application/json" }, body: "{}",
      });
      const stored = LS.getItem(`lra:lastId:${bot}`);
      const lastId = stored || t.lastEventId || "";
      const base = (t.streamingApiBaseUrl || "https://chat-streaming-api.line.biz").replace(/\/$/, "");
      const url = `${base}/api/v2/sse?token=${encodeURIComponent(t.streamingApiToken)}&deviceType=&clientType=PC&pingSecs=20&lastEventId=${lastId}`;
      let gotAny = false;
      es = new EventSource(url);
      es.onopen = () => { gotAny = true; };
      es.addEventListener("chat", (ev) => {
        retry = 0; gotAny = true;
        if (ev.lastEventId) LS.setItem(`lra:lastId:${bot}`, ev.lastEventId);
        let d; try { d = JSON.parse(ev.data); } catch { return; }
        // 除錯用：最近 30 筆事件，可在主控台看 window.__lraSse
        (window.__lraSse ||= []).push(d); if (window.__lraSse.length > 30) window.__lraSse.shift();
        const p = d.payload || {};
        if (d.subEvent === "chatRead" && p.read) {
          saveRead(bot, d.chatId, p.source && p.source.userId, p.read.watermark);
        } else {
          // 新訊息、收回等事件：讓列表重新判斷要不要提醒
          if (isUnsendEvent(d)) saveUnsent(bot, d.chatId, unsentIdOf(p));
          // 只有客戶傳來的訊息才存；我們自己送出的（messageSent 等）不能當成客戶訊息存，否則會被誤判成「客戶收回」
          else if (p.message && p.message.id && (p.type || d.subEvent) === "message" && p.source?.userId !== bot) cacheMsgs(bot, d.chatId, [{ type: "message", timestamp: p.timestamp || d.timestamp || Date.now(), source: p.source, message: p.message }], getUnsent(bot, d.chatId));
          if (p.message) bkOnMessage(bot, d.chatId, p.message);
          delete stateCache[bot + d.chatId];
          log("sse", d.subEvent, d.chatId);
        }
        if (route()?.chat === d.chatId) scheduleRefresh();
      });
      es.addEventListener("ping", (ev) => { if (ev.lastEventId) LS.setItem(`lra:lastId:${bot}`, ev.lastEventId); });
      es.onerror = () => {
        // token 過期或斷線：關掉後重連。
        // 連線一次都沒成功、又用了存下的 id，代表那個 id 已失效（太舊），丟掉改從現在開始。
        if (!gotAny && stored) LS.removeItem(`lra:lastId:${bot}`);
        es.close(); es = null;
        setTimeout(() => connectSse(bot), Math.min(30000, 2000 * 2 ** retry++));
      };
      log("SSE connected", bot, "from", lastId);
      connecting = false;
    } catch (e) {
      connecting = false;
      log("SSE failed", e); es = null;
      setTimeout(() => connectSse(bot), Math.min(30000, 2000 * 2 ** retry++));
    }
  }

  const memberCache = {};
  async function members(bot, chat) {
    const k = bot + chat;
    if (!memberCache[k] || Date.now() - memberCache[k].at > 5 * 60e3) {
      const j = await api(`/api/v1/bots/${bot}/chats/${chat}/members`);
      memberCache[k] = { at: Date.now(), list: j.list || [] };
    }
    return memberCache[k].list;
  }

  // ---------- 標題列按鈕 ----------
  const openedAt = {}; // chatId -> 這次點開的時間（檢查不讀用）
  const btnCss = "font-size:12px;padding:2px 8px;border-radius:4px;cursor:pointer;white-space:nowrap;border:1px solid ";
  let noRecordNames = [];

  async function sendMarkAsRead(bot, chat) {
    const c = await csrf();
    // 這支 API 只接受 PUT（POST 會回 405）
    return origFetch(`/api/v2/bots/${bot}/chats/${chat}/markAsRead`, {
      method: "PUT", credentials: "include",
      headers: { [c.headerName]: c.token, "content-type": "application/json" }, body: "{}",
    });
  }

  const autoReadTimers = {};
  function scheduleAutoRead(bot, chat) {
    if (!autoReadOnSend() || !bot || !chat) return;
    const k = bot + chat;
    clearTimeout(autoReadTimers[k]);
    autoReadTimers[k] = setTimeout(async () => {
      delete autoReadTimers[k];
      if (!autoReadOnSend()) return;
      try {
        const res = await sendMarkAsRead(bot, chat);
        log("auto markAsRead", chat, res.status);
      } catch (e) {
        log("auto markAsRead failed", chat, e);
      }
    }, 300);
  }

  async function markCurrentRead() {
    const r = route();
    if (!r?.chat) return;
    const res = await sendMarkAsRead(r.bot, r.chat);
    toast(res.ok ? "已送出已讀（重新整理後未讀標示才會消失）" : `送出失敗：HTTP ${res.status}`);
  }

  async function checkHidden() {
    const r = route();
    if (!r?.chat) return;
    if (!hideRead()) { toast("「隱藏已讀」目前是關閉的，點開聊天室會正常送出已讀。", 4000); return; }
    try {
      const c = await api(`/api/v1/bots/${r.bot}/chats/${r.chat}`);
      const n = blocked[r.chat] || 0, opened = openedAt[r.chat];
      if (!c.lastReadAt || c.lastReadAt < opened) {
        const how = n ? `這次攔截 ${n} 次已讀` : "這次網頁沒有送出已讀要求（點開前就沒有未讀）";
        toast(`✔ 不讀正常：${how}，伺服器最後已讀時間仍是 ${c.lastReadAt ? fmt(c.lastReadAt) : "無"}（你在 ${fmt(opened)} 點開）`, 5000);
      } else {
        toast(`✘ 伺服器最後已讀是 ${fmt(c.lastReadAt)}，晚於你點開的 ${fmt(opened)}。可能是腳本沒擋到，或剛好有其他同事點開。（這次攔截 ${n} 次）`, 7000);
      }
    } catch (e) { toast("檢查失敗：" + e.message); }
  }

  // 工具列分三層（功能性極簡：拿掉雜訊，但常用功能不藏）：
  // 1. 常駐：隱藏已讀狀態、送出已讀（只有隱藏已讀開著才需要）
  // 2. 情境：解除紅標只在這個聊天室有提醒時出現；無已讀紀錄人數只在群組有時顯示
  // 3. ⚙ 選單：檢查不讀、同事名單、送出訊息自動已讀、保存收回內容、更新紀錄這些偶爾才用的
  function injectStyle() {
    if (document.getElementById("lra-style")) return;
    const st = document.createElement("style");
    st.id = "lra-style";
    st.textContent = `
      .lra-bar{display:flex;gap:6px;align-items:center;margin-top:6px;font-size:12px;min-height:24px}
      .lra-btn{height:24px;padding:0 10px;border:1px solid #d9d9d9;border-radius:12px;background:#fff;color:#333;font-size:12px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}
      .lra-btn:hover{background:#f5f5f5}
      .lra-btn[hidden]{display:none}
      .lra-dot{width:8px;height:8px;border-radius:50%;background:#bbb}
      .lra-on .lra-dot{background:#06c755}
      .lra-on{border-color:#06c755;color:#06a648}
      .lra-danger{color:#e53935;border-color:#f2b8b5}
      .lra-gear{width:24px;padding:0;justify-content:center;font-size:14px;color:#666}
      .lra-info{color:#999;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:auto}
      .lra-menu{position:fixed;inset:auto;margin:0;padding:4px 0;border:1px solid #e0e0e0;border-radius:8px;background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.15);min-width:210px;font-size:13px;color:#222}
      .lra-menu button{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;padding:7px 14px;border:0;background:none;font-size:13px;color:#222;cursor:pointer;text-align:left}
      .lra-menu button:hover{background:#f5f5f5}
      .lra-menu .lra-sub{color:#999;font-size:12px}
      .lra-menu hr{border:0;border-top:1px solid #eee;margin:4px 0}
      .lra-switch{width:30px;height:16px;border-radius:8px;background:#ccc;position:relative;flex:none}
      .lra-switch::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:left .15s}
      .lra-switch.on{background:#06c755}
      .lra-switch.on::after{left:16px}
    `;
    document.head.appendChild(st);
  }
  function menuItem(label, sub, onclick) {
    const b = el("button");
    b.append(el("span", "", label));
    if (sub) b.append(sub);
    b.onclick = onclick;
    return b;
  }
  function buildMenu(gear) {
    const menu = el("div");
    menu.className = "lra-menu";
    menu.setAttribute("popover", "");
    const hide = () => menu.hidePopover?.();
    const check = menuItem("檢查不讀", el("span", "", ""), () => { hide(); checkHidden(); });
    check.title = "確認點開這個聊天室後，伺服器沒有記成已讀";
    const staff = menuItem("同事名單", el("span", ""), () => { hide(); openStaffModal(); });
    staff.lastChild.className = "lra-sub lra-staff-n";
    const arSw = el("span"); arSw.className = "lra-switch lra-autoread-sw";
    const autoRead = menuItem("送出訊息自動已讀", arSw, () => { LS.setItem(KEY_AUTO_READ, autoReadOnSend() ? "0" : "1"); paintToggle(); });
    autoRead.title = "主動送出訊息後自動送出已讀（即使隱藏已讀開啟）";
    const sw = el("span"); sw.className = "lra-switch lra-unsent-sw";
    const unsent = menuItem("保存收回內容", sw, () => { LS.setItem(KEY_SHOW_UNSENT, showUnsent() ? "0" : "1"); paintToggle(); scheduleRefresh(); });
    unsent.title = "保存客戶訊息，收回後仍顯示原本內容（只存在本機瀏覽器）";
    const bkSub = el("span"); bkSub.className = "lra-sub lra-bk-state";
    const backup = menuItem("群組檔案備份", bkSub, () => { hide(); openBackupModal(); });
    backup.title = "選擇要備份的群組，趁過期前自動把檔案和圖片下載到本機資料夾";
    const verSub = el("span", "", `v${VERSION}`); verSub.className = "lra-sub";
    const ver = menuItem("更新紀錄", verSub, () => { hide(); openChangelog(null); });
    menu.append(check, staff, autoRead, unsent, backup, el("hr"), ver);
    // 選單在最上層顯示，打開時對齊到齒輪按鈕右下
    menu.addEventListener("toggle", (e) => {
      if (e.newState !== "open") return;
      const r = gear.getBoundingClientRect();
      menu.style.top = `${r.bottom + 4}px`;
      menu.style.left = `${Math.max(8, r.right - menu.offsetWidth)}px`;
    });
    gear.popoverTargetElement = menu;
    return menu;
  }
  // 目前聊天室在列表上有沒有提醒標籤
  function currentFlagged() {
    const chat = route()?.chat;
    if (!chat) return false;
    for (const li of document.querySelectorAll(".list-group-item-chat")) {
      const p = li.__vue__?.chatModel?.payload;
      if (p && p.chatId === chat) return !!li.querySelector(".lra-flag");
    }
    return false;
  }
  function ensureToolbar() {
    // 放在聊天室標題下方另起一行，不擠掉原本的標題與圖示
    const title = document.querySelector("#content-secondary .sub-header h4");
    const host = title && title.closest(".border-bottom");
    if (!host) return;
    injectStyle();
    let bar = host.querySelector(":scope > .lra-bar");
    if (!bar) {
      bar = el("div");
      bar.className = "lra-bar";
      const toggle = el("button");
      toggle.className = "lra-btn lra-toggle";
      toggle.append(el("span"), el("span"));
      toggle.firstChild.className = "lra-dot";
      toggle.onclick = () => { LS.setItem(KEY_HIDE, hideRead() ? "0" : "1"); paintToggle(); };
      const mark = el("button", "", "送出已讀");
      mark.className = "lra-btn lra-mark-btn";
      mark.title = "手動讓客戶看到已讀";
      mark.onclick = markCurrentRead;
      const dismiss = el("button", "", "解除紅標");
      dismiss.className = "lra-btn lra-danger lra-dismiss";
      dismiss.title = "不用回這個聊天室；客戶再傳訊息會重新提醒";
      dismiss.onclick = dismissCurrent;
      const bkBtn = el("button", "", "恢復檔案備份");
      bkBtn.className = "lra-btn lra-danger lra-bk-resume";
      bkBtn.title = "群組檔案備份暫停中，按一下重新授權資料夾";
      bkBtn.onclick = bkResume;
      const info = el("span");
      info.className = "lra-info";
      const gear = el("button");
      gear.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
      gear.className = "lra-btn lra-gear";
      gear.title = "更多功能與設定";
      bar.append(toggle, mark, dismiss, bkBtn, info, gear, buildMenu(gear));
      host.appendChild(bar);
    }
    paintToggle();
    paintStaffBtn();
    const dismiss = bar.querySelector(".lra-dismiss"), flagged = currentFlagged();
    if (dismiss.hidden === flagged) dismiss.hidden = !flagged;
    const bkBtn = bar.querySelector(".lra-bk-resume"), bkPaused = bkEnabled() && ["none", "prompt", "error"].includes(bkState);
    if (bkBtn.hidden === bkPaused) bkBtn.hidden = !bkPaused;
    const bkSub = bar.querySelector(".lra-bk-state"), bkR = route();
    const bkTxt = !isGroup(bkR?.chat) ? "一對一不備份" : !bkOn(bkR.bot, bkR.chat) ? "這個群組未開啟" : bkPaused ? "暫停" : "這個群組已開啟";
    if (bkSub.textContent !== bkTxt) bkSub.textContent = bkTxt;
    const info = bar.querySelector(".lra-info");
    const txt = isGroup(route()?.chat) && noRecordNames.length ? `無已讀紀錄 ${noRecordNames.length} 人` : "";
    if (info.textContent !== txt) { info.textContent = txt; info.title = noRecordNames.join("、"); }
  }
  function paintToggle() {
    const t = document.querySelector(".lra-bar .lra-toggle");
    if (!t) return;
    const on = hideRead();
    t.classList.toggle("lra-on", on);
    t.lastChild.textContent = on ? "隱藏已讀" : "已讀照常送出";
    t.title = on ? "點開聊天室不會讓客戶看到已讀。按一下關閉" : "點開聊天室會照常送出已讀。按一下開啟隱藏已讀";
    const m = document.querySelector(".lra-bar .lra-mark-btn");
    if (m && m.hidden === on) m.hidden = !on;
    const arSw = document.querySelector(".lra-autoread-sw");
    if (arSw) arSw.classList.toggle("on", autoReadOnSend());
    const sw = document.querySelector(".lra-unsent-sw");
    if (sw) sw.classList.toggle("on", showUnsent());
  }
  function paintStaffBtn() {
    const b = document.querySelector(".lra-staff-n");
    if (!b) return;
    const txt = `${staffNames.length} 人`;
    if (b.textContent !== txt) b.textContent = txt;
  }

  // ---------- 訊息下方「讀到這裡」 ----------
  // 已讀時間只能從安裝後、且網頁開著（或之後補抓得到）的已讀事件得知；沒記到時間就只標名字。
  let marks = {}; // messageId -> [「名字 時間」]
  let recalled = []; // 目前聊天室收回的訊息 [{ id, t, s, x }]
  let msgTimes = {}; // 目前聊天室 messageId -> 時間，用來把收回的訊息插回原位
  let refreshSeq = 0;
  async function refresh() {
    const r = route();
    // 兩次 refresh 可能同時在等 API（網路慢、SSE 事件接連進來）。
    // 結果先算在區域變數，只有最後一次 refresh 能寫回，否則兩次都把標示推進同一份 marks，同一人會出現兩次。
    const seq = ++refreshSeq;
    const newMarks = {}, newNoRecord = [], newMsgTimes = {};
    let newRecalled = [];
    if (!r?.chat) { marks = {}; noRecordNames = []; recalled = []; msgTimes = {}; return; }
    try {
      const group = isGroup(r.chat);
      const [list, msgs] = await Promise.all([
        group ? members(r.bot, r.chat) : [{ userId: r.chat, name: "已讀" }], // 一對一聊天的 chatId 就是客戶的 userId
        api(`/api/v3/bots/${r.bot}/chats/${r.chat}/messages`),
      ]);
      if (route()?.chat !== r.chat || seq !== refreshSeq) return;
      const wm = getWm(r.bot, r.chat);
      // 訊息 API 也帶有 chatRead 事件（watermark 就是已讀當下的時間），補上腳本沒即時收到的已讀
      for (const m of msgs.list || []) {
        const u = m.type === "chatRead" && m.source?.userId, w = m.read?.watermark;
        if (u && w && u !== r.bot && !(wm[u] >= w)) { wm[u] = w; saveRead(r.bot, r.chat, u, w); }
      }
      const items = (msgs.list || []).filter((m) => m.message && m.message.id).sort((a, b) => a.timestamp - b.timestamp);
      for (const m of items) newMsgTimes[m.message.id] = m.timestamp;
      if (showUnsent()) {
        const unsentIds = getUnsent(r.bot, r.chat);
        newRecalled = findRecalled(r.bot, r.chat, msgs.list || [], unsentIds);
        cacheMsgs(r.bot, r.chat, msgs.list || [], unsentIds);
        if (group) for (const x of newRecalled) x.name = (list.find((u) => u.userId === x.s) || {}).name;
      }
      const seen = new Set(); // 成員 API 若重複列出同一人，只標一次
      for (const u of list) {
        if (u.userId === r.bot || seen.has(u.userId)) continue;
        seen.add(u.userId);
        const w = wm[u.userId];
        if (!w) { if (group) newNoRecord.push(u.name); continue; }
        let target = null;
        for (const m of items) if (m.timestamp <= w) target = m; else break;
        const label = `${u.name} ${fmt(w)}`; // watermark 就是已讀時間
        if (target) (newMarks[target.message.id] ||= []).push(label); // 比載入範圍還舊的就不標
      }
    } catch (e) { log("refresh failed", e); }
    if (seq !== refreshSeq || route()?.chat !== r.chat) return;
    marks = newMarks; noRecordNames = newNoRecord; recalled = newRecalled; msgTimes = newMsgTimes;
    applyMarks();
    paintToggle();
  }
  let refreshTimer;
  const scheduleRefresh = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 500); };

  // 收回的訊息 LINE 會從畫面拿掉，所以照時間插回原本的位置，做成跟客戶訊息一樣的泡泡，加上「已收回」標示
  function recallBubble(x, template) {
    let b;
    if (template) {
      b = template.cloneNode(true);
      // 樣板可能是同一人連續好幾則訊息合在一起的區塊，只留第一則，否則會把客戶過去的訊息一起複製到收回泡泡下方
      for (const extra of [...b.querySelectorAll(".chat-body")].slice(1)) extra.remove();
      for (const n of b.querySelectorAll("[data-id]")) n.removeAttribute("data-id");
      if (b.hasAttribute("data-id")) b.removeAttribute("data-id");
      b.querySelector(".chat-sub .dropdown")?.remove();
      b.querySelector(".chat-footer")?.replaceChildren();
      const main = b.querySelector(".chat-main");
      if (main) main.replaceChildren(el("div", "", ""));
      const time = [...b.querySelectorAll(".chat-sub span")].pop();
      if (time) time.textContent = ` ${fmt(x.t)} `;
    } else {
      b = el("div", "display:flex;margin:4px 8px");
      b.appendChild(el("div", "chat-main"));
    }
    const header = b.querySelector(".chat-header span");
    if (header && x.name) header.textContent = x.name;
    const main = b.querySelector(".chat-main");
    main.replaceChildren();
    const bubble = el("div", "border:1.5px dashed #fb8c00;background:#fff8ef;border-radius:16px;padding:6px 12px;max-width:480px;white-space:pre-wrap;word-break:break-word;color:#555");
    bubble.appendChild(el("div", "font-size:11px;color:#e65100;margin-bottom:2px", "已收回"));
    bubble.appendChild(el("div", "", x.x));
    main.appendChild(bubble);
    b.classList.add("lra-recall");
    b.dataset.msg = x.id;
    b.dataset.t = x.t;
    return b;
  }
  function applyRecalled() {
    const want = showUnsent() ? recalled : [];
    const ids = new Set(want.map((x) => x.id));
    for (const n of document.querySelectorAll(".lra-recall")) if (!ids.has(n.dataset.msg)) n.remove();
    const layout = document.querySelector("#chat-message-layout");
    if (!layout) return;
    if (!want.length) {
      for (const n of document.querySelectorAll("[data-lra-hidden]")) { n.style.display = ""; delete n.dataset.lraHidden; }
      return;
    }
    // 定位點：畫面上的訊息（時間來自訊息 API）與日期分隔列，依時間排序。
    // 日期列的 data-timestamp 不是當天 0 點，而是當天某則訊息的時間（可能比收回的訊息只早幾毫秒），
    // 直接拿來比會把收回的訊息排到日期列正下方，所以改用當天 0 點
    const dayStart = (t) => new Date(t).setHours(0, 0, 0, 0);
    const shown = [
      ...[...layout.querySelectorAll(".chat-body[data-id]")].map((body) => ({ host: body.closest(".chat"), t: msgTimes[body.dataset.id] })),
      ...[...layout.querySelectorAll(".chatsys-date[data-timestamp]")].map((d) => ({ host: d, t: dayStart(Number(d.dataset.timestamp)) })),
    ].filter((v) => v.host && v.t).sort((a, b) => a.t - b.t);
    if (!shown.length) return;
    const isOurs = (n) => n && /\blra-(mark|recall)\b/.test(n.className);
    for (const x of want) {
      const before = shown.filter((v) => v.t <= x.t).pop();
      let node = layout.querySelector(`.lra-recall[data-msg="${x.id}"]`);
      // 已經插過的也每次檢查位置：插入當下畫面可能還沒畫完（只有日期列可對），之後要移回正確位置
      if (node) {
        if (before) {
          let p = node.previousElementSibling;
          while (isOurs(p)) p = p.previousElementSibling;
          if (p === before.host) continue;
        } else {
          let n = node.nextElementSibling;
          while (isOurs(n)) n = n.nextElementSibling;
          if (n === shown[0].host) continue;
        }
      } else {
        // 同一位客戶的訊息當樣板，外觀才會跟原本一樣（頭像、名字）
        const tpl = (x.s && layout.querySelector(`.chat-header [data-sender-id="${x.s}"]`)?.closest(".chat"))
          || [...layout.querySelectorAll(".chat:not(.chat-reverse):not(.lra-recall)")].find((c) => c.querySelector(".chat-body[data-id]"));
        node = recallBubble(x, tpl);
      }
      if (before) {
        let anchor = before.host;
        // 跳過已讀標示與時間較早的收回訊息，維持時間順序
        while (isOurs(anchor.nextElementSibling) && anchor.nextElementSibling !== node
          && !(anchor.nextElementSibling.classList.contains("lra-recall") && Number(anchor.nextElementSibling.dataset.t) > x.t)) anchor = anchor.nextElementSibling;
        anchor.insertAdjacentElement("afterend", node);
      } else if (x.t >= shown[0].t - 86400e3) {
        shown[0].host.insertAdjacentElement("beforebegin", node);
      } else node.remove();
    }
    // 有了看得到內容的泡泡，就藏起 LINE 原本那行「已收回訊息」提示：每個泡泡對應它之後第一行還沒被認領的提示
    const notices = [...layout.querySelectorAll(".chatsys:not(.chatsys-date)")].filter((n) => /收回/.test(n.textContent));
    const claimed = new Set();
    for (const bub of layout.querySelectorAll(".lra-recall")) {
      const n = notices.find((x) => !claimed.has(x) && (bub.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (!n) continue;
      claimed.add(n);
      if (!n.dataset.lraHidden) { n.dataset.lraHidden = "1"; n.style.display = "none"; }
    }
    for (const n of notices) if (n.dataset.lraHidden && !claimed.has(n)) { n.style.display = ""; delete n.dataset.lraHidden; }
  }

  function applyMarks() {
    applyRecalled();
    for (const m of document.querySelectorAll(".lra-mark")) {
      const id = m.dataset.msg, want = marks[id] ? marks[id].join("、") : null;
      if (want !== m.textContent) m.remove();
    }
    for (const [id, names] of Object.entries(marks)) {
      const body = document.querySelector(`#chat-message-layout .chat-body[data-id="${id}"]`);
      const host = body && body.closest(".chat");
      if (!host) continue;
      if (document.querySelector(`.lra-mark[data-msg="${id}"]`)) continue;
      // 插在整則訊息的下一行
      const mine = host.classList.contains("chat-reverse");
      const m = el("div", `font-size:11px;color:#06c755;margin:-4px 8px 8px;text-align:${mine ? "right" : "left"}`, names.join("、"));
      m.className = "lra-mark";
      m.dataset.msg = id;
      host.insertAdjacentElement("afterend", m);
    }
  }

  // ---------- 判斷「可能不用回」 ----------
  // 整則訊息只由下列詞組成，且至少含一個 ACK_CORE 才算；單獨的「好」「OK」「可以」不算。
  const ACK_CORE = "謝謝|感謝|感恩|多謝|感溫|收到|了解|瞭解|明白|辛苦了";
  const ACK_FILL = "好的|好喔|好唷|好哦|好|okok|ok|ｏｋ|嗯嗯|嗯|恩恩|恩|非常|太|您們|你們|您|你|囉|喔|哦|唷|啦|耶|了|的|顧問|老師|回覆|協助|幫忙|說明|解答";
  const ACK_ALL = new RegExp(`^(?:${ACK_CORE}|${ACK_FILL})+$`);
  const ACK_HAS = new RegExp(ACK_CORE);
  function isAckText(text) {
    if (/[?？]/.test(text || "")) return false;
    const n = String(text || "")
      .replace(/@\S+\s*/g, "")
      .replace(/\([A-Za-z0-9 ]+\)/g, "") // LINE 內建表情的文字代碼
      .replace(/[\s~～!！.。,，、…^\-_（）()\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
      .toLowerCase();
    return ACK_HAS.test(n) && ACK_ALL.test(n);
  }
  const isAckMessage = (m) => m.type === "sticker" || (m.type === "text" && isAckText(m.text));

  // ---------- 同事名單管理（僅存於本機瀏覽器） ----------
  // 同事用個人 LINE 在群組回覆也算已回覆。名稱需完全相同（忽略空格、全半形、大小寫）。
  const KEY_STAFF = "lra:staffNames";
  const normName = (n) => String(n || "").normalize("NFKC").replace(/\s/g, "").toLowerCase();
  function cleanStaffList(arr) {
    const seen = new Set();
    const out = [];
    for (const item of arr || []) {
      const name = String(item || "").trim();
      const key = normName(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }
  function parseStaffText(raw) {
    const s = String(raw || "").trim();
    if (!s) return [];
    if (s[0] === "[" || s[0] === "{") {
      try {
        const parsed = JSON.parse(s);
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.staffNames) ? parsed.staffNames : null;
        if (arr) return cleanStaffList(arr);
      } catch { /* 退回純文字逐行解析 */ }
    }
    return cleanStaffList(s.split(/\r?\n/));
  }
  function loadStaffNames() {
    try {
      const parsed = JSON.parse(LS.getItem(KEY_STAFF) || "[]");
      return Array.isArray(parsed) ? cleanStaffList(parsed) : [];
    } catch { return []; }
  }
  let staffNames = loadStaffNames();
  let STAFF = new Set(staffNames.map(normName));
  function saveStaffNames(list) {
    staffNames = cleanStaffList(list);
    LS.setItem(KEY_STAFF, JSON.stringify(staffNames));
    STAFF = new Set(staffNames.map(normName));
    for (const k of Object.keys(stateCache)) delete stateCache[k];
    paintStaffBtn();
    applyListFlags();
  }
  function exportStaffFile(list) {
    const payload = JSON.stringify({ staffNames: cleanStaffList(list) }, null, 2) + "\n";
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "line-oa-staff-names.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function openStaffModal() {
    document.querySelector(".lra-modal")?.remove();
    const overlay = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px");
    overlay.className = "lra-modal";
    const card = el("div", "background:#fff;color:#222;border-radius:8px;padding:16px;width:min(440px,95vw);box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px;line-height:1.5");
    const heading = el("div", "font-size:15px;font-weight:600;margin-bottom:6px", "同事名單設定");
    const desc = el("div", "font-size:12px;color:#666;margin-bottom:10px", "群組中由下列同事用個人 LINE 回覆時，不顯示「點開未回」提醒。名單僅儲存在本機瀏覽器；每行一個名稱（忽略空格、全半形與大小寫）。");
    const ta = el("textarea", "width:100%;height:190px;box-sizing:border-box;padding:8px;border:1px solid #ccc;border-radius:4px;font-size:13px;resize:vertical;font-family:inherit");
    ta.placeholder = "每行輸入一個同事的 LINE 顯示名稱...";
    ta.value = staffNames.join("\n");

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,.txt,application/json,text/plain";
    fileInput.style.display = "none";
    fileInput.onchange = async () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!f) return;
      try {
        const list = parseStaffText(await f.text());
        if (!list.length) { toast("檔案中沒有有效的同事名稱", 3500); return; }
        ta.value = list.join("\n");
        saveStaffNames(list);
        toast(`已匯入並儲存 ${staffNames.length} 位同事名單`);
      } catch (e) {
        toast("匯入失敗：" + e.message, 4000);
      }
    };

    const close = () => {
      document.removeEventListener("keydown", onKey);
      overlay.remove();
    };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    overlay.onclick = (e) => { if (e.target === overlay) close(); };

    const footer = el("div", "display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap");
    const left = el("div", "display:flex;gap:6px");
    const right = el("div", "display:flex;gap:6px");
    const impBtn = el("button", btnCss + "#06c755;background:#fff;color:#06c755;padding:4px 10px", "匯入檔案");
    impBtn.onclick = () => fileInput.click();
    const expBtn = el("button", btnCss + "#aaa;background:#fff;color:#333;padding:4px 10px", "匯出檔案");
    expBtn.onclick = () => {
      const list = parseStaffText(ta.value);
      exportStaffFile(list);
      toast(`已匯出 ${list.length} 位同事名單（line-oa-staff-names.json）`);
    };
    const cancelBtn = el("button", btnCss + "#aaa;background:#fff;color:#333;padding:4px 12px", "取消");
    cancelBtn.onclick = close;
    const saveBtn = el("button", btnCss + "#06c755;background:#06c755;color:#fff;padding:4px 12px", "儲存");
    saveBtn.onclick = () => {
      saveStaffNames(parseStaffText(ta.value));
      close();
      toast(`已儲存 ${staffNames.length} 位同事名單`);
    };

    left.append(impBtn, expBtn);
    right.append(cancelBtn, saveBtn);
    footer.append(left, right);
    card.append(heading, desc, ta, fileInput, footer);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }
  async function staffIds(bot, chat) {
    if (!isGroup(chat) || !STAFF.size) return new Set(); // 一對一聊天只有客戶本人
    const list = await members(bot, chat).catch((e) => (log("members failed", e), []));
    return new Set(list.filter((u) => STAFF.has(normName(u.name))).map((u) => u.userId));
  }

  // 要檢查「上次回覆之後的所有客戶訊息」，不能只看最後一則。抓不到或範圍不夠一律當作要回。
  // 狀態：red = 要回；grey = 可能不用回；none = 同事已回或客戶已收回，不提醒。
  const stateCache = {}; // bot+chat -> { recv, state }
  function replyState(bot, chat, recv, sent) {
    const k = bot + chat;
    if (stateCache[k]?.recv === recv) return stateCache[k].state;
    const entry = (stateCache[k] = { recv, state: "red" });
    Promise.all([api(`/api/v3/bots/${bot}/chats/${chat}/messages`), staffIds(bot, chat)]).then(([j, staff]) => {
      const items = j.list || [];
      const unsentIds = getUnsent(bot, chat);
      cacheMsgs(bot, chat, items, unsentIds);
      const isStaff = (m) => m.type === "message" && staff.has(m.source?.userId);
      const staffAt = Math.max(0, ...items.filter(isStaff).map((m) => m.timestamp));
      const since = Math.max(sent, staffAt, ...items.filter((m) => m.type === "messageSent").map((m) => m.timestamp));
      const after = items.filter((m) => m.type === "message" && m.message && !isStaff(m) && m.timestamp > since);
      const pending = after.filter((m) => !isUnsentMsg(m, unsentIds));
      // 客戶收回：上次回覆後的客戶訊息全是收回的，或列表最新那則客戶訊息已經不見了
      const recvGone = !items.some((m) => m.type === "message" && m.timestamp >= recv);
      if (!pending.length && (after.length || recvGone)) {
        entry.state = "none";
        // 「最新訊息不見」也可能是列表還沒更新，一分鐘後再確認一次
        if (recvGone) setTimeout(() => { if (stateCache[k] === entry) delete stateCache[k]; }, 60e3);
        return;
      }
      if (!since || !items.some((m) => m.timestamp <= since)) return;
      if (!pending.length) { if (since === staffAt) entry.state = "none"; }
      else if (pending.every((m) => isAckMessage(m.message))) entry.state = "grey";
    }).catch((e) => { delete stateCache[k]; log("reply check failed", e); });
    return entry.state;
  }

  // ---------- 手動解除紅標 ----------
  // 記下解除時間；客戶之後再傳訊息就會重新提醒。只存在這個瀏覽器。
  const dismissKey = (bot, chat) => `lra:dismiss:${bot}:${chat}`;
  function dismissCurrent() {
    const r = route();
    if (!r?.chat) return;
    LS.setItem(dismissKey(r.bot, r.chat), String(Date.now()));
    applyListFlags();
    toast("已解除此聊天室的提醒；客戶再傳訊息會重新提醒。");
  }

  // ---------- 聊天室列表「點開未回」 ----------
  // 客戶最後一則訊息之後：有人點開（lastReadAt 較晚）、但官方帳號還沒回（lastSentAt 較早）。
  // 伺服器沒有記錄是哪位管理員點開的，只能標出時間。
  function applyListFlags() {
    const bot = route()?.bot;
    for (const li of document.querySelectorAll(".list-group-item-chat")) {
      const p = li.__vue__ && li.__vue__.chatModel && li.__vue__.chatModel.payload;
      if (!p) continue;
      // 列表資料的 lastSentAt / lastReceivedAt 不會即時更新，latestEvent 會，所以兩者取較新的
      const ev = p.latestEvent || {};
      const sent = Math.max(p.lastSentAt || 0, ev.type === "messageSent" ? ev.timestamp : 0);
      const recv = Math.max(p.lastReceivedAt || 0, ev.type === "message" ? ev.timestamp : 0);
      let flag = p.read && !p.done && !p.spam && recv > sent && p.lastReadAt >= recv;
      const chat = p.chatId || (li.querySelector('a[href*="/chat/"]')?.getAttribute("href") || "").split("/chat/")[1];
      if (flag && chat && Number(LS.getItem(dismissKey(bot, chat))) >= recv) flag = false;
      const state = flag && chat ? replyState(bot, chat, recv, sent) : "red";
      if (state === "none") flag = false;
      const ack = state === "grey";
      const txt = flag ? `${ack ? "可能不用回" : "點開未回"} ${fmt(p.lastReadAt)}` : "";
      let b = li.querySelector(".lra-flag");
      if (!txt) { if (b) b.remove(); continue; }
      if (b && b.textContent === txt) continue;
      if (!b) {
        const col = li.querySelector(".hide-on-collapse") || li;
        b = el("div", "font-size:11px;color:#fff;background:#e53935;border-radius:3px;padding:0 5px;display:inline-block;margin-top:2px");
        b.className = "lra-flag";
        col.appendChild(b);
      }
      b.textContent = txt;
      b.style.background = ack ? "#9e9e9e" : "#e53935";
    }
  }

  // ---------- 群組檔案自動備份 ----------
  // 群組的檔案 1 週、圖片／影音 2 週就過期。這裡等於自動幫使用者按聊天室裡的「下載」，趁過期前存到指定的本機資料夾。
  // 檔案邊下載邊寫進硬碟，一次一個，不放進記憶體或瀏覽器儲存空間；瀏覽器只記「誰、何時、傳了什麼、存在哪」。
  // IndexedDB lra-backup：
  //   kv    root:{n} = 資料夾 handle；curRoot = 目前用的 n；dir:{bot}:{chat} = 群組資料夾名；scan:{bot}:{chat} = { t }；lastClean
  //   items 每個檔案一筆，status：pending 待下載／done 已備份／gone 過期前沒備份到
  // 要備份的群組由使用者逐一開啟，沒開啟的一律不讀取也不下載：lra:backupChats = { "bot:chat": 群組名稱 }
  const KEY_BACKUP = "lra:backupChats";
  const BK_KEEP_DAYS = 365;
  const BK_LOOKBACK = 14 * 86400e3; // 最長的保存期限（圖片 2 週），再舊的必定已過期
  const BK_SCAN_EVERY = 30 * 60e3;
  const BK_KINDS = { image: "圖片", video: "影片", audio: "語音", file: "檔案" };
  const bkSupported = typeof window.showDirectoryPicker === "function" && !!window.indexedDB && !!navigator.locks;
  const bkSel = () => { try { return JSON.parse(LS.getItem(KEY_BACKUP)) || {}; } catch { return {}; } };
  const bkOn = (bot, chat) => bkSupported && `${bot}:${chat}` in bkSel();
  const bkEnabled = () => bkSupported && Object.keys(bkSel()).length > 0; // 至少開啟一個群組
  const bkChats = (bot) => Object.entries(bkSel()).filter(([k]) => k.startsWith(bot + ":")).map(([k, name]) => ({ chat: k.slice(bot.length + 1), name }));
  function bkSetOn(bot, chat, name) { // name 為 null 表示關閉
    const sel = bkSel();
    if (name === null) delete sel[`${bot}:${chat}`]; else sel[`${bot}:${chat}`] = name;
    LS.setItem(KEY_BACKUP, JSON.stringify(sel));
    bkRev++;
  }
  let bkRoot = null;       // { id, handle }
  let bkState = "init";    // init / none 沒選資料夾 / prompt 待授權 / ready / error
  let bkError = "";
  let bkMap = {}, bkMapFor = ""; // 目前聊天室 messageId -> item，給訊息下方標示用
  // 給備份視窗顯示進度：phase 為 "" 閒置／pick 等使用者選資料夾／wait 等其他分頁／scan 檢查中／save 下載中
  const bkProg = { phase: "", left: 0, at: 0, saved: 0, failed: 0 };
  let bkRev = 0; // 檔案紀錄有變動就加 1，備份視窗據此重畫清單
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let bkDbP = null;
  function bkDb() {
    return (bkDbP ||= new Promise((ok, no) => {
      const q = indexedDB.open("lra-backup", 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore("kv");
        const s = q.result.createObjectStore("items", { keyPath: "key" });
        s.createIndex("chat", ["bot", "chat", "t"]);
        s.createIndex("status", "status");
        s.createIndex("savedAt", "savedAt");
      };
      q.onsuccess = () => ok(q.result);
      q.onerror = () => { bkDbP = null; no(q.error); };
    }));
  }
  async function bkTx(store, mode, fn) {
    const db = await bkDb();
    return new Promise((ok, no) => {
      const tx = db.transaction(store, mode), q = fn(tx.objectStore(store));
      tx.oncomplete = () => ok(q && q.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  }
  const kvGet = (k) => bkTx("kv", "readonly", (s) => s.get(k));
  const kvSet = (k, v) => bkTx("kv", "readwrite", (s) => s.put(v, k));
  const itemGet = (k) => bkTx("items", "readonly", (s) => s.get(k));
  const itemPut = (v) => bkTx("items", "readwrite", (s) => s.put(v));
  const itemDel = (k) => bkTx("items", "readwrite", (s) => s.delete(k));
  const bkByStatus = (st) => bkTx("items", "readonly", (s) => s.index("status").getAll(st));
  const bkByChat = (bot, chat) => bkTx("items", "readonly", (s) => s.index("chat").getAll(IDBKeyRange.bound([bot, chat, 0], [bot, chat, Infinity])));

  const RW = { mode: "readwrite" };
  async function bkInit() {
    try {
      const id = await kvGet("curRoot");
      const handle = id && await kvGet(`root:${id}`);
      if (!handle) { bkState = "none"; return; }
      bkRoot = { id, handle };
      bkState = (await handle.queryPermission(RW)) === "granted" ? "ready" : "prompt";
      if (bkState === "prompt" && bkEnabled()) toast("群組檔案備份暫停中：請在聊天室標題下方按「恢復檔案備份」重新授權資料夾", 6000);
    } catch (e) { bkState = "error"; bkError = e.message; log("backup init failed", e); }
  }
  // 以下兩個都要由使用者點擊觸發，瀏覽器才准跳出選資料夾／授權視窗
  async function bkPickFolder() {
    let handle;
    const prev = bkProg.phase;
    bkProg.phase = "pick"; paintBkStatus();
    try { handle = await window.showDirectoryPicker({ id: "lra-backup", ...RW }); }
    catch (e) { if (e.name !== "AbortError") toast("無法使用這個資料夾：" + e.message, 5000); return false; }
    finally { if (bkProg.phase === "pick") bkProg.phase = bkBusy ? prev : ""; paintBkStatus(); }
    let id = 1;
    for (let h; (h = await kvGet(`root:${id}`)); id++) if (await h.isSameEntry(handle)) break;
    await kvSet(`root:${id}`, handle);
    await kvSet("curRoot", id);
    bkRoot = { id, handle }; bkState = "ready"; bkError = "";
    return true;
  }
  async function bkResume() {
    if (!bkRoot) return openBackupModal();
    try {
      if ((await bkRoot.handle.requestPermission(RW)) !== "granted") return toast("沒有取得資料夾權限，備份仍暫停");
      bkState = "ready"; bkError = "";
      bkKick();
      toast("已恢復群組檔案備份");
    } catch (e) { toast("無法恢復：" + e.message, 5000); }
  }

  // Windows 不允許的字元與保留檔名都換掉；檔名太長會超過路徑上限，截短時保留副檔名
  function safeName(s, max = 60) {
    let n = String(s || "").normalize("NFC").replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "_").trim();
    const ext = (n.match(/\.[A-Za-z0-9]{1,8}$/) || [""])[0];
    n = [...n.slice(0, n.length - ext.length)].slice(0, max).join("") + ext;
    n = n.replace(/^\.+/, "_").replace(/[. ]+$/, "");
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = "_" + n;
    return n || "_";
  }
  const bkExt = (mime) => ({ "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp", "video/mp4": ".mp4", "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/aac": ".aac", "audio/mpeg": ".mp3" })[String(mime || "").split(";")[0].trim()];
  const bkStamp = (t) => {
    const d = new Date(t), p = (n) => String(n).padStart(2, "0");
    return { day: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}${p(d.getMinutes())}` };
  };

  // 只讀訊息列表、記下待下載的檔案；不會送出已讀
  async function bkScanChat(bot, chat, name) {
    const scanKey = `scan:${bot}:${chat}`;
    const last = await kvGet(scanKey);
    const stop = Math.max(Date.now() - BK_LOOKBACK, last ? last.t - 60e3 : 0);
    const dirKey = `dir:${bot}:${chat}`;
    if (!(await kvGet(dirKey))) {
      // 群組改名後仍用同一個資料夾
      if (!name) name = (await api(`/api/v1/bots/${bot}/chats/${chat}`)).profile?.name;
      await kvSet(dirKey, `${safeName(name || "群組", 40)}_${chat.slice(-6)}`);
    }
    let back = "", newest = last ? last.t : 0, people = null;
    for (;;) {
      const j = await api(`/api/v3/bots/${bot}/chats/${chat}/messages` + (back ? `?backward=${encodeURIComponent(back)}` : ""));
      const list = j.list || [];
      for (const m of list) {
        newest = Math.max(newest, m.timestamp || 0);
        const msg = m.message, c = msg && msg.contentProvider;
        if (!c || c.type !== "line" || !c.contentHash || !BK_KINDS[msg.type]) continue;
        if (c.expired || c.expiredAt <= Date.now()) continue;
        const key = `${bot}:${msg.id}`;
        if (await itemGet(key)) continue;
        const ours = m.type === "messageSent";
        if (!ours) people ||= await members(bot, chat).catch(() => []);
        await itemPut({
          key, bot, chat, id: String(msg.id), t: m.timestamp, type: msg.type, name: msg.fileName || "", size: msg.fileSize || 0,
          sender: ours ? "官方帳號" : (people.find((u) => u.userId === m.source?.userId) || {}).name || "未知成員",
          hash: c.contentHash, expiresAt: c.expiredAt || 0, status: "pending", tries: 0, next: 0,
        });
      }
      if (!list.length || !j.backward || j.backward === back || Math.min(...list.map((m) => m.timestamp)) < stop) break;
      back = j.backward;
      await sleep(250);
    }
    // 整段都讀完才記進度，中途失敗下次會重讀
    await kvSet(scanKey, { t: newest });
  }
  async function bkScanAll(bot) {
    for (const { chat, name } of bkChats(bot)) {
      if (!bkOn(bot, chat)) continue; // 檢查途中被關掉
      try { await bkScanChat(bot, chat, name); }
      catch (e) { bkProg.failed++; log("backup scan failed", chat, e); if (/^429/.test(e.message)) throw e; }
      await sleep(100);
    }
  }

  // 資料夾本身有問題（被刪、權限被收回、硬碟滿）時整個停下來，其他錯誤只影響那一個檔案
  class BkFolderError extends Error {}
  async function bkSave(it) {
    const res = await origFetch(`https://chat-content.line.biz/bot/${it.bot}/${it.hash}`, { credentials: "include", cache: "no-store" });
    if (res.status === 404) return "gone";
    if (!res.ok || !res.body) throw new Error("HTTP " + res.status);
    const { day, time } = bkStamp(it.t), id6 = it.id.slice(-6);
    const ext = bkExt(res.headers.get("content-type"));
    const base = it.name || `${BK_KINDS[it.type]}_${id6}${ext || ""}`;
    let file = `${time}_${safeName(it.sender, 20)}_${safeName(base)}`;
    let dir, fh, dirs;
    try {
      dirs = [await kvGet(`dir:${it.bot}:${it.chat}`), day];
      dir = bkRoot.handle;
      for (const d of dirs) dir = await dir.getDirectoryHandle(d, { create: true });
      const exists = (n) => dir.getFileHandle(n).then(() => true, (e) => { if (e.name === "NotFoundError") return false; throw e; });
      const withId = (n) => n.replace(/(\.[A-Za-z0-9]{1,8})?$/, (x) => `_${it.id}${x}`);
      try { if (await exists(file)) file = withId(file); fh = await dir.getFileHandle(file, { create: true }); }
      catch (e) {
        if (e.name !== "TypeError") throw e; // 瀏覽器不准建立的檔案類型（例如 .lnk），改副檔名存
        file += ".file";
        if (await exists(file)) file = withId(file);
        fh = await dir.getFileHandle(file, { create: true });
      }
    } catch (e) { res.body.cancel().catch(() => {}); throw new BkFolderError(e.message); }
    try {
      await res.body.pipeTo(await fh.createWritable());
      const size = (await fh.getFile()).size;
      if (it.size && size !== it.size) throw new Error(`大小不符 ${size}/${it.size}`);
      it.size = size;
    } catch (e) {
      await dir.removeEntry(file).catch(() => {});
      if (["NotAllowedError", "NotFoundError", "QuotaExceededError", "NoModificationAllowedError"].includes(e.name)) throw new BkFolderError(e.message);
      throw e;
    }
    it.root = bkRoot.id; it.dirs = dirs; it.file = file;
    return "done";
  }
  async function bkDrain() {
    // 沒開啟的群組不下載；連同檢查進度一起清掉，之後再開啟會重新檢查最近 2 週
    const pending = await bkByStatus("pending");
    for (const it of pending) {
      if (bkOn(it.bot, it.chat)) continue;
      await itemDel(it.key);
      await bkTx("kv", "readwrite", (s) => s.delete(`scan:${it.bot}:${it.chat}`));
      bkMapFor = ""; bkRev++;
    }
    const queue = pending.filter((it) => bkOn(it.bot, it.chat)).sort((a, b) => a.expiresAt - b.expiresAt); // 快過期的先下載
    bkProg.left = queue.length;
    if (queue.length) { bkProg.phase = "save"; bkRev++; }
    for (const it of queue) {
      bkProg.left = queue.length - queue.indexOf(it);
      if (!bkEnabled() || bkState !== "ready") return;
      if (!bkOn(it.bot, it.chat)) continue; // 下載途中被關掉
      if (it.next > Date.now() && !(it.expiresAt && it.expiresAt <= Date.now())) continue;
      try {
        it.status = it.expiresAt && it.expiresAt <= Date.now() ? "gone" : await bkSave(it);
        it.savedAt = Date.now();
        delete it.hash;
        if (it.status === "done") bkProg.saved++;
      } catch (e) {
        if (e instanceof BkFolderError) {
          bkState = (await bkRoot.handle.queryPermission(RW).catch(() => "")) === "prompt" ? "prompt" : "error";
          bkError = e.message;
          toast("群組檔案備份暫停：無法寫入資料夾（" + e.message + "）", 6000);
          return;
        }
        log("backup download failed", it.id, e);
        bkProg.failed++;
        it.tries++;
        it.next = Date.now() + Math.min(6 * 3600e3, 60e3 * 2 ** it.tries);
      }
      await itemPut(it);
      bkMapFor = ""; bkRev++;
      await sleep(200);
    }
  }
  // 滿 1 年的備份：只刪腳本自己存的檔案，資料夾裡其他檔案不動
  async function bkClean() {
    if (Date.now() - ((await kvGet("lastClean")) || 0) < 86400e3) return;
    const old = await bkTx("items", "readonly", (s) => s.index("savedAt").getAll(IDBKeyRange.upperBound(Date.now() - BK_KEEP_DAYS * 86400e3)));
    for (const it of old) {
      try {
        if (it.file) {
          const root = await kvGet(`root:${it.root}`);
          if (!root || (await root.queryPermission(RW)) !== "granted") continue; // 換過資料夾、舊的沒授權：留著
          const g = await root.getDirectoryHandle(it.dirs[0]), d = await g.getDirectoryHandle(it.dirs[1]);
          await d.removeEntry(it.file);
          await g.removeEntry(it.dirs[1]).catch(() => {}); // 日期資料夾空了才刪得掉
        }
      } catch (e) { if (e.name !== "NotFoundError") { log("backup clean failed", e); continue; } }
      await itemDel(it.key);
    }
    await kvSet("lastClean", Date.now());
  }

  // 同時只跑一輪；多個分頁用 Web Locks 排隊，不會重複下載
  let bkBusy = false, bkFullAt = 0, bkFullBot = "", bkTimer;
  const bkDirty = new Map(); // 有新檔案的群組：chat -> bot
  function bkKick() { bkFullAt = 0; bkTick(); }
  async function bkTick() {
    const bot = route()?.bot;
    if (!bot || !bkEnabled() || bkState !== "ready" || bkBusy) return;
    const full = bkFullBot !== bot || Date.now() - bkFullAt > BK_SCAN_EVERY;
    if (!full && !bkDirty.size) return;
    bkBusy = true;
    bkProg.phase = "wait";
    try {
      await navigator.locks.request("lra-backup", async () => {
        Object.assign(bkProg, { phase: "scan", saved: 0, failed: 0 });
        const dirty = [...bkDirty];
        bkDirty.clear();
        for (const [chat, b] of dirty) if (bkOn(b, chat)) await bkScanChat(b, chat).catch((e) => { bkProg.failed++; log("backup scan failed", chat, e); });
        if (full) {
          bkFullBot = bot; bkFullAt = Date.now();
          await bkScanAll(bot).catch((e) => { bkProg.failed++; log("backup scan failed", e); });
        }
        await bkDrain();
        if (full) await bkClean();
      });
    } catch (e) { bkProg.failed++; log("backup failed", e); }
    bkBusy = false;
    Object.assign(bkProg, { phase: "", left: 0, at: Date.now() });
    bkRev++;
  }
  // 即時事件：群組有新的檔案類訊息就排進去，等 3 秒讓連續傳的檔案一起處理
  function bkOnMessage(bot, chat, msg) {
    if (!bkOn(bot, chat) || !isGroup(chat) || !msg || !BK_KINDS[msg.type]) return;
    clearTimeout(bkTimer);
    bkTimer = setTimeout(() => { bkDirty.set(chat, bot); bkTick(); }, 3000);
  }

  // 用 blob 網址開啟的內容會被當成 LINE 網頁的一部分，HTML、SVG 等可執行程式的類型一律改為下載，不直接開
  const BK_INLINE = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", pdf: "application/pdf", txt: "text/plain;charset=utf-8", mp4: "video/mp4", mp3: "audio/mpeg", m4a: "audio/mp4" };
  async function bkOpen(it) {
    try {
      let d = await kvGet(`root:${it.root}`);
      if (!d || (await d.requestPermission(RW)) !== "granted") return toast("沒有備份資料夾的權限，無法開啟");
      for (const n of it.dirs) d = await d.getDirectoryHandle(n);
      const f = await (await d.getFileHandle(it.file)).getFile();
      const type = BK_INLINE[(it.file.split(".").pop() || "").toLowerCase()];
      const url = URL.createObjectURL(new Blob([f], { type: type || "application/octet-stream" }));
      const a = el("a");
      a.href = url;
      if (type) { a.target = "_blank"; a.rel = "noopener"; } else a.download = it.name || it.file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10 * 60e3);
    } catch (e) {
      toast(e.name === "NotFoundError" ? `找不到備份檔，可能已被移動或刪除：${it.dirs.join("\\")}\\${it.file}` : "開啟失敗：" + e.message, 6000);
    }
  }
  const bkLabel = (it) => it.status === "done" ? "已備份・開啟" : it.status === "gone" ? "過期前未備份到" : bkOn(it.bot, it.chat) ? "等待備份" : "未備份";
  // 訊息下方標示
  function applyBackupMarks() {
    const r = route(), k = r?.chat && isGroup(r.chat) && bkSupported ? r.bot + r.chat : "";
    if (k !== bkMapFor) {
      bkMapFor = k;
      if (!k) bkMap = {};
      else bkByChat(r.bot, r.chat).then((l) => { if (bkMapFor === k) bkMap = Object.fromEntries(l.map((x) => [x.id, x])); }, (e) => log("backup list failed", e));
    }
    for (const body of document.querySelectorAll("#chat-message-layout .chat-body[data-id]")) {
      const it = bkMap[body.dataset.id], old = body.querySelector(".lra-bk");
      if (!it) { old?.remove(); continue; }
      const txt = bkLabel(it);
      if (old && old.dataset.msg === it.id && old.textContent === txt) continue;
      old?.remove();
      const b = el("button", `display:block;border:0;background:none;padding:2px 4px;font-size:11px;color:${it.status === "done" ? "#06a648" : "#999"};cursor:${it.status === "done" ? "pointer" : "default"}`, txt);
      b.className = "lra-bk";
      b.dataset.msg = it.id;
      if (it.status === "done") {
        b.title = `${it.dirs.join("\\")}\\${it.file}`;
        b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); bkOpen(it); };
      }
      (body.querySelector(".chat-main") || body).appendChild(b);
    }
  }

  function bkStatusText() {
    const p = bkProg;
    if (p.phase === "pick") return "等待選擇資料夾：請在瀏覽器跳出的視窗中選擇並允許編輯，視窗可能要等一下才出現…";
    if (!bkEnabled() || bkState !== "ready") return "";
    if (p.phase === "wait") return "等待其他 LINE OA 分頁完成備份…";
    if (p.phase === "scan") return "檢查已開啟備份的群組有沒有新檔案…";
    if (p.phase === "save") return `下載中，剩 ${p.left} 個檔案…`;
    if (!p.at) return "準備檢查…";
    return `上次檢查 ${fmt(p.at)}：${p.saved ? `新備份 ${p.saved} 個檔案` : "沒有新檔案"}${p.failed ? `，${p.failed} 項失敗，之後會自動重試` : ""}`;
  }
  // 主迴圈每秒呼叫：更新備份視窗的狀態列，檔案紀錄有變動才重畫清單
  function paintBkStatus() {
    const s = document.querySelector(".lra-modal .lra-bk-status");
    if (!s) return;
    const txt = bkStatusText();
    if (s.textContent !== txt) { s.textContent = txt; s.style.color = bkProg.phase === "" && bkProg.failed ? "#e53935" : ""; }
    const ov = s.closest(".lra-modal");
    if (bkProg.phase !== "pick" && ov.lraRev !== bkRev) ov.lraPaint();
  }

  // 備份清單的顯示用工具
  const bkGroupOf = (it) => it.type === "video" || it.type === "audio" ? "av" : it.type;
  const bkBytes = (items) => items.reduce((n, it) => n + (it.status === "done" ? it.size || 0 : 0), 0);
  const bkSize = (n) => n >= 1 << 30 ? `${(n / 2 ** 30).toFixed(1)} GB` : n >= 1 << 20 ? `${(n / 2 ** 20).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
  const bkUsage = (items) => { const n = items.filter((it) => it.status === "done").length; return n ? `${n} 個檔案・${bkSize(bkBytes(items))}` : "尚無已備份的檔案"; };
  function bkDayLabel(t) {
    const d = new Date(t), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400e3);
    return `${days === 0 ? "今天　" : days === 1 ? "昨天　" : ""}${bkStamp(t).day}（${"日一二三四五六"[d.getDay()]}）`;
  }
  const BK_ICONS = {
    image: ["#1a73e8", '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 5-4 3 2 4-4 5 5"/>'],
    video: ["#8e44ad", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'],
    audio: ["#d35400", '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'],
    file: ["#5f6368", '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>'],
  };
  function bkIcon(it) {
    const [color, path] = BK_ICONS[it.type] || BK_ICONS.file, s = el("span", `flex:none;display:flex;color:${color}`);
    s.title = BK_KINDS[it.type] || "檔案";
    s.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    return s;
  }

  async function openBackupModal() {
    document.querySelector(".lra-modal")?.remove();
    const overlay = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px");
    overlay.className = "lra-modal";
    const card = el("div", "background:#fff;color:#222;border-radius:8px;padding:16px;width:min(520px,95vw);box-sizing:border-box;height:min(600px,85vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px;line-height:1.6");
    overlay.appendChild(card);
    const close = () => { document.removeEventListener("keydown", onKey); overlay.remove(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    document.body.appendChild(overlay);

    const btn = (text, onclick, main) => { const b = el("button", btnCss + (main ? "#06c755;background:#06c755;color:#fff;padding:4px 12px" : "#ccc;background:#fff;color:#333;padding:3px 10px"), text); b.onclick = onclick; return b; };
    const link = (text, onclick) => { const b = el("button", "border:0;background:none;padding:0;font-size:12px;color:#06a648;text-decoration:underline;cursor:pointer", text); b.onclick = onclick; return b; };
    const ellipsis = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    // 重畫時要保留的畫面狀態；一對一沒有檔案清單，直接看已開啟的群組
    let tab = isGroup(route()?.chat) ? "files" : "groups", helpOpen = false, choosing = false, filter = "all", names = {}, paintSeq = 0;
    const turnOn = async (r) => {
      if (bkRoot ? (await bkRoot.handle.requestPermission(RW).catch(() => "")) !== "granted" : !(await bkPickFolder())) return;
      bkState = "ready"; choosing = false;
      if (!names[r.chat]) await loadName(r);
      bkSetOn(r.bot, r.chat, names[r.chat] || "群組"); bkKick(); paint();
    };
    const loadName = (r) => api(`/api/v1/bots/${r.bot}/chats/${r.chat}`).then((j) => { names[r.chat] = j.profile?.name || ""; }, () => {});
    const paint = overlay.lraPaint = async () => {
      overlay.lraRev = bkRev;
      const r = route(), group = isGroup(r?.chat), seq = ++paintSeq;
      const rows = group && bkSupported ? (await bkByChat(r.bot, r.chat).catch(() => [])).reverse() : [];
      const here = group && bkOn(r.bot, r.chat), picked = r?.bot && bkSupported ? bkChats(r.bot) : [];
      if (tab === "groups" && picked.length) {
        await Promise.all(picked.map(async (p) => { p.items = await bkByChat(r.bot, p.chat).catch(() => []); }));
        picked.sort((a, b) => bkBytes(b.items) - bkBytes(a.items));
      }
      if (seq !== paintSeq) return; // 讀取期間又重畫過，以最後一次為準
      const top = card.querySelector(".lra-bk-list")?.scrollTop || 0;
      card.replaceChildren();

      const head = el("div", "display:flex;align-items:center;justify-content:space-between;margin-bottom:10px");
      const x = el("button", "border:0;background:none;font-size:20px;line-height:1;color:#666;cursor:pointer;padding:4px", "×");
      x.title = "關閉視窗"; x.setAttribute("aria-label", "關閉視窗"); x.onclick = close;
      head.append(el("div", "font-size:15px;font-weight:600", "群組檔案備份"), x);
      card.appendChild(head);

      if (!bkSupported) {
        card.appendChild(el("div", "color:#e53935", "這個瀏覽器不支援存到指定資料夾，請改用電腦版 Chrome 或 Edge。"));
        return;
      }

      // 這個群組的開關
      const box = el("div", "display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:8px;background:#f5f6f7");
      const label = el("div", "flex:1;min-width:0");
      label.append(
        el("div", "font-weight:600;" + ellipsis, group ? names[r.chat] || picked.find((p) => p.chat === r.chat)?.name || "這個群組" : "一對一聊天室不備份"),
        el("div", "font-size:12px;color:#666", !group ? "請點進要備份的群組，再從齒輪選單開啟" : here ? "檔案會在過期前自動存到你的資料夾" : "檔案 1～2 週會過期，開啟後自動存到你的資料夾"));
      box.appendChild(label);
      if (group) {
        const sw = el("button", "border:0;background:none;padding:6px;cursor:pointer"), knob = el("span", "display:block");
        knob.className = "lra-switch" + (here ? " on" : "");
        sw.className = "lra-bk-sw";
        sw.setAttribute("role", "switch"); sw.setAttribute("aria-checked", String(here)); sw.setAttribute("aria-label", "備份這個群組");
        sw.appendChild(knob);
        sw.onclick = () => {
          if (here) { bkSetOn(r.bot, r.chat, null); paint(); }
          else if (bkRoot) turnOn(r);
          else { choosing = !choosing; paint(); }
        };
        box.appendChild(sw);
      }
      card.appendChild(box);

      // 第一次開啟：先提醒再選資料夾
      if (choosing && !bkRoot) {
        const ask = el("div", "margin-top:8px;padding:10px 12px;border:1px solid #f0c36d;border-radius:8px;background:#fffaf0");
        ask.appendChild(el("div", "margin-bottom:8px", "請選擇存放檔案的資料夾。客戶檔案可能含個資，請避開 Google 雲端硬碟、OneDrive 等會同步的資料夾。"));
        ask.appendChild(btn("選擇資料夾並開始備份", () => turnOn(r), true));
        card.appendChild(ask);
      }

      // 資料夾與狀態
      const line = el("div", "display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap;margin-top:8px;font-size:12px;color:#666");
      if (bkRoot) line.append(el("span", "", `存到：${bkRoot.handle.name}`), link("更換", async () => { if (await bkPickFolder()) { bkKick(); paint(); } }));
      if (bkRoot && bkEnabled()) line.appendChild(el("span", "color:#ccc", "｜"));
      if (bkEnabled() && bkState !== "ready" && bkState !== "init") {
        line.appendChild(el("span", "color:#e53935;font-weight:600", bkState === "prompt" ? "備份暫停：需要重新授權資料夾" : `備份暫停：${bkError || "尚未選擇資料夾"}`));
        line.appendChild(bkRoot ? btn("恢復", async () => { await bkResume(); paint(); }, true) : btn("選擇資料夾", async () => { if (await bkPickFolder()) { bkKick(); paint(); } }, true));
      }
      const status = el("span");
      status.className = "lra-bk-status";
      line.appendChild(status);
      card.appendChild(line);

      const help = el("details", "margin-top:6px;font-size:12px;color:#666");
      help.open = helpOpen;
      help.ontoggle = () => { helpOpen = help.open; };
      const ul = el("ul", "margin:4px 0 0;padding-left:20px");
      for (const t of [
        "只備份你開啟的群組，其他群組不會下載。",
        "群組的檔案 1 週、圖片和影音 2 週後就會過期。開啟後，等於自動幫你按聊天室裡的「下載」；已經過期的救不回來。",
        "只在這個網頁開著時運作，請至少每週開一次。",
        `備份滿 ${BK_KEEP_DAYS} 天自動刪除。停止備份不會刪除已存下來的檔案。`,
        "客戶檔案可能含個資，請選不會同步到雲端的資料夾。",
      ]) ul.appendChild(el("li", "", t));
      help.append(el("summary", "cursor:pointer", "使用說明"), ul);
      card.appendChild(help);

      // 分頁
      const tabs = el("div", "display:flex;gap:16px;margin-top:12px;border-bottom:1px solid #e0e0e0");
      tabs.setAttribute("role", "tablist");
      for (const [id, text] of [...(group ? [["files", `這個群組的檔案（${rows.length}）`]] : []), ["groups", `已開啟的群組（${picked.length}）`]]) {
        const on = tab === id;
        const t = el("button", `border:0;background:none;padding:6px 2px;margin-bottom:-1px;font-size:13px;cursor:pointer;border-bottom:2px solid ${on ? "#06c755" : "transparent"};color:${on ? "#222" : "#666"};font-weight:${on ? 600 : 400}`, text);
        t.setAttribute("role", "tab"); t.setAttribute("aria-selected", String(on));
        t.onclick = () => { tab = id; card.querySelector(".lra-bk-list").scrollTop = 0; paint(); };
        tabs.appendChild(t);
      }
      card.appendChild(tabs);
      const list = el("div", "flex:1;min-height:0;overflow:auto");
      list.className = "lra-bk-list";
      const empty = (t) => list.appendChild(el("div", "color:#767676;text-align:center;padding:32px 0", t));
      const row = (...nodes) => { const d = el("div", "display:flex;gap:8px;align-items:center;padding:7px 2px;border-bottom:1px solid #eee"); d.append(...nodes); list.appendChild(d); };
      if (tab === "files") {
        if (!rows.length) empty(here ? "目前沒有檔案" : "開啟備份後，檔案會列在這裡");
        else {
          const bar = el("div", "display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 0");
          for (const [id, text] of [["all", "全部"], ["image", "圖片"], ["av", "影音"], ["file", "檔案"]]) {
            const on = filter === id, n = rows.filter((it) => id === "all" || bkGroupOf(it) === id).length;
            const b = el("button", `border:1px solid ${on ? "#06a648" : "#ddd"};border-radius:12px;background:${on ? "#e8f8ee" : "#fff"};color:${on ? "#067a37" : "#555"};padding:2px 10px;font-size:12px;cursor:pointer`, `${text} ${n}`);
            b.setAttribute("aria-pressed", String(on));
            b.onclick = () => { filter = id; card.querySelector(".lra-bk-list").scrollTop = 0; paint(); };
            bar.appendChild(b);
          }
          const sum = el("span", "margin-left:auto;font-size:12px;color:#767676", bkUsage(rows));
          sum.title = "依備份當時的紀錄計算；自行從資料夾刪掉的檔案仍會算在內";
          bar.appendChild(sum);
          card.appendChild(bar);
        }
        const shown = rows.filter((it) => filter === "all" || bkGroupOf(it) === filter);
        if (rows.length && !shown.length) empty("沒有這類檔案");
        let day = "";
        for (const it of shown.slice(0, 200)) {
          const d = bkStamp(it.t).day;
          if (d !== day) { day = d; list.appendChild(el("div", "position:sticky;top:0;background:#fff;font-size:12px;font-weight:600;color:#666;padding:8px 2px 4px", bkDayLabel(it.t))); }
          const info = el("div", "flex:1;min-width:0");
          const name = el("div", ellipsis, it.name || BK_KINDS[it.type]);
          name.title = it.name || "";
          info.append(name, el("div", "font-size:11px;color:#767676", [it.sender, bkStamp(it.t).time.replace(/(..)(..)/, "$1:$2"), it.size ? bkSize(it.size) : ""].filter(Boolean).join("・")));
          row(bkIcon(it), info, it.status === "done" ? btn("開啟", () => bkOpen(it)) : el("span", "font-size:11px;color:#767676", bkLabel(it)));
        }
        if (shown.length > 200) list.appendChild(el("div", "color:#767676;font-size:12px;padding:8px 0", "只列最近 200 筆，其餘請直接看資料夾。"));
      } else {
        if (!picked.length) empty("還沒有開啟備份的群組");
        else {
          const sum = el("div", "padding:8px 2px;font-size:12px;color:#767676", `合計 ${bkUsage(picked.flatMap((p) => p.items))}，占用空間大的排前面`);
          sum.title = "依備份當時的紀錄計算；自行從資料夾刪掉的檔案仍會算在內";
          card.appendChild(sum);
        }
        for (const { chat, name, items } of picked) {
          const info = el("div", "flex:1;min-width:0");
          info.append(el("div", ellipsis, name), el("div", "font-size:11px;color:#767676", bkUsage(items)));
          row(info, btn("停止", () => { bkSetOn(r.bot, chat, null); paint(); }));
        }
      }
      card.appendChild(list);
      list.scrollTop = top;
      paintBkStatus();
    };
    const r0 = route();
    if (isGroup(r0?.chat)) loadName(r0).then(() => { if (overlay.isConnected) paint(); });
    await paint();
  }

  // ---------- 更新內容 ----------
  // 版本號跟上次看過的不同就自動跳出；之前版本沒有記錄，所以舊使用者第一次只看這一版。
  const KEY_SEEN = "lra:seenVersion";
  const verNum = (v) => String(v || "0").split(".").map(Number);
  const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  function openChangelog(seen) {
    document.querySelector(".lra-modal")?.remove();
    const list = seen === null ? CHANGES : CHANGES.filter((c) => newer(c.v, seen || "0") && (seen || c.v === VERSION));
    const overlay = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px");
    overlay.className = "lra-modal";
    const card = el("div", "background:#fff;color:#222;border-radius:8px;padding:16px;width:min(460px,95vw);max-height:80vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px;line-height:1.6");
    const heading = el("div", "font-size:15px;font-weight:600;margin-bottom:4px", seen === null ? "LINE OA 已讀工具：更新紀錄" : `LINE OA 已讀工具已更新到 v${VERSION}`);
    card.appendChild(heading);
    for (const c of list) {
      card.appendChild(el("div", "font-weight:600;margin-top:10px;color:#06c755", `v${c.v}　${c.date}`));
      const ul = el("ul", "margin:4px 0 0;padding-left:20px");
      for (const it of c.items) ul.appendChild(el("li", "", it));
      card.appendChild(ul);
    }
    const close = () => { document.removeEventListener("keydown", onKey); overlay.remove(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    const ok = el("button", btnCss + "#06c755;background:#06c755;color:#fff;padding:4px 14px;margin-top:14px;float:right", "知道了");
    ok.onclick = close;
    card.appendChild(ok);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }
  function checkUpdated() {
    const seen = LS.getItem(KEY_SEEN);
    if (seen === VERSION) return;
    LS.setItem(KEY_SEEN, VERSION);
    openChangelog(seen || "");
  }

  // ---------- 主迴圈 ----------
  let lastPath = "", updateChecked = false;
  if (bkSupported) bkInit();
  setInterval(() => {
    if (!document.body) return;
    if (!updateChecked) { updateChecked = true; checkUpdated(); }
    const r = route();
    if (r?.bot) connectSse(r.bot);
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      if (r?.chat) openedAt[r.chat] = Date.now();
      marks = {}; noRecordNames = []; recalled = [];
      scheduleRefresh();
    }
    // Vue 重繪會把插入的節點洗掉，定期補回
    ensureToolbar();
    applyMarks();
    applyListFlags();
    applyBackupMarks();
    bkTick();
    paintBkStatus();
  }, 1000);
})();
