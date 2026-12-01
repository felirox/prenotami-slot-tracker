// SlotRadar popup.

const $ = (id) => document.getElementById(id);
const send = (type, extra = {}) => chrome.runtime.sendMessage({ type, ...extra });
const TOPIC_RE = /^[A-Za-z0-9_-]{8,64}$/;

document.head.insertAdjacentHTML("beforeend", `<style>${SR.STYLES}</style>`);
$("logo").innerHTML = SR.LOGO;
$("brand").innerHTML = SR.BRAND;

let state = {};

// ── Language ────────────────────────────────────────────────────────────────

function fillLanguages() {
  const pref = (state.prefs && state.prefs.lang) || "auto";
  $("lang").innerHTML = [["auto", SR.tr("lang.auto")], ...SRI18N.LANGS]
    .map(([code, name]) => `<option value="${code}"${code === pref ? " selected" : ""}>${code === "auto" ? "🌐 " : ""}${SR.esc(name)}</option>`)
    .join("");
}

function applyLanguage() {
  SR.setLang(state.prefs && state.prefs.lang);
  SR.translatePage(document);
  fillLanguages();
  fillTimeOptions();
  drawPrefs();
}

// ── Settings (saved as soon as they change) ─────────────────────────────────

const PREF_DEFAULTS = { pace: "normal", releaseBoost: true, sound: "siren", volume: 0.8, alarmMin: 10, resumeMin: 15 };
const prefs = () => ({ ...PREF_DEFAULTS, ...(state.prefs || {}) });

function fillTimeOptions() {
  $("alarmMin").innerHTML = [1, 2, 5, 10, 20, 30]
    .map((n) => `<option value="${n}">${SR.esc(SR.tr("time.min", { n }))}</option>`).join("");
  $("resumeMin").innerHTML = [5, 10, 15, 30, 60]
    .map((n) => `<option value="${n}">${SR.esc(SR.tr("resume.after", { n }))}</option>`).join("") +
    `<option value="0">${SR.esc(SR.tr("resume.never"))}</option>`;
}

function drawPrefs() {
  const p = prefs();
  $("pace").value = p.pace;
  $("releaseBoost").checked = !!p.releaseBoost;
  $("resumeMin").value = String(p.resumeMin);
  $("sound").value = p.sound;
  $("volume").value = Math.round(p.volume * 100);
  $("volumeOut").textContent = `${Math.round(p.volume * 100)}%`;
  $("alarmMin").value = String(p.alarmMin);
}

document.querySelectorAll("[data-pref]").forEach((el) => {
  if (el.type === "range") el.addEventListener("input", () => { $("volumeOut").textContent = `${el.value}%`; });
  el.addEventListener("change", () => {
    let value = el.type === "checkbox" ? el.checked : el.value;
    if ("number" in el.dataset) value = Number(value);
    if ("percent" in el.dataset) value = Number(value) / 100;
    chrome.storage.local.set({ prefs: { ...(state.prefs || {}), [el.dataset.pref]: value } });
  });
});

$("lang").onchange = () => chrome.storage.local.set({ prefs: { ...(state.prefs || {}), lang: $("lang").value } });

// ── Tabs ────────────────────────────────────────────────────────────────────

