'use strict';

const $ = (id) => document.getElementById(id);
const viewport = $('viewport');
const canvas = $('canvas');
let edgesSvg = $('edges');
let nodesLayer = $('nodes');
const emptyEl = $('empty');
const loadingEl = $('loading');
const zoomCtl = $('zoomCtl');
const hintBar = $('hintBar');
const statText = $('statText');
const searchInput = $('search');
const searchCount = $('searchCount');
const layoutSel = $('layoutSel');
const tabbar = $('tabbar');
const dropOverlay = $('dropOverlay');

const SVGNS = 'http://www.w3.org/2000/svg';



const LANGS = {
  en: {
    helpTitle: 'Shortcuts', searchAction: 'Search this tab', nextMatch: 'Next search result', cancelAction: 'Clear selection', pointerHelp: 'Scroll to zoom. Drag the canvas to pan. Drag the right edge of a card to resize it.', pathCopied: 'Folder path copied',
    duplicate: 'Duplicate here', moveItem: 'Move…', moveHere: 'Move here', cancelMove: 'Cancel move', pickTarget: 'Moving “{name}” · Right-click a destination folder', copying: 'Copying “{name}”…', moving: 'Moving “{name}”…', copied: 'Created “{name}”', moved: 'Moved to {path}', retained: 'Copied to {path}. The original was kept.', transferFailed: 'Operation failed · {reason}', exists: 'The destination already contains that name', invalidTarget: 'Choose a different folder outside this item', missing: 'The file or folder is no longer available', denied: 'Permission denied', busy: 'Another transfer is in progress', fullDisk: 'Insufficient disk space',
    previewLoading: 'Loading preview…', previewError: 'Preview unavailable. Open the original for details.', previewLarge: 'Preview limit · {size} MB', previewEmpty: 'No previewable content', clipped: 'Showing an excerpt', pageOf: 'Page {page} of {total}', prevPage: 'Previous page', nextPage: 'Next page', sheetLabel: 'Worksheet', openOriginal: 'Open original',
    appTitle: 'FolderTree Viewer', cancelScopeSearch: 'Cancel scoped search', searchCurrentTab: 'Search current tab…', clearSearch: 'Clear search',
    openFolder: 'Open Folder', openFolderTitle: 'Open folder in a new tab (Ctrl+O)', expandAll: 'Expand all', collapseAll: 'Collapse all', fitWindow: 'Fit to window (center)',
    refreshTitle: 'Left click: refresh now · Right click: auto-refresh settings', autoRefreshTitle: 'Auto-refresh (current folder only)', off: 'Off', every10s: 'Every 10 seconds', every1m: 'Every 1 minute', every5m: 'Every 5 minutes', every10m: 'Every 10 minutes', every30m: 'Every 30 minutes',
    layoutShape: 'Layout shape', layoutH: 'Horizontal', layoutV: 'Vertical', layoutRadial: 'Radial', layoutHDesc: 'Expands left to right, ideal for wide screens', layoutVDesc: 'Expands top to bottom, making hierarchy clear', layoutRadialDesc: 'Spreads outward from the center for big-picture views',
    export: 'Export', exportTxt: 'Export as text tree (.txt)', exportMd: 'Export as Markdown (.md)', exportHtml: 'Export as webpage (.html)', exportJson: 'Export as JSON (.json)', copyTextTree: 'Copy text tree to clipboard',
    toggleHidden: 'Show/hide hidden files', switchLanguage: 'Switch language', toggleTheme: 'Toggle light/dark theme', minimize: 'Minimize', maximize: 'Maximize', close: 'Close',
    emptyTitle: 'Drag in or open a folder', emptySub: 'Generate a zoomable mind-map folder tree', emptyHint: 'You can also drag a folder here · one folder per tab', scanning: 'Scanning…', zoomOut: 'Zoom out', zoomIn: 'Zoom in', hintBar: 'Wheel to zoom · Drag to pan · Right-click menu (lock/copy path, etc.) · Double-click to expand/open · Drag the card edge to widen · Hover 1 second for details · Esc clears all locks', ready: 'Ready', dropOverlay: 'Release — open this folder in a new tab', hiddenOn: '✓ Hidden files shown', hiddenOff: '✓ Hidden files hidden',
    folder: 'Folder', file: 'File', typedFile: '{ext} file', newTab: 'New tab', closeTabTitle: 'Close', blankTabTitle: 'Blank tab', addTabTitle: 'New tab',
    refreshing: 'Refreshing…', refreshFailed: 'Refresh failed: {error}', refreshed: '✓ Refreshed', standardLayout: 'Position is already in the standard layout', resetPositionDone: '✓ Position reset', scanLimitFallback: 'This folder is too large to load safely. FolderTree stopped scanning at {limit} items. Please choose a smaller folder, narrow the directory, or raise the scan limit carefully.',
    scanLimitTitle: 'Scan item limit', scanLimitMenuTitle: 'Scan item limit', customLimit: 'Custom…', applyLimit: 'Apply', customLimitPrompt: 'Enter the maximum number of items to scan (1–1,000,000):', invalidLimit: 'Please enter a number between 1 and 1,000,000.', highLimitWarning: 'Scanning more than 100,000 items may use more memory and make the app slower. Continue with {limit} items?', scanLimitSet: '✓ Scan limit set to {limit} items',
    emptyCannotRead: 'Cannot read this folder ({error})', cannotRead: 'Cannot read: {error}', stats: '{dirs} folders · {files} files · {size} total · {nodes} items', matches: '{count} matches', noMatches: 'No matches', matchPos: '{index}/{total} matches',
    gripTitle: 'Drag to resize the card and show the full name', copyFullPath: 'Copy full path', copyName: 'Copy name', unlockPath: 'Unlock path', lockPath: 'Lock path and highlight', resetPosition: 'Reset position', searchUnderFolder: 'Search within this folder', openFolderSystem: 'Open folder with system', openSystem: 'Open with system', showInFolder: 'Show in file manager', expandChildren: 'Expand all children', collapseChildren: 'Collapse all children',
    closeOtherTabs: 'Close other tabs', closeRightTabs: 'Close tabs to the right', newBlankTab: 'New blank tab', reload: 'Reload', copyFolderPath: 'Copy folder path', searchInScope: 'Search in “{name}”…',
    type: 'Type', contains: 'Contains', containsValue: '{dirs} folders / {files} files', totalSize: 'Total size', size: 'Size', modifiedAt: 'Modified',
    htmlItems: '{count} items', htmlTitleSuffix: 'Folder Tree', htmlMeta: '{dirs} folders · {files} files · {size} total · Generated at {date}', copiedTree: '✓ Text tree copied to clipboard', exported: '✓ Exported: {path}', treeSuffix: '_tree',
  },
  zh: {
    helpTitle: '快捷键', searchAction: '搜索当前标签', nextMatch: '下一个搜索结果', cancelAction: '清除选择', pointerHelp: '滚轮缩放，拖动画布平移。拖动卡片右边缘可调整宽度。', pathCopied: '已复制文件夹路径',
    duplicate: '在此创建副本', moveItem: '移动…', moveHere: '移动到这里', cancelMove: '取消移动', pickTarget: '正在选择「{name}」的目标 · 请右键目标文件夹', copying: '正在复制「{name}」…', moving: '正在移动「{name}」…', copied: '已创建「{name}」', moved: '已移动到 {path}', retained: '已复制到 {path}，原文件仍保留', transferFailed: '操作失败 · {reason}', exists: '目标目录已有同名项目', invalidTarget: '请选择此项目以外的其他目录', missing: '文件或文件夹已不存在', denied: '没有操作权限', busy: '另一项传输正在进行', fullDisk: '磁盘空间不足',
    previewLoading: '正在加载预览…', previewError: '暂时无法预览，可打开原文件查看', previewLarge: '超过 {size} MB 预览上限', previewEmpty: '没有可预览的内容', clipped: '仅显示部分内容', pageOf: '第 {page} 页 / 共 {total} 页', prevPage: '上一页', nextPage: '下一页', sheetLabel: '工作表', openOriginal: '打开原文件',
    appTitle: '文件夹树查看器', cancelScopeSearch: '取消范围搜索', searchCurrentTab: '搜索当前标签…', clearSearch: '清除搜索',
    openFolder: '打开文件夹', openFolderTitle: '新标签打开文件夹 (Ctrl+O)', expandAll: '全部展开', collapseAll: '全部折叠', fitWindow: '适应窗口 (居中)',
    refreshTitle: '左键：立即刷新 · 右键：自动刷新设置', autoRefreshTitle: '自动刷新（仅当前文件夹）', off: '关闭', every10s: '每 10 秒', every1m: '每 1 分钟', every5m: '每 5 分钟', every10m: '每 10 分钟', every30m: '每 30 分钟',
    layoutShape: '布局形状', layoutH: '横向树', layoutV: '纵向树', layoutRadial: '放射图', layoutHDesc: '从左到右展开，适合宽屏浏览', layoutVDesc: '从上到下展开，层级更直观', layoutRadialDesc: '中心向外扩散，适合总览大目录',
    export: '导出', exportTxt: '导出为文本树 (.txt)', exportMd: '导出为 Markdown (.md)', exportHtml: '导出为网页 (.html)', exportJson: '导出为 JSON (.json)', copyTextTree: '复制文本树到剪贴板',
    toggleHidden: '显示/隐藏 隐藏文件', switchLanguage: '切换语言', toggleTheme: '切换 亮色/暗色', minimize: '最小化', maximize: '最大化', close: '关闭',
    emptyTitle: '拖入或打开一个文件夹', emptySub: '生成可缩放的思维导图式目录', emptyHint: '也可以直接把文件夹拖到这里 · 每个文件夹一个标签页', scanning: '正在扫描…', zoomOut: '缩小', zoomIn: '放大', hintBar: '滚轮缩放 · 拖拽平移 · 右键菜单(锁定/复制路径等) · 双击展开/打开 · 拖卡片右侧加宽 · 悬停 1 秒看详情 · Esc 清除全部锁定', ready: '就绪', dropOverlay: '松开 — 新标签打开此文件夹', hiddenOn: '✓ 已显示隐藏文件', hiddenOff: '✓ 已隐藏隐藏文件',
    folder: '文件夹', file: '文件', typedFile: '{ext} 文件', newTab: '新标签', closeTabTitle: '关闭', blankTabTitle: '空白标签', addTabTitle: '新建标签页',
    refreshing: '正在刷新…', refreshFailed: '刷新失败：{error}', refreshed: '✓ 已刷新', standardLayout: '位置已是标准布局', resetPositionDone: '✓ 已重置位置', scanLimitFallback: '这个文件夹太大，无法安全加载。FolderTree 已在 {limit} 项时停止扫描。请重新拖入更小的文件夹、缩小目录范围，或谨慎提高扫描上限。',
    scanLimitTitle: '扫描数量上限', scanLimitMenuTitle: '扫描数量上限', customLimit: '自定义…', applyLimit: '应用', customLimitPrompt: '请输入最多扫描的项目数量（1–1,000,000）：', invalidLimit: '请输入 1 到 1,000,000 之间的数字。', highLimitWarning: '扫描超过 100,000 项可能占用更多内存并让软件变慢。确定使用 {limit} 项上限吗？', scanLimitSet: '✓ 扫描上限已设为 {limit} 项',
    emptyCannotRead: '无法读取此文件夹（{error}）', cannotRead: '无法读取：{error}', stats: '{dirs} 个文件夹 · {files} 个文件 · 共 {size} · {nodes} 项', matches: '{count} 个匹配', noMatches: '无匹配', matchPos: '{index}/{total} 个匹配',
    gripTitle: '拖动调整卡片宽度以显示完整名称', copyFullPath: '复制完整路径', copyName: '复制名称', unlockPath: '解锁路径', lockPath: '锁定路径并高亮', resetPosition: '重置位置', searchUnderFolder: '在此文件夹下搜索', openFolderSystem: '用系统打开文件夹', openSystem: '用系统打开', showInFolder: '在文件管理器中显示', expandChildren: '展开全部子级', collapseChildren: '折叠全部子级',
    closeOtherTabs: '关闭其他标签', closeRightTabs: '关闭右侧标签', newBlankTab: '新建空白标签', reload: '重新加载', copyFolderPath: '复制文件夹路径', searchInScope: '在「{name}」下搜索…',
    type: '类型', contains: '包含', containsValue: '{dirs} 文件夹 / {files} 文件', totalSize: '总大小', size: '大小', modifiedAt: '修改于',
    htmlItems: '{count} 项', htmlTitleSuffix: '目录树', htmlMeta: '{dirs} 个文件夹 · {files} 个文件 · 共 {size} · 生成于 {date}', copiedTree: '✓ 已复制文本树到剪贴板', exported: '✓ 已导出：{path}', treeSuffix: '_树',
  },
};
let currentLang = 'en';
function tr(key, vars = {}) {
  let text = (LANGS[currentLang] && LANGS[currentLang][key]) || LANGS.en[key] || key;
  return text.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
}
function applyStaticI18n() {
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = tr(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = tr(el.dataset.i18nTitle); if (el.matches('button')) el.ariaLabel = el.title; });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = tr(el.dataset.i18nPlaceholder); });
  document.title = tr('appTitle');
  const btn = $('btnLang'); if (btn) btn.textContent = currentLang === 'en' ? 'EN' : '中';
}
function setLang(lang, save = true) {
  hideTooltip();
  currentLang = lang === 'zh' ? 'zh' : 'en';
  if (save) { try { localStorage.setItem('ft-lang', currentLang); } catch (_) {} }
  applyStaticI18n();
  if (typeof syncScanLimitMenu === 'function') syncScanLimitMenu();
  if (typeof syncLayoutPicker === 'function') syncLayoutPicker(layoutSel.value);
  if (typeof updateScopeChip === 'function') updateScopeChip(activeTab());
  if (typeof renderTabs === 'function') renderTabs();
  if (typeof render === 'function') render();
  if (pendingMove && !operation) updateTransferText('pickTarget', { name: pendingMove.name });
}

