/** Keep normal low-FPS play at real speed. Bound a genuine main-thread stall to
 * 250ms of catch-up; never replay time spent paused or in a background tab. */
export function createFrameClock() {
 let previous: number | undefined;
 let wasActive = false;
 return {
  reset() { previous = undefined; wasActive = false; },
  sample(now: number, active = true) {
   if (!Number.isFinite(now)) return 0;
   const elapsed = previous === undefined ? 0 : Math.max(0, (now - previous) / 1000);
   previous = now;
   const dt = active && wasActive ? Math.min(elapsed, .25) : 0;
   wasActive = active;
   return dt;
  },
 };
}
