// Getting your attention: siren, desktop notification, phone push.

import { getPrefs } from "./store.js";
import { toOffscreen, closeOffscreen } from "./offscreen.js";
import { tr } from "./lang.js";

const ICON = chrome.runtime.getURL("icons/icon128.png");

export function notify(kind, title, message, buttons) {
  chrome.notifications.create(`${kind}-${Date.now()}`, {
    type: "basic",
    iconUrl: ICON,
    title,
    message,
    priority: 2,
    requireInteraction: true,
    ...(buttons ? { buttons } : {})
  }, () => void chrome.runtime.lastError);
}

// Desktop notification + phone push, both translated.
export async function tell(kind, titleKey, bodyKey, params = {}, priority = 4) {
  const [title, body] = await Promise.all([tr(titleKey, params), tr(bodyKey, params)]);
  notify(kind, title, body);
  push(title, body, priority, ["warning"]);
}

// Optional phone alert through ntfy.sh, off until a topic is saved in the
// popup. Only the alert text is sent, never the login.
export async function push(title, message, priority = 4, tags = []) {
  const { phone } = await chrome.storage.local.get("phone");
  const topic = phone && phone.topic;
  if (!topic) return { ok: false, error: "No phone topic saved." };
  try {
    const res = await fetch("https://ntfy.sh/", {
      method: "POST",
      body: JSON.stringify({ topic, title, message, priority, tags })
    });
    return res.ok ? { ok: true } : { ok: false, error: `ntfy.sh answered ${res.status}` };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function raiseAlarm(label, sub, prefs) {
  const title = await tr("n.slotTitle", { label });
  const body = (sub ? sub + "\n" : "") + (await tr("n.slotBody"));
  notify("slot", title, body, [{ title: await tr("btn.silenceAlarm") }, { title: await tr("btn.openBooking") }]);
  push(title, body, 5, ["rotating_light"]);
  try {
    await toOffscreen({ type: "siren-start", minutes: prefs.alarmMin, sound: prefs.sound, volume: prefs.volume });
  } catch (e) {
    console.warn("[SlotRadar] siren failed:", e.message);
  }
}

export async function testSiren() {
  const prefs = await getPrefs();
  notify("test", await tr("n.testTitle"), await tr("n.testBody"));
  return toOffscreen({ type: "siren-start", minutes: 0.25, sound: prefs.sound, volume: prefs.volume });
}

export async function testPush() {
  return push(await tr("n.pushTestTitle"), await tr("n.pushTestBody"), 4, ["white_check_mark"]);
}

export async function silence() {
  await closeOffscreen();
  const all = await chrome.notifications.getAll();
  for (const id of Object.keys(all || {})) chrome.notifications.clear(id);
}
