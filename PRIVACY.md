# Privacy policy

SlotRadar (Prenotami Slot Tracker & Alerts) runs entirely in your browser. It has no backend of its own and does not collect analytics. Optional phone alerts send the service name to ntfy.sh.

## What is stored, and where

The following data is saved in Chrome's local extension storage on your computer. Saved credentials are not encrypted:

- your Prenot@mi email and password, if you save them, used only to log back in to the portal
- the services you picked, and the latest list of services read from the portal
- your settings (language, phone alert topic)
- an activity log of times and check results (never your login)

Uninstalling the extension deletes all of it. **Forget** in Setup deletes the saved login.

## What is sent, and to whom

- **prenotami.esteri.it** and **iam.esteri.it**: the same requests you would make by hand, to check booking pages and to log in.
- **ntfy.sh**, only if you turn on phone alerts: the alert text (the service name) is sent to the topic you chose.

There are no analytics or tracking services. ntfy.sh is used only when you enable phone alerts. Anyone who knows your ntfy topic can read its messages, so use a random topic and keep it private.

## Contact

Open an issue at https://github.com/felirox/prenotami-slot-tracker/issues
