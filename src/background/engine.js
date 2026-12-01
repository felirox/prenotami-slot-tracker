// The engine: one loop in the service worker, woken by chrome.alarms, that
// checks your services, logs back in when the session expires, and raises the
// alarm when a booking form opens. It doesn't depend on any tab staying open
// or awake.

import { PORTAL, SERVICES_URL, PACE, CATALOG, LOGIN, WATCHDOG_MIN } from "./config.js";
import { get, set, getEngine, updateEngine, getPrefs } from "./store.js";
import { log } from "./log.js";
import { probe, fetchServicesPage } from "./portal.js";
import { toOffscreen } from "./offscreen.js";
import { resolve, pick } from "./services.js";
import { logIn } from "./login.js";
import { ensurePortalTab, bringToFront } from "./tabs.js";
import { raiseAlarm, silence, tell } from "./alert.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const between = ([a, b]) => a + Math.random() * (b - a);

let ticking = false;
let backupTimer = null;

// ── Scheduling ──────────────────────────────────────────────────────────────

export async function boot() {
  chrome.alarms.create("watchdog", { periodInMinutes: WATCHDOG_MIN });
  const e = await getEngine();
  if (e.on) await schedule(3000);
}

async function schedule(ms) {
  if (!(await getEngine()).on) return;
  const at = Date.now() + Math.max(0, ms);
  await updateEngine({ nextAt: at });
  await chrome.alarms.create("tick", { when: at });
  // Backup in case Chrome delays the alarm (it may round short alarms up).
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => tick(), ms + 2000);
}

function inFastWindow() {
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(new Date()).split(":").map(Number);
  const now = h * 60 + m;
  const mins = (hhmm) => { const [a, b] = hhmm.split(":").map(Number); return a * 60 + b; };
  return PACE.fastWindows.some(([from, to]) => {
    const s = mins(from), e = mins(to);
    return s <= e ? now >= s && now <= e : now >= s || now <= e;
  });
}

async function nextRoundMs() {
  const prefs = await getPrefs();
  const range = prefs.releaseBoost && inFastWindow() ? PACE.fast : (PACE.presets[prefs.pace] || PACE.presets.normal);
  return between(range) * 1000;
}

export async function tick(force = false) {
  if (ticking) return;
  const e = await getEngine();
  if (!e.on) return;
  if (!force && Date.now() + 1500 < e.nextAt) return;   // woken early (alarm + backup)
  ticking = true;
  try {
    if (e.phase === "found") await stepFound(e);
    else if (e.phase === "login") await stepLogin(e);
    else await stepWatch(e);
  } catch (err) {
    await log("log.crash", { msg: err.message }, "bad");
    await schedule(30000);
  } finally {
    ticking = false;
  }
}

// Runs every minute: restarts the loop if it ever stalls.
export async function watchdog() {
  const e = await getEngine();
  if (!e.on || ticking) return;
  if (Date.now() > e.nextAt + 60000) {
    await log("log.stalled", {}, "warn");
    await tick(true);
  }
}

// ── Services list ───────────────────────────────────────────────────────────

async function storeCatalog(rows, source) {
  const { selection = [] } = await get("selection");
  const resolved = resolve(selection, rows);
  await set({ catalog: { rows: resolved.rows, at: Date.now(), source }, selection: resolved.selection });
}

const hasRows = (catalog) => !!(catalog && catalog.rows && catalog.rows.length);

// Reads the list over HTTP. "ok" | "session" | "error" | "empty"
async function refreshCatalog() {
  const page = await fetchServicesPage();
  if (page.kind === "error") {
    await log("log.catalogError", { msg: page.detail || "network error" }, "warn");
    return "error";
  }
  if (page.kind !== "ok") return page.kind;
  const parsed = await toOffscreen({ type: "parse", html: page.html, base: PORTAL }).catch(() => null);
  if (!parsed || !parsed.rows || !parsed.rows.length) return "empty";
  const { catalog } = await get("catalog");
  await storeCatalog(parsed.rows, "fetch");
  if (!hasRows(catalog)) await log("log.catalogRead", { n: parsed.rows.length }, "ok");
  return "ok";
}