/* ===== 布局常量 ===== */
const HGAPX = 34, VGAP = 40;        // 卡片间隙（列间/同排间）与行高
const VLEVEL = 100;                 // 纵向树层高
const RING = 128, MIN_ARC = 116;    // 放射：更紧凑（总览靠圆点LOD呈密集圆盘，放大看卡片）
const CARD_DEFAULT = 200;           // 卡片默认固定宽度（未手动拉宽时）
const NODE_H = 34, PAD = 60;
const LOD_CAP = 1000;               // 总览优先显示焦点、搜索匹配和目录
const DOT_SCALE = 0.5;              // 低于此缩放级别 → 卡片转为圆点（避免文字重叠）
const VIEW_MARGIN = 700;            // 预渲染余量(屏幕px)：视口在此范围内移动不重建 DOM
const DEFAULT_SCAN_LIMIT = 100000;
const HIGH_SCAN_LIMIT = 100000;
const MAX_SCAN_LIMIT = 1000000;

/* ===== 状态 ===== */
let tabs = [];
let activeId = null;
let tabSeq = 0;
let showHidden = false;
let scanLimit = DEFAULT_SCAN_LIMIT;
let searchTerm = '';

function activeTab() { return tabs.find((t) => t.id === activeId) || null; }

/* ===== 工具 ===== */
function fmtSize(b) {
  if (b == null) return '';
  if (b < 1024) return b + ' B';
  const u = ['KB', 'MB', 'GB', 'TB']; let n = b / 1024, i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return n.toFixed(n < 10 ? 1 : 0) + ' ' + u[i];
}
function fmtDate(ms) { if (!ms) return ''; const d = new Date(ms); const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function basename(p) { const parts = window.api.platform === 'win32' ? p.split(/[\\/]/) : p.split('/'); return parts.filter(Boolean).pop() || p; }
function pathKey(p) { return window.api.platform === 'win32' ? p.replace(/\\/g, '/').toLowerCase() : p; }
function insidePath(root, item) {
  const base = pathKey(root), name = pathKey(item);
  return name === base || name.startsWith(base.endsWith('/') ? base : base + '/');
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtInt(n) { return Number(n || 0).toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US'); }
function normalizeScanLimit(value) {
  const n = Number(String(value).replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n < 1 || n > MAX_SCAN_LIMIT) return null;
  return Math.floor(n);
}
function confirmHighScanLimit(value) {
  return value <= HIGH_SCAN_LIMIT || window.confirm(tr('highLimitWarning', { limit: fmtInt(value) }));
}
function syncScanLimitMenu() {
  const btn = $('btnLimit');
  if (btn) btn.title = btn.ariaLabel = tr('scanLimitTitle') + ' · ' + fmtInt(scanLimit);
  const menu = $('limitMenu');
  if (menu) menu.querySelectorAll('.limit-item').forEach((it) => it.classList.toggle('active', Number(it.dataset.limit) === scanLimit));
}
function setScanLimit(value, save = true, announce = true) {
  const next = normalizeScanLimit(value);
  if (!next) { window.alert(tr('invalidLimit')); return false; }
  scanLimit = next;
  if (save) { try { localStorage.setItem('ft-scan-limit', String(scanLimit)); } catch (_) {} }
  syncScanLimitMenu();
  if (announce) statText.textContent = tr('scanLimitSet', { limit: fmtInt(scanLimit) });
  return true;
}

const ICONS = {
  dir: '📁', dirOpen: '📂',
  pdf: '📕', doc: '📘', docx: '📘', xls: '📗', xlsx: '📗', csv: '📊', ppt: '📙', pptx: '📙',
  txt: '📄', md: '📝', json: '🧾', xml: '🧾', yml: '🧾', yaml: '🧾',
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️', svg: '🖼️', bmp: '🖼️', ico: '🖼️',
  mp4: '🎬', mov: '🎬', avi: '🎬', mkv: '🎬', webm: '🎬',
  mp3: '🎵', wav: '🎵', flac: '🎵', m4a: '🎵',
  zip: '🗜️', rar: '🗜️', '7z': '🗜️', gz: '🗜️', tar: '🗜️',
  js: '📜', ts: '📜', py: '🐍', html: '🌐', css: '🎨', java: '☕', go: '🐹', rs: '🦀', sh: '⚙️',
  exe: '⚙️', dmg: '💿', iso: '💿', db: '🗃️', sql: '🗃️',
};
// 有自定义图片图标的类型（renderer/icons/<key>.png）
const ICON_FILES = new Set(['dir', 'dirOpen', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'json', 'xml', 'yml', 'yaml', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'flac', 'm4a', 'zip', 'rar', '7z', 'gz', 'tar', 'js', 'ts', 'py', 'html', 'css', 'java', 'go', 'rs', 'sh', 'exe', 'dmg', 'iso', 'db', 'sql']);
function iconKey(n, open) { return n.isDir ? (open ? 'dirOpen' : 'dir') : n.ext; }
function iconHtml(n, open) { const k = iconKey(n, open); return ICON_FILES.has(k) ? `<img class="gicon" src="icons/${k}.png" draggable="false" alt="">` : `<span class="gicon">${iconFor(n, open)}</span>`; }
function iconFor(n, open) { return n.isDir ? (open ? ICONS.dirOpen : ICONS.dir) : (ICONS[n.ext] || '📄'); }
function typeLabel(n) { return n.isDir ? tr('folder') : (n.ext ? tr('typedFile', { ext: n.ext.toUpperCase() }) : tr('file')); }

/* ===== 标签页 ===== */
function newTabObj(path) {
  return { id: ++tabSeq, path: path || null, name: path ? basename(path) : tr('newTab'), root: null, stats: null, error: null, layout: layoutSel.value, transform: null, target: null, search: '', locks: new Set(), searchScope: null, searchFocus: null, _layout: null, _rendered: [], _matches: [], _matchIdx: -1 };
}
function newBlankTab() {
  const t = newTabObj(null);
  tabs.push(t);
  switchTab(t.id);
}
function loadIntoTarget(path) {
  let t = activeTab();
  if (!t || t.path) {
    t = newTabObj(path);
    tabs.push(t);
    switchTab(t.id);
    return;
  }
  t.path = path;
  t.name = basename(path);
  loadTab(t);
}
async function openFolderDialog() {
  const p = await window.api.openFolder(currentLang);
  if (p) loadIntoTarget(p);
}

function refreshActive() {
  const tab = activeTab();
  if (tab?.path && !tab.loading && !panning && !nodeGesture && !operation) return loadTab(tab);
}

async function loadTab(tab, reveal = null) {
  const serial = tab.scanSerial = (tab.scanSerial || 0) + 1;
  const options = { showHidden, maxNodes: scanLimit, tabId: tab.id };
  if (!reveal && !tab.pathChanges && tab.root?.path === tab.path) options.knownSignature = tab.signature;
  const initial = !tab.root;
  tab.loading = true;
  tab.dirty = false;
  if (activeTab() === tab) { renderTabs(); if (initial) render(); else statText.textContent = tr('refreshing'); }
  let res;
  try {
    res = await window.api.scan(tab.path, options);
    if (initial && res.error === 'NOT_DIR' && res.parent && tab.scanSerial === serial) {
      tab.path = res.parent;
      res = await window.api.scan(tab.path, options);
    }
  } catch (err) { res = { error: err.message }; }
  if (serial !== tab.scanSerial || !tabs.includes(tab)) return false;
  if (activeTab() === tab && options.showHidden !== showHidden) return loadTab(tab, reveal);
  tab.loading = false;
  if (res.error) {
    tab.error = res.error === 'SCAN_LIMIT' ? tr('scanLimitFallback', { limit: fmtInt(res.limit) }) : res.error;
    renderTabs();
    if (activeTab() === tab) { render(); statText.textContent = tr('refreshFailed', { error: tab.error }); }
    return false;
  }

  tab.stats = res.stats;
  tab.signature = res.signature;
  tab.hiddenSetting = options.showHidden;
  tab.error = null;
  if (res.unchanged) {
    renderTabs();
    if (activeTab() === tab) showStats(tab);
    return true;
  }
  const updatedPath = path => {
    for (const [from, to] of tab.pathChanges || []) {
      if (path && insidePath(from, path)) path = to + path.slice(from.length);
    }
    return path;
  };
  const old = new Map();
  (function remember(n) {
    if (!n) return;
    if (n.isDir || n._userW || n._dx || n._dy) old.set(updatedPath(n.path), n);
    n.children?.forEach(remember);
  })(tab.root);
  const locks = new Set([...tab.locks].map(n => updatedPath(n.path)));
  const scope = updatedPath(tab.searchScope?.path), focus = updatedPath(tab.searchFocus?.path);
  tab.pathChanges = null;
  tab.locks.clear();
  tab.searchScope = tab.searchFocus = null;
  if (activeTab() === tab) hideTooltip();
  if (nodeGesture?.tab === tab) nodeGesture.cancel();
  discardScene(tab);
  tab._layout = null;
  tab._prevNodes = null;
  tab.root = res.root;
  tab.path = res.root.path;
  tab.name = res.root.name;
  tab.searchState = null;
  tab._matches = [];
  let arrival = null;
  (function restore(n, parent) {
    n._parent = parent;
    const prior = old.get(n.path);
    if (n.isDir) n._open = prior ? prior._open : !parent;
    if (prior) { n._dx = prior._dx; n._dy = prior._dy; n._userW = prior._userW; }
    if (locks.has(n.path)) tab.locks.add(n);
    if (scope === n.path) tab.searchScope = n;
    if (focus === n.path) tab.searchFocus = n;
    if (n.path === reveal) arrival = n;
    n.children?.forEach(c => restore(c, n));
  })(tab.root, null);
  if (arrival) {
    for (let p = arrival._parent; p; p = p._parent) p._open = true;
    arrival._arrivesUntil = performance.now() + 950;
  }
  renderTabs();
  if (activeTab() === tab) {
    updateScopeChip(tab);
    render({ relayout: true });
    if (arrival) flyTo(arrival);
  }
  return true;
}

function setAllOpen(n, open) { if (!n.isDir) return; n._open = open; if (n.children) n.children.forEach((c) => setAllOpen(c, open)); }
function resetSubtreePosition(t, n) {
  if (!t || !t._layout) return;
  const before = new Map();
  for (const node of t._layout.nodes) before.set(node, [node._cx, node._cy, node._w]);
  let changed = false;
  (function walk(node) {
    if (node._dx || node._dy) { node._dx = 0; node._dy = 0; changed = true; }
    if (node.children) node.children.forEach(walk);
  })(n);
  if (!changed) { statText.textContent = tr('standardLayout'); return; }
  relayoutTab(t, false);
  for (const node of t._layout.nodes) {
    const old = before.get(node);
    if (old) { node._cx = old[0]; node._cy = old[1]; node._w = old[2]; }
  }
  startLayoutTween(t);
  statText.textContent = tr('resetPositionDone');
}

let warmTab = null;
let tabAdd = null;

function renderTabs() {
  if (!tabAdd) {
    tabAdd = document.createElement('button');
    tabAdd.className = 'tab-add';
    tabAdd.dataset.icon = 'plus';
    tabAdd.addEventListener('click', newBlankTab);
    tabbar.append(tabAdd);
  }
  tabAdd.title = tr('addTabTitle');
  tabAdd.setAttribute('aria-label', tabAdd.title);
  for (const t of tabs) {
    if (!t.tabEl) {
      const el = document.createElement('div');
      el.className = 'tab';
      el.setAttribute('role', 'tab');
      el.innerHTML = '<span class="tab-icon"></span><span class="tab-name"></span><button class="tab-close" type="button" data-icon="x-lg" tabindex="-1"></button>';
      el.addEventListener('click', e => e.target.closest('.tab-close') ? closeTab(t.id) : switchTab(t.id));
      el.addEventListener('auxclick', e => { if (e.button === 1) closeTab(t.id); });
      el.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); openTabMenu(t, e.clientX, e.clientY); });
      el.addEventListener('keydown', e => {
        const i = tabs.indexOf(t);
        if (e.key === 'Delete') return closeTab(t.id);
        const next = e.key === 'ArrowLeft' ? tabs[i - 1] : e.key === 'ArrowRight' ? tabs[i + 1] : null;
        if (next) { e.preventDefault(); switchTab(next.id); next.tabEl.focus(); }
      });
      tabbar.insertBefore(el, tabAdd);
      t.tabEl = el;
    }
    const el = t.tabEl, selected = t.id === activeId;
    el.classList.toggle('active', selected);
    el.setAttribute('aria-selected', String(selected));
    el.tabIndex = selected ? 0 : -1;
    el.title = t.path || tr('blankTabTitle');
    el.children[0].dataset.icon = t.error ? 'exclamation-circle' : t.path ? 'folder2' : 'files';
    const title = t.path ? t.name : tr('newTab');
    if (el.children[1].textContent !== title) el.children[1].textContent = title;
    el.children[2].title = el.children[2].ariaLabel = tr('closeTabTitle');
  }
}

