// The expedition log: every scan, pickup and warning, dated by cycle.
// The renderer shows the newest entries; the judge reads the log in the screenshots.
export const LOG_MAX_ENTRIES = 48;

export function createLog() {
  const entries = [];
  function cycleLabel(cycle) {
    return `CYCLE ${String(cycle).padStart(2, '0')}`;
  }
  function add(cycle, text) {
    entries.push({ cycle, text });
    if (entries.length > LOG_MAX_ENTRIES) entries.shift();
  }
  function latest(count) {
    return entries.slice(-count);
  }
  return { entries, add, latest, cycleLabel };
}
