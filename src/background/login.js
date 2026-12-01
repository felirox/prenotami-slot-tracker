// Logging in with the username and password saved in the popup.
//
// Two methods, and the engine remembers whichever one works:
//  - "script": fills the fields and presses the button from a script inside
//    the page. Silent and works in a background tab.
//  - "keys": types through chrome.debugger, which produces real (trusted)
//    keystrokes, for login pages that ignore script-filled fields. Chrome
//    shows its "debugging this browser" bar while it runs.
//
// The password only ever goes into the login page's own password field. It is
// never logged, stored anywhere else, or built into a code string.

import { SERVICES_URL, LOGIN_HOST, LOGIN } from "./config.js";
import { ensurePortalTab, navigate, waitComplete } from "./tabs.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Functions that run inside the page (each must be self-contained) ────────

// Looks at the page, tags the login fields (data-sr="user" / "password") or a
// link to the login page (data-sr="way"), and reports what it found.
function inspectPage() {
  const usable = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; };
  document.querySelectorAll("[data-sr]").forEach((e) => e.removeAttribute("data-sr"));

  const loggedIn = !!document.querySelector("#logoutForm, form[action*='logoff' i], form[action*='logout' i]");
  const onLoginHost = /(^|\.)iam\.esteri\.it$/i.test(location.hostname);
  const pw = [...document.querySelectorAll('input[type="password"]')].find(usable) || null;
  const texts = [...document.querySelectorAll("input")].filter((e) =>
    ["text", "email", "tel"].includes((e.getAttribute("type") || "text").toLowerCase()) && usable(e) && !e.readOnly);
  const says = (e) => /user|email|mail|login|account|utente|fiscal/i
    .test([e.name, e.id, e.autocomplete, e.placeholder, e.getAttribute("aria-label")].join(" "));

  let user = null;
  if (onLoginHost || pw) {
    user = texts.find(says) || null;
    if (!user && pw) user = texts.filter((e) => e.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING).pop() || null;
    if (!user && !pw && texts.length === 1) user = texts[0];
  }
  if (user) user.setAttribute("data-sr", "user");
  if (pw) pw.setAttribute("data-sr", "password");

  let way = null;
  if (!loggedIn && !user && !pw) {
    const all = [...document.querySelectorAll("a[href], button, input[type=submit]")].filter(usable);
    const el =
      all.find((e) => /iam\.esteri\.it|oauth|openid|\/login|signin|authorize/i.test(e.getAttribute("href") || "")) ||
      all.find((e) => /log\s*in|sign\s*in|accedi|accesso|entrar|acesso|anmelden|connexion|ログイン|登录|登入/i.test(e.textContent || e.value || ""));
    if (el) {
      el.setAttribute("data-sr", "way");
      way = { href: el.tagName === "A" ? el.href : null };
    }
  }
  return { host: location.hostname, loggedIn, user: !!user, password: !!pw, way };
}

// Fills the tagged fields and presses the form's button.
function fillPage(username, password) {
  const usable = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; };
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  const put = (el, value) => {
    el.focus();
    setter.call(el, value);   // works with pages built on React/Angular/Vue too
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const user = document.querySelector('[data-sr="user"]');
  const pw = document.querySelector('[data-sr="password"]');
  if (!user && !pw) return { done: false, why: "why.noFieldsOnPage" };
  if (user) put(user, username);
  if (pw) put(pw, password);
  if ((user && user.value !== username) || (pw && pw.value !== password)) {
    return { done: false, why: "why.notKept" };
  }
  const form = (pw || user).form;
  const scope = form || document;
  const label = (b) => (b.value || b.textContent || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
  const buttons = [...scope.querySelectorAll('button, input[type="submit"], input[type="button"]')].filter(usable);
  const wanted = /^(log\s*in|login|sign\s*in|accedi|entra|next|avanti|continua|continue|submit|invia|iniciar|entrar|connexion|anmelden|ログイン|次へ|登录|登入|下一步)$/i;
  const button = buttons.find((b) => wanted.test(label(b))) ||
                 buttons.find((b) => b.type === "submit" && label(b)) ||
                 buttons.find((b) => label(b).length > 1) || null;
  setTimeout(() => {
    if (button) button.click();
    else if (form && form.requestSubmit) form.requestSubmit();
  }, 100);
  return { done: true, step: pw ? "password" : "username" };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

async function run(tabId, func, args = []) {
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func, args, world: "MAIN" });
    return res ? res.result : null;
  } catch {
    return null;   // the page is navigating or not reachable yet
  }
}

async function inspectUntil(tabId, ready, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const state = await run(tabId, inspectPage);
    if (state && ready(state)) return state;
    await sleep(600);
  }
  return null;
}

async function waitToLeaveLogin(tabId, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(800);
    let tab;
    try { tab = await chrome.tabs.get(tabId); } catch { return null; }
    const host = tab.url ? new URL(tab.url).hostname : LOGIN_HOST;
    if (host !== LOGIN_HOST && tab.status === "complete") return tab.url;
  }
  return null;
}