// Puts a portal tab on the services page. The panel there reads the table
// from the live page, which works even when the page builds it with scripts.
export async function showServicesPage(focus) {
  const { tab, created } = await ensurePortalTab(SERVICES_URL);
  const onServices = tab.url && /^\/services\/?$/i.test(new URL(tab.url).pathname);
  if (!created && !onServices) await chrome.tabs.update(tab.id, { url: SERVICES_URL });
  if (focus) await bringToFront(tab.id);
  return { ok: true };
}

// ── Watching ────────────────────────────────────────────────────────────────

async function stepWatch(e, opts = {}) {
  let { selection = [], catalog = null } = await get(["selection", "catalog"]);
  const age = catalog ? Date.now() - catalog.at : Infinity;
  const linkMissing = selection.some((s) => !s.url);
  const stale = opts.freshCatalog || !hasRows(catalog) ||
    age > CATALOG.refreshRoutineMin * 60000 ||
    (linkMissing && age > CATALOG.refreshIfLinkMissingMin * 60000);

  if (stale) {
    const r = await refreshCatalog();
    if (r === "session") return enterLogin("log.expired");
    ({ selection = [], catalog = null } = await get(["selection", "catalog"]));
    if (!hasRows(catalog)) {
      // Couldn't read the list over HTTP: let the panel read it from the page.
      if (r === "empty") await log("log.catalogEmpty", {}, "warn");
      await log("log.openingServices");
      await showServicesPage(false);
      if (e.phase !== "setup") await updateEngine({ phase: "setup" });
      await schedule(CATALOG.retryMissingSec * 1000);
      return;
    }
  }

  if (!selection.length) {
    if (e.phase !== "setup") {
      await updateEngine({ phase: "setup" });
      await log("log.ready");
    }
    await schedule(CATALOG.refreshRoutineMin * 60000);
    return;
  }

  if (e.phase !== "watching") await updateEngine({ phase: "watching" });
  const targets = selection.filter((s) => s.url);
  if (!targets.length) {
    await schedule(CATALOG.refreshIfLinkMissingMin * 60000);
    return;
  }

  let portalErrors = 0, networkErrors = 0;
  for (let i = 0; i < targets.length; i++) {
    if (i) await sleep(between(PACE.gapBetweenServices) * 1000);
    if (!(await getEngine()).on) return;

    const s = targets[i];
    const r = await probe(s.url);
    const at = Date.now();
    await updateEngine((cur) => ({
      results: { ...cur.results, [s.key]: { kind: r.kind, at } },
      checks: (cur.checks || 0) + 1,
      lastCheckAt: at
    }));

    if (r.kind === "open") return onFound(s);
    if (r.kind === "session") return enterLogin("log.expired");
    if (r.kind === "unknown") await log("log.unknownPage", { label: s.label }, "warn");
    if (r.kind === "error") (r.detail === "portal error page" ? portalErrors++ : networkErrors++);
  }

  const cur = await getEngine();
  if (portalErrors === targets.length) {
    const streak = cur.portalErrorStreak + 1;
    await updateEngine({ portalErrorStreak: streak });
    if (streak >= 2) return enterLogin("log.portalErrors");
  } else if (cur.portalErrorStreak) {
    await updateEngine({ portalErrorStreak: 0 });
  }

  if (networkErrors) {
    const streak = cur.errorStreak + 1;
    await updateEngine({ errorStreak: streak });
    if (streak === 1 || streak % 20 === 0) await log("log.offline", {}, "warn");
  } else if (cur.errorStreak) {
    await updateEngine({ errorStreak: 0 });
    await log("log.online", {}, "ok");
  }

  await schedule(await nextRoundMs());
}

// ── Logging in ──────────────────────────────────────────────────────────────

