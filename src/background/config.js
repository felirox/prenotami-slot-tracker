// Every tunable number in SlotRadar lives here.

export const PORTAL = "https://prenotami.esteri.it";
export const SERVICES_URL = `${PORTAL}/Services`;
export const LOGIN_HOST = "iam.esteri.it";
export const PORTAL_TAB_PATTERNS = [`${PORTAL}/*`, `https://${LOGIN_HOST}/*`];

// Seconds between check rounds. A random value inside the range, so users
// never hit the portal in lockstep. Faster inside the windows (Rome time) when
// new slots tend to be released.
export const PACE = {
  presets: {
    relaxed: [60, 120],
    normal: [20, 40],
    quick: [10, 20]
  },
  fast: [8, 16],
  fastWindows: [["23:50", "00:25"], ["08:30", "10:30"]],
  gapBetweenServices: [1.5, 3.5]
};

export const CATALOG = {
  refreshIfLinkMissingMin: 10,  // a picked service has no booking link yet
  refreshRoutineMin: 30,
  retryMissingSec: 60          // the list couldn't be read yet
};

export const FOUND = {
  pauseMin: 15,   // resume watching if nobody reacts to the alarm
  sirenMin: 10
};

export const LOGIN = {
  retrySec: [5, 10, 20, 30],
  slowAfterRejected: 3,         // rejected logins in a row before slowing down
  slowRetryMin: 10,             // protects the account from a lockout
  pageTimeoutSec: 30,
  leaveTimeoutSec: 25,
  noCredentialsRecheckSec: 30
};

export const WATCHDOG_MIN = 1;