function showTab(name) {
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  for (const t of ["watch", "setup", "activity"]) $("tab-" + t).hidden = t !== name;
}
document.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
document.querySelectorAll("[data-goto]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); showTab(a.dataset.goto); }));

// ── Rendering ───────────────────────────────────────────────────────────────

const hasLogin = () => !!(state.credentials && state.credentials.username && state.credentials.password);

async function load() {
  state = await chrome.storage.local.get(["engine", "selection", "catalog", "activity", "credentials", "phone", "prefs"]);
  applyLanguage();
  render();
  // First run: the login comes first, everything else after.
  if (!hasLogin()) {
    showTab("setup");
    $("user").focus();
  }
}

function render() {
  const e = state.engine || {};
  const p = SR.phase(e, state.selection);
  $("pill").className = `sr-pill sr-${p.tone}`;
  $("pill").textContent = p.label;
  $("heroDetail").textContent = p.detail;
  $("countdown").textContent = SR.countdown(e);

  const found = e.phase === "found" && e.found;
  $("banner").hidden = !found;
  if (found) $("bannerText").textContent = e.found.label + (e.found.sub ? ` · ${e.found.sub}` : "");

  $("checkNow").hidden = !e.on || !!found;
  $("power").textContent = SR.tr(e.on ? "btn.stopWatching" : "btn.startWatching");
  $("power").className = `sr-btn big ${e.on ? "sr-danger" : "sr-primary"}`;

  const hasLogin = !!(state.credentials && state.credentials.username);
  $("loginHint").hidden = hasLogin;
  $("setupDot").hidden = hasLogin;

  // Don't redraw the list under your mouse while you're ticking.
  if (!$("services").matches(":hover")) drawServices();
  const c = state.catalog;
  $("listInfo").textContent = c && c.rows && c.rows.length ? SR.tr("list.info", { n: c.rows.length, time: SR.clock(c.at) }) : "";

  if (hasLogin) {
    if (document.activeElement !== $("user")) $("user").value = state.credentials.username;
    $("pass").placeholder = SR.tr("login.placeholder");
    $("loginInfo").innerHTML = `<span class="ok">${SR.esc(SR.tr("login.ready", { user: state.credentials.username }))}</span>`;
  } else {
    $("pass").placeholder = "";
    $("loginInfo").textContent = SR.tr("login.none");
  }

  const topic = state.phone && state.phone.topic;
  if (!$("topic").value) $("topic").value = topic || randomTopic();
  if (!$("topicInfo").dataset.busy) {
    $("topicInfo").innerHTML = topic ? `<span class="ok">${SR.esc(SR.tr("phone.on"))}</span>` : SR.esc(SR.tr("phone.off"));
  }

  $("activity").innerHTML = SR.activityList(state.activity, 150);
}

function drawServices() {
  $("services").innerHTML = SR.pickList(state.catalog, state.selection, (state.engine || {}).results);
  $("services").querySelectorAll("input[type=checkbox]").forEach((box) => (box.onchange = saveTicks));
  const open = $("services").querySelector("[data-action=open-services]");
  if (open) open.onclick = () => { send("open-services"); window.close(); };
}

async function saveTicks() {
  const indexes = [...$("services").querySelectorAll("input[type=checkbox]:checked")].map((b) => +b.dataset.idx);
  await send("set-selection", { indexes });
}

function randomTopic() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return "slotradar-" + Array.from(bytes, (b) => (b % 36).toString(36)).join("");
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const [k, v] of Object.entries(changes)) state[k] = v.newValue;
  if (changes.prefs) { applyLanguage(); drawServices(); }
  render();
});
setInterval(() => { $("countdown").textContent = SR.countdown(state.engine); }, 1000);
$("services").addEventListener("mouseleave", drawServices);

// ── Watch tab ───────────────────────────────────────────────────────────────

$("power").onclick = () => send("power", { on: !(state.engine && state.engine.on) });
$("checkNow").onclick = () => send("check-now");
$("refresh").onclick = async () => {
  $("listInfo").textContent = SR.tr("list.reading");
  const r = await send("refresh-catalog");
  if (r && r.ok) return;
  $("listInfo").textContent = SR.tr(r && r.opened ? "list.opened" : r && r.result === "session" ? "list.session" : "list.failed");
};
$("silence").onclick = () => send("silence");
$("resume").onclick = () => send("resume");
$("openBooking").onclick = () => { send("silence"); send("open-booking"); };

// ── Setup tab ───────────────────────────────────────────────────────────────

$("saveLogin").onclick = async () => {
  const username = $("user").value.trim();
  const typed = $("pass").value;
  const old = state.credentials;
  const password = typed || (old && old.username === username ? old.password : "");
  if (!username || !password) {
    $("loginInfo").innerHTML = `<span class="bad">${SR.esc(SR.tr("login.missing"))}</span>`;
    return;
  }
  const firstTime = !hasLogin();
  await chrome.storage.local.set({ credentials: { username, password } });
  $("pass").value = "";
  if (firstTime) showTab("watch");
};

// Enter in the login fields saves, like any login form.
for (const id of ["user", "pass"]) {
  $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") $("saveLogin").click(); });
}

$("forgetLogin").onclick = async () => {
  await chrome.storage.local.remove("credentials");
  $("user").value = "";
  $("pass").value = "";
};

async function saveTopic() {
  const topic = $("topic").value.trim();
  if (topic && !TOPIC_RE.test(topic)) {
    $("topicInfo").innerHTML = `<span class="bad">${SR.esc(SR.tr("phone.bad"))}</span>`;
    return false;
  }
  await chrome.storage.local.set({ phone: { topic } });
  return !!topic;
}
$("saveTopic").onclick = saveTopic;
$("testTopic").onclick = async () => {
  if (!(await saveTopic())) return;
  $("topicInfo").dataset.busy = "1";
  $("topicInfo").textContent = SR.tr("phone.sending");
  const r = await send("test-push");
  $("topicInfo").innerHTML = r && r.ok
    ? `<span class="ok">${SR.esc(SR.tr("phone.sent"))}</span>`
    : `<span class="bad">${SR.esc(SR.tr("phone.failed", { error: (r && r.error) || "no answer" }))}</span>`;
  setTimeout(() => { delete $("topicInfo").dataset.busy; }, 6000);
};
$("testSiren").onclick = () => send("test-siren");

// ── Activity tab ────────────────────────────────────────────────────────────

$("download").onclick = () => {
  const lines = (state.activity || []).map((r) => `${new Date(r.t).toISOString()} [${r.level}] ${SR.entryText(r)}`);
  const text = [`SlotRadar ${chrome.runtime.getManifest().version}`, new Date().toISOString(), "", ...lines].join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `slotradar-log-${Date.now()}.txt` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
$("clear").onclick = () => chrome.storage.local.set({ activity: [] });

load();
