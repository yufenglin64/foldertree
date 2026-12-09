'use strict';

const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { Readable } = require('node:stream');
const { fileURLToPath } = require('node:url');
const path = require('node:path');

const types = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml',
  webp: 'image/webp', ico: 'image/x-icon', avif: 'image/avif', bmp: 'image/bmp', pdf: 'application/pdf',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', avi: 'video/x-msvideo', mkv: 'video/x-matroska', webm: 'video/webm',
};

// A ticket only exists for the current hover. Chromium can seek and stream the original
// file. Closing the preview revokes every ticket and aborts outstanding reads.
let current = null;
function clear(id) {
  if (!current || (id !== undefined && id !== current.id)) return;
  current.abort.abort();
  current = null;
}
function begin(id) {
  clear();
  const owner = current = { id, files: new Map(), abort: new AbortController() };
  return result => {
    if (current !== owner) return { error: 'CANCELLED' };
    function ticket(url) {
      if (!url) return null;
      const name = 'tree-preview://local/' + randomUUID();
      owner.files.set(name, fileURLToPath(url));
      return name;
    }
    if (result.url) result = { ...result, url: ticket(result.url) };
    if (result.attachments) result = { ...result, attachments: result.attachments.map(ticket) };
    return result;
  };
}

async function serve(request) {
  const owner = current, file = owner?.files.get(request.url);
  const headers = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Range, Content-Length', 'Accept-Ranges': 'bytes' };
  if (!file) return new Response(null, { status: 410, headers });
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers });
  let handle;
  try {
    handle = await fs.open(file, 'r');
    const { size } = await handle.stat();
    if (current !== owner) return new Response(null, { status: 410, headers });
    let start = 0, end = size - 1;
    const range = request.headers.get('Range');
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m && (m[1] || m[2])) {
        start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
        if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
      }
      if (!m || (!m[1] && !m[2]) || start > end) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': 'bytes */' + size } });
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    }
    headers['Content-Length'] = String(end + 1 - start);
    headers['Content-Type'] = types[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
    let body = null;
    if (size && request.method === 'GET') {
      const signal = AbortSignal.any([owner.abort.signal, request.signal]);
      body = Readable.toWeb(handle.createReadStream({ start, end, signal }));
      handle = null; // The stream now owns the file descriptor.
    }
    return new Response(body, { status: range ? 206 : 200, headers });
  } catch { return new Response(null, { status: 404, headers }); }
  finally { await handle?.close(); }
}
module.exports = { begin, clear, serve };