function stopLayoutTween(tab) {
  if (!tab?._lraf) return false;
  cancelAnimationFrame(tab._lraf);
  for (const n of tab._layout?.nodes || []) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
  tab._lraf = null;
  return true;
}
function discardScene(tab) {
  if (!tab) return;
  stopLayoutTween(tab);
  for (const n of tab._rendered) n._el = null;
  const surface = tab.surface;
  if (surface) { surface.nodes.remove(); surface.edges.remove(); }
  else if (tab === activeTab()) { nodesLayer.replaceChildren(); edgesSvg.replaceChildren(); }
  tab.surface = null;
  tab._rendered = [];
  tab._visEdges = [];
  tab._baseEdge = tab._highlight = tab._builtRect = null;
}
function attachSurface(t) {
  const saved = t?.surface;
  const parked = nodesLayer.classList.contains('parked');
  if (saved) {
    if (!parked) { nodesLayer.remove(); edgesSvg.remove(); }
    nodesLayer = saved.nodes; edgesSvg = saved.edges;
  } else if (parked) {
    nodesLayer = document.createElement('div'); nodesLayer.className = 'nodes';
    edgesSvg = document.createElementNS(SVGNS, 'svg'); edgesSvg.setAttribute('class', 'edges');
    canvas.append(edgesSvg, nodesLayer);
  }
  nodesLayer.id = 'nodes'; edgesSvg.id = 'edges';
  for (const el of [edgesSvg, nodesLayer]) { el.classList.remove('parked'); el.removeAttribute('aria-hidden'); }
  if (t) t.surface = null;
  return saved?.ready && saved.lang === currentLang;
}

