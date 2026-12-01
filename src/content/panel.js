// SlotRadar in-page panel. It doesn't run the loop (the service worker does).
// It shows what's happening, lets you pick services right next to the
// portal's own table, reads that table for the engine, and tells the engine
// when you're at the page after a slot opens.

(() => {
  "use strict";
  if (window.top !== window.self) return;

  const send = (type, extra = {}) => chrome.runtime.sendMessage({ type, ...extra }).catch(() => null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const onServicesPage = /^\/services\/?$/i.test(location.pathname);
  const loggedIn = SRRows.loggedIn(document);

  let state = {};
  let picking = false;
  let autoPicked = false;
  let host = null, shadow = null;

  // ── Tell the engine what this page is ─────────────────────────────────────

  send("page", { loggedIn });

  // On the services page, read the full table (expanding DataTables paging)
  // and hand it to the engine.
  async function readTable() {
    for (let i = 0; i < 12 && !SRRows.findTable(document); i++) await sleep(500);
    const table = SRRows.findTable(document);
    if (!table) return;
    const wrapper = table.closest(".dataTables_wrapper") || document;
    const select = wrapper.querySelector(".dataTables_length select, select[name$='_length']");
    if (select) {
      const values = [...select.options].map((o) => parseInt(o.value, 10)).filter((n) => !isNaN(n));
      const all = values.includes(-1) ? -1 : Math.max(...values);
      if (values.length && String(all) !== select.value) {
        select.value = String(all);
        select.dispatchEvent(new Event("change", { bubbles: true }));
        await sleep(600);
      }
    }
    const rows = [];
    const seen = new Set();
    const collect = () => {
      for (const r of SRRows.read(document, location.origin)) {
        const k = `${r.cat}|${r.name}|${r.desc}`;
        if (!seen.has(k)) { seen.add(k); rows.push(r); }
      }
    };
    collect();
    for (let page = 0; page < 25; page++) {
      const next = wrapper.querySelector(".paginate_button.next:not(.disabled), .dataTables_paginate .next:not(.disabled)");
      if (!next) break;
      (next.querySelector("a") || next).click();
      await sleep(400);
      const before = rows.length;
      collect();
      if (rows.length === before) break;
    }
    if (rows.length) send("catalog", { rows });
  }
  if (onServicesPage) readTable();

  // ── After a slot opens: a real key press, click, scroll or tap on the page
  //    means you're here, so the engine won't move on without you. ─────────

  let watchingHuman = false;
  function watchForHuman() {
    if (watchingHuman) return;
    watchingHuman = true;
    const kinds = ["keydown", "mousedown", "wheel", "touchstart"];
    const seen = (ev) => {
      if (!ev.isTrusted) return;
      kinds.forEach((k) => document.removeEventListener(k, seen, true));
      send("human");
    };
    kinds.forEach((k) => document.addEventListener(k, seen, true));
  }

  // ── Panel ─────────────────────────────────────────────────────────────────

  const CSS = `
    :host { all: initial; }
    .wrap { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; width: 360px; max-width: calc(100vw - 32px);
      background: rgba(14,16,26,.97); border: 1px solid var(--line); border-radius: 16px;
      box-shadow: 0 18px 50px rgba(0,0,0,.45), 0 0 0 1px rgba(124,108,255,.12); overflow: hidden;
      backdrop-filter: blur(8px); }
    .wrap.alarm { border-color: var(--open); box-shadow: 0 0 0 4px rgba(244,63,94,.35), 0 18px 50px rgba(0,0,0,.45); }
    header { display: flex; align-items: center; gap: 9px; padding: 11px 12px; cursor: pointer; user-select: none; }
    header .sr-brand { flex: 1; font-size: 14px; }
    .min { appearance: none; border: 0; background: transparent; color: var(--muted); font-size: 16px; cursor: pointer; padding: 0 4px; }
    .body { padding: 0 12px 12px; }
    .mini .body { display: none; }
    .mini { width: auto; }
    .mini header .sr-brand { display: none; }
    .status { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; }
    .detail { font-weight: 600; }
    .count { color: var(--muted); font-size: 12px; margin-top: 2px; font-variant-numeric: tabular-nums; min-height: 1em; }
    .banner { background: linear-gradient(135deg, #be123c, #f43f5e); color: #fff; border-radius: 12px; padding: 12px; margin-bottom: 8px; }
    .banner b { font-size: 16px; display: block; }
    .list { max-height: 34vh; overflow: auto; margin-bottom: 8px; }
    .row { display: flex; gap: 6px; margin-top: 6px; }
    .row .sr-btn { flex: 1; }
    details { margin-top: 8px; }
    summary { color: var(--muted); font-size: 12px; cursor: pointer; }
    .log { max-height: 20vh; overflow: auto; margin-top: 4px; }
  `;

  function mount() {
    if (host) return;
    host = document.createElement("div");
    host.id = "slotradar-panel";
    shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${SR.STYLES}${CSS}</style><div class="wrap sr-root" id="wrap"></div>`;
    document.documentElement.appendChild(host);
  }

  function unmount() {
    if (host) host.remove();
    host = shadow = null;
  }

  function render() {
    SR.setLang(state.prefs && state.prefs.lang);
    const e = state.engine || {};
    const found = e.phase === "found" && e.found;
    // Visible while watching, after a find, or (minimised) on the services page.
    if (!e.on && !found && !onServicesPage) return unmount();
    mount();

    if (found && !e.found.human) watchForHuman();

    // Started with nothing picked: open the tick list right here, once.
    const hasList = !!(state.catalog && state.catalog.rows && state.catalog.rows.length);
    if (!autoPicked && onServicesPage && e.on && !found && hasList && !(state.selection || []).length) {
      autoPicked = true;
      picking = true;
    }

    const p = SR.phase(e, state.selection);
    const minimised = !!state.panelMin && !found && !picking;
    const wrap = shadow.getElementById("wrap");
    wrap.className = `wrap sr-root${minimised ? " mini" : ""}${found ? " alarm" : ""}`;
    wrap.lang = SR.lang;
    const t = (k) => SR.esc(SR.tr(k));

    wrap.innerHTML = `
      <header id="head" title="${t("panel.toggle")}">
        ${SR.LOGO}${SR.BRAND}
        <span class="sr-pill sr-${p.tone}">${SR.esc(p.label)}</span>
        <button class="min" id="min">${minimised ? "▴" : "▾"}</button>
      </header>
      <div class="body">
        ${found ? `
          <div class="banner"><b>${t("panel.banner")}</b>${SR.esc(e.found.label)}${e.found.sub ? " · " + SR.esc(e.found.sub) : ""}</div>
          <div class="row">
            <button class="sr-btn sr-alarm" id="silence">${t("btn.silenceAlarm")}</button>
            <button class="sr-btn" id="resume">${t("btn.resume")}</button>
          </div>` : `
          <div class="status">
            <div class="detail">${SR.esc(p.detail)}</div>
            <div class="count" id="count">${SR.esc(SR.countdown(e))}</div>
          </div>`}
        ${picking
          ? `<div class="list" id="list">${SR.pickList(state.catalog, state.selection, e.results)}</div>
             <div class="row"><button class="sr-btn sr-primary" id="save">${t(e.on ? "btn.save" : "btn.saveStart")}</button><button class="sr-btn" id="cancel">${t("btn.cancel")}</button></div>`
          : `<div class="list">${SR.watchedList(state.selection, e.results)}</div>
             <div class="row">
               ${e.on ? `<button class="sr-btn sr-danger" id="power">${t("btn.stop")}</button>` : `<button class="sr-btn sr-primary" id="power">${t("btn.start")}</button>`}
               <button class="sr-btn" id="edit">${t("btn.edit")}</button>
               ${e.on && !found ? `<button class="sr-btn" id="now">${t("btn.checkNow")}</button>` : ""}
             </div>`}
        <details id="logBox"${state.panelLogOpen ? " open" : ""}><summary>${t("tab.activity")}</summary>
          <div class="log">${SR.activityList(state.activity, 12)}</div></details>
      </div>`;

    const on = (id, fn) => { const el = shadow.getElementById(id); if (el) el.onclick = fn; };
    on("head", (ev) => { if (ev.target.closest("button:not(#min)")) return; chrome.storage.local.set({ panelMin: !state.panelMin }); });
    on("silence", () => send("silence"));
    on("resume", () => send("resume"));
    on("power", () => send("power", { on: !e.on }));
    on("now", () => send("check-now"));
    on("edit", () => { picking = true; render(); });
    on("cancel", () => { picking = false; render(); });
    on("save", async () => {
      const indexes = [...shadow.querySelectorAll("#list input[type=checkbox]:checked")].map((b) => +b.dataset.idx);
      picking = false;
      await send("set-selection", { indexes, start: !e.on });
    });
    const logBox = shadow.getElementById("logBox");
    if (logBox) logBox.ontoggle = () => chrome.storage.local.set({ panelLogOpen: logBox.open });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [k, v] of Object.entries(changes)) state[k] = v.newValue;
    // Leave the tick list alone while you're choosing.
    if (picking && !changes.engine && !changes.catalog && !changes.prefs) return;
    if (picking && changes.engine && !changes.catalog && !changes.prefs) {
      const old = changes.engine.oldValue || {}, now = changes.engine.newValue || {};
      if (old.phase === now.phase && old.on === now.on) return;
    }
    render();
  });

  setInterval(() => {
    const el = shadow && shadow.getElementById("count");
    if (el) el.textContent = SR.countdown(state.engine);
  }, 1000);

  chrome.storage.local.get(["engine", "selection", "catalog", "activity", "panelMin", "panelLogOpen", "prefs"]).then((s) => {
    state = s;
    render();
  });
})();
