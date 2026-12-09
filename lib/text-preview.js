'use strict';

const fs = require('node:fs/promises');

const LIMIT = 64 * 1024;

function decode(bytes, clipped) {
  let encoding;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
  if (encoding) return new TextDecoder(encoding).decode(bytes, { stream: clipped });
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: clipped }); }
  catch { return new TextDecoder('gb18030').decode(bytes, { stream: clipped }); }
}

async function readText(file) {
  const handle = await fs.open(file, 'r');
  try {
    const buf = Buffer.alloc(LIMIT + 1);
    let used = 0;
    while (used < buf.length) {
      const { bytesRead } = await handle.read(buf, used, buf.length - used, used);
      if (!bytesRead) break;
      used += bytesRead;
    }
    const clipped = used > LIMIT;
    const text = decode(buf.subarray(0, Math.min(used, LIMIT)), clipped);
    return text.includes('\0') ? { error: 'UNREADABLE' } : { kind: 'text', text, clipped };
  } finally { await handle.close(); }
}

async function readMarkdown(file) {
  const result = await readText(file);
  if (result.error) return result;
  const md = require('markdown-it')({ html: false, linkify: false, maxNesting: 24 });
  const escape = md.utils.escapeHtml, attachments = [];
  // A hover panel can show links without navigating the application away from its tree.
  md.renderer.rules.link_open = (tokens, i) => '<span class="md-link" title="' + escape(tokens[i].attrGet('href') || '') + '">';
  md.renderer.rules.link_close = () => '</span>';
  md.renderer.rules.image = (tokens, i, options, env, renderer) => {
    const token = tokens[i], src = token.attrGet('src') || '';
    const alt = escape(renderer.renderInlineAsText(token.children, options, env) || src);
    if (attachments.length >= 12 || !src || /^(?:[a-z][\w+.-]*:|[/\\#])/i.test(src)) return '<span class="md-image-alt">' + alt + '</span>';
    let name;
    try { name = decodeURIComponent(src.split(/[?#]/, 1)[0]); } catch { return alt; }
    const index = attachments.push(name) - 1;
    return '<img data-attachment="' + index + '" alt="' + alt + '">';
  };
  return { kind: 'markdown', html: md.render(result.text), clipped: result.clipped, attachments };
}

module.exports = { readText, readMarkdown };
