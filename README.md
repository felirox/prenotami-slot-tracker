<p align="center"><img src="icons/icon128.png" width="96" alt="SlotRadar"></p>

<h1 align="center">SlotRadar: Prenotami Slot Tracker</h1>

<p align="center"><b>Prenotami slot tracker and alerts for Italian consulate appointments.</b><br>
A browser extension that watches the services you pick, keeps you logged in, and sounds the alarm the moment a slot opens.</p>

<p align="center"><a href="https://github.com/felirox/prenotami-slot-tracker/releases/latest"><b>⬇ Download the latest version</b></a> · Free · English · Italiano · 日本語 · 中文</p>

---

## What it does

- **Watches several services at once.** Pick them once. They stay remembered even when the portal switches between Italian and English.
- **Runs in the background.** Checks come from the extension itself, so no portal tab needs to stay open, visible or awake.
- **Logs back in by itself.** The portal ends sessions after about 25 minutes. SlotRadar logs in again with the details you saved and carries on.
- **Is hard to miss.** When a booking form opens you hear an alarm and get a notification that stays on screen. The browser jumps to the booking page, and (optionally) your phone gets an urgent alert.
- **Doesn't give up.** It recovers from logouts, portal error pages, lost connections and stalled timers. If nobody reacts to an alarm, it goes back to watching after a while (or stays paused, your choice).
- **Is yours to tune.** Check pace, faster checks at release times, alarm sound, volume and length, and what happens after an alarm, all in Setup.
- **Protects your account.** After 3 refused logins in a row it slows to one try every 10 minutes and tells you, so a wrong password can't get the account locked.
- **Never books for you.** It stops at the booking form. Finishing the booking needs the one-time code the portal emails you.
- **Speaks your language.** English, Italiano, 日本語 and 中文, switchable from the popup. "Auto" follows Chrome's language.

## Install (2 minutes)

Works in **Chrome, Edge, Brave, Opera, Vivaldi** and other Chromium browsers, on Windows, Mac and Linux. Firefox and Safari aren't supported.

1. **Download** `prenotami-slot-tracker-<version>.zip` from the [latest release](https://github.com/felirox/prenotami-slot-tracker/releases/latest).
2. **Unzip it** into a folder you'll keep, for example `Documents\prenotami-slot-tracker`. Don't delete this folder later: the browser runs the extension from it.
3. **Open your browser's extensions page** by typing this into the address bar:

   | Browser | Address |
   |---|---|
   | Chrome | `chrome://extensions` |
   | Edge | `edge://extensions` |
   | Brave | `brave://extensions` |
   | Opera | `opera://extensions` |
   | Vivaldi | `vivaldi://extensions` |

4. **Turn on Developer mode**: a switch at the top right (in Edge, on the left).
5. Click **Load unpacked** and select the folder from step 2 (the one that contains `manifest.json`).
6. **Pin it**: click the puzzle-piece icon in the toolbar, then the pin next to SlotRadar.

The browser may sometimes show a "Disable developer mode extensions" notice. Close it or press **Keep**; SlotRadar keeps working.

### Updating

Download the new zip and unzip it **over the same folder**, replacing the files. Then press the **↻ reload** button on SlotRadar's card in the extensions page. Your login, services and settings are kept.

## Set up

1. Click the SlotRadar icon. The first time, it opens on **Setup**: enter your Prenot@mi email and password and press **Save**.
2. *(Optional, recommended)* **Phone alerts**: install the free [ntfy](https://ntfy.sh) app, subscribe to the topic shown in Setup, then press **Send test**.
3. Press **Test sound** and turn the volume up until it would wake you.
4. Go to **Watch** and press **Start watching**. The portal's services page opens and SlotRadar reads your consulate's list.
5. Tick the services you want, in the popup or in the SlotRadar panel on the page. Ticks save straight away.

**Leaving it overnight:** set your PC to never sleep while plugged in (the screen may turn off). Keep the browser open, the volume up and Do Not Disturb off.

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

By default rounds are 20–40 s apart (10–20 s or 60–120 s if you change it in Setup). The gap is random so users never hit the portal in lockstep. Around the usual release times (23:50–00:25 and 08:30–10:30, Rome time) it can drop to 8–16 s. All timings are in `src/background/config.js`.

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
