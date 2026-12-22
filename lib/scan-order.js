'use strict';

const { setImmediate: yieldTurn } = require('node:timers/promises');

const compareNames = new Intl.Collator('zh-Hans-CN', { numeric: true }).compare;
function compare(a, b) {
  return Number(b.isDirectory()) - Number(a.isDirectory()) || compareNames(a.name, b.name);
}

// Sorting a wide folder in one call blocks window controls and scan cancellation.
// Sort small runs natively, then merge them with periodic turns for IPC and I/O.
const RUN = 1024, MERGE_BATCH = 4096;
async function orderEntries(entries, counter) {
  if (counter.cancelled) return null;
  const n = entries.length;
  if (n <= RUN) return entries.slice().sort(compare);

  let source = new Array(n), ordered = true;
  for (let start = 0; start < n; start += RUN) {
    const part = entries.slice(start, start + RUN).sort(compare);
    if (start && compare(source[start - 1], part[0]) > 0) ordered = false;
    for (let i = 0; i < part.length; i++) source[start + i] = part[i];
    await yieldTurn();
    if (counter.cancelled) return null;
  }
  if (ordered) return source;

  let target = new Array(n);
  for (let width = RUN; width < n; width *= 2) {
    for (let start = 0; start < n; start += 2 * width) {
      const mid = Math.min(start + width, n), end = Math.min(mid + width, n);
      let left = start, right = mid;
      for (let k = start; k < end; k++) {
        if (k % MERGE_BATCH === 0) {
          await yieldTurn();
          if (counter.cancelled) return null;
        }
        // Left wins ties, preserving readdir order for names like item2 and item02.
        target[k] = right === end || (left < mid && compare(source[left], source[right]) <= 0)
          ? source[left++] : source[right++];
      }
    }
    [source, target] = [target, source];
  }
  return source;
}

module.exports = { orderEntries };
