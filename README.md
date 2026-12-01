<p align="center"><img src="icons/icon128.png" width="64" alt="SlotRadar icon"></p>

<h1 align="center">SlotRadar</h1>
<p align="center">Appointment alerts for Prenot@mi.<br>Choose your services. Get notified when a booking form opens.</p>
<p align="center"><a href="https://github.com/felirox/prenotami-slot-tracker/releases/latest"><b>Download the latest version</b></a><br>English · Italiano · 日本語 · 中文</p>

SlotRadar checks selected consular services in the background and signs in again when your session expires. It alerts you by sound and browser notification, with optional phone alerts. **You complete the booking yourself.**

[Install](#install) · [Set up](#1-save-your-login) · [Watch services](#2-choose-services-and-start-watching) · [Respond to an alert](#3-when-an-alert-appears) · [Privacy](PRIVACY.md)

## Install

For Chrome and other Chromium browsers, including Edge, Brave, Opera and Vivaldi. Firefox and Safari are not supported.

| Step | What to do |
|:---|:---|
| **1. Download** | Get `prenotami-slot-tracker-<version>.zip` from the [latest release](https://github.com/felirox/prenotami-slot-tracker/releases/latest). |
| **2. Extract** | Unzip it into a folder you will keep. The browser loads the extension from that folder. |
| **3. Open extensions** | In Chrome, enter `chrome://extensions` in the address bar. In Edge, use `edge://extensions`. |
| **4. Load** | Enable **Developer mode**, click **Load unpacked**, and select the extracted folder containing `manifest.json`. |
| **5. Pin** | Open the toolbar's Extensions menu and pin SlotRadar. Click its icon to begin. |

<details>
<summary>Other browsers and updating</summary>

Brave: `brave://extensions` · Opera: `opera://extensions` · Vivaldi: `vivaldi://extensions`.

To update, extract the new ZIP over the same folder, replace the files, then click **Reload** on SlotRadar's extension card. Your saved login, services and settings are kept.

</details>

## 1. Save your login

Open SlotRadar → **Setup**. Enter your Prenot@mi email and password, then click **Save**. The login is stored on your computer without encryption; **Forget** removes it.

![Setup: enter your portal email and password, then click Save.](docs/images/setup.png)

## 2. Choose services and start watching

Go to **Watch** → **Start watching**. SlotRadar opens the portal and loads your consulate's services. Tick the services you need; each change saves automatically.

![Watch: select services, read the countdown and results, and use the main button to start or stop monitoring.](docs/images/watch.png)

Before leaving it running, use **Setup → Test sound** and choose a volume you can hear. Keep the browser running and the computer awake. The portal tab can be closed.

## 3. When an alert appears

Click **Open booking page** to check the form. **Silence** stops the sound. Complete the form and any email verification on Prenot@mi. An alert does not reserve an appointment.

![Alert controls: Open booking page, Silence, and Resume watching.](docs/images/alert.png)

Monitoring either resumes after the delay set in Setup or stays paused until you click **Resume watching**. The Watch tab shows which applies.

<details>
<summary><b>Optional: phone alerts</b></summary>

Install the [ntfy app](https://ntfy.sh), subscribe to your topic, and save the same topic in **Setup → Phone alerts**. Click **Send test** to check it.

![Phone alerts: subscribe to your own topic in ntfy, save it in SlotRadar, and send a test notification.](docs/images/phone.png)

Use a random topic and keep it private. Anyone who knows the topic can read its messages. Do not use the example topic in the picture.

</details>

<details>
<summary><b>Settings, activity and troubleshooting</b></summary>

- **Settings:** Setup contains the check interval, faster checks at release times, alarm sound, volume, duration and resume delay. The popup's language menu includes English, Italian, Japanese and Chinese; **Auto** follows your browser's language.
- **Activity:** lists recent checks and sign-in attempts. Click **Download log** to save it when investigating a problem.
- **Cannot load the extension:** extract the ZIP first, then select the folder containing `manifest.json`.
- **Sign-in keeps failing:** check your saved login or sign in on the portal. After three rejected logins, SlotRadar waits ten minutes between attempts.
- **No sound:** run **Test sound** and check your computer's volume and notification settings.
- **No phone alert:** check that the topic in ntfy matches the one saved in Setup, then click **Send test**.

</details>

*Screenshots show SlotRadar with example data, not real appointment availability.*

---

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
