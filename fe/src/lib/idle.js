export const IDLE_LIMIT_MS = 5 * 60 * 1000;

// Uses the clock instead of one long timer: browsers pause timers in background tabs and while
// the computer sleeps, which is exactly when customers are away.
export function createIdleClock(limit = IDLE_LIMIT_MS, now = Date.now) {
  let last = now();
  return {
    expired: () => now() - last >= limit,
    touch: () => { last = now(); },
  };
}
