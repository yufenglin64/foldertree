'use strict';

const previewCard = document.getElementById('tooltip');
const documents = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'md', 'markdown']);
const mediaTypes = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif', 'mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v']);
let previewAnchor = null, previewId = 0, leaveTimer = null, disposePdf = null;
let pdfModule, playbackAllowed = false;

function hideTooltip() {
  clearTimeout(hoverTimer);
  dismissPreview();
}
function dismissPreview() {
  clearTimeout(leaveTimer);
  if (previewCard.contains(document.activeElement)) ControlHints.hide();
  if (!previewAnchor && previewCard.hidden) return;
  if (previewAnchor) window.api.cancelPreview(previewId);
  previewId++;
  previewAnchor = null;
  disposePdf?.();
  disposePdf = null;
  playbackAllowed = false;
  for (const player of previewCard.querySelectorAll('video')) {
    player.pause(); player.removeAttribute('src'); player.load();
  }
  for (const img of previewCard.querySelectorAll('img')) img.removeAttribute('src');
  previewCard.hidden = true;
  previewCard.replaceChildren();
  previewCard.classList.remove('document-preview', 'video-preview');
  previewCard.style.width = previewCard.style.maxHeight = '';
}
function schedulePreviewHide() {
  clearTimeout(leaveTimer);
  if (!previewAnchor && previewCard.hidden) return;
  playbackAllowed = false;
  previewCard.querySelector('video')?.pause();
  if (previewCard.matches('.document-preview, .video-preview')) leaveTimer = setTimeout(dismissPreview, 240);
  else dismissPreview();
}
function keepPreview() {
  clearTimeout(leaveTimer); clearTimeout(hoverTimer);
  playbackAllowed = true;
  previewCard.querySelector('video')?.play().catch(() => {});
}
previewCard.addEventListener('mouseenter', keepPreview);
document.addEventListener('visibilitychange', () => { if (document.hidden) hideTooltip(); });
previewCard.addEventListener('mouseleave', schedulePreviewHide);
window.addEventListener('blur', hideTooltip);

function positionTooltip() {
  if (!previewAnchor?.isConnected || previewCard.hidden) return;
  const r = previewAnchor.getBoundingClientRect();
  const bounds = viewport.getBoundingClientRect(), top = bounds.top + 6, bottom = bounds.bottom - 6;
  if (previewCard.classList.contains('document-preview')) {
    const side = Math.max(r.left - 16, innerWidth - r.right - 16);
    const preferred = clamp(innerWidth * .39, 660, 920);
    const width = side >= 480 ? Math.min(preferred, side) : Math.min(preferred, innerWidth - 24);
    previewCard.style.width = Math.floor(width) + 'px';
    previewCard.style.maxHeight = (bottom - top) + 'px';
  }
  const w = previewCard.offsetWidth, h = previewCard.offsetHeight;
  let x = r.right + 8, y = r.top;
  if (x + w > innerWidth - 8) x = r.left - w - 8;
  if (x < 8) {
    x = clamp(r.left, 8, innerWidth - w - 8);
    y = r.bottom + h + 8 <= bottom ? r.bottom + 6 : r.top - h - 6;
  }
  previewCard.style.left = clamp(x, 8, innerWidth - w - 8) + 'px';
  previewCard.style.top = clamp(y, top, bottom - h) + 'px';
}
function previewElement(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value != null) el.textContent = value;
  return el;
}
function previewButton(label, text, action) {
  const btn = previewElement('button', 'preview-button', text);
  btn.type = 'button';
  ControlHints.set(btn, tr(label));
  btn.addEventListener('click', action);
  return btn;
}

