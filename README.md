<p align="center"><img src="icons/icon128.png" width="96" alt="SlotRadar"></p>

<h1 align="center">SlotRadar: Prenotami Slot Tracker</h1>

<p align="center"><b>Prenotami slot tracker and alerts for Italian consulate appointments.</b><br>
Choose the consular services you want to check and get an alert when a booking form opens.</p>

<p align="center"><a href="https://github.com/felirox/prenotami-slot-tracker/releases/latest"><b>⬇ Download the latest version</b></a> · Free · English · Italiano · 日本語 · 中文</p>

---

## What it does

SlotRadar checks the services you select and alerts you when a booking form opens. You complete the booking on Prenot@mi, including any email verification code.

- Checks several services in the background. Keep the browser running and your computer awake; the portal tab can be closed.
- Saves your service choices across Italian and English portal pages.
- Signs in again using your saved login when the session expires.
- Plays an alarm, shows a browser notification and opens the booking page. Phone alerts through ntfy are optional.
- Retries after connection errors or interrupted checks. After three rejected logins, it waits ten minutes between attempts to reduce repeated login attempts.
- Lets you change the check interval, alarm sound, volume, duration and whether monitoring resumes after an alert.
- Includes English, Italian, Japanese and Chinese. Choose a language in the popup, or use **Auto** to follow your browser's language.

### Watch and alerts

<p>
<img src="docs/images/watch.png" width="380" alt="Watch tab with two example services selected and their latest check results.">
<img src="docs/images/alert.png" width="380" alt="Booking form alert with Open booking page, Silence and Resume watching buttons.">
</p>

These screenshots use the extension's interface with example services and data. They do not show real appointment availability.

## Install

![Installation: download the ZIP, extract it, open the extensions page, enable Developer mode and load the extracted folder.](docs/images/install.png)

*Illustrated steps for Chrome. Browser labels and layout may differ.*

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

<img src="docs/images/setup.png" width="380" alt="Setup tab showing portal login, check interval, optional phone alerts and alarm settings.">

*Example settings. The login fields are empty.*

1. Click the SlotRadar icon. The first time, it opens on **Setup**: enter your Prenot@mi email and password and press **Save**.
2. *(Optional)* **Phone alerts**: install the [ntfy](https://ntfy.sh) app, subscribe to the topic shown in Setup, then press **Send test**.
3. Press **Test sound** and set a volume you can hear.
4. Go to **Watch** and press **Start watching**. The portal's services page opens and SlotRadar reads your consulate's list.
5. Tick the services you want, in the popup or in the SlotRadar panel on the page. Your selection is saved when you tick or untick a service.

**Leaving it overnight:** set your PC to never sleep while plugged in (the screen may turn off). Keep the browser open, the volume up and Do Not Disturb off.

## When an alert appears

Click **Open booking page** and check the form on Prenot@mi. **Silence** stops the sound. You still need to complete the booking; an alert is not a reservation.

The Watch tab shows whether monitoring will resume at a set time or wait for **Resume watching**. You can change this in Setup.

## Activity

<img src="docs/images/activity.png" width="380" alt="Activity tab with example check results and Download log and Clear buttons.">

Activity lists recent checks and login attempts. Use **Download log** to save it when investigating a problem. This screenshot shows example entries.

## How it works

| Piece | Job |
|---|---|
| `src/background/engine.js` | Uses `chrome.alarms` to check each selected service, handle logins and alarms, and recover from stalls |
| `src/background/portal.js` | Checks a booking page over HTTP. Sold out means the server redirects back to the list; open means the booking form is there |
| `src/background/login.js` | Logs in by filling the form from a script in the page. If the page ignores script-filled fields, it types with real keystrokes (`chrome.debugger`) instead, and remembers which works |
| `src/background/services.js` | Remembers your picks by booking number, by every wording seen (both languages), and by table position |
| `src/shared/i18n.js` | All interface text in English, Italian, Japanese and Chinese |
| `src/offscreen/` | Plays the siren and reads the services table |
| `src/content/panel.js` | The status panel on the portal's pages |
| `src/popup/` | The toolbar popup |

By default rounds are 20–40 s apart (10–20 s or 60–120 s if you change it in Setup). The gap is random to spread out requests. Around the usual release times (23:50–00:25 and 08:30–10:30, Rome time) it can drop to 8–16 s. All timings are in `src/background/config.js`.

## Privacy and permissions

SlotRadar has no backend of its own or analytics. Optional phone alerts use ntfy.sh. Full details: [PRIVACY.md](PRIVACY.md).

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

SlotRadar is an independent, unofficial project. It is not affiliated with or endorsed by the Italian Ministry of Foreign Affairs (MAECI) or the Prenot@mi portal. Use it for your own appointments, at the default check interval, and in line with the portal's terms of use. There is no guarantee that it will catch every slot.
