// Translations for text the service worker shows directly (notifications,
// phone alerts), in the language picked in the popup.

import "../shared/i18n.js";

const I18N = self.SRI18N;

export async function tr(key, params) {
  const { prefs } = await chrome.storage.local.get("prefs");
  return I18N.t(I18N.pick(prefs && prefs.lang, navigator.language), key, params);
}
