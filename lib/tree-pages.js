'use strict';

const { randomUUID } = require('node:crypto');
const pageSize = 4096;

// Keep large trees out of a single structured clone. One directory may span
// several pages. The receiver assigns the same breadth-first directory IDs.
function *pages(root) {
  const dirs = [root];
  let groups = [], size = 0;
  for (let index = 0; index < dirs.length; index++) {
    const children = dirs[index].children;
    dirs[index] = null;
    let group;
    for (const child of children) {
      if (size === pageSize) {
        yield { json: JSON.stringify(groups), done: false };
        groups = [];
        size = 0;
        group = null;
      }
      if (!group) {
        group = [];
        groups.push([index, group]);
      }
      const { children: nested, path, ...entry } = child;
      group.push(entry);
      if (nested) dirs.push(child);
      size++;
    }
  }
  yield { json: JSON.stringify(groups), done: true };
}

function createTreePages() {
  const streams = new Map();
  function release(token) {
    const stream = streams.get(token);
    if (!stream) return;
    clearTimeout(stream.timer);
    streams.delete(token);
  }
  function prepare(root) {
    if (!root?.children || root.fileCount + root.dirCount <= pageSize) return root;
    const token = randomUUID();
    const timer = setTimeout(() => release(token), 60000);
    timer.unref();
    streams.set(token, { timer, iterator: pages(root) });
    return { ...root, children: [], pageToken: token };
  }
  function read(token, cancel = false) {
    const stream = streams.get(token);
    if (!stream || cancel) { release(token); return null; }
    stream.timer.refresh();
    const page = stream.iterator.next().value;
    if (page.done) release(token);
    return page;
  }
  function clear() { for (const token of streams.keys()) release(token); }
  return { prepare, read, clear };
}

module.exports = { createTreePages };
