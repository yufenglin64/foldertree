'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Worker } = require('node:worker_threads');
const { checkedPath } = require('./transfers');

const images = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif']);
const videos = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v']);
const office = new Set(['doc', 'docx', 'xls', 'xlsx']);
const cache = new Map();
let active = null;

function cancel(id) {
  if (!active || (id !== undefined && active.id !== id)) return;
  active.stop?.();
  active = null;
}

function readOffice(file, ext, job) {
  return new Promise(resolve => {
    const worker = new Worker(path.join(__dirname, 'office-worker.js'), {
      workerData: { file, ext }, resourceLimits: { maxOldGenerationSizeMb: 160 },
    });
    let done = false;
    const finish = result => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      job.stop = null;
      worker.terminate().catch(() => {});
      resolve(result);
    };
    const timer = setTimeout(() => finish({ error: 'TIMEOUT' }), 10000);
    job.stop = () => finish({ error: 'CANCELLED' });
    worker.once('message', finish);
    worker.once('error', () => finish({ error: 'UNREADABLE' }));
    worker.once('exit', () => finish({ error: 'UNREADABLE' }));
  });
}

async function preview(roots, root, item, id) {
  cancel();
  const job = { id };
  active = job;
  try {
    const file = await checkedPath(roots, root, item, true);
    const ext = path.extname(item).slice(1).toLowerCase();
    const stat = await fs.stat(file);
    if (active !== job) return { error: 'CANCELLED' };
    if (!stat.isFile()) return { error: 'UNREADABLE' };
    const kind = images.has(ext) ? 'image' : videos.has(ext) ? 'video' : ext;
    if (kind === 'image' || kind === 'video' || kind === 'pdf') {
      if (kind === 'pdf' && stat.size > 128 * 1024 * 1024) return { error: 'PDF_LIMIT' };
      return { kind, url: pathToFileURL(file).href };
    }
    if (!office.has(ext)) return { error: 'UNSUPPORTED' };
    if (stat.size > 32 * 1024 * 1024) return { error: 'OFFICE_LIMIT' };
    const key = JSON.stringify([file, ext, stat.size, stat.mtimeMs, stat.ctimeMs]);
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    }
    const result = await readOffice(file, ext, job);
    if (!result.error && active === job) {
      cache.set(key, result);
      if (cache.size > 8) cache.delete(cache.keys().next().value);
    }
    return result;
  } catch (err) {
    return { error: err.code || 'UNREADABLE' };
  } finally {
    if (active === job) active = null;
  }
}

module.exports = { preview, cancel };
