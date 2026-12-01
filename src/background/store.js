// Storage helpers. The engine state is one object, updated through a queue so
// concurrent updates (a tick and a message from the popup) never overwrite
// each other.

export const get = (keys) => chrome.storage.local.get(keys);
export const set = (items) => chrome.storage.local.set(items);

const ENGINE_DEFAULTS = {
  on: false,
  phase: "off",          // off | setup | watching | login | found
  nextAt: 0,
  lastCheckAt: 0,
  checks: 0,
  results: {},           // selection key -> { kind, at }
  loginAttempts: 0,
  rejected: 0,           // submitted logins the portal refused, in a row
  loginMethod: "script", // script | keys
  needsYou: false,
  found: null,           // { key, label, sub, url, at, pausedUntil, human }
  errorStreak: 0,
  portalErrorStreak: 0
};

let queue = Promise.resolve();

export async function getEngine() {
  const { engine } = await get("engine");
  return { ...ENGINE_DEFAULTS, ...(engine || {}) };
}

export function updateEngine(patch) {
  const next = queue.then(async () => {
    const current = await getEngine();
    const changes = typeof patch === "function" ? patch(current) : patch;
    const updated = { ...current, ...changes };
    await set({ engine: updated });
    return updated;
  });
  queue = next.catch(() => {});
  return next;
}
