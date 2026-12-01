// The offscreen document does two things a service worker can't: play sound
// and parse HTML.

const PAGE = "src/offscreen/offscreen.html";
let creating = null;

export async function offscreenOpen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  return contexts.length > 0;
}

async function ensure() {
  if (await offscreenOpen()) return;
  if (!creating) {
    creating = chrome.offscreen
      .createDocument({
        url: PAGE,
        reasons: ["AUDIO_PLAYBACK", "DOM_PARSER"],
        justification: "Plays the slot alarm and reads the portal's list of services."
      })
      .finally(() => { creating = null; });
  }
  await creating;
}

export async function toOffscreen(message) {
  await ensure();
  return chrome.runtime.sendMessage({ ...message, target: "offscreen" });
}

export async function closeOffscreen() {
  if (await offscreenOpen()) await chrome.offscreen.closeDocument().catch(() => {});
}
