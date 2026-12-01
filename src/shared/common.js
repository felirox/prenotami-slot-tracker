// Shared UI pieces for the popup and the in-page panel. Exposes `SR`.
// Needs i18n.js loaded first.

(function (root) {
  "use strict";

  const I18N = root.SRI18N;
  let lang = "en";

  const setLang = (pref) => { lang = I18N.pick(pref, navigator.language); return lang; };
  const tr = (key, params) => I18N.t(lang, key, params);
  const locale = () => I18N.LOCALE[lang];

  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clock = (t) => new Date(t).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  const clockSec = (t) => new Date(t).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const LOGO = `<svg class="sr-logo" viewBox="0 0 128 128" aria-hidden="true">
    <defs><linearGradient id="srLogoBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8b7bff"/><stop offset="1" stop-color="#4c2bd9"/></linearGradient></defs>
    <rect x="6" y="6" width="116" height="116" rx="30" fill="url(#srLogoBg)"/>
    <circle cx="64" cy="66" r="40" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="6"/>
    <circle cx="64" cy="66" r="23" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"/>
    <path d="M64 66 L64 26 A40 40 0 0 1 98.6 46 Z" fill="#fff" fill-opacity=".85"/>
    <circle cx="64" cy="66" r="7" fill="#fff"/>
    <circle cx="90" cy="43" r="9" fill="#fde047" stroke="#4c2bd9" stroke-width="3"/>
  </svg>`;

  const BRAND = `<span class="sr-brand">SlotRadar<span class="sr-italia">ITALIA</span></span>`;

  const TONES = { open: "open", full: "idle", session: "warn", unknown: "warn", error: "warn", nolink: "muted", wait: "muted" };
  const chip = (kind) => {
    const k = TONES[kind] ? kind : "wait";
    return `<span class="sr-chip sr-${TONES[k]}">${esc(tr("res." + k))}</span>`;
  };
  const kindFor = (item, results) => (!item.url ? "nolink" : (results && results[item.key] ? results[item.key].kind : "wait"));

  function phase(engine, selection) {
    const e = engine || {};
    const picked = (selection || []).length;
    const live = (selection || []).filter((s) => s.url).length;
    if (e.phase === "found" && e.found) {
      return {
        label: tr("phase.found"), tone: "open",
        detail: tr("phase.foundDetail", { label: e.found.label }) + " " +
          (e.found.human || !e.found.pausedUntil ? tr("phase.foundHuman") : tr("phase.foundAuto", { time: clock(e.found.pausedUntil) }))
      };
    }
    if (!e.on) return { label: tr("phase.off"), tone: "off", detail: picked ? tr("phase.offSaved", { n: picked }) : tr("phase.offNone") };
    if (e.phase === "login") return { label: tr("phase.login"), tone: "warn", detail: tr(e.needsYou ? "phase.loginNeedsYou" : "phase.loginDetail") };
    if (e.phase === "setup" || !picked) return { label: tr("phase.setup"), tone: "info", detail: tr("phase.setupDetail") };
    return {
      label: tr("phase.watching"), tone: "ok",
      detail: live ? tr("phase.watchingDetail", { n: live, waiting: picked - live }) : tr("phase.watchingNoLinks")
    };
  }

  function countdown(engine) {
    const e = engine || {};
    if (!e.on || !e.nextAt || e.phase === "found") return "";
    const ms = e.nextAt - Date.now();
    if (e.phase === "login") return ms > 0 ? tr("count.loginIn", { t: I18N.duration(lang, ms) }) : tr("count.loggingIn");
    if (ms <= 0) return tr("count.checking");
    return ms > 90000 ? tr("count.at", { time: clock(e.nextAt) }) : tr("count.in", { s: Math.round(ms / 1000) });
  }

  // Ticked services with their live status.
  function watchedList(selection, results) {
    if (!selection || !selection.length) return `<div class="sr-empty">${esc(tr("list.none"))}</div>`;
    return selection.map((s) => `
      <div class="sr-svc">
        <div class="sr-svc-text">
          <div class="sr-name">${esc(s.label)}</div>
          ${s.sub ? `<div class="sr-sub">${esc(s.sub)}</div>` : ""}
          ${s.missing ? `<div class="sr-cat">${esc(tr("list.missing"))}</div>` : ""}
        </div>
        ${chip(kindFor(s, results))}
      </div>`).join("");
  }

  // Every service in the portal's list, with a tick box.
  function pickList(catalog, selection, results) {
    if (!catalog || !catalog.rows || !catalog.rows.length) {
      return `<div class="sr-empty">${esc(tr("list.noCatalog"))}
        <button class="sr-btn sr-primary sr-open-services" data-action="open-services">${esc(tr("btn.openServices"))}</button></div>`;
    }
    const byKey = Object.fromEntries((selection || []).map((s) => [s.key, s]));
    return catalog.rows.map((r, i) => {
      const item = r.sel && byKey[r.sel];
      return `
      <label class="sr-pick${r.url ? "" : " sr-dim"}">
        <input type="checkbox" data-idx="${i}"${r.sel ? " checked" : ""}>
        <span class="sr-svc-text">
          <span class="sr-name">${esc(r.name)}</span>
          ${r.desc ? `<span class="sr-sub">${esc(r.desc)}</span>` : ""}
          <span class="sr-cat">${esc(r.cat)}${r.url ? "" : " · " + esc(r.note || tr("list.notBookable"))}</span>
        </span>
        ${item ? chip(kindFor(item, results)) : ""}
      </label>`;
    }).join("");
  }

  const entryText = (r) => (r.key ? tr(r.key, r.params) : r.text || "");

  function activityList(activity, n) {
    const rows = (activity || []).slice(-n).reverse();
    if (!rows.length) return `<div class="sr-empty">${esc(tr("activity.none"))}</div>`;
    return rows.map((r) => `<div class="sr-line sr-l-${esc(r.level)}"><time>${esc(clockSec(r.t))}</time><span>${esc(entryText(r))}</span></div>`).join("");
  }

  // Fills elements marked data-i18n / data-i18n-placeholder / data-i18n-title.
  function translatePage(scope) {
    scope.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = tr(el.dataset.i18n); });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = tr(el.dataset.i18nPlaceholder); });
    scope.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = tr(el.dataset.i18nTitle); });
    if (scope.documentElement) scope.documentElement.lang = lang;
  }

  // Styles shared by the popup and the panel.
  const STYLES = `
    .sr-root {
      --bg: #0b0d14; --card: #141826; --card2: #1b2033; --line: #272d44;
      --text: #e9ebf3; --muted: #8b91a7; --accent: #7c6cff; --accent2: #5b4bff;
      --ok: #22c55e; --warn: #f59e0b; --open: #f43f5e; --info: #60a5fa;
      color: var(--text);
      font: 13px/1.45 "Segoe UI", system-ui, -apple-system, "Hiragino Sans", "Yu Gothic UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
    }
    .sr-logo { width: 28px; height: 28px; flex: 0 0 auto; display: block; }
    .sr-brand { font-weight: 800; letter-spacing: -.01em; display: inline-flex; align-items: center; gap: 6px; }
    .sr-italia { position: relative; overflow: hidden; font-size: 9px; font-weight: 800; letter-spacing: .16em;
      padding: 2px 5px 3px; border-radius: 5px; color: #e9ebf3; background: #1b2033; border: 1px solid var(--line); }
    .sr-italia::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px;
      background: linear-gradient(90deg, #16a34a 0 33.3%, #f3f4f6 33.3% 66.6%, #dc2626 66.6%); }
    .sr-pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
      background: var(--card2); color: var(--muted); border: 1px solid var(--line); white-space: nowrap; }
    .sr-pill::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
    .sr-pill.sr-ok { color: var(--ok); border-color: #1f5e37; background: #0f2a1b; }
    .sr-pill.sr-warn { color: var(--warn); border-color: #6b4a10; background: #2a1e08; }
    .sr-pill.sr-info { color: var(--info); border-color: #1e3a66; background: #0e1a2e; }
    .sr-pill.sr-open { color: #fff; border-color: var(--open); background: var(--open); animation: sr-pulse 1s infinite; }
    .sr-pill.sr-ok::before { animation: sr-blink 1.6s infinite; }
    @keyframes sr-pulse { 50% { box-shadow: 0 0 0 6px rgba(244,63,94,.25); } }
    @keyframes sr-blink { 50% { opacity: .25; } }

    .sr-chip { flex: 0 0 auto; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px;
      background: var(--card2); color: var(--muted); white-space: nowrap; }
    .sr-chip.sr-open { background: var(--open); color: #fff; }
    .sr-chip.sr-idle { background: #1d2333; color: #aab0c6; }
    .sr-chip.sr-warn { background: #2a1e08; color: var(--warn); }
    .sr-chip.sr-muted { background: transparent; color: var(--muted); border: 1px dashed var(--line); }

    .sr-svc, .sr-pick { display: flex; align-items: flex-start; gap: 10px; padding: 9px 10px; border-radius: 10px; }
    .sr-svc { background: var(--card2); margin-bottom: 6px; }
    .sr-pick { cursor: pointer; border: 1px solid transparent; }
    .sr-pick:hover { background: var(--card2); border-color: var(--line); }
    .sr-pick input { margin: 2px 0 0; accent-color: var(--accent); width: 15px; height: 15px; flex: 0 0 auto; }
    .sr-svc-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .sr-name { font-weight: 600; font-size: 13px; }
    .sr-sub { color: #b9bdd0; font-size: 12px; }
    .sr-cat { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .03em; margin-top: 1px; }
    .sr-dim .sr-name, .sr-dim .sr-sub { opacity: .7; }
    .sr-empty { color: var(--muted); padding: 14px 10px; text-align: center; font-size: 12px; }
    .sr-open-services { display: block; margin: 10px auto 0; }

    .sr-line { display: flex; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--line); font-size: 12px; }
    .sr-line time { color: var(--muted); font-variant-numeric: tabular-nums; flex: 0 0 auto; }
    .sr-l-ok span { color: #86efac; } .sr-l-warn span { color: #fcd34d; }
    .sr-l-bad span { color: #fda4af; } .sr-l-open span { color: #fff; font-weight: 700; }

    .sr-btn { appearance: none; border: 1px solid var(--line); background: var(--card2); color: var(--text);
      border-radius: 10px; padding: 9px 12px; font: 600 12px/1.2 inherit; font-family: inherit; cursor: pointer; }
    .sr-btn:hover { border-color: #3a4263; background: #222842; }
    .sr-btn:disabled { opacity: .5; cursor: default; }
    .sr-btn.sr-primary { background: linear-gradient(135deg, var(--accent), var(--accent2)); border-color: transparent; color: #fff; }
    .sr-btn.sr-primary:hover { filter: brightness(1.1); }
    .sr-btn.sr-danger { background: #3a0f1a; border-color: #7f1d33; color: #fecdd3; }
    .sr-btn.sr-alarm { background: var(--open); border-color: var(--open); color: #fff; }
  `;

  root.SR = {
    setLang, tr, esc, clock, clockSec, LOGO, BRAND, chip, phase, countdown,
    watchedList, pickList, activityList, entryText, translatePage, STYLES,
    get lang() { return lang; }
  };
})(typeof window !== "undefined" ? window : self);