function switchTab(id) {
  if (id === activeId) return;
  const prev = activeTab();
  if (nodeGesture) nodeGesture.cancel();
  if (prev) {
    prev.searchWaiting = !!searchTimer;
    const ready = !stopLayoutTween(prev) && !!prev._baseEdge;
    prev.surface = { nodes: nodesLayer, edges: edgesSvg, lang: currentLang, ready };
    for (const el of [edgesSvg, nodesLayer]) { el.removeAttribute('id'); el.classList.add('parked'); el.setAttribute('aria-hidden', 'true'); }
    edgesSvg.querySelector('.transfer-branch')?.remove();
    prev._highlight?.querySelector('.edge-particles')?.remove();
    if (warmTab && warmTab.id !== id && warmTab !== prev) {
      discardScene(warmTab);
      warmTab._layout = warmTab._prevNodes = null;
    }
    warmTab = prev;
    prev.target = null;
  }
  hideTooltip();
  closeCtxMenu(); closeLayoutMenu(); setHelp(false);
  autoMenu.hidden = limitMenu.hidden = exportMenu.hidden = true;
  panning = false;
  viewport.classList.remove('panning');
  if (panFrame) { cancelAnimationFrame(panFrame); panFrame = null; }
  clearTimeout(searchTimer); searchTimer = null;
  activeId = id;
  const t = activeTab();
  const resume = attachSurface(t);
  renderTabs();
  if (t) { layoutSel.value = t.layout; syncLayoutPicker(t.layout); t.tabEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  searchInput.value = t?.query || t?.search || '';
  $('searchClear').hidden = !searchInput.value;
  updateScopeChip(t);
  render({ resume });
  if (t?.searchWaiting) { t.searchWaiting = false; applyQuery(t); }
  if (t?.path && !t.loading && (!t.root || t.dirty || t.hiddenSetting !== showHidden)) loadTab(t);
}
function removeTab(t) {
  if (t.loading) window.api.cancelScan(t.id);
  if (nodeGesture?.tab === t) nodeGesture.cancel();
  if (pendingMove?.tabId === t.id && !operation) clearMove();
  if (warmTab === t) warmTab = null;
  discardScene(t);
  t.tabEl?.remove();
  tabs.splice(tabs.indexOf(t), 1);
}
function closeTab(id) {
  const idx = tabs.findIndex(t => t.id === id);
  if (idx < 0) return;
  removeTab(tabs[idx]);
  if (id === activeId) switchTab((tabs[idx] || tabs[idx - 1])?.id ?? null);
  else renderTabs();
}

/* ===== 布局计算（纯数学，不建 DOM） ===== */
function updateSearch(t) {
  const term = t.search, scope = t.searchScope || t.root, last = t.searchState;
  if (last?.root === t.root && last.term === term && last.scope === scope) return false;
  const matches = [], open = new Set();
  if (term) {
    const match = n => {
      n._lowerName ??= n.name.toLowerCase();
      if (!n._lowerName.includes(term)) return;
      matches.push(n);
      for (let p = n._parent; p && !open.has(p); p = p._parent) open.add(p);
    };
    if (last?.root === t.root && last.scope === scope && last.term && term.startsWith(last.term)) {
      for (const n of t._matches) match(n);
    } else {
      (function visit(n) { match(n); n.children?.forEach(visit); })(scope);
    }
    if (!t.searchReturn && t.transform) t.searchReturn = { ...(t.target || t.transform) };
  }
  for (const n of t._matches) n._isMatch = false;
  for (const n of matches) n._isMatch = true;
  const changesLayout = [...open].some(n => !n._open && !last?.open.has(n))
    || !!last && [...last.open].some(n => !n._open && !open.has(n));
  t._matches = matches;
  t.searchState = { root: t.root, term, scope, open };
  t._matchIdx = t.searchFocus ? matches.indexOf(t.searchFocus) : -1;
  if (t._matchIdx < 0) t.searchFocus = null;
  return changesLayout;
}

function syncMatchCount(t) {
  searchCount.textContent = !t.search ? '' : !t._matches.length ? tr('noMatches') :
    t._matchIdx < 0 ? tr('matches', { count: t._matches.length }) :
    tr('matchPos', { index: t._matchIdx + 1, total: t._matches.length });
}

// 卡片宽度：默认固定 CARD_DEFAULT；用户拉宽后用 _userW
function nodeWidth(n) { return n._userW || CARD_DEFAULT; }
// 显示完整文件名所需的卡片宽度（用 canvas 量测真实文字宽度）
const _measureCtx = document.createElement('canvas').getContext('2d');
function fullCardWidth(n) {
  _measureCtx.font = '600 13px -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const tw = _measureCtx.measureText(n.name).width;
  const badge = (n.isDir && (n.fileCount || n.dirCount)) ? 36 : 0;
  return Math.ceil(34 + tw + badge + 26);   // 图标+间隙 + 文字 + 角标 + 内边距/手柄
}
// 碰撞避让（作用于目标坐标 _tx/_ty/_tw）：沿最小重叠轴把重叠卡片推进空隙（根固定）
function relaxOverlap(nodes) {
  const GAPX = 12, GAPY = 10, CELL = 220, ITER = nodes.length > 900 ? 6 : 28;
  for (let it = 0; it < ITER; it++) {
    const grid = new Map();
    for (const n of nodes) {
      const gx = Math.floor(n._tx / CELL), gy = Math.floor(n._ty / CELL);
      const k = gx + ',' + gy; let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(n);
    }
    let moved = false;
    for (const a of nodes) {
      const gx = Math.floor(a._tx / CELL), gy = Math.floor(a._ty / CELL);
      for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) {
        const arr = grid.get((gx + ix) + ',' + (gy + iy)); if (!arr) continue;
        for (const b of arr) {
          if (b._seq <= a._seq) continue;
          const dx = b._tx - a._tx, dy = b._ty - a._ty;
          const ox = (a._tw + b._tw) / 2 + GAPX - Math.abs(dx);
          const oy = (NODE_H + GAPY) - Math.abs(dy);
          if (ox > 0.2 && oy > 0.2) {
            moved = true;
            if (ox < oy) { const p = ox / 2 * (dx >= 0 ? 1 : -1); if (a._depth) a._tx -= p; if (b._depth) b._tx += p; }
            else { const p = oy / 2 * (dy >= 0 ? 1 : -1); if (a._depth) a._ty -= p; if (b._depth) b._ty += p; }
          }
        }
      }
    }
    if (!moved) break;
  }
}
// 把单个被拖卡片解决到空隙（只移动它，其他不动）；写回 _dx/_dy 使其位置持久
function resolveDragged(n, nodes) {
  const near = nodes.filter((b) => b !== n && Math.abs(b._tx - n._tx) < 700 && Math.abs(b._ty - n._ty) < 400);
  for (let it = 0; it < 90; it++) {
    let hit = false;
    for (const b of near) {
      const dx = n._tx - b._tx, dy = n._ty - b._ty;
      const ox = (n._tw + b._tw) / 2 + 12 - Math.abs(dx);
      const oy = (NODE_H + 10) - Math.abs(dy);
      if (ox > 0 && oy > 0) { hit = true; if (ox < oy) n._tx += ox * (dx >= 0 ? 1 : -1); else n._ty += oy * (dy >= 0 ? 1 : -1); }
    }
    if (!hit) break;
  }
  n._dx = n._tx - n._bx; n._dy = n._ty - n._by;
}
// 计算目标布局：写入 _tx/_ty/_tw（目标），_bx/_by（未拖动的基准），叠加用户拖动 _dx/_dy
function computeLayout(root, mode, searchOpen) {
  const nodes = []; let leaf = 0, maxDepth = 0;
  (function assign(n, depth, parent) {
    n._depth = depth; n._parent = parent; n._tw = nodeWidth(n);
    if (depth > maxDepth) maxDepth = depth;
    n._seq = nodes.length; nodes.push(n);
    const kids = (n.isDir && (n._open || searchOpen?.has(n)) && n.children?.length) ? n.children : null;
    n._kids = kids || [];
    if (!kids) { n._order = leaf++; }
    else { for (const k of kids) assign(k, depth + 1, n); n._order = (kids[0]._order + kids[kids.length - 1]._order) / 2; }
  })(root, 0, null);
  const total = Math.max(1, leaf);

  if (mode === 'h') {
    const maxW = []; for (const n of nodes) maxW[n._depth] = Math.max(maxW[n._depth] || 0, n._tw);
    const colX = [0]; for (let d = 1; d <= maxDepth; d++) colX[d] = colX[d - 1] + (maxW[d - 1] || 0) + HGAPX;
    for (const n of nodes) { n._tx = colX[n._depth] + n._tw / 2; n._ty = n._order * VGAP; }
  } else if (mode === 'v') {
    let cur = 0;
    (function place(n) {
      if (!n._kids.length) { n._tx = cur + n._tw / 2; cur += n._tw + HGAPX; }
      else { for (const k of n._kids) place(k); n._tx = (n._kids[0]._tx + n._kids[n._kids.length - 1]._tx) / 2; }
      n._ty = n._depth * VLEVEL;
    })(root);
  } else { // radial
    let ringStep = RING; const needR = (total * MIN_ARC) / (2 * Math.PI); ringStep = Math.max(RING, needR / Math.max(1, maxDepth));
    for (const n of nodes) {
      const ang = (n._order / total) * Math.PI * 2;
      const j = Math.sin(n._order * 12.9898 + n._depth * 78.233) * 43758.5453; const fr = j - Math.floor(j);
      const r = n._depth === 0 ? 0 : n._depth * ringStep * (0.8 + fr * 0.4);
      n._tx = Math.cos(ang) * r; n._ty = Math.sin(ang) * r;
    }
    if (nodes.length <= 4000) relaxOverlap(nodes);
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) { minX = Math.min(minX, n._tx - n._tw / 2); maxX = Math.max(maxX, n._tx + n._tw / 2); minY = Math.min(minY, n._ty); maxY = Math.max(maxY, n._ty); }
  const offX = PAD - minX, offY = PAD - minY + 30;
  for (const n of nodes) { n._tx += offX; n._ty += offY; n._bx = n._tx; n._by = n._ty; if (n._dx) n._tx += n._dx; if (n._dy) n._ty += n._dy; }
  const layout = { nodes, w: (maxX - minX) + PAD * 2, h: (maxY - minY) + 60 + PAD * 2 };
  if (nodes.length > 4000) {
    layout.viewAxis = layout.w > layout.h ? '_tx' : '_ty';
    layout.viewPadding = layout.viewAxis === '_tx' ? nodes.reduce((w, n) => Math.max(w, n._tw / 2), 0) : NODE_H / 2;
    layout.viewOrder = nodes.slice().sort((a, b) => a[layout.viewAxis] - b[layout.viewAxis]);
  }
  updateBounds(layout);
  return layout;
}
function relayoutTab(t, animate) {
  t._layout = computeLayout(t.root, t.layout, t.searchState?.open);
  canvas.style.width = t._layout.w + 'px'; canvas.style.height = t._layout.h + 'px';
  edgesSvg.setAttribute('width', t._layout.w); edgesSvg.setAttribute('height', t._layout.h);
  const nodes = t._layout.nodes;
  if (animate && !reducedMotion.matches && t._prevNodes && nodes.length <= 4000) {
    for (const n of nodes) {
      if (!t._prevNodes.has(n) || n._cx === undefined) {   // 新出现的节点从父节点当前位置冒出
        const p = n._parent;
        n._cx = (p && p._cx !== undefined) ? p._cx : n._tx;
        n._cy = (p && p._cy !== undefined) ? p._cy : n._ty;
        n._w = n._tw;
      }
    }
    startLayoutTween(t);
  } else {
    for (const n of nodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
    if (t._lraf) { cancelAnimationFrame(t._lraf); t._lraf = null; }
  }
  t._prevNodes = new Set(nodes);
}
// 布局补间：显示坐标 _cx/_cy/_w 平滑逼近目标；每帧只更新已有元素的位置(不重建 DOM) + 刷新连线
function startLayoutTween(t) {
  if (reducedMotion.matches || t._layout.nodes.length > 4000) {
    for (const n of t._layout.nodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
    render();
    return;
  }
  if (t._lraf) cancelAnimationFrame(t._lraf);
  const layout = t._layout;
  const nodes = layout.nodes.filter(n => n._cx !== n._tx || n._cy !== n._ty || n._w !== n._tw);
  if (!nodes.length) { t._lraf = null; refreshEdges(t); return; }
  for (const n of nodes) { n._sx = n._cx; n._sy = n._cy; n._sw = n._w; }
  const t0 = performance.now(), D = 300, ease = (x) => 1 - Math.pow(1 - x, 3);
  const step = (now) => {
    if (activeTab() !== t || t._layout !== layout) { t._lraf = null; return; }
    const k = ease(clamp((now - t0) / D, 0, 1));
    for (const n of nodes) { n._cx = n._sx + (n._tx - n._sx) * k; n._cy = n._sy + (n._ty - n._sy) * k; n._w = n._sw + (n._tw - n._sw) * k; }
    for (const n of nodes) { const el = n._el; if (el) { el.style.left = n._cx + 'px'; el.style.top = n._cy + 'px'; if (n._sw !== n._tw) el.style.width = n._w + 'px'; } }
    refreshEdges(t);
    if (operation) drawTransfer(t);
    if (t.locks && t.locks.size) applyHighlight(t);
    if (k < 1) t._lraf = requestAnimationFrame(step);
    else { for (const n of nodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; } t._lraf = null; renderScene(); }
  };
  t._lraf = requestAnimationFrame(step);
}
// n 是否严格位于 anc 之下（anc 是 n 的祖先）
function isUnder(n, anc) { let c = n._parent; while (c) { if (c === anc) return true; c = c._parent; } return false; }
// n 是否在任一锁定节点的"血缘"内（祖先链 / 自身 / 后代）
function inLineage(t, n) { for (const f of t.locks) { if (n === f || isUnder(n, f) || isUnder(f, n)) return true; } return false; }

/* ===== 视口裁剪渲染 ===== */
function worldRect(tr, marginPx) {
  const vw = viewport.clientWidth, vh = viewport.clientHeight, s = tr.scale, m = (marginPx == null ? VIEW_MARGIN : marginPx) / s;
  return { l: (-tr.tx) / s - m, r: (vw - tr.tx) / s + m, t: (-tr.ty) / s - m, b: (vh - tr.ty) / s + m };
}
function edgesPathD(t) { let d = ''; for (const e of (t._visEdges || [])) d += edgePath(e.p, e.c, t.layout) + ' '; return d; }
// 合并连线，但排除与某节点相连的边（拖动时该节点的线单独画，其余不再重绘）
function edgesPathDExcept(t, node) { let d = ''; for (const e of (t._visEdges || [])) { if (e.p === node || e.c === node) continue; d += edgePath(e.p, e.c, t.layout) + ' '; } return d; }
// 仅刷新连线（动画时跟随，开销极小：只改一个 path 的 d）
function refreshEdges(t) { if (t._baseEdge) t._baseEdge.setAttribute('d', edgesPathD(t)); }
function edgePath(p, c, mode) {
  if (mode === 'v') { const dy = (c._cy - p._cy) / 2; return `M${p._cx},${p._cy} C${p._cx},${p._cy + dy} ${c._cx},${c._cy - dy} ${c._cx},${c._cy}`; }
  if (mode === 'radial') return `M${p._cx},${p._cy} L${c._cx},${c._cy}`;
  const dx = (c._cx - p._cx) / 2; return `M${p._cx},${p._cy} C${p._cx + dx},${p._cy} ${c._cx - dx},${c._cy} ${c._cx},${c._cy}`;
}
// 卡片配色：depth0(根)=棕；文件夹随层级加深而变浅；文件用最浅叶子色
function buildNodeEl(t, n, reuse) {
  const el = reuse || document.createElement('div');
  el._revision = t.paintRevision;
  let cls = 'gnode ' + (n.isDir ? 'dir' : 'file');
  if (n.isDir && n._depth < 2) cls += n._depth === 0 ? ' root-node' : ' main-branch';
  if (n.error) cls += ' err';
  const opened = n._open || t.searchState?.open.has(n);
  if (n.isDir && n.children?.length && !opened) cls += ' collapsed';
  const searching = !!t.search;
  const locksActive = t.locks && t.locks.size;
  if (searching && n._isMatch) cls += ' match';
  let dim = false;
  if (searching && !n._isMatch) dim = true;
  if (locksActive && !inLineage(t, n)) dim = true;   // 锁定时，不在血缘内的节点透明
  if (dim) cls += ' dim';
  if (pendingMove && n.path === pendingMove.source) cls += ' move-source';
  if (n._arrivesUntil > performance.now()) cls += ' arriving';
  el.className = cls;
  let label;
  if (searching && n._isMatch) { const i = n.name.toLowerCase().indexOf(searchTerm); label = escapeHtml(n.name.slice(0, i)) + '<span class="hl">' + escapeHtml(n.name.slice(i, i + searchTerm.length)) + '</span>' + escapeHtml(n.name.slice(i + searchTerm.length)); }
  else label = escapeHtml(n.name);
  let badge = '';
  if (n.isDir && (n.fileCount || n.dirCount)) badge = `<span class="gbadge">${(n.fileCount || 0) + (n.dirCount || 0)}</span>`;
  else if (n.error) badge = `<span class="gbadge">${n.error}</span>`;
  const markup = `${iconHtml(n, n.isDir && opened)}<span class="glabel">${label}</span>${badge}<span class="grip" title="${tr('gripTitle')}"></span>`;
  if (el._markup !== markup) {
    el.innerHTML = markup;
    el._markup = markup;
    bindResize(t, el, n);
  }
  el.style.left = n._cx + 'px'; el.style.top = n._cy + 'px'; el.style.width = n._w + 'px';
  if (!reuse) bindNode(t, el, n);
  return el;
}
// 拖动右侧手柄 → 加宽卡片看全名，松手后重排把邻居挤开
let nodeGesture = null;
function trackNodeGesture(tab, move, finish) {
  nodeGesture?.cancel();
  let frame = null, latest = null;
  const flush = () => { frame = null; if (latest) move(latest); latest = null; };
  const onMove = e => { latest = e; if (!frame) frame = requestAnimationFrame(flush); };
  const end = cancelled => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', up);
    window.removeEventListener('blur', cancel);
    if (frame) cancelAnimationFrame(frame);
    if (!cancelled) flush();
    nodeGesture = null;
    finish(cancelled);
  };
  const up = () => end(false), cancel = () => end(true);
  nodeGesture = { tab, cancel };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', up);
  window.addEventListener('blur', cancel);
}

function bindResize(t, el, n) {
  const grip = el.querySelector('.grip'); if (!grip) return;
  grip.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const startX = e.clientX, startW = n._w, oldW = n._userW, scale = t.transform.scale;
    let moved = false;
    hideTooltip();
    const onMove = (ev) => {
      if (!moved && Math.abs(ev.clientX - startX) > 2) { moved = true; el.classList.add('resizing'); }
      if (!moved) return;
      const w = clamp(startW + (ev.clientX - startX) / scale, 64, 1400);
      n._userW = w; n._w = w; el.style.width = w + 'px';
    };
    const onUp = cancelled => {
      el.classList.remove('resizing');
      if (cancelled) { n._userW = oldW; n._w = startW; el.style.width = startW + 'px'; return; }
      if (moved) render({ relayout: true, animate: true });   // 拖动结束：邻居平滑让位
    };
    trackNodeGesture(t, onMove, onUp);
  });
  // 双击手柄：弹性拉到能看全文件名的适配宽度（再双击则恢复默认）
  grip.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    const full = clamp(fullCardWidth(n), CARD_DEFAULT, 2000);
    n._userW = (n._userW && Math.abs(n._userW - full) < 2) ? null : full;
    render({ relayout: true, animate: true });   // 宽度弹性过渡
  });
}
function visibleCards(t, rect) {
  const layout = t._layout, order = layout.viewOrder;
  let nodes = order || layout.nodes, begin = 0, end = nodes.length;
  if (order) {
    const key = layout.viewAxis, horizontal = key === '_tx';
    const low = (horizontal ? rect.l : rect.t) - layout.viewPadding;
    const high = (horizontal ? rect.r : rect.b) + layout.viewPadding;
    let hi = end;
    while (begin < hi) {
      const mid = Math.floor((begin + hi) / 2);
      if (nodes[mid][key] < low) begin = mid + 1; else hi = mid;
    }
    let last = begin;
    while (last < end && nodes[last][key] <= high) last++;
    end = last;
  }
  const visible = [];
  for (let i = begin; i < end; i++) {
    const n = nodes[i];
    if (n._cx + n._w / 2 >= rect.l && n._cx - n._w / 2 <= rect.r &&
        n._cy + NODE_H / 2 >= rect.t && n._cy - NODE_H / 2 <= rect.b) visible.push(n);
  }
  t.sampled = visible.length > LOD_CAP;
  t.builtScale = t.transform.scale;
  if (!t.sampled) return visible;
  const chosen = [], matches = [], dirs = [], files = [];
  const now = performance.now();
  for (const n of visible) {
    if (!n._parent || n === t.searchFocus || t.locks.has(n) || n._arrivesUntil > now ||
        n.path === pendingMove?.source || n.path === operation?.parent) chosen.push(n);
    else if (n._isMatch) matches.push(n);
    else if (n.isDir) dirs.push(n);
    else files.push(n);
  }
  for (const group of [matches, dirs, files]) {
    const count = Math.min(group.length, Math.max(0, LOD_CAP - chosen.length));
    for (let i = 0; i < count; i++) chosen.push(group[Math.floor(i * group.length / count)]);
  }
  return chosen;
}

