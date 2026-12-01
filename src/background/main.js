// SlotRadar service worker: wires Chrome events to the engine.

import * as engine from "./engine.js";
import { testSiren, testPush } from "./alert.js";

chrome.runtime.onInstalled.addListener(() => engine.boot());
chrome.runtime.onStartup.addListener(() => engine.boot());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "tick") engine.tick();
  if (alarm.name === "watchdog") engine.watchdog();
});

const handlers = {
  power: (m) => engine.power(!!m.on),
  "check-now": () => engine.checkNow(),
  "set-selection": (m) => engine.setSelection(m.indexes, !!m.start),
  "refresh-catalog": () => engine.refreshCatalogNow(),
  catalog: (m) => engine.pageCatalog(m.rows),
  page: (m) => engine.pageSeen(!!m.loggedIn),
  human: () => engine.humanPresent(),
  silence: () => engine.silenceByUser(),
  resume: () => engine.resume(),
  "open-booking": () => engine.openBookingPage(),
  "open-services": () => engine.showServicesPage(true),
  "test-siren": () => testSiren(),
  "test-push": () => testPush()
};

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (!message || message.target === "offscreen") return false;
  const handler = handlers[message.type];
  if (!handler) return false;
  Promise.resolve()
    .then(() => handler(message))
    .then((r) => reply(r || { ok: true }), (e) => reply({ ok: false, error: e.message }));
  return true;
});

// Notifications: clicking it or its "Silence" button means you've seen it.
chrome.notifications.onClicked.addListener(() => {
  engine.silenceByUser();
  engine.openBookingPage();
});
chrome.notifications.onButtonClicked.addListener((_id, index) => {
  engine.silenceByUser();
  if (index === 1) engine.openBookingPage();
});
chrome.notifications.onClosed.addListener((_id, byUser) => {
  if (byUser) engine.silenceByUser();
});

// Toolbar badge mirrors the engine state.
const BADGE = {
  watching: ["ON", "#16a34a"],
  setup: ["SET", "#2563eb"],
  login: ["•••", "#d97706"],
  found: ["!", "#e11d48"]
};

function paintBadge(e) {
  const [text, color] = (e && e.on && BADGE[e.phase]) || ["", "#000000"];
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.engine) paintBadge(changes.engine.newValue);
});
chrome.storage.local.get("engine").then(({ engine: e }) => paintBadge(e));
