// ==UserScript==
// @name         LINE OA 已讀工具
// @namespace    neil.line-oa-read-tools
// @version      0.8.1
// @description  LINE 官方帳號網頁聊天：進聊天室不送出已讀（送出訊息時自動已讀，可開關）；群組訊息下方標示誰讀到這裡；聊天室列表標示「點開未回」（道謝／收到類改灰標、客戶收回訊息不提醒，支援自訂與匯入同事名單，可手動解除）；顯示對方已讀時間；更新後顯示更新內容。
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
  const VERSION = "0.8.1";
  const CHANGES = [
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
    const verSub = el("span", "", `v${VERSION}`); verSub.className = "lra-sub";
    const ver = menuItem("更新紀錄", verSub, () => { hide(); openChangelog(null); });
    menu.append(check, staff, autoRead, unsent, el("hr"), ver);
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
      const info = el("span");
      info.className = "lra-info";
      const gear = el("button");
      gear.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
      gear.className = "lra-btn lra-gear";
      gear.title = "更多功能與設定";
      bar.append(toggle, mark, dismiss, info, gear, buildMenu(gear));
      host.appendChild(bar);
    }
    paintToggle();
    paintStaffBtn();
    const dismiss = bar.querySelector(".lra-dismiss"), flagged = currentFlagged();
    if (dismiss.hidden === flagged) dismiss.hidden = !flagged;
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
  }, 1000);
})();
