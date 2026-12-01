<p align="center"><img src="icons/icon128.png" width="96" alt="SlotRadar"></p>

<h1 align="center">SlotRadar: Prenotami Slot Tracker</h1>

<p align="center"><b>Prenotami slot tracker and alerts for Italian consulate appointments.</b><br>
A Chrome extension that watches the services you pick, keeps you logged in, and sounds the alarm the moment a slot opens.</p>

<p align="center">English · Italiano · 日本語 · 中文</p>

---

## What it does

- **Watches several services at once.** Pick them once. They stay remembered even when the portal switches between Italian and English.
- **Runs in the background.** Checks come from the extension itself, so no portal tab needs to stay open, visible or awake.
- **Logs back in by itself.** The portal ends sessions after about 25 minutes. SlotRadar logs in again with the details you saved and carries on.
- **Is hard to miss.** When a booking form opens you get a siren for 10 minutes and a notification that stays on screen. Chrome jumps to the booking page, and (optionally) your phone gets an urgent alert.
- **Doesn't give up.** It recovers from logouts, portal error pages, lost connections and stalled timers. If nobody reacts to an alarm within 15 minutes, it goes back to watching.
- **Protects your account.** After 3 refused logins in a row it slows to one try every 10 minutes and tells you, so a wrong password can't get the account locked.
- **Never books for you.** It stops at the booking form. Finishing the booking needs the one-time code the portal emails you.
- **Speaks your language.** English, Italiano, 日本語 and 中文, switchable from the popup. "Auto" follows Chrome's language.

## Install

1. Download this repository (green **Code** button → **Download ZIP**) and unzip it.
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder (the one with `manifest.json`).
4. Pin SlotRadar from the puzzle-piece menu so its icon stays in the toolbar.

## Set up (2 minutes)

1. Click the SlotRadar icon → **Setup** → enter your Prenot@mi email and password → **Save**.
2. *(Optional, recommended)* **Phone alerts**: install the free [ntfy](https://ntfy.sh) app, subscribe to the topic shown in Setup, then press **Send test**.
3. Press **Play test siren** and turn the volume up until it would wake you.
4. Go to **Watch** → **Start watching**. SlotRadar logs in and reads your consulate's list of services.
5. Tick the services you want. Ticks save straight away.

You can also pick services from the SlotRadar panel on the portal's own services page.

**Leaving it overnight:** set your PC to never sleep while plugged in (the screen may turn off). Keep Chrome open, the volume up and Do Not Disturb off.

## How it works

| Piece | Job |
|---|---|
| `src/background/engine.js` | The loop. `chrome.alarms` wakes it to check each picked service, handle logins and alarms, and recover from stalls |
| `src/background/portal.js` | Checks a booking page over HTTP. Sold out means the server redirects back to the list; open means the booking form is there |
| `src/background/login.js` | Logs in by filling the form from a script in the page. If the page ignores script-filled fields, it types with real keystrokes (`chrome.debugger`) instead, and remembers which works |
| `src/background/services.js` | Remembers your picks by booking number, by every wording seen (both languages), and by table position |
| `src/shared/i18n.js` | All interface text in English, Italian, Japanese and Chinese |
| `src/offscreen/` | Plays the siren and reads the services table |
| `src/content/panel.js` | The status panel on the portal's pages |
| `src/popup/` | The toolbar popup |

Rounds are 20–40 s apart. The gap is random so users never hit the portal in lockstep. Around the usual release times (23:50–00:25 and 08:30–10:30, Rome time) it drops to 8–16 s. All timings are in `src/background/config.js`.

## Privacy and permissions

SlotRadar has no server and collects nothing. Full details: [PRIVACY.md](PRIVACY.md).

- Your login is stored in Chrome's local extension storage on your computer (not encrypted). It is only ever typed into the portal's login page, and never appears in the activity log.
- It talks only to `prenotami.esteri.it` and `iam.esteri.it`. If you turn on phone alerts it also talks to `ntfy.sh`, and only the alert text is sent.

| Permission | Why |
|---|---|
| `prenotami.esteri.it`, `iam.esteri.it` | Check booking pages, read the services list, log in |
| `ntfy.sh` | Optional phone alerts |
| `scripting` | Fill in the login form |
| `debugger` | Fallback login with real keystrokes, for pages that ignore script-filled fields. Chrome shows a "debugging this browser" bar for the few seconds it runs |
| `alarms` | Wake the background loop on schedule |
| `offscreen` | Play the siren and parse the services page |
| `notifications` | The on-screen alert |
| `storage` | Your settings, picks and activity log |

## Disclaimer

SlotRadar is an independent, unofficial project. It is not affiliated with or endorsed by the Italian Ministry of Foreign Affairs (MAECI) or the Prenot@mi portal. Use it for your own appointments, at the gentle default pace, and in line with the portal's terms of use. There is no guarantee that it will catch every slot.
