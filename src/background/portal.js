// Talking to the portal over plain HTTP requests (no tab needed).
//
// How a booking page answers:
//  - slots gone      -> the server redirects back to /Services
//  - slots available -> the booking page stays and contains the booking form
//  - session expired -> redirect to the login system
// The redirect is decided by the server, so it doesn't depend on the page's
// language or scripts.

import { PORTAL, SERVICES_URL, LOGIN_HOST } from "./config.js";

const OPEN_SIGNS = [/\bbookingForm\b/, /\bbtnAvanti\b/, /\bPrivacyCheck\b/];
const FULL_SIGNS = [/posti disponibili per il servizio scelto sono esauriti/i];
const LOGGED_IN_SIGN = /\blogoutForm\b/i;

export const isPortalUrl = (url) => typeof url === "string" && url.startsWith(PORTAL + "/");

function onLoginSystem(url) {
  const u = (url || "").toLowerCase();
  return u.includes(LOGIN_HOST) || u.includes("returnurl=");
}

export function classify(askedUrl, landedUrl, status, html) {
  if (onLoginSystem(landedUrl)) return { kind: "session" };

  const asked = new URL(askedUrl).pathname.toLowerCase();
  const landed = new URL(landedUrl).pathname.toLowerCase();
  const loggedIn = LOGGED_IN_SIGN.test(html);

  if (landed.startsWith("/error")) return { kind: "error", detail: "portal error page" };
  if (status >= 500) return { kind: "error", detail: `HTTP ${status}` };
  if (landed !== asked) return loggedIn ? { kind: "full" } : { kind: "session" };
  if (OPEN_SIGNS.some((re) => re.test(html))) return { kind: "open" };
  if (FULL_SIGNS.some((re) => re.test(html))) return { kind: "full" };
  if (!loggedIn) return { kind: "session" };
  return { kind: "unknown" };
}

async function load(url) {
  const res = await fetch(url, { credentials: "include", cache: "no-store", redirect: "follow" });
  const html = await res.text();
  return { landed: res.url || url, status: res.status, html };
}

// Checks one booking page.
export async function probe(url) {
  if (!isPortalUrl(url)) return { kind: "error", detail: "not a portal address" };
  try {
    const { landed, status, html } = await load(url);
    return classify(url, landed, status, html);
  } catch (e) {
    return { kind: "error", detail: e.message || "network error" };
  }
}

// Fetches the services page. { kind: "ok", html } | { kind: "session" } | { kind: "error" }
export async function fetchServicesPage() {
  try {
    const { landed, html } = await load(SERVICES_URL);
    if (onLoginSystem(landed) || !LOGGED_IN_SIGN.test(html)) return { kind: "session" };
    return { kind: "ok", html };
  } catch (e) {
    return { kind: "error", detail: e.message || "network error" };
  }
}