async function pdfPreview(url, box, bar, id) {
  const assets = new URL('../node_modules/pdfjs-dist/', document.baseURI);
  pdfModule ||= import(new URL('build/pdf.min.mjs', assets).href);
  const pdfjs = await pdfModule;
  if (id !== previewId) return;
  const port = new Worker(new URL('build/pdf.worker.min.mjs', assets), { type: 'module' });
  const worker = new pdfjs.PDFWorker({ port });
  const task = pdfjs.getDocument({ url, worker, isEvalSupported: false, canvasMaxAreaInBytes: 32 * 1024 * 1024,
    cMapUrl: new URL('cmaps/', assets).href, cMapPacked: true, standardFontDataUrl: new URL('standard_fonts/', assets).href });
  let paint = null;
  disposePdf = () => {
    paint?.cancel();
    for (const canvas of box.querySelectorAll('canvas')) canvas.width = canvas.height = 0;
    task.destroy().catch(() => {}).finally(() => { worker.destroy(); port.terminate(); });
  };
  const doc = await task.promise;
  if (id !== previewId) return;
  const count = previewElement('span', 'page-count');
  let pageNumber = 1, renderId = 0;
  const back = previewButton('prevPage', '', () => turn(-1));
  const next = previewButton('nextPage', '', () => turn(1));
  back.dataset.icon = 'chevron-left'; next.dataset.icon = 'chevron-right';
  bar.prepend(back, count, next);
  async function turn(step) {
    const serial = ++renderId;
    const page = pageNumber = clamp(pageNumber + step, 1, doc.numPages);
    back.disabled = page === 1;
    next.disabled = page === doc.numPages;
    count.textContent = tr('pageOf', { page, total: doc.numPages });
    paint?.cancel();
    paint = null;
    const width = Math.max(100, box.clientWidth - 16);
    try {
      const pdfPage = await doc.getPage(page);
      if (id !== previewId || serial !== renderId) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(width * Math.min(devicePixelRatio, 2) / natural.width, 2400 / Math.max(natural.width, natural.height));
      const bounds = pdfPage.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(bounds.width);
      canvas.height = Math.ceil(bounds.height);
      canvas.style.width = width + 'px';
      paint = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport: bounds });
      await paint.promise;
      if (id !== previewId || serial !== renderId) return;
      for (const old of box.querySelectorAll('canvas')) old.width = old.height = 0;
      box.replaceChildren(canvas);
      box.scrollTop = 0;
      pdfPage.cleanup();
    } catch (err) {
      if (id === previewId && serial === renderId && err.name !== 'RenderingCancelledException') box.textContent = tr('previewError');
    }
  }
  await turn(0);
}

function sheetPreview(result, box, bar) {
  if (!result.sheets.length) { box.textContent = tr('previewEmpty'); return; }
  const select = previewElement('select', 'sheet-picker');
  select.ariaLabel = tr('sheetLabel');
  result.sheets.forEach((s, index) => select.add(new Option(s.name, String(index))));
  bar.prepend(select);
  const renderSheet = () => {
    const sheet = result.sheets[select.selectedIndex];
    box.replaceChildren();
    if (!sheet.rows.length) { box.textContent = tr('previewEmpty'); return; }
    const table = previewElement('table', 'preview-grid');
    const head = table.createTHead().insertRow();
    for (const name of ['', ...sheet.columns]) head.append(previewElement('th', '', name));
    const body = table.createTBody();
    sheet.rows.forEach((row, index) => {
      const tr = body.insertRow();
      tr.append(previewElement('th', '', sheet.start + index));
      for (const cell of row) tr.append(previewElement('td', '', cell));
    });
    box.append(table);
    if (result.clipped || sheet.clipped) box.append(previewElement('small', 'excerpt', tr('clipped')));
    box.scrollTo(0, 0);
    positionTooltip();
  };
  select.addEventListener('change', renderSheet);
  renderSheet();
}