async function enterLogin(reasonKey) {
  await updateEngine({ phase: "login", loginAttempts: 0 });
  await log(reasonKey, {}, "warn");
  return stepLogin(await getEngine());
}

async function backInSession(noteKey) {
  await updateEngine({ phase: "watching", loginAttempts: 0, rejected: 0, needsYou: false });
  await log(noteKey, {}, "ok");
  return stepWatch(await getEngine(), { freshCatalog: true });
}

async function stepLogin(e) {
  // Already back in? (You logged in by hand, or the session recovered.)
  if ((await fetchServicesPage()).kind === "ok") return backInSession("log.sessionValid");

  const { credentials } = await get("credentials");
  if (!credentials || !credentials.username || !credentials.password) {
    if (!e.needsYou) {
      await updateEngine({ needsYou: true });
      await log("log.noCreds", {}, "bad");
      await tell("login", "n.needsTitle", "n.needsBody");
    }
    await schedule(LOGIN.noCredentialsRecheckSec * 1000);
    return;
  }

  const method = e.loginMethod === "keys" ? "keys" : "script";
  await log("log.attempt", { n: e.loginAttempts + 1 });
  const notes = [];
  const r = await logIn(credentials, method, (key) => notes.push(key));
  for (const key of notes) await log(key);
  if (!(await getEngine()).on) return;

  if (r.ok && (await fetchServicesPage()).kind === "ok") {
    await updateEngine({ loginMethod: method });
    return backInSession("log.loggedIn");
  }

  const attempts = e.loginAttempts + 1;
  const rejected = e.rejected + (r.submitted ? 1 : 0);
  // The method that just failed may simply not suit this login page: try the
  // other one next time. Whichever works is kept.
  const nextMethod = method === "script" ? "keys" : "script";
  let wait = LOGIN.retrySec[Math.min(attempts - 1, LOGIN.retrySec.length - 1)] * 1000;

  if (rejected >= LOGIN.slowAfterRejected) {
    wait = LOGIN.slowRetryMin * 60000;
    if (rejected === LOGIN.slowAfterRejected) {
      await log("log.refused", { min: LOGIN.slowRetryMin }, "bad");
      await tell("login", "n.refusedTitle", "n.refusedBody", { min: LOGIN.slowRetryMin });
    }
  } else if (attempts === 3) {
    await tell("login", "n.cantTitle", "n.cantBody", {}, 3);
  }

  await updateEngine({ loginAttempts: attempts, rejected, loginMethod: nextMethod, needsYou: attempts >= 3 });
  await log("log.loginFailed", { why: r.why || "why.unknown", waitMs: wait }, "warn");
  await schedule(wait);
}

// ── A slot opened ───────────────────────────────────────────────────────────

async function onFound(s) {
  const now = Date.now();
  const prefs = await getPrefs();
  const resumeMin = Number(prefs.resumeMin) || 0;   // 0: stay paused until Resume
  await updateEngine({
    phase: "found",
    found: {
      key: s.key, label: s.label, sub: s.sub, url: s.url, at: now,
      pausedUntil: resumeMin ? now + resumeMin * 60000 : null, human: false
    }
  });
  await log("log.found", { label: s.label }, "open");

  // Alarm first (every second counts), then the booking page.
  await raiseAlarm(s.label, s.sub, prefs);
  const { tab, created } = await ensurePortalTab(s.url);
  if (!created) await chrome.tabs.update(tab.id, { url: s.url });
  await bringToFront(tab.id);
  await schedule(resumeMin ? resumeMin * 60000 : 60 * 60000);
}

async function stepFound(e) {
  const f = e.found;
  if (!f) return backToWatching();
  if (f.human || !f.pausedUntil) { await schedule(60 * 60000); return; }   // paused until you press Resume
  if (Date.now() < f.pausedUntil) { await schedule(f.pausedUntil - Date.now()); return; }
  await log("log.noReaction", { min: Math.round((f.pausedUntil - f.at) / 60000) }, "warn");
  await silence();
  return backToWatching();
}