function renderScene(rectArg) {
  const t = activeTab();
  if (!t?._layout || !t.transform) return;
  const rect = rectArg || worldRect(t.transform);
  t._builtRect = rect;
  const vis = visibleCards(t, rect);
  const keep = new Set(vis);
  for (const n of t._rendered) {
    if (!keep.has(n)) {
      if (n._el === previewAnchor) hideTooltip();
      n._el?.remove();
      n._el = null;
    }
  }
  const fragment = document.createDocumentFragment();
  for (const n of vis) {
    if (!n._el) {
      n._el = buildNodeEl(t, n);
      fragment.append(n._el);
    } else if (n._el._revision !== t.paintRevision) {
      buildNodeEl(t, n, n._el);
    }
  }
  if (fragment.childNodes.length) nodesLayer.append(fragment);
  t._rendered = vis;
  // One incoming branch per visible card; a visible root may have thousands of offscreen children.
  t._visEdges = vis.filter(n => n._parent).map(n => ({ p: n._parent, c: n }));
  if (!t._baseEdge?.isConnected) {
    t._baseEdge = document.createElementNS(SVGNS, 'path');
    t._baseEdge.setAttribute('class', 'edge');
    t._highlight = document.createElementNS(SVGNS, 'g');
    edgesSvg.replaceChildren(t._baseEdge, t._highlight);
  }
  refreshEdges(t);
  applyTransform();
  markSource();
  applyHighlight(t);
  drawTransfer(t);
}
// 视口在已渲染范围内则跳过重建（平移/缩放时保持纯 GPU 合成，高帧率）
function maybeRefresh() {
  const t = activeTab(); if (!t || !t._layout) return;
  if (!t._builtRect || (t.sampled && t.transform.scale > t.builtScale * 1.2)) { renderScene(); return; }
  const v = worldRect(t.transform, 0), b = t._builtRect;
  if (v.l >= b.l && v.r <= b.r && v.t >= b.t && v.b <= b.b) return;
  renderScene();
}

/* ===== 渲染入口 ===== */
function showEmpty(title) {
  nodesLayer.innerHTML = ''; edgesSvg.innerHTML = '';
  emptyEl.hidden = false; zoomCtl.hidden = true; hintBar.hidden = true;
  emptyEl.querySelector('.empty-title').textContent = title;
  searchCount.textContent = '';
}
function render(opts = {}) {
  const t = activeTab();
  const location = $('locationButton');
  location.hidden = !t?.path;
  if (t?.path && $('locationPath').textContent !== t.path) $('locationPath').textContent = t.path;
  if (t?.path) location.title = tr('copyFolderPath') + ' · ' + t.path;
  for (const id of ['btnExpand', 'btnCollapse', 'btnFit', 'btnExport']) $(id).disabled = !t?.root;
  $('btnRefresh').disabled = !t?.path;
  searchInput.disabled = !t?.root;
  loadingEl.hidden = !t?.loading || !!t.root;
  if (t?.loading && !t.root) { showEmpty(''); emptyEl.hidden = true; statText.textContent = tr('scanning'); return; }
  if (!t) { showEmpty(tr('emptyTitle')); statText.textContent = tr('ready'); return; }
  if (!t.root) { showEmpty(t.error ? tr('emptyCannotRead', { error: t.error }) : tr('emptyTitle')); statText.textContent = t.error ? tr('cannotRead', { error: t.error }) : tr('ready'); return; }
  emptyEl.hidden = true; zoomCtl.hidden = false; hintBar.hidden = false;

  searchTerm = t.search;
  const previousSearch = t.searchState;
  const visibilityChanged = updateSearch(t);
  const needLayout = opts.relayout || !t._layout || visibilityChanged;
  if (needLayout) relayoutTab(t, opts.animate);

  if (!t.transform) { t.transform = computeInitialView(t); t.target = null; }
  else if (opts.fit) { t.transform = computeFit(t._layout); t.target = null; }
  canvas.style.width = t._layout.w + 'px'; canvas.style.height = t._layout.h + 'px';
  edgesSvg.setAttribute('width', t._layout.w); edgesSvg.setAttribute('height', t._layout.h);
  if (opts.resume && !needLayout && previousSearch === t.searchState) {
    applyTransform();
    maybeRefresh();
    markSource();
    applyHighlight(t);
    drawTransfer(t);
  } else {
    t.paintRevision = (t.paintRevision || 0) + 1;
    renderScene();
  }
  if (!t.search && t.searchReturn) {
    t.target = t.searchReturn;
    t.searchReturn = null;
    startLoop();
  }
  showStats(t);
  syncMatchCount(t);
}
function showStats(t) {
  const s = t.stats || {};
  statText.textContent = tr('stats', { dirs: s.dirCount || 0, files: s.fileCount || 0, size: fmtSize(s.size || 0), nodes: s.nodes || 0 });
}

/* ===== 节点交互 ===== */
let hoverTimer = null;
function bindNode(t, el, n) {
  // 拖动卡片改位置：其他卡片不动；落点若重叠，被拖卡自动滑入最近空隙
  el.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.classList.contains('grip')) return;
    e.stopPropagation();
    const startX = e.clientX, startY = e.clientY, scale = t.transform.scale;
    const baseCx = n._cx, baseCy = n._cy;
    let moved = false, nx = baseCx, ny = baseCy, incident = null, dragEdgesEl = null;
    hideTooltip();
    const onMove = (ev) => {
      if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 3) {
        moved = true; el.classList.add('dragging');
        // 把被拖卡片相连的线拆出来单独画；其余线一次性画好、之后不再重绘
        incident = (t._visEdges || []).filter((e) => e.p === n || e.c === n);
        if (t._baseEdge) t._baseEdge.setAttribute('d', edgesPathDExcept(t, n));
        dragEdgesEl = document.createElementNS(SVGNS, 'path'); dragEdgesEl.setAttribute('class', 'edge');
        edgesSvg.appendChild(dragEdgesEl);
      }
      if (!moved) return;
      nx = baseCx + (ev.clientX - startX) / scale; ny = baseCy + (ev.clientY - startY) / scale;
      n._cx = nx; n._cy = ny; el.style.left = nx + 'px'; el.style.top = ny + 'px';
      let d = ''; for (const e of incident) d += edgePath(e.p, e.c, t.layout) + ' ';   // 只重绘被拖卡片的线
      dragEdgesEl.setAttribute('d', d);
    };
    const onUp = cancelled => {
      if (dragEdgesEl) { dragEdgesEl.remove(); dragEdgesEl = null; }
      el.classList.remove('dragging');
      if (!moved) return;
      if (cancelled) {
        n._cx = baseCx; n._cy = baseCy;
        el.style.left = baseCx + 'px'; el.style.top = baseCy + 'px'; refreshEdges(t);
        return;
      }
      n._tx = nx; n._ty = ny;
      resolveDragged(n, t._layout.nodes);
      updateBounds(t._layout);
      if (t._layout.viewOrder) t._layout.viewOrder.sort((a, b) => a[t._layout.viewAxis] - b[t._layout.viewAxis]);
      n._cx = nx; n._cy = ny;              // 动画起点=落点 → 弹向空隙
      startLayoutTween(t);
    };
    trackNodeGesture(t, onMove, onUp);
  });
  el.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (n.isDir && n.children && n.children.length) {
      const opening = !n._open; n._open = opening;
      render({ relayout: true, animate: true });
      if (opening && n._kids && n._kids.length) flyTo(n._kids[Math.floor(n._kids.length / 2)]);  // 居中到中间子节点
    } else if (n.path) openInSystem(n.path);
  });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openCtxMenu(t, n, e.clientX, e.clientY); });
  el.addEventListener('mouseenter', () => {
    if (panning || nodeGesture || !ctxMenu.hidden) return;
    applyHighlight(t, n);
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => showTooltip(t, n, el), 850);
  });
  el.addEventListener('mouseleave', () => { clearTimeout(hoverTimer); schedulePreviewHide(); applyHighlight(t); });
}
// 锁定/解锁路径；锁定时把"范围搜索"指向该节点
async function openInSystem(path) {
  try {
    const error = await window.api.open(path);
    if (error) statText.textContent = tr('cannotRead', { error });
  } catch (err) { statText.textContent = tr('cannotRead', { error: err.message }); }
}

function toggleLock(t, n) {
  if (t.locks.has(n)) { t.locks.delete(n); if (t.searchScope === n) t.searchScope = null; }
  else { t.locks.add(n); t.searchScope = n; }
  updateScopeChip(t);
  render();
}

