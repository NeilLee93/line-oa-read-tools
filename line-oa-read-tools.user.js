// ==UserScript==
// @name         LINE OA 已讀工具
// @namespace    neil.line-oa-read-tools
// @version      0.4.0
// @description  LINE 官方帳號網頁聊天：進聊天室不送出已讀；群組訊息下方標示誰讀到這裡；聊天室列表標示「點開未回」（道謝／收到類改灰標，可手動解除）。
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
  const KEY_HIDE = "lra:hideRead";
  const isMarkAsRead = (u) => /\/markAsRead(\?|$)/.test(String(u || ""));
  const chatOfUrl = (u) => (String(u || "").match(/\/chats\/([UCR][0-9a-f]{32})\//) || [])[1];
  const hideRead = () => LS.getItem(KEY_HIDE) !== "0"; // 預設開啟
  const log = (...a) => console.debug("[LRA]", ...a);
  const blocked = {}; // chatId -> 本次開網頁後攔截次數

  // ---------- 擋掉 markAsRead ----------
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__lraUrl = u;
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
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
    return origSend.apply(this, arguments);
  };
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input && input.url;
    if (hideRead() && isMarkAsRead(url)) {
      const c = chatOfUrl(url);
      if (c) blocked[c] = (blocked[c] || 0) + 1;
      log("blocked(fetch)", url);
      return Promise.resolve(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    }
    return origFetch.apply(this, arguments);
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
  function saveRead(bot, chat, userId, wm) {
    if (!userId || userId === bot) return;
    const o = getWm(bot, chat);
    if (!o[userId] || o[userId] < wm) { o[userId] = wm; LS.setItem(wmKey(bot, chat), JSON.stringify(o)); }
  }

  // 伺服器只接受真實存在的事件 id 做補抓（自己算的時間戳 id 會被拒）。
  // 所以第一次安裝只能從現在開始記錄；之後用存下的 lastId 補回離線期間的事件。
  let es = null, esBot = null, retry = 0;
  async function connectSse(bot) {
    if (es && esBot === bot) return;
    if (es) es.close();
    esBot = bot;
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
        const p = d.payload || {};
        if (d.subEvent === "chatRead" && p.read) saveRead(bot, d.chatId, p.source && p.source.userId, p.read.watermark);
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
    } catch (e) {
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

  async function markCurrentRead() {
    const r = route();
    if (!r?.chat) return;
    const c = await csrf();
    // 這支 API 只接受 PUT（POST 會回 405）
    const res = await origFetch(`/api/v2/bots/${r.bot}/chats/${r.chat}/markAsRead`, {
      method: "PUT", credentials: "include",
      headers: { [c.headerName]: c.token, "content-type": "application/json" }, body: "{}",
    });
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

  function ensureToolbar() {
    // 放在聊天室標題下方另起一行，不擠掉原本的標題與圖示
    const title = document.querySelector("#content-secondary .sub-header h4");
    const host = title && title.closest(".border-bottom");
    if (!host) return;
    let bar = host.querySelector(":scope > .lra-bar");
    if (!bar) {
      bar = el("div", "display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px");
      bar.className = "lra-bar";
      const toggle = el("button", btnCss + "#06c755");
      toggle.className = "lra-toggle";
      toggle.onclick = () => { LS.setItem(KEY_HIDE, hideRead() ? "0" : "1"); paintToggle(); };
      const check = el("button", btnCss + "#aaa;background:#fff;color:#333", "檢查不讀");
      check.onclick = checkHidden;
      const mark = el("button", btnCss + "#aaa;background:#fff;color:#333", "送出已讀");
      mark.onclick = markCurrentRead;
      const info = el("span", "font-size:12px;color:#888;white-space:nowrap");
      info.className = "lra-info";
      const dismiss = el("button", btnCss + "#e53935;background:#fff;color:#e53935", "解除紅標");
      dismiss.onclick = dismissCurrent;
      bar.append(toggle, check, mark, dismiss, info);
      host.appendChild(bar);
    }
    paintToggle();
    const info = bar.querySelector(".lra-info");
    const txt = isGroup(route()?.chat) && noRecordNames.length ? `無已讀紀錄 ${noRecordNames.length} 人` : "";
    if (info.textContent !== txt) { info.textContent = txt; info.title = noRecordNames.join("、"); }
  }
  function paintToggle() {
    const t = document.querySelector(".lra-bar .lra-toggle");
    if (!t) return;
    const on = hideRead();
    t.textContent = on ? "隱藏已讀：開" : "隱藏已讀：關";
    t.style.background = on ? "#06c755" : "#fff";
    t.style.color = on ? "#fff" : "#06c755";
  }

  // ---------- 訊息下方「讀到這裡」 ----------
  let marks = {}; // messageId -> [名字]
  async function refresh() {
    const r = route();
    marks = {}; noRecordNames = [];
    if (!r?.chat || !isGroup(r.chat)) return;
    try {
      const [list, msgs] = await Promise.all([members(r.bot, r.chat), api(`/api/v3/bots/${r.bot}/chats/${r.chat}/messages`)]);
      if (route()?.chat !== r.chat) return;
      const wm = getWm(r.bot, r.chat);
      const items = (msgs.list || []).filter((m) => m.message && m.message.id).sort((a, b) => a.timestamp - b.timestamp);
      for (const u of list) {
        if (u.userId === r.bot) continue;
        const w = wm[u.userId];
        if (!w) { noRecordNames.push(u.name); continue; }
        let target = null;
        for (const m of items) if (m.timestamp <= w) target = m; else break;
        if (target) (marks[target.message.id] ||= []).push(u.name); // 比載入範圍還舊的就不標
      }
    } catch (e) { log("refresh failed", e); }
    applyMarks();
  }
  let refreshTimer;
  const scheduleRefresh = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 500); };

  function applyMarks() {
    for (const m of document.querySelectorAll(".lra-mark")) {
      const id = m.dataset.msg, want = marks[id] ? marks[id].join("、") : null;
      if (want !== m.textContent) m.remove();
    }
    for (const [id, names] of Object.entries(marks)) {
      const body = document.querySelector(`#chat-message-layout .chat-body[data-id="${id}"]`);
      const host = body && body.closest(".chat");
      if (!host) continue;
      const next = host.nextElementSibling;
      if (next && next.classList.contains("lra-mark")) continue;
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

  // 要檢查「上次回覆之後的所有客戶訊息」，不能只看最後一則。抓不到或範圍不夠一律當作要回。
  const ackCache = {}; // bot+chat -> { recv, ack }
  function ackState(bot, chat, recv, sent) {
    const k = bot + chat;
    if (ackCache[k]?.recv === recv) return ackCache[k].ack;
    const entry = (ackCache[k] = { recv, ack: false });
    api(`/api/v3/bots/${bot}/chats/${chat}/messages`).then((j) => {
      const items = j.list || [];
      const since = Math.max(sent, ...items.filter((m) => m.type === "messageSent").map((m) => m.timestamp));
      if (!since || !items.some((m) => m.timestamp <= since)) return;
      const pending = items.filter((m) => m.type === "message" && m.message && m.timestamp > since);
      entry.ack = pending.length > 0 && pending.every((m) => isAckMessage(m.message));
    }).catch((e) => { delete ackCache[k]; log("ack check failed", e); });
    return false;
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
      const ack = flag && chat ? ackState(bot, chat, recv, sent) : false;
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

  // ---------- 主迴圈 ----------
  let lastPath = "";
  setInterval(() => {
    if (!document.body) return;
    const r = route();
    if (r?.bot) connectSse(r.bot);
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      if (r?.chat) openedAt[r.chat] = Date.now();
      marks = {}; noRecordNames = [];
      scheduleRefresh();
    }
    // Vue 重繪會把插入的節點洗掉，定期補回
    ensureToolbar();
    applyMarks();
    applyListFlags();
  }, 1000);
})();