async function backToWatching() {
  await updateEngine({ phase: "watching", found: null });
  return stepWatch(await getEngine());
}

// ── Actions from the popup, the page panel and notifications ────────────────

export async function power(on) {
  if (on) {
    await updateEngine({
      on: true, phase: "watching", loginAttempts: 0, rejected: 0, found: null,
      needsYou: false, errorStreak: 0, portalErrorStreak: 0, results: {}, nextAt: 0
    });
    await log("log.started", {}, "ok");
    // Nothing picked yet: show the services page, where the panel lists them.
    const { selection = [] } = await get("selection");
    if (!selection.length) await showServicesPage(true);
    setTimeout(() => tick(true), 50);
  } else {
    await updateEngine({ on: false, phase: "off", found: null, nextAt: 0 });
    await chrome.alarms.clear("tick");
    clearTimeout(backupTimer);
    await silence();
    await log("log.stopped");
  }
  return { ok: true };
}

export async function checkNow() {
  const e = await getEngine();
  if (e.on && e.phase !== "found") setTimeout(() => tick(true), 10);
  return { ok: true };
}

export async function setSelection(indexes, start) {
  const { catalog, selection = [] } = await get(["catalog", "selection"]);
  if (!catalog || !catalog.rows.length) return { ok: false, error: "No services list yet." };
  const result = pick(selection, catalog.rows, indexes || []);
  await set({ selection: result.selection, catalog: { ...catalog, rows: result.rows } });
  if (result.selection.length) await log("log.saved", { names: result.selection.map((s) => s.label).join(", ") });
  else await log("log.cleared");
  const e = await getEngine();
  if (start && !e.on) return power(true);
  if (e.on && e.phase !== "found" && e.phase !== "login") setTimeout(() => tick(true), 10);
  return { ok: true };
}

export async function refreshCatalogNow() {
  const r = await refreshCatalog();
  if (r === "ok") return { ok: true, result: r };
  const e = await getEngine();
  if (r === "session" && e.on) {
    setTimeout(() => tick(true), 10);
    return { ok: false, result: r };
  }
  await showServicesPage(true);
  return { ok: false, result: r, opened: true };
}

// The panel on the portal's services page read the table itself (covers
// pages that build the table with scripts).
export async function pageCatalog(rows) {
  if (!Array.isArray(rows) || !rows.length) return { ok: true };
  const { catalog } = await get("catalog");
  const first = !hasRows(catalog);
  await storeCatalog(rows, "page");
  if (first) {
    await log("log.catalogRead", { n: rows.length }, "ok");
    const e = await getEngine();
    if (e.on && (e.phase === "watching" || e.phase === "setup") && !ticking) setTimeout(() => tick(true), 10);
  }
  return { ok: true };
}

// A portal page reported in. If we're waiting on a login and you're already
// logged in, carry on right away.
export async function pageSeen(loggedIn) {
  const e = await getEngine();
  if (loggedIn && e.on && e.phase === "login" && !ticking) setTimeout(() => tick(true), 10);
  return { ok: true };
}

export async function humanPresent() {
  const e = await getEngine();
  if (e.phase !== "found" || !e.found || e.found.human) return { ok: true };
  await updateEngine({ found: { ...e.found, human: true } });
  await log("log.human");
  await schedule(60 * 60000);
  return { ok: true };
}

export async function silenceByUser() {
  await silence();
  return humanPresent();
}

export async function resume() {
  await silence();
  const e = await getEngine();
  if (!e.on) return { ok: true };
  await updateEngine({ phase: "watching", found: null });
  await log("log.resumed", {}, "ok");
  setTimeout(() => tick(true), 10);
  return { ok: true };
}

export async function openBookingPage() {
  const e = await getEngine();
  if (!e.found) return;
  const { tab, created } = await ensurePortalTab(e.found.url);
  if (!created) await chrome.tabs.update(tab.id, { url: e.found.url });
  await bringToFront(tab.id);
}