/* ===== 右键菜单 ===== */
const ctxMenu = $('ctxMenu');
function closeCtxMenu() { ctxMenu.hidden = true; }
ctxMenu.addEventListener('keydown', e => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const items = [...ctxMenu.querySelectorAll('button:enabled')];
  const i = items.indexOf(document.activeElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});
function showMenu(titleHtml, items, x, y) {
  hideTooltip();
  ctxMenu.innerHTML = titleHtml ? `<div class="ctx-title">${titleHtml}</div>` : '';
  for (const it of items) {
    if (it.sep) { const s = document.createElement('div'); s.className = 'ctx-sep'; ctxMenu.appendChild(s); continue; }
    const d = document.createElement('button'); d.type = 'button'; d.disabled = !!it.disabled; d.className = 'ctx-item' + (it.disabled ? ' disabled' : '');
    d.innerHTML = `<span class="ci-ico" data-icon="${it.ico}" aria-hidden="true"></span><span>${it.label}</span>`;
    if (!it.disabled) d.addEventListener('click', (ev) => { ev.stopPropagation(); closeCtxMenu(); it.fn(); });
    ctxMenu.appendChild(d);
  }
  ctxMenu.hidden = false;
  const r = ctxMenu.getBoundingClientRect();
  ctxMenu.style.left = clamp(x, 8, window.innerWidth - r.width - 8) + 'px';
  ctxMenu.style.top = clamp(y, 8, window.innerHeight - r.height - 8) + 'px';
  ctxMenu.querySelector('button:enabled')?.focus({ preventScroll: true });
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let pendingMove = null, operation = null, noticeTimer = null;
const transferStatus = $('transferStatus');
const cancelButton = $('cancelMove');

function updateTransferText(key, vars = {}, temporary = false) {
  clearTimeout(noticeTimer);
  transferStatus.textContent = key ? tr(key, vars) : '';
  transferStatus.hidden = !key;
  cancelButton.hidden = !pendingMove || !!operation;
  if (temporary) noticeTimer = setTimeout(() => updateTransferText(null), 6800);
}
function markSource() {
  const t = activeTab(), path = pendingMove?.source;
  if (!t || t.markedMove === path) return;
  for (const n of t._rendered) n._el.classList.toggle('move-source', n.path === path);
  t.markedMove = path;
}
function clearMove() {
  if (operation) return;
  pendingMove = null;
  markSource();
  updateTransferText(null);
}
cancelButton.addEventListener('click', clearMove);
function pickMove(t, n) {
  pendingMove = { tabId: t.id, sourceRoot: t.path, source: n.path, name: n.name, parent: n._parent.path };
  markSource();
  updateTransferText('pickTarget', { name: n.name });
}
function canMoveTo(n) {
  return pendingMove && n.isDir && !n.error && pathKey(n.path) !== pathKey(pendingMove.parent) && !insidePath(pendingMove.source, n.path);
}

function drawTransfer(t) {
  let g = edgesSvg.querySelector('.transfer-branch');
  if (!operation) { g?.remove(); return; }
  const parent = t._rendered.find(n => n.path === operation.parent);
  if (!parent) { g?.remove(); return; }
  if (!g) {
    g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('class', 'transfer-branch');
    for (const cls of ['twig', 'sap']) {
      const stroke = document.createElementNS(SVGNS, 'path');
      stroke.setAttribute('class', cls);
      if (cls === 'twig') stroke.setAttribute('pathLength', '1');
      g.append(stroke);
    }
    edgesSvg.append(g);
  }
  const source = t._rendered.find(n => n.path === operation.source);
  let tip;
  if (operation.action === 'copy' && source) {
    tip = { _cx: source._cx + (t.layout === 'v' ? 110 : 10), _cy: source._cy + (t.layout === 'v' ? 12 : 40) };
  } else {
    tip = { _cx: parent._cx + (t.layout === 'v' ? 36 : nodeWidth(parent) + HGAPX), _cy: parent._cy + (t.layout === 'v' ? VLEVEL : 40) };
  }
  const d = edgePath(parent, tip, t.layout);
  for (const stroke of g.querySelectorAll(':scope > path')) stroke.setAttribute('d', d);
  let bud = g.querySelector('.travelling-leaf');
  if (operation.action !== 'move' || !source || reducedMotion.matches) { bud?.remove(); return; }
  if (!bud) {
    bud = document.createElementNS(SVGNS, 'g');
    bud.setAttribute('class', 'travelling-leaf');
    const leaf = document.createElementNS(SVGNS, 'path');
    leaf.setAttribute('d', 'M-8,0 Q-3,-8 8,0 Q1,7 -8,0Z');
    const motion = document.createElementNS(SVGNS, 'animateMotion');
    motion.setAttribute('dur', '.24s');
    motion.setAttribute('rotate', 'auto');
    motion.setAttribute('fill', 'freeze');
    motion.setAttribute('begin', 'indefinite');
    bud.append(leaf, motion);
    g.append(bud);
    motion.setAttribute('path', edgePath(source, tip, t.layout));
    motion.beginElement();
  }
}

async function runTransfer(t, n, action) {
  if (operation || (action === 'move' && !canMoveTo(n))) return;
  const move = action === 'move';
  const src = move ? pendingMove : { sourceRoot: t.path, source: n.path, name: n.name };
  const parent = move ? n.path : n._parent.path;
  operation = { action, source: src.source, parent };
  updateTransferText(move ? 'moving' : 'copying', { name: src.name });
  drawTransfer(t);
  let result;
  try {
    [result] = await Promise.all([
      window.api.transfer({ action, sourceRoot: src.sourceRoot, source: src.source, targetRoot: t.path, target: parent, lang: currentLang }),
      new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : 240)),
    ]);
  } catch (err) { result = { error: err.message }; }
  if (!result.path) {
    operation = pendingMove = null;
    markSource();
    edgesSvg.querySelector('.transfer-branch')?.remove();
    const reasons = { EEXIST: 'exists', ENOTEMPTY: 'exists', DESCENDANT: 'invalidTarget', SAME_PARENT: 'invalidTarget',
      OUTSIDE_ROOT: 'invalidTarget', ENOENT: 'missing', EACCES: 'denied', EPERM: 'denied', ENOSPC: 'fullDisk', BUSY: 'busy' };
    updateTransferText('transferFailed', { reason: reasons[result.error] ? tr(reasons[result.error]) : result.error }, true);
    return;
  }
  // Tabs rooted inside the source follow it. Inactive views rescan on their next visit.
  for (const tab of tabs) {
    if (!tab.path) continue;
    if (move && !result.sourceRetained && (insidePath(tab.path, src.source) || insidePath(src.source, tab.path))) {
      (tab.pathChanges ||= []).push([src.source, result.path]);
    }
    if (move && !result.sourceRetained && insidePath(src.source, tab.path)) {
      tab.path = result.path + tab.path.slice(src.source.length);
      tab.name = basename(tab.path);
      tab.dirty = true;
    } else if (insidePath(tab.path, parent) || (move && insidePath(tab.path, src.source))) tab.dirty = true;
    if (tab.dirty) { tab.scanSerial = (tab.scanSerial || 0) + 1; tab.loading = false; }
  }
  const active = activeTab();
  if (active?.dirty) await loadTab(active, result.path);
  else renderTabs();
  operation = pendingMove = null;
  markSource();
  edgesSvg.querySelector('.transfer-branch')?.remove();
  updateTransferText(result.sourceRetained ? 'retained' : move ? 'moved' : 'copied', { name: basename(result.path), path: result.path }, true);
}

function openCtxMenu(t, n, x, y) {
  const locked = t.locks.has(n);
  const items = [];
  if (pendingMove && !operation) {
    if (n.isDir) items.push({ ico: 'folder-symlink', label: tr('moveHere'), disabled: !canMoveTo(n), fn: () => runTransfer(t, n, 'move') });
    items.push({ ico: 'x-lg', label: tr('cancelMove'), fn: clearMove }, { sep: true });
  }
  items.push(
    { ico: 'copy', label: tr('duplicate'), disabled: !n._parent || !!operation || !!pendingMove || !!n.error, fn: () => runTransfer(t, n, 'copy') },
    { ico: 'arrows-move', label: tr('moveItem'), disabled: !n._parent || !!operation || !!n.error, fn: () => pickMove(t, n) },
    { sep: true },
    { ico: 'clipboard', label: tr('copyFullPath'), fn: () => window.api.copy(n.path) },
    { ico: 'tag', label: tr('copyName'), fn: () => window.api.copy(n.name) },
    { sep: true },
    { ico: locked ? 'unlock' : 'lock', label: locked ? tr('unlockPath') : tr('lockPath'), fn: () => toggleLock(t, n) },
  );
  if (n.isDir) {
    items.push({ ico: 'arrow-counterclockwise', label: tr('resetPosition'), fn: () => resetSubtreePosition(t, n) });
    items.push({ ico: 'search', label: tr('searchUnderFolder'), fn: () => { t.locks.add(n); t.searchScope = n; updateScopeChip(t); searchInput.focus(); render(); } });
  }
  items.push({ sep: true });
  items.push({ ico: 'box-arrow-up-right', label: n.isDir ? tr('openFolderSystem') : tr('openSystem'), fn: () => openInSystem(n.path) });
  items.push({ ico: 'folder2-open', label: tr('showInFolder'), fn: () => window.api.showInFolder(n.path) });
  if (n.isDir && n.children && n.children.length) {
    items.push({ sep: true });
    items.push({ ico: 'arrows-expand', label: tr('expandChildren'), fn: () => { setAllOpen(n, true); render({ relayout: true, animate: true }); } });
    items.push({ ico: 'arrows-collapse', label: tr('collapseChildren'), fn: () => { setAllOpen(n, false); n._open = true; render({ relayout: true, animate: true }); } });
  }
  showMenu(escapeHtml(n.name), items, x, y);
}
// 标签页右键菜单（浏览器式）
function openTabMenu(tab, x, y) {
  const idx = tabs.findIndex((t) => t.id === tab.id);
  const others = tabs.length > 1, hasRight = idx < tabs.length - 1;
  const items = [
    { ico: 'x-lg', label: tr('closeTabTitle'), fn: () => closeTab(tab.id) },
    { ico: 'x-square', label: tr('closeOtherTabs'), disabled: !others, fn: () => closeOtherTabs(tab.id) },
    { ico: 'layout-sidebar', label: tr('closeRightTabs'), disabled: !hasRight, fn: () => closeRightTabs(tab.id) },
    { sep: true },
    { ico: 'plus', label: tr('newBlankTab'), fn: newBlankTab },
    { ico: 'arrow-clockwise', label: tr('reload'), disabled: !tab.path, fn: () => { switchTab(tab.id); if (!tab.loading) loadTab(tab); } },
    { sep: true },
    { ico: 'clipboard', label: tr('copyFolderPath'), disabled: !tab.path, fn: () => window.api.copy(tab.path) },
    { ico: 'folder2-open', label: tr('showInFolder'), disabled: !tab.path, fn: () => window.api.showInFolder(tab.path) },
  ];
  showMenu(escapeHtml(tab.name), items, x, y);
}
function closeOtherTabs(id) {
  for (const t of [...tabs]) if (t.id !== id) removeTab(t);
  if (activeId !== id) switchTab(id); else renderTabs();
}
function closeRightTabs(id) {
  const index = tabs.findIndex(t => t.id === id);
  for (const t of tabs.slice(index + 1)) removeTab(t);
  if (!activeTab()) switchTab(id); else renderTabs();
}

/* ===== 范围搜索标签 ===== */
function updateScopeChip(t) {
  const chip = $('scopeChip');
  if (t && t.searchScope) {
    $('scopeName').textContent = t.searchScope.name;
    chip.hidden = false;
    searchInput.placeholder = tr('searchInScope', { name: t.searchScope.name });
  } else {
    chip.hidden = true;
    searchInput.placeholder = tr('searchCurrentTab');
  }
}

