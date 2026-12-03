// ==UserScript==
// @name         LINE OA 已讀工具
// @namespace    neil.line-oa-read-tools
// @version      0.2.0
// @description  LINE 官方帳號網頁聊天：進聊天室不送出已讀；群組顯示誰已讀。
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
  const hideRead = () => LS.getItem(KEY_HIDE) !== "0"; // 預設開啟
  const log = (...a) => console.debug("[LRA]", ...a);

  // ---------- 功能一：擋掉 markAsRead ----------
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__lraUrl = u;
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (hideRead() && isMarkAsRead(this.__lraUrl) && !this.__lraAllow) {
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

  // 手動送出已讀（目前聊天室）
  async function markCurrentRead() {
    const r = route();
    if (!r || !r.chat) return;
    const c = await csrf();
    // 這支 API 只接受 PUT（POST 會回 405）
    const res = await origFetch(`/api/v2/bots/${r.bot}/chats/${r.chat}/markAsRead`, {
      method: "PUT", credentials: "include",
      headers: { [c.headerName]: c.token, "content-type": "application/json" }, body: "{}",
    });
    toast(res.ok ? "已送出已讀（重新整理後未讀標示才會消失）" : `送出失敗：HTTP ${res.status}`);
  }

  // ---------- 功能二：群組誰已讀（SSE chatRead 帶 userId） ----------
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
        if ((d.subEvent === "chatRead" || d.subEvent === "messageSent") && route()?.chat === d.chatId) scheduleRender();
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

  // ---------- 介面 ----------
  let panel, body, renderTimer;
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function toast(msg) {
    const t = el("div", "position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#333;color:#fff;padding:6px 12px;border-radius:6px;font-size:13px;z-index:99999", msg);
    document.body.appendChild(t); setTimeout(() => t.remove(), 2000);
  }
  function buildPanel() {
    panel = el("div", "position:fixed;right:16px;bottom:80px;width:240px;background:#fff;border:1px solid #ddd;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.15);font-size:12px;z-index:99998;color:#333");
    const head = el("div", "display:flex;align-items:center;gap:6px;padding:6px 8px;border-bottom:1px solid #eee;cursor:move;font-weight:bold;user-select:none", "已讀工具");
    const toggle = el("button", "margin-left:auto;font-size:11px;padding:2px 6px;border-radius:4px;border:1px solid #06c755;cursor:pointer");
    const paint = () => { const on = hideRead(); toggle.textContent = on ? "隱藏已讀：開" : "隱藏已讀：關"; toggle.style.background = on ? "#06c755" : "#fff"; toggle.style.color = on ? "#fff" : "#06c755"; };
    toggle.onclick = (e) => { e.stopPropagation(); LS.setItem(KEY_HIDE, hideRead() ? "0" : "1"); paint(); };
    paint();
    const fold = el("button", "font-size:13px;line-height:1;padding:1px 6px;border:1px solid #ccc;border-radius:4px;background:#fff;cursor:pointer");
    head.append(toggle, fold);
    body = el("div", "padding:8px;max-height:50vh;overflow:auto");
    const mark = el("button", "margin:0 8px 8px;font-size:11px;padding:2px 6px;border:1px solid #aaa;border-radius:4px;background:#fafafa;cursor:pointer", "對此聊天室送出已讀");
    mark.onclick = markCurrentRead;
    panel.append(head, body, mark);
    document.body.appendChild(panel);

    // 收合（狀態記在 localStorage）
    const setFold = (f) => { body.style.display = mark.style.display = f ? "none" : ""; fold.textContent = f ? "＋" : "－"; LS.setItem("lra:folded", f ? "1" : "0"); };
    fold.onclick = (e) => { e.stopPropagation(); setFold(body.style.display !== "none"); };
    setFold(LS.getItem("lra:folded") === "1");

    // 拖曳標題列移動，位置記在 localStorage
    const place = (x, y) => {
      x = Math.max(0, Math.min(x, innerWidth - panel.offsetWidth));
      y = Math.max(0, Math.min(y, innerHeight - head.offsetHeight));
      Object.assign(panel.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
      return { x, y };
    };
    const saved = JSON.parse(LS.getItem("lra:pos") || "null");
    if (saved) place(saved.x, saved.y);
    head.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const r0 = panel.getBoundingClientRect(), dx = e.clientX - r0.left, dy = e.clientY - r0.top;
      head.setPointerCapture(e.pointerId);
      const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
      const up = (ev) => {
        head.removeEventListener("pointermove", move);
        head.removeEventListener("pointerup", up);
        LS.setItem("lra:pos", JSON.stringify(place(ev.clientX - dx, ev.clientY - dy)));
      };
      head.addEventListener("pointermove", move);
      head.addEventListener("pointerup", up);
    });
    // 視窗縮小時拉回畫面內
    addEventListener("resize", () => { if (panel.style.left) { const r = panel.getBoundingClientRect(); place(r.left, r.top); } });
  }

  const scheduleRender = () => { clearTimeout(renderTimer); renderTimer = setTimeout(render, 300); };
  async function render() {
    const r = route();
    if (!panel) buildPanel();
    if (r?.bot) connectSse(r.bot);
    body.textContent = "";
    if (!r?.chat) { body.textContent = "選一個聊天室"; return; }
    if (r.chat[0] === "U") { body.textContent = "一對一聊天：客戶已讀請看訊息旁的「已讀」標示。"; return; }
    try {
      const [list, msgs] = await Promise.all([members(r.bot, r.chat), api(`/api/v3/bots/${r.bot}/chats/${r.chat}/messages`)]);
      const wm = getWm(r.bot, r.chat);
      const last = (msgs.list || []).find((m) => m.type === "messageSent");
      if (last) {
        const readers = list.filter((u) => (wm[u.userId] || 0) >= last.timestamp);
        body.appendChild(el("div", "margin-bottom:6px", `最後一則官方訊息（${fmt(last.timestamp)}）已讀 ${readers.length}/${list.length}`));
        if (readers.length) body.appendChild(el("div", "margin-bottom:8px;color:#06c755", readers.map((u) => u.name).join("、")));
      } else {
        body.appendChild(el("div", "margin-bottom:8px;color:#888", "最近沒有官方帳號傳出的訊息"));
      }
      body.appendChild(el("div", "font-weight:bold;margin-bottom:4px", "成員讀到"));
      for (const u of list) {
        const row = el("div", "display:flex;justify-content:space-between;padding:2px 0");
        row.append(el("span", "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:140px", u.name), el("span", "color:#888", wm[u.userId] ? fmt(wm[u.userId]) : "無紀錄"));
        body.appendChild(row);
      }
    } catch (e) {
      body.textContent = "讀取失敗：" + e.message;
    }
  }

  // SPA 換頁偵測
  let lastPath = "";
  setInterval(() => {
    if (!document.body) return;
    if (location.pathname !== lastPath) { lastPath = location.pathname; scheduleRender(); }
  }, 800);
})();
