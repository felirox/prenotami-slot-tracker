// Activity log shown in the popup and the in-page panel. Entries are stored
// as message keys plus parameters, so they show in whatever language you pick,
// even after the fact. Only the service worker writes it, through one queue.
// Logins and passwords are never written here.

const MAX_LINES = 400;
let queue = Promise.resolve();

export function log(key, params = {}, level = "info") {
  console.log(`[SlotRadar] ${key}`, params);
  queue = queue
    .then(async () => {
      const { activity = [] } = await chrome.storage.local.get("activity");
      activity.push({ t: Date.now(), level, key, params });
      await chrome.storage.local.set({ activity: activity.slice(-MAX_LINES) });
    })
    .catch(() => {});
  return queue;
}