// 高亮：祖先路径=荧光金，后代子文件夹=灰，其余透明；粒子只叠加在路径线上，减少重绘
function applyHighlight(t, hover) {
  const g = t._highlight;
  if (!g) return;
  const focus = new Set(t.locks);
  if (t.searchFocus) focus.add(t.searchFocus);
  if (hover) focus.add(hover);
  if (!focus.size && !t.hadHighlight) return;
  t.hadHighlight = !!focus.size;
  const path = new Set();
  for (const f of focus) for (let n = f; n; n = n._parent) path.add(n);
  const sub = new Set();
  for (const n of t._rendered) {
    const onPath = path.has(n);
    if (!onPath && focus.size) {
      for (let p = n._parent; p; p = p._parent) if (focus.has(p)) { sub.add(n); break; }
    }
    n._el.classList.toggle('path-hi', onPath);
    n._el.classList.toggle('sub-hi', sub.has(n));
  }
  let pathD = '', subD = '';
  for (const e of t._visEdges) {
    if (path.has(e.c)) pathD += edgePath(e.p, e.c, t.layout) + ' ';
    else if (sub.has(e.c)) subD += edgePath(e.p, e.c, t.layout) + ' ';
  }
  for (const [kind, d] of [['sub', subD], ['hi', pathD], ['particles', pathD]]) {
    let el = g.querySelector('.edge-' + kind);
    if (!d) { el?.remove(); continue; }
    if (!el) {
      el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('class', 'edge edge-' + kind);
      g.append(el);
    }
    el.setAttribute('d', d);
  }
}

/* ===== 变换 / 平滑缩放 / 飞行 ===== */
function applyTransform() {
  const t = activeTab(); if (!t || !t.transform) return;
  const { scale, tx, ty } = t.transform;
  canvas.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  const percent = scale < 0.01 ? '<1%' : Math.round(scale * 100) + '%';
  if ($('zoomLevel').textContent !== percent) $('zoomLevel').textContent = percent;
  nodesLayer.classList.toggle('dots', scale < DOT_SCALE);  // 低缩放 → 圆点，杜绝文字重叠
}
function computeFit(layout, vw = viewport.clientWidth, vh = viewport.clientHeight) {
  const { left, top, width, height } = layout.bounds;
  const scale = Math.max(0.000001, Math.min((vw - 80) / width, (vh - 80) / height, 1));
  return { scale, tx: (vw - width * scale) / 2 - left * scale, ty: (vh - height * scale) / 2 - top * scale };
}
function updateBounds(layout) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const n of layout.nodes) {
    left = Math.min(left, n._tx - n._tw / 2); right = Math.max(right, n._tx + n._tw / 2);
    top = Math.min(top, n._ty); bottom = Math.max(bottom, n._ty);
  }
  layout.bounds = { left: left - PAD, top: top - 30 - PAD, width: right - left + PAD * 2, height: bottom - top + 60 + PAD * 2 };
}
// 初始视图：小树整体可见；大树用可读比例锚定到根节点，保证一上来就看得到文件夹名
function computeInitialView(t) {
  const fit = computeFit(t._layout);
  if (fit.scale >= 0.85) return fit;
  const s = 0.85, root = t.root, vw = viewport.clientWidth, vh = viewport.clientHeight;
  let ax, ay;
  if (t.layout === 'v') { ax = vw / 2; ay = vh * 0.2; }
  else if (t.layout === 'radial') { ax = vw / 2; ay = vh / 2; }
  else { ax = vw * 0.16; ay = vh / 2; }
  return { scale: s, tx: ax - root._cx * s, ty: ay - root._cy * s };
}

let rafId = null, lastScene = 0, lastTick = 0;
function tick(now) {
  const t = activeTab();
  if (!t || !t.target) { rafId = null; return; }
  const elapsed = lastTick ? Math.min(60, now - lastTick) : 16.7;
  lastTick = now;
  const cur = t.transform, tg = t.target, k = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 46);
  cur.scale += (tg.scale - cur.scale) * k; cur.tx += (tg.tx - cur.tx) * k; cur.ty += (tg.ty - cur.ty) * k;
  const done = Math.abs(tg.scale - cur.scale) < 0.002 && Math.abs(tg.tx - cur.tx) < 0.4 && Math.abs(tg.ty - cur.ty) < 0.4;
  applyTransform();
  if (now - lastScene > 60) { lastScene = now; maybeRefresh(); }  // 限频重建，腾出帧预算给 transform
  if (done) { t.transform = { ...tg }; t.target = null; applyTransform(); maybeRefresh(); rafId = null; }
  else rafId = requestAnimationFrame(tick);
}
function startLoop() { if (!rafId) { lastTick = 0; rafId = requestAnimationFrame(tick); } }
function zoomBy(cx, cy, factor) {
  const t = activeTab(); if (!t || !t.transform) return;
  const base = t.target || t.transform;
  const ns = clamp(base.scale * factor, Math.min(0.05, computeFit(t._layout).scale), 4);
  const wx = (cx - base.tx) / base.scale, wy = (cy - base.ty) / base.scale;
  t.target = { scale: ns, tx: cx - wx * ns, ty: cy - wy * ns };
  startLoop();
}
function animateFit() { const t = activeTab(); if (!t || !t._layout) return; t.target = computeFit(t._layout); startLoop(); }
function flyTo(n) {
  const t = activeTab(); if (!t || !t.transform || !n) return;
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  const base = t.target || t.transform;
  const ts = clamp(Math.max(base.scale, 1), 0.05, 1.8);
  const cx = n._tx != null ? n._tx : n._cx, cy = n._ty != null ? n._ty : n._cy;  // 用目标坐标，避免动画中途定位偏
  t.target = { scale: ts, tx: vw / 2 - cx * ts, ty: vh / 2 - cy * ts };
  if (!t._rendered.includes(n)) renderScene(worldRect(t.target));
  startLoop();
}
function focusSearchMatch(t, n) {
  if (!t || !n) return;
  t.searchFocus = n;
  flyTo(n);
  applyHighlight(t);
}

/* 滚轮缩放（平滑） */
viewport.addEventListener('wheel', e => {
  if (!e.deltaY || nodeGesture) return;
  e.preventDefault();
  hideTooltip();
  const r = viewport.getBoundingClientRect();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1;
  const delta = clamp(e.deltaY * unit, -160, 160);
  zoomBy(e.clientX - r.left, e.clientY - r.top, Math.exp(-delta * (e.ctrlKey ? 0.008 : 0.0018)));
}, { passive: false });

/* 平移 */
let panning = false, panStart = null, panFrame = null;
viewport.addEventListener('mousedown', (e) => {
  closeCtxMenu();
  if (e.button !== 0 || e.target.closest('button,.zoom-ctl,.canvas-help')) return; const t = activeTab(); if (!t || !t.transform) return;
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; } t.target = null;
  panning = true; viewport.classList.add('panning');
  panStart = { x: e.clientX, y: e.clientY, tx: t.transform.tx, ty: t.transform.ty }; hideTooltip();
});
window.addEventListener('mousemove', (e) => {
  if (!panning) return; const t = activeTab(); if (!t) return;
  const dx = e.clientX - panStart.x, dy = e.clientY - panStart.y;
  t.transform.tx = panStart.tx + dx; t.transform.ty = panStart.ty + dy;
  if (!panFrame) panFrame = requestAnimationFrame(() => {
    panFrame = null;
    applyTransform();
    maybeRefresh();
  });
});
function finishPan() {
  if (!panning) return;
  panning = false; viewport.classList.remove('panning'); maybeRefresh();
}
window.addEventListener('mouseup', finishPan);
window.addEventListener('blur', finishPan);

/* ===== 导出 ===== */
async function doExport(fmt) {
  const t = activeTab();
  const formats = { txt: 'Text', md: 'Markdown', html: 'HTML', json: 'JSON', copy: 'Text' };
  if (!t?.root || !Object.hasOwn(formats, fmt)) return;
  const root = t.root, lang = currentLang;
  const suffix = fmt === 'txt' || fmt === 'html' ? tr('treeSuffix') : '';
  const show = (key, values) => { if (activeTab() === t) statText.textContent = tr(key, values); };
  try {
    const content = await formatTree(root, fmt);
    if (fmt === 'copy') { await window.api.copy(content); show('copiedTree'); return; }
    const res = await window.api.save({ content, defaultName: (root.name || 'folder') + suffix + '.' + fmt,
      filters: [{ name: formats[fmt], extensions: [fmt] }], lang });
    if (res.error) show('transferFailed', { reason: res.error });
    else if (!res.canceled) show('exported', { path: res.path });
  } catch (err) { show('transferFailed', { reason: err.message }); }
}

/* ===== 主题 ===== */
function applyTheme(theme) { document.body.classList.toggle('light', theme === 'light'); $('btnTheme').dataset.icon = theme === 'light' ? 'moon-stars' : 'sun'; try { localStorage.setItem('ft-theme', theme); } catch (_) {} }