// ── Method 1: script ────────────────────────────────────────────────────────

async function withScript(tabId, creds, note) {
  let r = await run(tabId, fillPage, [creds.username, creds.password]);
  if (!r || !r.done) return r || { done: false, why: "why.unreachable" };
  if (r.step === "username") {
    note("note.twoStep");
    if (!(await inspectUntil(tabId, (s) => s.password, 20000))) return { done: false, why: "why.noPwStep" };
    r = await run(tabId, fillPage, [creds.username, creds.password]);
    if (!r || !r.done) return r || { done: false, why: "why.noPwStep" };
  }
  return { done: true };
}

// ── Method 2: real keystrokes through chrome.debugger ───────────────────────

async function withKeys(tabId, creds) {
  const target = { tabId };
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params || {});
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const inspect = () => evaluate(`(${inspectPage.toString()})()`);
  const typeInto = async (which, text) => {
    const focused = await evaluate(`(() => {
      const e = document.querySelector('[data-sr="${which}"]');
      if (!e) return false;
      e.focus();
      if (e.select) e.select();
      return document.activeElement === e;
    })()`);
    if (!focused) return false;
    await send("Input.insertText", { text });
    const length = await evaluate(`(document.querySelector('[data-sr="${which}"]') || { value: "" }).value.length`);
    return length === text.length;
  };
  const pressEnter = async () => {
    const key = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    await send("Input.dispatchKeyEvent", { type: "keyDown", ...key, text: "\r" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  };
  const clickButton = () => evaluate(`(() => {
    const f = document.querySelector('[data-sr="password"], [data-sr="user"]');
    const scope = (f && f.form) || document;
    const label = (b) => (b.value || b.textContent || "").replace(/\\s+/g, " ").trim();
    const b = [...scope.querySelectorAll('button, input[type="submit"]')].find((x) => label(x).length > 1);
    if (b) b.click();
    return !!b;
  })()`);
  const stillOnForm = async () => {
    try { return await evaluate(`location.hostname === ${JSON.stringify(LOGIN_HOST)} && !!document.querySelector('[data-sr="password"]')`); }
    catch { return false; }   // navigating away: good sign
  };

  await chrome.debugger.attach(target, "1.3");
  try {
    await send("Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
    let state = await inspect();
    if (state.user && !(await typeInto("user", creds.username))) return { done: false, why: "why.userType" };

    if (!state.password) {
      await pressEnter();
      const end = Date.now() + 20000;
      let clicked = false;
      while (Date.now() < end) {
        await sleep(700);
        try { state = await inspect(); } catch { state = null; }
        if (state && state.password) break;
        if (!clicked && Date.now() > end - 17000) { clicked = true; await clickButton().catch(() => {}); }
      }
      if (!state || !state.password) return { done: false, why: "why.noPwStep" };
    }

    if (!(await typeInto("password", creds.password))) return { done: false, why: "why.pwType" };
    await pressEnter();
    // If Enter didn't send the form within a few seconds, press the button once.
    await sleep(5000);
    if (await stillOnForm()) await clickButton().catch(() => {});
    return { done: true };
  } finally {
    await chrome.debugger.detach(target).catch(() => {});
  }
}

// ── The whole login ─────────────────────────────────────────────────────────
// Returns { ok, submitted, why } (why is a translation key). `submitted` means the portal got a login it
// may have refused, which counts toward the lockout guard.

export async function logIn(creds, method, note) {
  const { tab } = await ensurePortalTab(SERVICES_URL);
  const tabId = tab.id;
  const pageMs = LOGIN.pageTimeoutSec * 1000;

  await navigate(tabId, SERVICES_URL);
  let state = await inspectUntil(tabId, (s) => s.loggedIn || s.user || s.password || s.way, pageMs);
  if (!state) return { ok: false, submitted: false, why: "why.noLoad" };
  if (state.loggedIn) return { ok: true, submitted: false };

  if (!state.user && !state.password && state.way) {
    note("note.openLogin");
    if (state.way.href) {
      await navigate(tabId, state.way.href);
    } else {
      await run(tabId, () => { const e = document.querySelector('[data-sr="way"]'); if (e) e.click(); });
      await sleep(800);
      await waitComplete(tabId);
    }
    state = await inspectUntil(tabId, (s) => s.loggedIn || s.user || s.password, pageMs);
    if (!state) return { ok: false, submitted: false, why: "why.noFields" };
    if (state.loggedIn) return { ok: true, submitted: false };
  }

  note(method === "keys" ? "note.fillKeys" : "note.fillScript");
  const filled = method === "keys" ? await withKeys(tabId, creds) : await withScript(tabId, creds, note);
  if (!filled.done) return { ok: false, submitted: false, why: filled.why };

  const landed = await waitToLeaveLogin(tabId, LOGIN.leaveTimeoutSec * 1000);
  if (!landed) return { ok: false, submitted: true, why: "why.still" };
  return { ok: true, submitted: true };
}
