// The portal tab. Checks run without one; a tab is only needed to log in and
// to show you the booking form.

import { PORTAL_TAB_PATTERNS } from "./config.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function findPortalTab() {
  const tabs = await chrome.tabs.query({ url: PORTAL_TAB_PATTERNS });
  return tabs.find((t) => t.active) || tabs[0] || null;
}

// Uses an open portal tab, or opens one in the background.
export async function ensurePortalTab(url) {
  const tab = await findPortalTab();
  if (tab) return { tab, created: false };
  return { tab: await chrome.tabs.create({ url, active: false }), created: true };
}

export async function waitComplete(tabId, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    let tab;
    try { tab = await chrome.tabs.get(tabId); } catch { return null; }
    if (tab.status === "complete") return tab;
    await sleep(300);
  }
  return null;
}

export async function navigate(tabId, url) {
  await chrome.tabs.update(tabId, { url });
  await sleep(400);
  return waitComplete(tabId);
}

export async function bringToFront(tabId) {
  try {
    const tab = await chrome.tabs.update(tabId, { active: true });
    const win = await chrome.windows.get(tab.windowId);
    await chrome.windows.update(tab.windowId, {
      focused: true,
      drawAttention: true,
      ...(win.state === "minimized" ? { state: "normal" } : {})
    });
  } catch { /* tab or window closed */ }
}