async function showTooltip(tab, n, el) {
  if (!el.isConnected || tab !== activeTab() || !ctxMenu.hidden || panning) return;
  hideTooltip();
  previewAnchor = el;
  playbackAllowed = true;
  const id = previewId;
  const doc = !n.isDir && documents.has(n.ext), media = !n.isDir && mediaTypes.has(n.ext);
  previewCard.classList.toggle('document-preview', doc);
  previewCard.classList.toggle('video-preview', media && ['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'].includes(n.ext));
  const heading = previewElement('div', 'tt-heading');
  const kind = previewElement('span', 'tt-kind');
  if (doc) { kind.classList.add(n.ext); kind.textContent = n.ext.toUpperCase(); }
  else { kind.dataset.icon = n.isDir ? 'folder2' : 'file-earmark'; }
  heading.append(kind, previewElement('div', 'tt-name', n.name));
  previewCard.append(heading);
  const box = previewElement('div', doc ? 'document-body' : 'tt-media', tr('previewLoading'));
  if (doc && n.ext !== 'pdf') box.classList.add('office-body');
  const bar = previewElement('div', 'preview-controls');
  if (doc) {
    const open = previewButton('openOriginal', tr('openOriginal'), () => openInSystem(n.path));
    open.dataset.icon = 'box-arrow-up-right'; bar.append(open);
    previewCard.append(bar);
  }
  if (doc || media) previewCard.append(box);
  const details = previewElement('div', 'tt-details');
  previewCard.append(details);
  const row = (label, value) => {
    const line = previewElement('div', 'tt-row');
    line.append(previewElement('span', 'tt-key', tr(label)), previewElement('span', 'tt-val', value));
    details.append(line);
  };
  if (!doc) row('type', typeLabel(n));
  if (n.isDir) row('contains', tr('containsValue', { dirs: n.dirCount || 0, files: n.fileCount || 0 }));
  row(n.isDir ? 'totalSize' : 'size', fmtSize(n.size || 0));
  if (n.mtime) row('modifiedAt', fmtDate(n.mtime));
  const location = previewElement('div', 'tt-path', n.path);
  location.title = n.path; previewCard.append(location);
  previewCard.hidden = false;
  positionTooltip();
  if (!doc && !media) return;
  try {
    const result = await window.api.preview(tab.path, n.path, id);
    if (id !== previewId) return;
    if (result.error) {
      box.textContent = ['PDF_LIMIT','OFFICE_LIMIT'].includes(result.error)
        ? tr('previewLarge', { size: result.error === 'PDF_LIMIT' ? 128 : 32 }) : tr('previewError');
    } else if (result.kind === 'pdf') {
      await pdfPreview(result.url, box, bar, id);
    } else if (result.kind === 'markdown') {
      const article = previewElement('article', 'markdown-body');
      // The document worker renders Markdown with raw HTML disabled. Only scoped attachments get a URL.
      article.innerHTML = result.html;
      if (!article.childNodes.length) article.textContent = tr('previewEmpty');
      for (const image of article.querySelectorAll('img[data-attachment]')) {
        const url = result.attachments[Number(image.dataset.attachment)];
        if (url) { image.loading = 'lazy'; image.src = url; }
        else image.replaceWith(previewElement('span', 'md-image-alt', image.alt));
      }
      for (const item of article.querySelectorAll('li')) {
        const first = (item.firstElementChild?.tagName === 'P' ? item.firstElementChild : item).firstChild;
        if (first?.nodeType !== Node.TEXT_NODE || !/^\[[ xX]\]\s/.test(first.data)) continue;
        const check = document.createElement('input');
        check.type = 'checkbox'; check.disabled = true; check.checked = first.data[1] !== ' ';
        first.deleteData(0, 4); first.before(check);
      }
      box.replaceChildren(article);
      if (result.clipped) box.append(previewElement('small', 'excerpt', tr('clipped')));
    } else if (result.kind === 'word' || result.kind === 'text') {
      box.replaceChildren(previewElement('div', result.kind === 'word' ? 'word-body' : 'text-body', result.text || tr('previewEmpty')));
      if (result.clipped) box.append(previewElement('small', 'excerpt', tr('clipped')));
    } else if (result.kind === 'sheet') {
      sheetPreview(result, box, bar);
    } else {
      const video = result.kind === 'video';
      const player = document.createElement(video ? 'video' : 'img');
      player.addEventListener(video ? 'loadeddata' : 'load', () => {
        if (id !== previewId) return;
        positionTooltip();
      }, { once: true });
      player.addEventListener('error', () => { if (id === previewId) { box.textContent = tr('previewError'); positionTooltip(); } }, { once: true });
      if (video) {
        player.defaultMuted = player.muted = true;
        player.controls = player.playsInline = player.loop = true;
        player.preload = 'metadata';
        player.addEventListener('play', () => { if (!playbackAllowed || id !== previewId) player.pause(); });
      }
      box.replaceChildren(player);
      player.src = result.url;
      if (video && playbackAllowed) player.play().catch(() => {});
    }
  } catch { if (id === previewId) box.textContent = tr('previewError'); }
  if (id === previewId) positionTooltip();
}