/* ===== 自定义布局下拉 ===== */
const layoutCurrent = $('layoutCurrent');
const layoutMenu = $('layoutMenu');
const layoutPicker = $('layoutPicker');
const layoutIco = layoutCurrent.querySelector('.layout-ico');
const layoutText = layoutCurrent.querySelector('.layout-text');
const layoutOptions = [...layoutMenu.querySelectorAll('.layout-option')];
const layoutMeta = {
  h: { ico: 'diagram-3', key: 'layoutH' },
  v: { ico: 'diagram-3', key: 'layoutV' },
  radial: { ico: 'bullseye', key: 'layoutRadial' },
};
function syncLayoutPicker(value) {
  const meta = layoutMeta[value] || layoutMeta.h;
  layoutIco.dataset.icon = meta.ico;
  layoutCurrent.dataset.value = value;
  layoutText.textContent = tr(meta.key);
  layoutOptions.forEach((it) => {
    const active = it.dataset.value === value;
    it.classList.toggle('active', active);
    it.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}
function closeLayoutMenu() { layoutMenu.hidden = true; layoutPicker.classList.remove('open'); layoutCurrent.setAttribute('aria-expanded', 'false'); }
function openLayoutMenu() { layoutMenu.hidden = false; layoutPicker.classList.add('open'); layoutCurrent.setAttribute('aria-expanded', 'true'); layoutMenu.querySelector('.active')?.focus({ preventScroll: true }); }
function setHelp(open) {
  $('helpPanel').hidden = !open;
  $('helpButton').setAttribute('aria-expanded', String(open));
}
function setLayoutValue(value) {
  if (!layoutMeta[value]) return;
  layoutSel.value = value; syncLayoutPicker(value); closeLayoutMenu();
  const t = activeTab();
  if (t && t.layout !== value) { t.layout = value; render({ fit: true, relayout: true, animate: true }); }
}

/* ===== 事件 ===== */
$('btnOpen').addEventListener('click', openFolderDialog);
$('btnOpenBig').addEventListener('click', openFolderDialog);
$('locationButton').addEventListener('click', async () => {
  const t = activeTab(); if (!t?.path) return;
  await window.api.copy(t.path);
  if (activeTab() === t) statText.textContent = tr('pathCopied');
});
$('helpButton').addEventListener('click', () => setHelp($('helpPanel').hidden));
document.addEventListener('pointerdown', e => { if (!$('helpPanel').hidden && !e.target.closest('.canvas-help')) setHelp(false); });
if (window.api.platform === 'darwin') document.querySelectorAll('[data-shortcut]').forEach(el => { el.textContent = '⌘ ' + el.dataset.shortcut; });
$('btnExpand').addEventListener('click', () => { const t = activeTab(); if (t && t.root) { setAllOpen(t.root, true); render({ relayout: true, animate: true }); } });
$('btnCollapse').addEventListener('click', () => { const t = activeTab(); if (t && t.root) { setAllOpen(t.root, false); t.root._open = true; render({ relayout: true, animate: true }); } });
$('btnFit').addEventListener('click', animateFit);
layoutCurrent.addEventListener('click', (e) => { e.stopPropagation(); autoMenu.hidden = limitMenu.hidden = exportMenu.hidden = true; if (layoutMenu.hidden) openLayoutMenu(); else closeLayoutMenu(); });
layoutMenu.addEventListener('click', (e) => { const it = e.target.closest('.layout-option'); if (it) setLayoutValue(it.dataset.value); });
layoutCurrent.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); layoutCurrent.click(); }
});
layoutMenu.addEventListener('keydown', e => {
  const i = layoutOptions.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLayoutMenu(); layoutCurrent.focus(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && i >= 0) {
    e.preventDefault(); setLayoutValue(layoutOptions[i].dataset.value); layoutCurrent.focus(); return;
  }
  const next = { ArrowDown: (i + 1) % 3, ArrowUp: (i + 2) % 3, Home: 0, End: 2 }[e.key];
  if (next !== undefined) { e.preventDefault(); layoutOptions[next].focus(); }
});
layoutPicker.addEventListener('focusout', e => { if (!layoutPicker.contains(e.relatedTarget)) closeLayoutMenu(); });
// 刷新：左键立即刷新，右键自动刷新菜单
let autoRefreshMs = 0, autoRefreshTimer = null;
const autoMenu = $('autoMenu');
function setAutoRefresh(ms) {
  autoRefreshMs = ms;
  if (autoRefreshTimer) { clearInterval(autoRefreshTimer); autoRefreshTimer = null; }
  if (ms > 0) autoRefreshTimer = setInterval(() => { const t = activeTab(); if (t && t.path && t.root) refreshActive(); }, ms);
  try { localStorage.setItem('ft-auto', String(ms)); } catch (_) {}
  $('btnRefresh').classList.toggle('toggled', ms > 0);
  autoMenu.querySelectorAll('.auto-item').forEach((it) => it.classList.toggle('active', Number(it.dataset.ms) === ms));
}
$('btnRefresh').addEventListener('click', (e) => { e.stopPropagation(); refreshActive(); });
$('btnRefresh').addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); exportMenu.hidden = true; limitMenu.hidden = true; closeLayoutMenu(); autoMenu.hidden = !autoMenu.hidden; });
autoMenu.addEventListener('click', (e) => { const it = e.target.closest('.auto-item'); if (it) { setAutoRefresh(Number(it.dataset.ms)); autoMenu.hidden = true; } });
(function initAuto() { let ms = 0; try { ms = Number(localStorage.getItem('ft-auto')) || 0; } catch (_) {} setAutoRefresh(ms); })();
(function initScanLimit() { let raw = DEFAULT_SCAN_LIMIT; try { raw = localStorage.getItem('ft-scan-limit') || DEFAULT_SCAN_LIMIT; } catch (_) {} setScanLimit(normalizeScanLimit(raw) || DEFAULT_SCAN_LIMIT, false, false); })();
$('zoomReset').addEventListener('click', animateFit);
$('zoomIn').addEventListener('click', () => zoomBy(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.25));
$('zoomOut').addEventListener('click', () => zoomBy(viewport.clientWidth / 2, viewport.clientHeight / 2, 1 / 1.25));
layoutSel.addEventListener('change', () => setLayoutValue(layoutSel.value));
$('btnHidden').addEventListener('click', () => { showHidden = !showHidden; $('btnHidden').classList.toggle('toggled', showHidden); $('btnHidden').dataset.icon = showHidden ? 'eye' : 'eye-slash'; $('btnHidden').setAttribute('aria-pressed', String(showHidden)); statText.textContent = tr(showHidden ? 'hiddenOn' : 'hiddenOff'); const t = activeTab(); if (t && t.path) loadTab(t); });
$('btnTheme').addEventListener('click', () => applyTheme(document.body.classList.contains('light') ? 'dark' : 'light'));
$('btnLang').addEventListener('click', () => setLang(currentLang === 'en' ? 'zh' : 'en'));

// 窗口控制
$('winMin').addEventListener('click', () => window.api.win.minimize());
$('winMax').addEventListener('click', () => window.api.win.maxtoggle());
$('winClose').addEventListener('click', () => window.api.win.close());

const exportMenu = $('exportMenu');
const limitMenu = $('limitMenu');
$('btnExport').addEventListener('click', (e) => { e.stopPropagation(); autoMenu.hidden = true; limitMenu.hidden = true; closeLayoutMenu(); exportMenu.hidden = !exportMenu.hidden; });
exportMenu.addEventListener('click', (e) => { const it = e.target.closest('.menu-item'); if (it) { doExport(it.dataset.fmt); exportMenu.hidden = true; } });
$('btnLimit').addEventListener('click', (e) => { e.stopPropagation(); exportMenu.hidden = true; autoMenu.hidden = true; closeLayoutMenu(); limitMenu.hidden = !limitMenu.hidden; });
function applyCustomScanLimit() {
  const input = $('limitInput');
  const next = normalizeScanLimit(input ? input.value : '');
  if (!next) { window.alert(tr('invalidLimit')); if (input) input.focus(); return; }
  if (next > HIGH_SCAN_LIMIT && !confirmHighScanLimit(next)) { if (input) input.focus(); return; }
  setScanLimit(next);
  $('limitCustom').hidden = true;
  limitMenu.hidden = true;
}
limitMenu.addEventListener('click', (e) => {
  const customBox = e.target.closest('#limitCustom');
  if (customBox) { e.stopPropagation(); return; }
  const it = e.target.closest('.limit-item'); if (!it) return;
  e.stopPropagation();
  if (it.dataset.limit === 'custom') {
    const box = $('limitCustom'), input = $('limitInput');
    box.hidden = !box.hidden;
    if (!box.hidden && input) { input.value = String(scanLimit); setTimeout(() => { input.focus(); input.select(); }, 0); }
    return;
  }
  const next = normalizeScanLimit(it.dataset.limit);
  if (!next) { window.alert(tr('invalidLimit')); limitMenu.hidden = true; return; }
  if (next > HIGH_SCAN_LIMIT && !confirmHighScanLimit(next)) { limitMenu.hidden = true; return; }
  setScanLimit(next);
  $('limitCustom').hidden = true;
  limitMenu.hidden = true;
});
$('limitApply').addEventListener('click', (e) => { e.stopPropagation(); applyCustomScanLimit(); });
$('limitInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyCustomScanLimit(); } });
document.addEventListener('click', () => { exportMenu.hidden = true; autoMenu.hidden = true; limitMenu.hidden = true; $('limitCustom').hidden = true; closeLayoutMenu(); closeCtxMenu(); });
viewport.addEventListener('wheel', closeCtxMenu, { passive: true });

// 范围搜索标签 ×：取消范围 → 恢复全文搜索（保留高亮锁定）
$('scopeX').addEventListener('click', (e) => { e.stopPropagation(); const t = activeTab(); if (t) { t.searchScope = null; updateScopeChip(t); if (t.search) render(); } });

let searchTimer = null;
function applyQuery(t, direction = 1, next = false) {
  clearTimeout(searchTimer);
  searchTimer = null;
  if (!t?.root || t !== activeTab()) return;
  if (t.searchState?.term !== t.search || t.searchState?.scope !== (t.searchScope || t.root)) render();
  if (!t.search || !t._matches.length) return;
  const count = t._matches.length;
  if (t._matchIdx < 0) t._matchIdx = direction < 0 ? count - 1 : 0;
  else if (next) t._matchIdx = (t._matchIdx + direction + count) % count;
  focusSearchMatch(t, t._matches[t._matchIdx]);
  syncMatchCount(t);
}
function queueSearch(e) {
  if (e.isComposing) return;
  const t = activeTab();
  if (!t?.root) return;
  t.query = searchInput.value;
  t.search = t.query.trim().toLowerCase();
  $('searchClear').hidden = !t.query;
  t._matchIdx = -1;
  t.searchFocus = null;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => applyQuery(t), 100);
}
searchInput.addEventListener('input', queueSearch);
searchInput.addEventListener('compositionend', queueSearch);
$('searchClear').addEventListener('click', () => {
  clearTimeout(searchTimer);
  searchInput.value = ''; $('searchClear').hidden = true; searchInput.focus();
  const t = activeTab();
  if (t) { t.query = t.search = ''; t.searchFocus = null; render(); }
});
searchInput.addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter') { e.preventDefault(); applyQuery(activeTab(), e.shiftKey ? -1 : 1, true); }
  else if (e.key === 'Escape') searchInput.blur();
});

document.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'o') { e.preventDefault(); openFolderDialog(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 't') { e.preventDefault(); newBlankTab(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'f') { e.preventDefault(); searchInput.focus(); searchInput.select(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'w') { e.preventDefault(); if (activeId) closeTab(activeId); }
  if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key === 'r')) { e.preventDefault(); refreshActive(); }
  if (e.key === 'Escape') {
    if (!$('helpPanel').hidden) { setHelp(false); $('helpButton').focus(); return; }
    clearTimeout(searchTimer);
    hideTooltip();
    if (pendingMove && !operation) clearMove();
    exportMenu.hidden = autoMenu.hidden = limitMenu.hidden = true;
    closeCtxMenu(); closeLayoutMenu();
    const t = activeTab(); if (!t) return;
    const had = (t.locks && t.locks.size) || t.searchScope || t.search || t.searchFocus;
    searchInput.value = ''; $('searchClear').hidden = true; t.query = t.search = ''; t.searchFocus = null;   // ESC 同时清除搜索
    if (t.locks) t.locks.clear(); t.searchScope = null; updateScopeChip(t);
    if (had) render();
  }
});

/* 拖放 —— 空白标签则填入，否则新开标签 */
let dragDepth = 0;
function hasDroppedFiles(e) { return e.dataTransfer?.types.includes('Files'); }
window.addEventListener('dragenter', (e) => { if (!hasDroppedFiles(e)) return; e.preventDefault(); dragDepth++; dropOverlay.hidden = false; });
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('dragleave', (e) => { if (!dragDepth) return; e.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; dropOverlay.hidden = true; } });
window.addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0; dropOverlay.hidden = true;
  const files = e.dataTransfer.files; if (!files || !files.length) return;
  for (const f of files) { let p = null; try { p = window.api.pathForFile(f); } catch (_) {} if (!p && f.path) p = f.path; if (p) loadIntoTarget(p); }
});

let resizeFrame = null, lastWidth = viewport.clientWidth, lastHeight = viewport.clientHeight;
window.addEventListener('resize', () => {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = null;
    const w = viewport.clientWidth, h = viewport.clientHeight, t = activeTab();
    if (t?._layout && t.transform) {
      const old = computeFit(t._layout, lastWidth, lastHeight), view = t.target || t.transform;
      const fitted = Math.abs(view.scale - old.scale) < .002 && Math.abs(view.tx - old.tx) < 2 && Math.abs(view.ty - old.ty) < 2;
      if (fitted) { t.transform = computeFit(t._layout, w, h); t.target = null; }
      else {
        const dx = (w - lastWidth) / 2, dy = (h - lastHeight) / 2;
        t.transform.tx += dx; t.transform.ty += dy;
        if (t.target) { t.target.tx += dx; t.target.ty += dy; }
      }
      renderScene();
    }
    lastWidth = w; lastHeight = h;
    positionTooltip();
  });
});

(function init() { let theme = 'light', lang = 'en'; try { theme = localStorage.getItem('ft-theme') || 'light'; lang = localStorage.getItem('ft-lang') || 'en'; } catch (_) {} applyTheme(theme); setLang(lang, false); })();
