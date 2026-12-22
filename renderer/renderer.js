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
    undo: 'Undo', redo: 'Redo', clearLocks: 'Clear path locks', moveCard: 'Move card', resizeCard: 'Resize card',
    undoing: 'Undoing {action} · {name}', redoing: 'Redoing {action} · {name}', undone: 'Undone · {action} · {name}', redone: 'Redone · {action} · {name}',
    historyChanged: 'The item or its contents changed. No files were touched.', historyGone: 'This action is no longer in your history.',
    viewHistoryMissing: 'This item is gone. Its view change was skipped.',
    historyMissing: 'The item or its original folder is unavailable. Check the Recycle Bin or Trash.',
    historyFailed: 'Could not complete this action. Check the folder and try again.',
    historyRefresh: 'The file operation succeeded. The view was refreshed.', historyUnavailable: 'Operation complete. Automatic reversal is unavailable.',
    manualTrash: 'Restore this item directly from your system Trash or Recycle Bin.',
    systemTitle: 'System', launchAtLogin: 'Launch at login', loginHint: 'Open FolderTree automatically when you sign in.',
    hardwareAcceleration: 'Hardware acceleration', gpuHint: 'Use the GPU when available. Changes apply on restart.', restartNeeded: 'Restart FolderTree to apply this change.',
    loginUnavailable: 'Startup controls are unavailable on this system.', desktopError: 'Could not update your system preferences. Please try again.',
    reduceMotion: 'Reduce motion', motionHint: 'Limit movement when deleting, moving and zooming.',
    hoverPreview: 'Hover previews', hoverHint: 'Preview files after 1.2 seconds.', fileDisplay: 'Browsing',
    scanStopped: 'Scan limit reached', scanExplanation: 'This folder contains more than {limit} files and subfolders.',
    scanAdvice: 'Raise the limit to scan this folder again.', scanMax: 'Choose a smaller subfolder to stay within the maximum of {max} items.',
    adjustLimit: 'Adjust scan limit', pickSmaller: 'Choose another folder', applyAndRetry: 'Apply and rescan',
    scanCurrent: 'Current limit · {limit} items per folder tree', scanRetry: 'This scan exceeded {limit} items. Apply a higher limit to retry.',
    scanIncrease: 'This folder needs at least {limit} items. Raise the limit or choose a smaller folder.', memoryWarning: 'A higher limit may increase memory usage and scan time.',
    closeTabAction: 'Close tab', settings: 'Settings', general: 'General', appearance: 'Appearance', daylight: 'Light', night: 'Dark', automatic: 'Auto',
    themeHint: 'Auto switches to light at 07:00 and dark at 19:00, local time.',
    language: 'Language', filesSettings: 'Files and scanning', showHidden: 'Show hidden files', limitHint: 'Default 500,000. You can set a limit from 1 to 1,000,000 items.',
    editKeys: 'Edit shortcuts', resetKeys: 'Restore defaults', alternateRefresh: 'Refresh (alternate)', switchLayout: 'Layout menu',
    previousMatch: 'Previous search result', notBound: 'Unassigned', pressKey: 'Press keys…',
    shortcutHint: 'Select an action and press a key combination.',
    listenHint: 'Esc cancels. Backspace removes the shortcut.',
    invalidKey: 'Use a modifier with a key, or a function key. Avoid system and editing shortcuts.',
    conflictKey: '{key} is assigned to “{name}”. Choose another shortcut.',
    savedKeys: 'Shortcut saved', resetKeysDone: 'Default shortcuts restored',
    helpTitle: 'Shortcuts', searchAction: 'Search this tab', nextMatch: 'Next search result', cancelAction: 'Clear selection', pointerHelp: 'Scroll to zoom. Drag the canvas to pan. Drag the right edge of a card to resize it.', pathCopied: 'Folder path copied',
    renameItem: 'Rename', confirmRename: 'Save name', cancelRename: 'Cancel', renamed: 'Renamed to “{name}”',
    nameCopied: 'Name copied', fullPathCopied: 'Path copied', copyFailed: 'Could not copy to the clipboard',
    moveCancelled: 'Move cancelled', copyingTree: 'Copying text tree…', exporting: 'Exporting “{name}”…',
    exportFailed: 'Export failed · {reason}', exportCancelled: 'Export cancelled',
    invalidName: 'Choose a valid file or folder name.', longName: 'The name is too long.', renameFailed: 'Could not rename this item.',
    copyItem: 'Copy', trashItem: 'Delete', trashHint: 'Move to Trash', trashing: 'Moving “{name}” to Trash…', trashed: 'Moved “{name}” to Trash', trashUnavailable: 'The system Trash is unavailable', moveItem: 'Move', moveHere: 'Move here', cancelMove: 'Cancel move', pickTarget: 'Right-click a destination folder to move “{name}”', copying: 'Copying “{name}”…', moving: 'Moving “{name}”…', copied: 'Copy created · “{name}”', moved: 'Moved to {path}', retained: 'Copied only, original retained · {path}', transferFailed: 'Operation failed · {reason}', exists: 'The destination already contains that name', invalidTarget: 'Choose a different folder outside this item', missing: 'The file or folder is no longer available', denied: 'Permission denied', busy: 'Another transfer is in progress', fullDisk: 'Insufficient disk space',
    previewLoading: 'Loading preview…', previewError: 'Preview unavailable. Open the original for details.', previewLarge: 'Preview limit · {size} MB', previewEmpty: 'No previewable content', clipped: 'Showing an excerpt', pageOf: 'Page {page} of {total}', prevPage: 'Previous page', nextPage: 'Next page', sheetLabel: 'Worksheet', openOriginal: 'Open original',
    playLogo: 'Play FolderTree animation', appTitle: 'FolderTree Viewer', cancelScopeSearch: 'Cancel scoped search', searchCurrentTab: 'Search current tab…', clearSearch: 'Clear search',
    openFolder: 'Open Folder', openFolderTitle: 'Open folder in a new tab', expandAll: 'Expand all', collapseAll: 'Collapse all', fitWindow: 'Fit to window', fitHint: 'Scale and center the entire tree.',
    refreshTitle: 'Refresh now', refreshHint: 'Right-click to set the refresh interval.', autoRefreshTitle: 'Auto-refresh (current folder only)', off: 'Off', every10s: 'Every 10 seconds', every1m: 'Every 1 minute', every5m: 'Every 5 minutes', every10m: 'Every 10 minutes', every30m: 'Every 30 minutes',
    layoutShape: 'Layout shape', layoutH: 'Horizontal', layoutV: 'Vertical', layoutRadial: 'Radial', layoutHDesc: 'Expands left to right, ideal for wide screens', layoutVDesc: 'Grows upward from the root folder', layoutRadialDesc: 'Spreads outward from the center for big-picture views',
    export: 'Export', exportTxt: 'Export as text tree (.txt)', exportMd: 'Export as Markdown (.md)', exportHtml: 'Export as webpage (.html)', exportJson: 'Export as JSON (.json)', copyTextTree: 'Copy text tree to clipboard',
    toggleTheme: 'Toggle light/dark theme', minimize: 'Minimize', maximize: 'Maximize', restoreWindow: 'Restore', close: 'Close',
    emptyTitle: 'Drag in or open a folder', emptySub: 'Generate a zoomable mind-map folder tree', emptyHint: 'You can also drag a folder here · one folder per tab', scanning: 'Scanning…', zoomOut: 'Zoom out', zoomIn: 'Zoom in', hintBar: 'Wheel to zoom · Drag to pan · Right-click menu (lock/copy path, etc.) · Double-click to expand/open · Drag the card edge to widen · Hover 1.2 seconds for a preview · Esc clears all locks', ready: 'Ready', dropOverlay: 'Release — open this folder in a new tab', hiddenOn: '✓ Hidden files shown', hiddenOff: '✓ Hidden files hidden',
    folder: 'Folder', file: 'File', typedFile: '{ext} file', newTab: 'New tab', closeTabTitle: 'Close', blankTabTitle: 'Blank tab', addTabTitle: 'New tab',
    refreshing: 'Refreshing…', refreshFailed: 'Refresh failed: {error}', refreshed: 'Refreshed', standardLayout: 'Position is already in the standard layout', resetPositionDone: 'Position reset',
    scanLimitTitle: 'Scan item limit', applyLimit: 'Apply', invalidLimit: 'Enter a whole number between 1 and 1,000,000.', scanLimitSet: '✓ Scan limit set to {limit} items',
    emptyCannotRead: 'Cannot read this folder ({error})', cannotRead: 'Cannot read: {error}', stats: '{dirs} folders · {files} files · {size} total · {nodes} items', matches: '{count} matches', noMatches: 'No matches', matchPos: '{index}/{total} matches',
    gripTitle: 'Drag to resize the card and show the full name', copyFullPath: 'Copy full path', copyName: 'Copy name', unlockPath: 'Unlock path', lockPath: 'Lock path and highlight', resetPosition: 'Reset position', searchUnderFolder: 'Search within this folder', openFolderSystem: 'Open folder', openSystem: 'Open file', showInFolder: 'Show in file manager', expandChildren: 'Expand all children', collapseChildren: 'Collapse all children',
    closeOtherTabs: 'Close other tabs', closeRightTabs: 'Close tabs to the right', newBlankTab: 'New blank tab', reload: 'Reload', copyFolderPath: 'Copy folder path', searchInScope: 'Search in “{name}”…',
    type: 'Type', contains: 'Contains', containsValue: '{dirs} folders / {files} files', totalSize: 'Total size', size: 'Size', modifiedAt: 'Modified',
    htmlItems: '{count} items', htmlTitleSuffix: 'Folder Tree', htmlMeta: '{dirs} folders · {files} files · {size} total · Generated at {date}', copiedTree: 'Text tree copied to clipboard', exported: 'Exported · {path}', treeSuffix: '_tree',
  },
  zh: {
    undo: '撤销', redo: '重做', clearLocks: '清除路径锁定', moveCard: '移动卡片', resizeCard: '调整宽度',
    undoing: '正在撤销{action} · {name}', redoing: '正在重做{action} · {name}', undone: '已撤销{action} · {name}', redone: '已重做{action} · {name}',
    historyChanged: '文件或目录已发生变化，已停止操作，保留现有内容。', historyGone: '此操作的历史记录已失效。',
    viewHistoryMissing: '项目已不存在，已跳过这一步视图调整。',
    historyMissing: '找不到对应项目或原目录，请检查文件位置和系统回收站。',
    historyFailed: '没有完成这次操作，请检查文件夹后重试。', historyRefresh: '文件操作已完成，已重新刷新视图。',
    historyUnavailable: '操作已完成，无法自动回退。', manualTrash: '此项目需从系统回收站手动还原。',
    systemTitle: '系统', launchAtLogin: '开机自启', loginHint: '登录系统后自动打开 FolderTree。',
    hardwareAcceleration: '硬件加速', gpuHint: '使用可用的图形处理器渲染，重启软件后生效。', restartNeeded: '已保存，重启 FolderTree 后生效。',
    loginUnavailable: '当前系统无法设置开机自启。', desktopError: '系统设置未能保存，请稍后重试。',
    reduceMotion: '减少动态效果', motionHint: '简化删除、移动、缩放等动画。',
    hoverPreview: '悬浮预览', hoverHint: '鼠标停留 1.2 秒后预览文件。', fileDisplay: '浏览',
    scanStopped: '已达到扫描上限', scanExplanation: '这个文件夹中的文件和子文件夹超过了 {limit} 项。',
    scanAdvice: '调高上限后会自动重新扫描，无需再次拖入。', scanMax: '已超过可设置的最高上限 {max} 项，请选择较小的子文件夹。',
    adjustLimit: '调整扫描上限', pickSmaller: '选择其他文件夹', applyAndRetry: '应用并重新扫描',
    scanCurrent: '每次扫描最多读取 {limit} 项，包括文件和子文件夹。', scanRetry: '本次扫描超过 {limit} 项。请调高上限，应用后将自动重试。',
    scanIncrease: '此文件夹至少有 {limit} 项，请调高上限或选择较小的文件夹。', memoryWarning: '提高上限可能增加内存占用和扫描时间。',
    closeTabAction: '关闭当前标签', settings: '设置', general: '常规', appearance: '外观', daylight: '白天', night: '夜间', automatic: '自动',
    themeHint: '自动模式按本机时间切换，07:00 进入白天，19:00 进入夜间。',
    language: '界面语言', filesSettings: '文件与扫描', showHidden: '显示隐藏文件', limitHint: '默认 500,000 项，可设置为 1 至 1,000,000 之间的整数。',
    editKeys: '自定义快捷键', resetKeys: '恢复默认', alternateRefresh: '刷新（备用）', switchLayout: '打开布局菜单',
    previousMatch: '上一个搜索结果', notBound: '未设置', pressKey: '请按下快捷键…',
    shortcutHint: '点击要修改的操作，再按下新的快捷键。', listenHint: '按 Esc 取消，按退格键清除当前快捷键。',
    invalidKey: '请使用组合键或功能键，避开系统和文本编辑快捷键。', conflictKey: '{key} 已用于「{name}」，请换一个组合。',
    savedKeys: '已保存快捷键', resetKeysDone: '已恢复默认快捷键',
    helpTitle: '快捷键', searchAction: '搜索当前标签', nextMatch: '下一个搜索结果', cancelAction: '清除选择', pointerHelp: '滚轮缩放，拖动画布平移。拖动卡片右边缘可调整宽度。', pathCopied: '已复制文件夹路径',
    renameItem: '重命名', confirmRename: '保存名称', cancelRename: '取消', renamed: '已重命名为「{name}」',
    nameCopied: '已复制名称', fullPathCopied: '已复制完整路径', copyFailed: '复制到剪贴板失败',
    moveCancelled: '已取消移动', copyingTree: '正在复制文本树…', exporting: '正在导出「{name}」…',
    exportFailed: '导出失败 · {reason}', exportCancelled: '已取消导出',
    invalidName: '请输入有效的文件或文件夹名称。', longName: '名称过长，请缩短后重试。', renameFailed: '重命名失败，请重试。',
    copyItem: '复制', trashItem: '删除', trashHint: '移到回收站', trashing: '正在将「{name}」移到回收站…', trashed: '删除完成 · 已将「{name}」移到回收站', trashUnavailable: '系统回收站不可用', moveItem: '移动', moveHere: '移动到这里', cancelMove: '取消移动', pickTarget: '请右键目标文件夹，选择「移动到这里」 · {name}', copying: '正在复制「{name}」…', moving: '正在移动「{name}」…', copied: '复制完成 · {name}', moved: '移动完成 · {path}', retained: '仅完成复制，原文件仍保留 · {path}', transferFailed: '操作失败 · {reason}', exists: '目标目录已有同名项目', invalidTarget: '请选择此项目以外的其他目录', missing: '文件或文件夹已不存在', denied: '没有操作权限', busy: '另一项传输正在进行', fullDisk: '磁盘空间不足',
    previewLoading: '正在加载预览…', previewError: '暂时无法预览，可打开原文件查看', previewLarge: '超过 {size} MB 预览上限', previewEmpty: '没有可预览的内容', clipped: '仅显示部分内容', pageOf: '第 {page} 页 / 共 {total} 页', prevPage: '上一页', nextPage: '下一页', sheetLabel: '工作表', openOriginal: '打开原文件',
    playLogo: '播放 FolderTree 动画', appTitle: '文件夹树查看器', cancelScopeSearch: '取消范围搜索', searchCurrentTab: '搜索当前标签…', clearSearch: '清除搜索',
    openFolder: '打开文件夹', openFolderTitle: '新标签打开文件夹', expandAll: '全部展开', collapseAll: '全部折叠', fitWindow: '适应窗口', fitHint: '缩放并居中显示整棵树',
    refreshTitle: '立即刷新', refreshHint: '右键设置自动刷新间隔', autoRefreshTitle: '自动刷新（仅当前文件夹）', off: '关闭', every10s: '每 10 秒', every1m: '每 1 分钟', every5m: '每 5 分钟', every10m: '每 10 分钟', every30m: '每 30 分钟',
    layoutShape: '布局形状', layoutH: '横向树', layoutV: '纵向树', layoutRadial: '放射图', layoutHDesc: '从左到右展开，适合宽屏浏览', layoutVDesc: '从根目录向上展开，枝叶逐层生长', layoutRadialDesc: '中心向外扩散，适合总览大目录',
    export: '导出', exportTxt: '导出为文本树 (.txt)', exportMd: '导出为 Markdown (.md)', exportHtml: '导出为网页 (.html)', exportJson: '导出为 JSON (.json)', copyTextTree: '复制文本树到剪贴板',
    toggleTheme: '切换 亮色/暗色', minimize: '最小化', maximize: '最大化', restoreWindow: '还原', close: '关闭',
    emptyTitle: '拖入或打开一个文件夹', emptySub: '生成可缩放的思维导图式目录', emptyHint: '也可以直接把文件夹拖到这里 · 每个文件夹一个标签页', scanning: '正在扫描…', zoomOut: '缩小', zoomIn: '放大', hintBar: '滚轮缩放 · 拖拽平移 · 右键菜单(锁定/复制路径等) · 双击展开/打开 · 拖卡片右侧加宽 · 悬停 1.2 秒看预览 · Esc 清除全部锁定', ready: '就绪', dropOverlay: '松开 — 新标签打开此文件夹', hiddenOn: '✓ 已显示隐藏文件', hiddenOff: '✓ 已隐藏隐藏文件',
    folder: '文件夹', file: '文件', typedFile: '{ext} 文件', newTab: '新标签', closeTabTitle: '关闭', blankTabTitle: '空白标签', addTabTitle: '新建标签页',
    refreshing: '正在刷新…', refreshFailed: '刷新失败：{error}', refreshed: '已刷新', standardLayout: '位置已是标准布局', resetPositionDone: '已重置位置',
    scanLimitTitle: '扫描数量上限', applyLimit: '应用', invalidLimit: '请输入 1 到 1,000,000 之间的整数。', scanLimitSet: '✓ 扫描上限已设为 {limit} 项',
    emptyCannotRead: '无法读取此文件夹（{error}）', cannotRead: '无法读取：{error}', stats: '{dirs} 个文件夹 · {files} 个文件 · 共 {size} · {nodes} 项', matches: '{count} 个匹配', noMatches: '无匹配', matchPos: '{index}/{total} 个匹配',
    gripTitle: '拖动调整卡片宽度以显示完整名称', copyFullPath: '复制完整路径', copyName: '复制名称', unlockPath: '解锁路径', lockPath: '锁定路径并高亮', resetPosition: '重置位置', searchUnderFolder: '在此文件夹下搜索', openFolderSystem: '打开该文件夹', openSystem: '打开该文件', showInFolder: '在文件管理器中显示', expandChildren: '展开全部子级', collapseChildren: '折叠全部子级',
    closeOtherTabs: '关闭其他标签', closeRightTabs: '关闭右侧标签', newBlankTab: '新建空白标签', reload: '重新加载', copyFolderPath: '复制文件夹路径', searchInScope: '在「{name}」下搜索…',
    type: '类型', contains: '包含', containsValue: '{dirs} 文件夹 / {files} 文件', totalSize: '总大小', size: '大小', modifiedAt: '修改于',
    htmlItems: '{count} 项', htmlTitleSuffix: '目录树', htmlMeta: '{dirs} 个文件夹 · {files} 个文件 · 共 {size} · 生成于 {date}', copiedTree: '已复制文本树到剪贴板', exported: '导出成功 · {path}', treeSuffix: '_树',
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
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    ControlHints.set(el, tr(el.dataset.i18nTitle), el.dataset.hintInfo ? tr(el.dataset.hintInfo) : '');
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = tr(el.dataset.i18nPlaceholder); });
  document.title = tr('appTitle') + ' · ' + $('appVersion').textContent;
  Preferences.translate();
}
function setLang(lang, save = true) {
  hideTooltip();
  currentLang = lang === 'zh' ? 'zh' : 'en';
  if (save) { try { localStorage.setItem('ft-lang', currentLang); } catch (_) {} }
  applyStaticI18n();
  if (typeof syncLayoutPicker === 'function') syncLayoutPicker(layoutSel.value);
  if (typeof updateScopeChip === 'function') updateScopeChip(activeTab());
  if (typeof renderTabs === 'function') renderTabs();
  if (typeof render === 'function') render();
  Notices.translate();
}

/* ===== 布局常量 ===== */
const HGAPX = 66, VGAP = 48;        // 卡片间隙（列间/同排间）与行高
const VLEVEL = 100;                 // 纵向树层高
const RING = 128, MIN_ARC = 116;    // 放射：更紧凑（总览靠圆点LOD呈密集圆盘，放大看卡片）
const CARD_DEFAULT = 200;           // 卡片默认固定宽度（未手动拉宽时）
const NODE_H = 34, PAD = 60;
const LOD_CAP = 1000;               // 总览优先显示焦点、搜索匹配和目录
const DOT_SCALE = 0.5;              // 低于此缩放级别 → 卡片转为圆点（避免文字重叠）
const VIEW_MARGIN = 320;            // 预渲染余量(屏幕px)：视口在此范围内移动不重建 DOM
const DEFAULT_SCAN_LIMIT = 500000;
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
const windowsPaths = window.api.platform === 'win32';
function basename(p) { const parts = windowsPaths ? p.split(/[\\/]/) : p.split('/'); return parts.filter(Boolean).pop() || p; }
function pathKey(p) { return windowsPaths ? p.replace(/\\/g, '/').toLowerCase() : p; }
function insidePath(root, item) {
  const base = pathKey(root), name = pathKey(item);
  return name === base || name.startsWith(base.endsWith('/') ? base : base + '/');
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtInt(n) { return Number(n || 0).toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US'); }
function normalizeScanLimit(value) {
  const n = Number(String(value).replace(/,/g, '').trim());
  if (!Number.isInteger(n) || n < 1 || n > MAX_SCAN_LIMIT) return null;
  return n;
}
function setScanLimit(value, save = true) {
  const next = normalizeScanLimit(value);
  if (!next) { window.alert(tr('invalidLimit')); return false; }
  scanLimit = next;
  if (save) { try { localStorage.setItem('ft-scan-limit', String(scanLimit)); } catch (_) {} }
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
const ICON_FILES = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'json', 'xml', 'yml', 'yaml', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'flac', 'm4a', 'zip', 'rar', '7z', 'gz', 'tar', 'js', 'ts', 'py', 'html', 'css', 'java', 'go', 'rs', 'sh', 'exe', 'dmg', 'iso', 'db', 'sql']);
function fileIconKey(n) { return n.ext === 'markdown' ? 'md' : n.ext; }
function iconHtml(n, open) {
  if (n.isDir) return `<span class="gicon folder-glyph" data-icon="${open ? 'folder2-open' : 'folder2'}" aria-hidden="true"></span>`;
  const k = fileIconKey(n);
  return ICON_FILES.has(k) ? `<img class="gicon" src="icons/${k}.png" draggable="false" alt="">` : `<span class="gicon">${iconFor(n, open)}</span>`;
}
function iconFor(n, open) {
  if (n.isDir) return open ? ICONS.dirOpen : ICONS.dir;
  const key = fileIconKey(n);
  return ICON_FILES.has(key) && Object.hasOwn(ICONS, key) ? ICONS[key] : '📄';
}
function typeLabel(n) { return n.isDir ? tr('folder') : (n.ext ? tr('typedFile', { ext: n.ext.toUpperCase() }) : tr('file')); }

/* ===== 标签页 ===== */
function newTabObj(path) {
  return { id: ++tabSeq, history: { past: [], future: [] }, path: path || null, name: path ? basename(path) : tr('newTab'), root: null, stats: null, error: null, layout: layoutSel.value, transform: null, target: null, search: '', locks: new Set(), searchScope: null, searchFocus: null, _layout: null, _rendered: [], _matches: [], _matchIdx: -1 };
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

async function refreshActive(automatic = false) {
  const tab = activeTab();
  if (!tab?.path || tab.loading || panning || nodeGesture || operation || renameDialog.open) return;
  const ok = await loadTab(tab);
  if (!automatic && activeTab() === tab) {
    if (ok) Notices.action('refreshed');
    else if (tab.error && !tab.limitHit) Notices.action('refreshFailed', { error: tab.error }, 'error');
  }
  return ok;
}

// Rebuild paths once in the renderer. Each IPC round trip also lets the UI
// process input, animations and tab cancellation during very large scans.
async function readTreePages(root, cancelled) {
  const token = root?.pageToken;
  if (!token) return;
  delete root.pageToken;
  const directories = [root], separator = windowsPaths ? '\\' : '/';
  for (;;) {
    const stop = !!cancelled?.();
    const page = await window.api.scanPage(token, stop);
    if (stop) return;
    if (!page) throw new Error('EIO');
    for (const [index, entries] of JSON.parse(page.json)) {
      const parent = directories[index];
      const prefix = parent.path.endsWith(separator) ? parent.path : parent.path + separator;
      for (const entry of entries) {
        entry.path = prefix + entry.name;
        // Normalize during the 4K page turns so the first search won't lowercase a million names at once.
        entry._lowerName = entry.name.toLowerCase();
        if (entry.isDir) { entry.children = []; directories.push(entry); }
        parent.children.push(entry);
      }
    }
    if (page.done) return;
  }
}

async function transferItem(request) {
  const tabId = operation.tabId;
  const owner = tabs.find(t => t.id === tabId);
  const result = await window.api.transfer({ ...request, tabId });
  if (result.path && !['undo', 'redo'].includes(request.action)) {
    if (result.skippedHistory) {
      if (!result.sourceRetained) HistoryUI.leaveTree(request.sourceTabId, request.source);
    } else if (owner && tabs.includes(owner)) {
      HistoryUI.record(owner, result.history);
      if (request.action === 'trash' && !result.history) HistoryUI.leaveTree(owner.id, request.source);
      if (!result.history && !result.sourceRetained) Notices.action(request.action === 'trash' ? 'manualTrash' : 'historyUnavailable', {}, 'warning');
    }
  }
  try { await readTreePages(result.view?.entry); }
  catch { result.view = null; } // Already committed. Fall back to a fresh scan.
  return result;
}

async function loadTab(tab, reveal = null) {
  const serial = tab.scanSerial = (tab.scanSerial || 0) + 1;
  const options = { showHidden, maxNodes: scanLimit, tabId: tab.id };
  if (!reveal && !tab.pathChanges && tab.root?.path === tab.path) options.knownSignature = tab.signature;
  const initial = !tab.root, dirty = tab.dirty, retry = !!tab.limitHit;
  tab.loading = true;
  tab.dirty = false;
  if (activeTab() === tab) { renderTabs(); if (initial || retry) render(); else statText.textContent = tr('refreshing'); }
  let res;
  try {
    res = await window.api.scan(tab.path, options);
    if (initial && res.error === 'NOT_DIR' && res.parent && tab.scanSerial === serial && tabs.includes(tab)) {
      tab.path = res.parent;
      res = await window.api.scan(tab.path, options);
    }
    await readTreePages(res.root, () => tab.scanSerial !== serial || !tabs.includes(tab));
  } catch (err) { res = { error: err.message }; }
  if (serial !== tab.scanSerial || !tabs.includes(tab)) return false;
  // An in-flight request may finish after the user has changed the limit.
  if (options.maxNodes !== scanLimit && res.error === 'SCAN_LIMIT' && scanLimit > options.maxNodes) {
    return loadTab(tab, reveal);
  }
  if ((res.error === 'SCAN_LIMIT' || res.stats?.nodes > scanLimit) && scanLimit < options.maxNodes) {
    res = { error: 'SCAN_LIMIT', limit: scanLimit, minimum: res.minimum ?? res.stats.nodes };
  }
  if (activeTab() === tab && options.showHidden !== showHidden) return loadTab(tab, reveal);
  tab.loading = false;
  tab.limitHit = null;
  if (res.error) {
    if (dirty) forgetScannedTree(tab);
    if (res.error === 'SCAN_LIMIT') {
      tab.limitHit = { limit: res.limit, minimum: res.minimum, hidden: options.showHidden };
      tab.error = 'SCAN_LIMIT';
      if (activeTab() === tab) { hideTooltip(); closeCtxMenu(); closeLayoutMenu(); exportMenu.hidden = true; stopCamera(tab); }
    } else tab.error = res.error === 'ENOENT' ? tr('missing') : res.error;
    renderTabs();
    if (activeTab() === tab) {
      updateScopeChip(tab);
      render();
      if (!tab.limitHit) statText.textContent = tr('refreshFailed', { error: tab.error });
    }
    return false;
  }

  tab.stats = res.stats;
  tab.signature = res.signature;
  tab.hiddenSetting = options.showHidden;
  tab.error = null;
  if (res.unchanged) {
    renderTabs();
    if (activeTab() === tab) { if (retry) render(); else showStats(tab); }
    return true;
  }
  const updatedPath = path => {
    for (const [from, to] of tab.pathChanges || []) {
      if (path && insidePath(from, path)) path = to + path.slice(from.length);
    }
    return path;
  };
  // Keep the other visible branches in motion when a file operation changes their rows.
  let positions = null;
  if (operation && activeTab() === tab && !reducedMotion.matches && tab._layout?.nodes.length <= 4000) {
    positions = new Map();
    for (const n of tab._rendered) {
      if (operation.action === 'move' && insidePath(operation.source, n.path)) continue;
      positions.set(n.path, [n._cx, n._cy, n._w]);
    }
  }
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
  if (activeTab() === tab) { hideTooltip(); closeCtxMenu(); }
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
  restorePathLocks(tab);
  if (arrival) {
    for (let p = arrival._parent; p; p = p._parent) p._open = true;
    if (operation?.arrivalPath === arrival.path && operation.tabId === tab.id) operation.arrival = arrival;
  }
  renderTabs();
  if (activeTab() === tab) {
    updateScopeChip(tab);
    render({ relayout: true, positions });
    if (arrival?._parent) frameBranch(tab, arrival);
  }
  return true;
}

function setAllOpen(n, open) { if (!n.isDir) return; n._open = open; if (n.children) n.children.forEach((c) => setAllOpen(c, open)); }
function resetSubtreePosition(t, n) {
  if (!t || !t._layout) return;
  if (operation) return;
  const changes = [];
  (function walk(node) {
    if (node._dx || node._dy) {
      changes.push({ path: node.path, before: { _dx: node._dx || 0, _dy: node._dy || 0 }, after: { _dx: 0, _dy: 0 } });
      node._dx = node._dy = 0;
    }
    if (node.children) node.children.forEach(walk);
  })(n);
  if (!changes.length) { Notices.action('standardLayout', {}, 'info'); return; }
  HistoryUI.canvas(t, n, 'reset', changes);
  render({ relayout: true, animate: true });
  Notices.action('resetPositionDone');
}

let warmTab = null;
let tabAdd = null;

function renderTabs() {
  HistoryUI.sync();
  if (!tabAdd) {
    tabAdd = document.createElement('button');
    tabAdd.className = 'tab-add';
    tabAdd.dataset.icon = 'plus';
    tabAdd.addEventListener('click', newBlankTab);
    tabbar.append(tabAdd);
  }
  tabAdd.dataset.hintAction = 'newTab';
  ControlHints.set(tabAdd, tr('addTabTitle'));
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
    ControlHints.set(el, t.path ? t.name : tr('blankTabTitle'), t.path || '');
    el.children[0].dataset.icon = t.error ? 'exclamation-circle' : t.path ? 'folder2' : 'files';
    const title = t.path ? t.name : tr('newTab');
    if (el.children[1].textContent !== title) el.children[1].textContent = title;
    const close = el.children[2];
    close.dataset.hintAction = selected ? 'closeTab' : '';
    ControlHints.set(close, tr('closeTabTitle'));
  }
}

function stopLayoutTween(tab) {
  if (!tab?._lraf) return false;
  cancelAnimationFrame(tab._lraf);
  for (const n of tab._tweenNodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
  tab._lraf = tab._tweenNodes = null;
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
  tab.hoverNode = tab.paintedHover = null;
  tab.pathEdges = tab.subEdges = null;
  tab.hadHighlight = false;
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
  layoutFade?.cancel();
  if (renameDialog.open && !operation) closeRename();
  const prev = activeTab();
  Branch.stop();
  if (nodeGesture) nodeGesture.cancel();
  if (prev) {
    prev.searchWaiting = !!searchTimer;
    const ready = !stopLayoutTween(prev) && !!prev._baseEdge;
    prev.savedBounds = prev._layout?.bounds;
    prev.surface = { nodes: nodesLayer, edges: edgesSvg, lang: currentLang, ready };
    for (const el of [edgesSvg, nodesLayer]) { el.removeAttribute('id'); el.classList.add('parked'); el.setAttribute('aria-hidden', 'true'); }
    if (prev.hoverNode || prev.paintedHover) { prev.hoverNode = null; applyHighlight(prev); }
    if (warmTab && warmTab.id !== id && warmTab !== prev) {
      discardScene(warmTab);
      warmTab._layout = warmTab._prevNodes = null;
    }
    warmTab = prev;
    stopCamera(prev);
  }
  hideTooltip();
  closeCtxMenu(); closeLayoutMenu(); setHelp(false);
  exportMenu.hidden = true;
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
  // A blocked tab should not restart a large scan on every tab switch.
  const blocked = t?.limitHit;
  const needsScan = blocked ? scanLimit > blocked.limit || showHidden !== blocked.hidden : !t?.root || t.hiddenSetting !== showHidden;
  if (t?.path && !t.loading && (t.dirty || needsScan)) loadTab(t);
}
function removeTab(t) {
  HistoryUI.clearTab(t);
  if (t.path) window.api.releaseTab(t.id);
  if (nodeGesture?.tab === t) nodeGesture.cancel();
  if (pendingMove?.tabId === t.id && !operation) finishMove();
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
// 把单个被拖卡片解决到空隙（只移动它，其他不动）；写回 _dx/_dy 使其位置持久
function resolveDragged(n, nodes) {
  const near = nodes.filter((b) => b !== n && Math.abs(b._tx - n._tx) < 700 + (n._tw + b._tw) / 2 && Math.abs(b._ty - n._ty) < 400);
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
function relayoutTab(t, animate, positions) {
  if (nodeGesture?.tab === t) nodeGesture.cancel();
  if (t._lraf) cancelAnimationFrame(t._lraf);
  t._lraf = t._tweenNodes = null;
  const plan = TreeLayout.prepare(t.root, t.searchState?.open);
  const layout = t._layout = TreeLayout.project(plan, t.layout);
  const nodes = layout.nodes;
  if (layout.dense) {
    t._prevNodes = null;
    TreeLayout.resolve(layout, t.root);
    return;
  }
  for (const n of nodes) TreeLayout.sync(layout, n);
  if (positions?.size) {
    for (const n of nodes) [n._cx, n._cy, n._w] = positions.get(n.path) || [n._tx, n._ty, n._tw];
    startLayoutTween(t);
  } else if (animate && !reducedMotion.matches && t._prevNodes) {
    // A wide expansion can have thousands of children sharing the same origin.
    // Animate only arrivals that will still be visible in the buffered viewport.
    const rect = worldRect(t.transform);
    for (const n of nodes) {
      if (!t._prevNodes.has(n) || n._cx === undefined) {   // 新出现的节点从父节点当前位置冒出
        const visible = n._tx + n._tw / 2 >= rect.l && n._tx - n._tw / 2 <= rect.r &&
          n._ty + NODE_H / 2 >= rect.t && n._ty - NODE_H / 2 <= rect.b;
        n._cx = visible ? n._parent?._cx ?? n._tx : n._tx;
        n._cy = visible ? n._parent?._cy ?? n._ty : n._ty;
        n._w = n._tw;
      }
    }
    startLayoutTween(t);
  } else {
    for (const n of nodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
  }
  t._prevNodes = new Set(nodes);
}
// 布局补间：显示坐标 _cx/_cy/_w 平滑逼近目标；每帧只更新已有元素的位置(不重建 DOM) + 刷新连线
function startLayoutTween(t, moving = null) {
  const candidates = moving || t._layout.nodes;
  if (t._lraf) cancelAnimationFrame(t._lraf);
  t._lraf = t._tweenNodes = null;
  if (reducedMotion.matches || candidates.length > 4000) {
    for (const n of candidates) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; }
    render();
    return;
  }
  const layout = t._layout;
  const nodes = candidates.filter(n => n._cx !== n._tx || n._cy !== n._ty || n._w !== n._tw);
  if (!nodes.length) { refreshEdges(t); return; }
  t._tweenNodes = nodes;
  for (const n of nodes) { n._sx = n._cx; n._sy = n._cy; n._sw = n._w; }
  const movingNodes = new Set(nodes);
  const t0 = performance.now(), D = 300, ease = (x) => 1 - Math.pow(1 - x, 3);
  const step = (now) => {
    if (activeTab() !== t || t._layout !== layout) { t._lraf = t._tweenNodes = null; return; }
    const k = ease(clamp((now - t0) / D, 0, 1));
    for (const n of nodes) { n._cx = n._sx + (n._tx - n._sx) * k; n._cy = n._sy + (n._ty - n._sy) * k; n._w = n._sw + (n._tw - n._sw) * k; }
    for (const n of nodes) {
      if (!n._el) continue;
      positionCard(t, n, n._el);
      if (n._sw !== n._tw) n._el.style.width = n._w + 'px';
    }
    refreshEdges(t, true, movingNodes);
    if (k < 1) t._lraf = requestAnimationFrame(step);
    else { for (const n of nodes) { n._cx = n._tx; n._cy = n._ty; n._w = n._tw; } t._lraf = t._tweenNodes = null; renderScene(); }
  };
  t._lraf = requestAnimationFrame(step);
}

/* ===== 视口裁剪渲染 ===== */
function worldRect(tr, marginPx) {
  const vw = viewport.clientWidth, vh = viewport.clientHeight, s = tr.scale, m = (marginPx == null ? VIEW_MARGIN : marginPx) / s;
  return { l: (-tr.tx) / s - m, r: (vw - tr.tx) / s + m, t: (-tr.ty) / s - m, b: (vh - tr.ty) / s + m };
}
function refreshEdges(t, highlight = true, changed = null) {
  if (!t._baseEdge) return;
  const gesture = t.movingBranches;
  let fixed = '', moving = '';
  if (gesture) gesture.edges = [];
  for (const edge of t._visEdges) {
    if (!changed || changed.has(edge.p) || changed.has(edge.c)) {
      edge.state = branchState(edge.c);
      edge.d = Branch.edge(t, edge.p, edge.c, edge.state);
    }
    if (gesture && (edge.p === gesture.node || edge.c === gesture.node)) {
      gesture.edges.push(edge);
      moving += edge.d + ' ';
    } else fixed += edge.d + ' ';
  }
  t._baseEdge.setAttribute('d', fixed);
  if (gesture) gesture.path.setAttribute('d', moving);
  if (highlight && t.hadHighlight) drawHighlight(t);
}

// Split out only the incident branches during a drag or resize. Other edges
// retain their geometry, including the two ends of a pending move.
function startMovingBranches(t, n) {
  const path = document.createElementNS(SVGNS, 'path');
  path.setAttribute('class', 'edge');
  edgesSvg.insertBefore(path, t._highlight);
  t.movingBranches = { node: n, path, edges: [] };
  refreshEdges(t);
}
function moveBranches(t) {
  const gesture = t.movingBranches;
  let d = '';
  for (const edge of gesture.edges) {
    edge.d = edgePath(edge.p, edge.c, t);
    d += edge.d + ' ';
  }
  gesture.path.setAttribute('d', d);
  if (t.hadHighlight) drawHighlight(t);
}
function finishMovingBranches(t) {
  t.movingBranches?.path.remove();
  t.movingBranches = null;
  refreshEdges(t);
}
function branchState(n) {
  if (concealed(n)) return operation.action !== 'restore' && n.path === operation.source ? 'stump' : 'hidden';
  if ((pendingMove?.cut && n.path === pendingMove.source) || n.path === operation?.cutPath) return 'cut';
}
function edgePath(p, c, t) { return Branch.edge(t, p, c, branchState(c)); }
// Folders and files at the same depth share the same leaf tone.
function buildNodeEl(t, n, reuse, compact = t.builtScale < .15) {
  const el = reuse || document.createElement('div');
  el._revision = t.paintRevision;
  let cls = 'gnode ' + (n.isDir ? 'dir' : 'file');
  if (n.isDir && n._depth < 2) cls += n._depth === 0 ? ' root-node' : ' main-branch';
  if (n.error) cls += ' err';
  const opened = n._open || t.searchState?.open.has(n);
  if (n.isDir && n.children?.length && !opened) cls += ' collapsed';
  const searching = !!t.search;
  if (searching) cls += n._isMatch ? ' match' : ' dim';
  if (n._parent && n.path === markedSource()) cls += ' move-source';
  if (concealed(n)) cls += ' branch-hidden';
  el.className = cls;
  if (el._leafDepth !== n._depth) {
    el._leafDepth = n._depth;
    el.style.setProperty('--leaf-age', (100 * (1 - .74 ** Math.max(0, n._depth - 1))).toFixed(3) + '%');
    el.style.setProperty('--leaf-ink', n._depth <= 2 ? '#fffef8' : '#101c13');
  }
  positionCard(t, n, el);
  if (!reuse) bindNode(t, el, n);
  // In the distant overview the node is a solid dot. Defer its icons, badges
  // and resize handle until zoom makes them visible.
  if (compact && !el._markup) {
    el.ariaLabel = n.name;
    return el;
  }
  el.removeAttribute('aria-label');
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
  el.style.width = n._w + 'px';
  return el;
}
// 拖动右侧手柄 → 加宽卡片看全名，松手后重排把邻居挤开
let nodeGesture = null;
function trackNodeGesture(tab, move, finish) {
  nodeGesture?.cancel();
  stopCamera(tab);
  const layout = tab._layout, interrupted = tab._tweenNodes;
  if (interrupted) { cancelAnimationFrame(tab._lraf); tab._lraf = tab._tweenNodes = null; }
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
    finish(cancelled, interrupted);
    if (interrupted && activeTab() === tab && layout === tab._layout && !tab._lraf) startLayoutTween(tab, interrupted);
  };
  const up = event => { latest = event; end(false); };
  const cancel = () => end(true);
  nodeGesture = { tab, cancel };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', up);
  window.addEventListener('blur', cancel);
}

function bindResize(t, el, n) {
  const grip = el.querySelector('.grip'); if (!grip) return;
  grip.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || operation) return;
    e.stopPropagation(); e.preventDefault();
    const startX = e.clientX, startW = n._w, oldW = n._userW, scale = t.transform.scale;
    let moved = false;
    hideTooltip();
    const onMove = (ev) => {
      if (!moved && Math.abs(ev.clientX - startX) > 2) {
        moved = true; el.classList.add('resizing'); startMovingBranches(t, n);
      }
      if (!moved) return;
      const w = clamp(startW + (ev.clientX - startX) / scale, 64, 1400);
      n._userW = w; n._w = w; el.style.width = w + 'px'; moveBranches(t);
    };
    const onUp = cancelled => {
      el.classList.remove('resizing');
      if (!moved) return;
      if (cancelled) { n._userW = oldW; n._w = startW; el.style.width = startW + 'px'; }
      finishMovingBranches(t);
      if (!cancelled) {
        if (n._userW !== oldW) HistoryUI.canvas(t, n, 'width', [{ path: n.path, before: { _userW: oldW }, after: { _userW: n._userW } }]);
        render({ relayout: true, animate: true });
      }
    };
    trackNodeGesture(t, onMove, onUp);
  });
  // 双击手柄：弹性拉到能看全文件名的适配宽度（再双击则恢复默认）
  grip.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (operation) return;
    const oldW = n._userW, full = clamp(fullCardWidth(n), CARD_DEFAULT, 2000);
    n._userW = (n._userW && Math.abs(n._userW - full) < 2) ? null : full;
    HistoryUI.canvas(t, n, 'width', [{ path: n.path, before: { _userW: oldW }, after: { _userW: n._userW } }]);
    render({ relayout: true, animate: true });
  });
}
function visibleCards(t, rect) {
  const layout = t._layout;
  const visible = [];
  const b = layout.bounds;
  const overview = (layout.dense || (!t._lraf && layout.nodes.length > LOD_CAP)) && !t.search && !t.searchState?.term && !t.searchFocus && !t.locks.size && !operation && !pendingMove &&
    rect.l <= b.left && rect.r >= b.left + b.width && rect.t <= b.top && rect.b >= b.top + b.height;
  if (overview && layout.overview?.scale === t.transform.scale) {
    t.sampled = layout.overview.sampled;
    return layout.overview.cards;
  }
  if (!layout.dense) {
    for (const n of layout.nodes) {
      if (n._cx + n._w / 2 >= rect.l && n._cx - n._w / 2 <= rect.r &&
          n._cy + NODE_H / 2 >= rect.t && n._cy - NODE_H / 2 <= rect.b) visible.push(n);
    }
  } else {
    // Stop collecting individual cards once the result needs level-of-detail sampling.
    const limit = t.transform.scale < DOT_SCALE ? 200 : LOD_CAP;
    TreeLayout.visitRect(layout, rect, n => visible.push(n) <= limit);
  }
  t.sampled = false;
  const scale = t.transform.scale, dense = scale < DOT_SCALE && visible.length > 200;
  if (!dense && visible.length <= LOD_CAP) return visible;

  const chosen = [], groups = [[], [], []], cells = dense ? new Map() : null;
  const step = 7 / scale, columns = Math.ceil((rect.r - rect.l + 2000) / step) + 2;
  const focus = t.searchFocus, locks = t.locks;
  let count = 0;
  function sample(n, x, y, index) {
    count++;
    const key = cells && Math.floor(y / step) * columns + Math.floor(x / step);
    if (overview ? index === 0 : !n._parent || n === focus || (locks.size && locks.has(n)) ||
        (pendingMove && n.path === pendingMove.source) || (operation &&
        (n.path === operation.arrivalPath || n.path === operation.source || n.path === operation.parent))) {
      chosen.push(n);
      if (cells) cells.set(key, null);
      return;
    }
    const rank = overview ? layout.plan.ranks[index] : n._isMatch ? 0 : n.isDir ? 1 : 2;
    if (!cells) { groups[rank].push(n); return; }
    const prior = cells.get(key);
    if (prior === undefined || (prior && rank < prior.rank)) cells.set(key, { rank, node: n });
  }
  if (layout.dense) TreeLayout.visitRect(layout, rect, sample);
  else for (const n of visible) sample(n, n._cx, n._cy, n._seq);
  if (cells) for (const item of cells.values()) if (item) groups[item.rank].push(item.node);
  for (const group of groups) {
    const take = Math.min(group.length, Math.max(0, LOD_CAP - chosen.length));
    for (let i = 0; i < take; i++) chosen.push(group[Math.floor(i * group.length / take)]);
  }
  t.sampled = chosen.length !== count;
  if (overview) layout.overview = { scale, cards: chosen, sampled: t.sampled };
  return chosen;
}

// Rasterize the visible area and a small pan margin. The bitmap stays near the
// size of the window even when a tree is hundreds of thousands of pixels tall.
function sizeSurface(t, rect) {
  const scale = t.transform.scale, old = t._builtRect;
  if (old && t.builtScale === scale && old.l === rect.l && old.r === rect.r && old.t === rect.t && old.b === rect.b) return false;
  t.builtScale = scale;
  t._builtRect = rect;
  const width = (rect.r - rect.l) * scale, height = (rect.b - rect.t) * scale;
  canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
  edgesSvg.setAttribute('width', width); edgesSvg.setAttribute('height', height);
  edgesSvg.setAttribute('viewBox', [0, 0, rect.r - rect.l, rect.b - rect.t].join(' '));
  nodesLayer.style.setProperty('--card-scale', scale);
  t.dotSize = Math.max(24, 3.5 / scale);
  // Tiny overviews draw dots at screen size. Scaling a huge rounded rectangle
  // down to a few pixels can otherwise allocate a full-size mask for every dot.
  nodesLayer.style.setProperty('--dot-size', (scale < .15 ? t.dotSize * scale : t.dotSize) + 'px');
  nodesLayer.classList.toggle('tiny', scale < .15);
  edgesSvg.classList.toggle('tiny', scale < .15);
  return true;
}

// Layout coordinates may exceed Chromium's maximum CSS length. Card positions
// stay relative to this surface. The camera moves the entire surface between rebuilds.
function positionCard(t, n, el) {
  const rect = t._builtRect;
  el.style.left = ((n._cx - rect.l) * t.builtScale) + 'px';
  el.style.top = ((n._cy - rect.t) * t.builtScale) + 'px';
}

function renderScene(reposition = false) {
  const t = activeTab();
  if (!t?._layout || !t.transform) return;
  const rect = worldRect(t.transform);
  const shifted = sizeSurface(t, rect);
  const vis = visibleCards(t, rect);
  if (t._layout.dense) {
    for (const n of vis) {
      TreeLayout.resolve(t._layout, n);
      TreeLayout.resolve(t._layout, n._parent);
    }
  }
  const keep = new Set(vis);
  if (t.hoverNode && !keep.has(t.hoverNode)) t.hoverNode = null;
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
    } else if (n._el._revision !== t.paintRevision || (!n._el._markup && t.builtScale >= .15)) {
      buildNodeEl(t, n, n._el);
    } else if (shifted || reposition) {
      positionCard(t, n, n._el);
      if (reposition && n._el._markup) n._el.style.width = n._w + 'px';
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
  refreshEdges(t, false);
  applyTransform();
  applyHighlight(t);
}
// 视口在已渲染范围内则跳过重建（平移/缩放时保持纯 GPU 合成，高帧率）
function maybeRefresh() {
  const t = activeTab(); if (!t || !t._layout) return;
  const ratio = t.transform.scale / t.builtScale;
  if (!t._builtRect || ratio < .68 || ratio > (t.sampled ? 1.35 : 1.6) ||
      (t.builtScale < DOT_SCALE) !== (t.transform.scale < DOT_SCALE)) { renderScene(); return; }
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
function showLimit(t) {
  const hit = t?.limitHit, panel = $('limitPanel');
  panel.hidden = !hit || t.loading;
  if (panel.hidden) return;
  const maxed = hit.minimum > MAX_SCAN_LIMIT || hit.limit >= MAX_SCAN_LIMIT;
  const name = basename(t.path);
  $('scanFolder').textContent = name;
  $('scanFolder').title = t.path;
  $('scanExplanation').textContent = tr('scanExplanation', { limit: fmtInt(hit.limit) });
  $('scanAdvice').textContent = tr(maxed ? 'scanMax' : 'scanAdvice', { max: fmtInt(MAX_SCAN_LIMIT) });
  $('adjustLimit').hidden = maxed;
  $('pickSmaller').classList.toggle('primary', maxed);
  statText.textContent = tr('scanStopped') + ' · ' + fmtInt(hit.limit);
}
function render(opts = {}) {
  const t = activeTab();
  const location = $('locationButton');
  location.hidden = !t?.path;
  if (t?.path && $('locationPath').textContent !== t.path) $('locationPath').textContent = t.path;
  if (t?.path) ControlHints.set(location, tr('copyFolderPath'), t.path);
  showLimit(t);
  // Keep the previous scene and locks for a retry, without exposing stale cards.
  canvas.hidden = !!t?.limitHit;
  layoutCurrent.disabled = !!t?.limitHit;
  for (const id of ['btnExpand', 'btnCollapse', 'btnFit', 'btnExport', 'zoomIn', 'zoomOut']) $(id).disabled = !t?.root || !!t.limitHit;
  $('btnRefresh').disabled = !t?.path;
  searchInput.disabled = !t?.root || !!t.limitHit;
  loadingEl.hidden = !t?.loading || (!!t.root && !t.limitHit);
  if (t?.limitHit) {
    emptyEl.hidden = zoomCtl.hidden = hintBar.hidden = true;
    searchCount.textContent = '';
    if (t.loading) statText.textContent = tr('scanning');
    return;
  }
  if (t?.loading && !t.root) { showEmpty(''); emptyEl.hidden = true; statText.textContent = tr('scanning'); return; }
  if (!t) { showEmpty(tr('emptyTitle')); statText.textContent = tr('ready'); return; }
  if (!t.root) { showEmpty(t.error ? tr('emptyCannotRead', { error: t.error }) : tr('emptyTitle')); statText.textContent = t.error ? tr('cannotRead', { error: t.error }) : tr('ready'); return; }
  emptyEl.hidden = true; zoomCtl.hidden = false; hintBar.hidden = false;

  searchTerm = t.search;
  const previousSearch = t.searchState;
  const visibilityChanged = updateSearch(t);
  const needLayout = opts.relayout || !t._layout || visibilityChanged;
  if (needLayout) relayoutTab(t, opts.animate, opts.positions);

  if (!t.transform) { t.transform = computeInitialView(t); t.target = null; }
  else if (opts.fit) { t.transform = computeFit(t._layout); t.target = null; }
  if (opts.resume && !needLayout && previousSearch === t.searchState) {
    const rect = t._builtRect;
    canvas.style.width = (rect.r - rect.l) * t.builtScale + 'px';
    canvas.style.height = (rect.b - rect.t) * t.builtScale + 'px';
    applyTransform();
    maybeRefresh();
    syncBranchState(t, false);
  } else {
    t.paintRevision = (t.paintRevision || 0) + 1;
    renderScene();
  }
  if (!t.search && t.searchReturn) {
    t.target = t.fitOnSearchExit ? computeFit(t._layout) : t.searchReturn;
    t.fitOnSearchExit = false;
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
const PREVIEW_DELAY = 1200;
let hoverTimer = null;
function bindNode(t, el, n) {
  // 拖动卡片改位置：其他卡片不动；落点若重叠，被拖卡自动滑入最近空隙
  el.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || operation || e.target.classList.contains('grip')) return;
    e.stopPropagation();
    const startX = e.clientX, startY = e.clientY, scale = t.transform.scale;
    const baseCx = n._cx, baseCy = n._cy;
    let moved = false, nx = baseCx, ny = baseCy;
    hideTooltip();
    const onMove = (ev) => {
      if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 3) {
        moved = true; el.classList.add('dragging');
        startMovingBranches(t, n);
      }
      if (!moved) return;
      nx = baseCx + (ev.clientX - startX) / scale; ny = baseCy + (ev.clientY - startY) / scale;
      n._cx = nx; n._cy = ny; positionCard(t, n, el);
      moveBranches(t);
    };
    const onUp = (cancelled, interrupted) => {
      el.classList.remove('dragging');
      if (!moved) return;
      if (cancelled) {
        n._cx = baseCx; n._cy = baseCy;
        positionCard(t, n, el);
        finishMovingBranches(t);
        return;
      }
      finishMovingBranches(t);
      const layout = t._layout, before = { _dx: n._dx || 0, _dy: n._dy || 0 };
      TreeLayout.reposition(layout, n, () => {
        n._tx = nx; n._ty = ny;
        const reach = 700 + n._tw / 2, near = [];
        TreeLayout.visitRect(layout, { l: nx - reach, r: nx + reach, t: ny - 400, b: ny + 400 }, other => {
          if (other === n) return;
          TreeLayout.resolve(layout, other);
          near.push(other);
        });
        resolveDragged(n, near);
      });
      if (before._dx !== n._dx || before._dy !== n._dy) HistoryUI.canvas(t, n, 'position', [{ path: n.path, before, after: { _dx: n._dx, _dy: n._dy } }]);
      startLayoutTween(t, interrupted && !interrupted.includes(n) ? [...interrupted, n] : interrupted || [n]);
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
    if (panning || nodeGesture || !ctxMenu.hidden || renameDialog.open) return;
    queueHighlight(t, n);
    if (!Preferences.hoverEnabled()) return;
    if (el === previewAnchor && !previewCard.hidden) { keepPreview(); return; }
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => showTooltip(t, n, el), PREVIEW_DELAY);
  });
  el.addEventListener('mouseleave', () => { clearTimeout(hoverTimer); schedulePreviewHide(); queueHighlight(t, null); });
}
// 锁定/解锁路径；锁定时把"范围搜索"指向该节点
async function openInSystem(path) {
  try {
    const error = await window.api.open(path);
    if (error) Notices.action('cannotRead', { error }, 'error');
  } catch (err) { Notices.action('cannotRead', { error: err.message }, 'error'); }
}
async function copyText(text, key) {
  try {
    await window.api.copy(text);
    Notices.action(key);
  } catch { Notices.action('copyFailed', {}, 'error'); }
}

// A folder restored from Trash has new node objects, including any locked
// descendants. Reconnect them by path after either a patch or a full rescan.
function restorePathLocks(t) {
  const branch = t.pendingBranch;
  if (!branch) return;
  t.pendingBranch = null;
  if (branch.cards.size) {
    const root = findTreeNode(t.root, branch.root);
    if (root) (function apply(n) {
      const state = branch.cards.get(n.path);
      if (state) Object.assign(n, state);
      n.children?.forEach(apply);
    })(root);
  }
  for (const path of branch.paths) {
    const n = findTreeNode(t.root, path);
    if (!n) continue;
    t.locks.add(n);
    if (path === branch.scope) t.searchScope = n;
  }
}

function toggleLock(t, n) {
  HistoryUI.selectPaths(t, n, t.locks.has(n) ? 'unlock' : 'lock');
}

/* ===== 右键菜单 ===== */
const ctxMenu = $('ctxMenu');
function closeCtxMenu() {
  if (ctxMenu.hidden) return;
  ctxMenu.hidden = true;
  // Menu callbacks capture their tab and tree, including after the tab is closed.
  ctxMenu.replaceChildren();
}
ctxMenu.addEventListener('keydown', e => {
  const horizontal = e.key === 'ArrowRight' || e.key === 'ArrowLeft';
  if (!horizontal && !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const row = ctxMenu.querySelector('.ctx-tools');
  const items = [...ctxMenu.querySelectorAll(':scope > button:enabled')];
  const tools = row ? [...row.querySelectorAll('button:enabled')] : [];
  const focused = document.activeElement;
  const index = tools.indexOf(focused);
  if (horizontal) {
    if (tools.length) tools[index < 0 ? 0 : (index + (e.key === 'ArrowRight' ? 1 : -1) + tools.length) % tools.length].focus();
    return;
  }
  if (tools.length) items.unshift(tools[Math.max(index, 0)]);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 :
    (items.indexOf(focused) + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});
function menuButton(item) {
  const button = document.createElement('button');
  button.type = 'button';
  button.disabled = !!item.disabled;
  button.className = 'ctx-item' + (item.danger ? ' ctx-danger' : '');
  const icon = document.createElement('span');
  icon.className = 'ci-ico';
  icon.dataset.icon = item.ico;
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = item.label;
  button.append(icon, label);
  if (item.hint) ControlHints.set(button, item.label, item.hint);
  button.addEventListener('click', e => { e.stopPropagation(); closeCtxMenu(); item.fn(); });
  return button;
}
function showMenu(title, items, x, y, tools = []) {
  hideTooltip();
  closeLayoutMenu(); exportMenu.hidden = true;
  ctxMenu.replaceChildren();
  ctxMenu.classList.toggle('node-menu', tools.length > 0);
  if (title) {
    const heading = document.createElement('div');
    heading.className = 'ctx-title';
    heading.textContent = heading.title = title;
    ctxMenu.append(heading);
  }
  if (tools.length) {
    const row = document.createElement('div');
    row.className = 'ctx-tools';
    row.setAttribute('role', 'group');
    row.append(...tools.map(menuButton));
    ctxMenu.append(row);
  }
  for (const item of items) {
    if (item.sep) {
      const separator = document.createElement('div');
      separator.className = 'ctx-sep';
      ctxMenu.append(separator);
    } else ctxMenu.append(menuButton(item));
  }
  ctxMenu.hidden = false;
  ctxMenu.scrollTop = 0;
  // Read the menu's intrinsic size, unaffected by its entrance animation.
  ctxMenu.style.left = '0px';
  const width = ctxMenu.offsetWidth, height = ctxMenu.offsetHeight;
  ctxMenu.style.left = clamp(x, 8, window.innerWidth - width - 8) + 'px';
  ctxMenu.style.top = clamp(y, 8, window.innerHeight - height - 8) + 'px';
  ctxMenu.querySelector('button:enabled')?.focus({ preventScroll: true });
}

const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = {
  get matches() { return systemMotion.matches || document.body.classList.contains('reduce-motion'); },
};
let pendingMove = null, operation = null;
function markedSource() {
  return operation?.action === 'repair' ? null : pendingMove?.source;
}
function concealed(n) {
  const root = operation?.hiddenPath;
  return root && operation.tabId === activeId && insidePath(root, n.path);
}
let branchRevision = 0;
function syncBranchState(t = activeTab(), changed = true) {
  if (changed) branchRevision++;
  if (!t?._baseEdge || t.branchRevision === branchRevision) return;
  t.branchRevision = branchRevision;
  const selected = markedSource();
  for (const n of t._rendered) {
    n._el.classList.toggle('move-source', !!n._parent && n.path === selected);
    n._el.classList.toggle('branch-hidden', !!concealed(n));
  }
  if (t.movingBranches) { refreshEdges(t); return; }
  let changedEdges = false;
  for (const edge of t._visEdges) {
    const state = branchState(edge.c);
    if (state === edge.state) continue;
    edge.state = state;
    edge.d = Branch.edge(t, edge.p, edge.c, state);
    changedEdges = true;
  }
  if (changedEdges) {
    t._baseEdge.setAttribute('d', t._visEdges.map(e => e.d).join(' '));
    if (t.hadHighlight) drawHighlight(t);
  }
}
function finishMove(key = 'moveCancelled', detail) {
  pendingMove = operation = null;
  HistoryUI.sync();
  $('btnHidden').disabled = false;
  Branch.stop();
  syncBranchState();
  const kind = key === 'transferFailed' ? 'error' : key === 'retained' ? 'warning' : key === 'moveCancelled' ? 'info' : 'success';
  Notices.transfer(key, detail, kind);
}
function frameBranch(t, n) {
  TreeLayout.resolve(t._layout, n);
  TreeLayout.resolve(t._layout, n._parent);
  const f = Branch.frame(t, n), points = [f.curve[0], f.curve[3], f.center];
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  if (points.every(([x, y]) => x >= 46 && x <= vw - 46 && y >= 40 && y <= vh - 40)) return;
  const p = n._parent;
  const left = Math.min(p._cx - p._w / 2, n._cx - n._w / 2), right = Math.max(p._cx + p._w / 2, n._cx + n._w / 2);
  const top = Math.min(p._cy, n._cy) - NODE_H / 2, bottom = Math.max(p._cy, n._cy) + NODE_H / 2;
  const scale = Math.max(.001, Math.min(Math.max(t.transform.scale, .8), 1.6, (vw - 88) / (right - left), (vh - 88) / (bottom - top)));
  t.target = { scale, tx: (vw - (right + left) * scale) / 2, ty: (vh - (bottom + top) * scale) / 2 };
  startLoop();
}
function sourceInView(t, source, open = false) {
  if (!t?.root || !insidePath(t.root.path, source)) return null;
  let n = t.root, expanded = false;
  while (n && pathKey(n.path) !== pathKey(source)) {
    if (open && !n._open) { n._open = true; expanded = true; }
    n = n.children?.find(child => insidePath(child.path, source));
  }
  if (expanded) render({ relayout: true });
  TreeLayout.resolve(t._layout, n);
  TreeLayout.resolve(t._layout, n?._parent);
  return n?._parent && t._layout?.nodes[n._seq] === n ? n : null;
}
async function clearMove() {
  if (!pendingMove || operation) return;
  const src = pendingMove;
  operation = { action: 'repair' };
  HistoryUI.sync();
  syncBranchState();
  Notices.transfer();
  let t = activeTab();
  if (!t?.root || !insidePath(t.path, src.source) || t.path === src.source) {
    const original = tabs.find(tab => tab.id === src.tabId);
    if (original) { switchTab(original.id); t = original; }
  }
  await src.ready;
  try {
    const n = activeTab() === t && sourceInView(t, src.source, true);
    if (n) frameBranch(t, n);
    await Branch.repair(t, n, () => { src.cut = false; syncBranchState(); });
  } finally { finishMove(); }
}
$('cancelMove').addEventListener('click', clearMove);
function pickMove(t, n) {
  if (!n._parent || pendingMove || operation) return;
  frameBranch(t, n);
  const src = pendingMove = { tabId: t.id, sourceRoot: t.path, source: n.path, name: n.name,
    parent: n._parent.path, origin: Branch.snapshot(t, n), treeSignature: n.treeSignature, items: (n.dirCount || 0) + (n.fileCount || 0), cut: false };
  syncBranchState();
  HistoryUI.sync();
  Notices.transfer('pickTarget', { name: n.name }, 'choice');
  src.ready = Branch.cut(t, n, () => {
    if (pendingMove === src) { src.cut = true; syncBranchState(); }
  });
}
function canMoveTo(n) {
  return pendingMove && n.isDir && !n.error && pathKey(n.path) !== pathKey(pendingMove.parent) && !insidePath(pendingMove.source, n.path);
}

function forgetScannedTree(tab) {
  discardScene(tab);
  tab.root = tab._layout = tab._prevNodes = tab.signature = tab.searchState = tab.stats = null;
  tab.locks.clear();
  tab.searchScope = tab.searchFocus = null;
  tab._matches = [];
}

function invalidateTransfers(action, src, parent, result) {
  for (const tab of tabs) {
    if (!tab.path) continue;
    const moved = action === 'rename' || (action === 'move' && !result.sourceRetained);
    const underSource = insidePath(src.source, tab.path), hasSource = insidePath(tab.path, src.source);
    if (moved && (hasSource || underSource)) (tab.pathChanges ||= []).push([src.source, result.path]);
    if ((moved || action === 'trash') && underSource) {
      HistoryUI.clearTab(tab);
      window.api.releaseTab(tab.id);
    }
    if (moved && underSource) {
      tab.path = result.path + tab.path.slice(src.source.length);
      tab.name = basename(tab.path);
    }
    if (action === 'trash' && underSource) {
      forgetScannedTree(tab);
      tab.limitHit = null;
      tab.error = tr('missing');
    }
    if (insidePath(tab.path, parent) || ((moved || action === 'trash') && (hasSource || underSource))) {
      tab.dirty = true;
      tab.scanSerial = (tab.scanSerial || 0) + 1;
      tab.loading = false;
    }
  }
}

const treeNameOrder = new Intl.Collator('zh-Hans-CN', { numeric: true });
function findTreeNode(root, path) {
  if (!root || !insidePath(root.path, path)) return null;
  let node = root;
  const key = pathKey(path);
  while (node && pathKey(node.path) !== key) node = node.children?.find(child => insidePath(child.path, path));
  return node;
}
function adjustAncestors(parent, node, sign) {
  const dirs = node.isDir ? 1 + (node.dirCount || 0) : 0, files = node.isDir ? node.fileCount || 0 : 1;
  for (let p = parent; p; p = p._parent) {
    p.treeSignature = null;
    p.dirCount += sign * dirs;
    p.fileCount += sign * files;
    p.size += sign * (node.size || 0);
  }
}

// Only install a delta against the exact view that requested the transfer. A
// concurrent scan, closed tab or changed limit takes the ordinary rescan path.
function applyTransferView(t, selected, src, action, result) {
  let incoming = result.view?.entry;
  const parent = action === 'move' || action === 'restore' ? selected : selected._parent;
  if (!result.view || !parent?.children || (action !== 'trash' && !incoming)) return false;
  const removes = action === 'rename' || action === 'trash' || (action === 'move' && !result.sourceRetained && insidePath(t.path, src.source));
  const old = removes ? findTreeNode(t.root, src.source) : null;
  if (removes && !old?._parent?.children.includes(old)) return false;
  if (incoming?.reuse && (!old?.isDir || old.treeSignature !== incoming.treeSignature)) return false;
  if (incoming && !t.hiddenSetting && incoming.name.startsWith('.')) return false;
  if (incoming && parent.children.some(n => n !== old && pathKey(n.path) === pathKey(incoming.path))) return false;
  const count = n => n ? 1 + (n.dirCount || 0) + (n.fileCount || 0) : 0;
  if (t.stats.nodes + count(incoming) - count(old) > scanLimit) return false;

  const positions = new Map();
  if (!reducedMotion.matches && t._layout.nodes.length <= 4000) {
    for (const n of t._rendered) {
      const relocating = old && insidePath(old.path, n.path);
      if (relocating && action !== 'rename') continue;
      const path = relocating ? incoming.path + n.path.slice(old.path.length) : n.path;
      positions.set(path, [n._cx, n._cy, n._w]);
    }
  }
  // In-flight exports walk this tree in slices. Reject a mix of old and new entries.
  t.exportRevision = (t.exportRevision || 0) + 1;
  const locked = new Set(), scope = t.searchScope, focus = t.searchFocus;
  if (old) {
    if (!incoming?.reuse) {
      for (const n of t.locks) if (insidePath(old.path, n.path)) { locked.add(n); t.locks.delete(n); }
      if (scope && insidePath(old.path, scope.path)) t.searchScope = null;
      if (focus && insidePath(old.path, focus.path)) t.searchFocus = null;
    }
    old._parent.children.splice(old._parent.children.indexOf(old), 1);
    adjustAncestors(old._parent, old, -1);
  }
  if (incoming) {
    const attach = (n, p, prior) => {
      n._parent = p;
      if (prior) {
        n._dx = prior._dx; n._dy = prior._dy; n._userW = prior._userW;
        if (locked.has(prior)) t.locks.add(n);
        if (scope === prior) t.searchScope = n;
        if (focus === prior) t.searchFocus = n;
      }
      if (!n.isDir) return;
      n._open = !!prior?._open;
      const children = prior?.children?.length ? new Map(prior.children.map(c => [c.name, c])) : null;
      for (const child of n.children) attach(child, n, children?.get(child.name));
    };
    if (incoming.reuse) {
      const from = old.path, to = incoming.path;
      old._parent = parent; old.mtime = incoming.mtime;
      old.name = incoming.name; old._lowerName = null;
      (function rebase(n) {
        n.path = to + n.path.slice(from.length);
        n.children?.forEach(rebase);
      })(old);
      incoming = old;
    } else attach(incoming, parent, old);
    let low = 0, high = parent.children.length;
    while (low < high) {
      const mid = (low + high) >>> 1, sibling = parent.children[mid];
      const order = Number(incoming.isDir) - Number(sibling.isDir) || treeNameOrder.compare(sibling.name, incoming.name);
      if (order <= 0) low = mid + 1; else high = mid;
    }
    parent.children.splice(low, 0, incoming);
    adjustAncestors(parent, incoming, 1);
    for (let p = parent; p; p = p._parent) p._open = true;
    operation.arrival = incoming;
  }
  for (const [dir, time] of result.view.parentTimes) {
    const node = findTreeNode(t.root, dir);
    if (node) node.mtime = time;
  }
  Object.assign(t.stats, { dirCount: t.root.dirCount, fileCount: t.root.fileCount, size: t.root.size, nodes: t.root.dirCount + t.root.fileCount });
  t.dirty = false;
  t.pathChanges = t.signature = t.searchState = null;
  restorePathLocks(t);
  updateScopeChip(t);
  render({ relayout: true, positions });
  TreeLayout.resolve(t._layout, incoming);
  if (incoming && action !== 'rename') frameBranch(t, incoming);
  if (incoming && action === 'rename' && (!t.search || incoming._isMatch)) {
    if (!reducedMotion.matches) incoming._el?.querySelector('.glabel')?.animate(
      [{ opacity: .35, translate: '0 3px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' });
    const view = worldRect(t.transform, 0);
    if (incoming._tx < view.l || incoming._tx > view.r || incoming._ty < view.t || incoming._ty > view.b) flyTo(incoming);
  }
  return true;
}

async function runTransfer(t, n, action) {
  const move = action === 'move', trash = action === 'trash';
  if (operation || (move ? !canMoveTo(n) : (!n._parent || pendingMove))) return;
  const src = move ? pendingMove : { sourceRoot: t.path, source: n.path, name: n.name };
  const parent = move ? n.path : n._parent.path;
  const op = operation = { action, tabId: t.id, source: src.source, parent };
  HistoryUI.sync();
  const growth = {}, flight = {};
  const previousRoot = t.root, serial = t.scanSerial, limit = scanLimit, hidden = showHidden;
  const clean = !t.dirty && !t.loading && !t.pathChanges;
  let carryTimer;
  let ready = Promise.resolve(), origin;
  let notice = null, detail;
  try {
    Notices.transfer(trash ? 'trashing' : move ? 'moving' : 'copying', { name: src.name }, 'progress');
    if (move) {
      const old = sourceInView(t, src.source);
      origin = old ? Branch.snapshot(t, old) : src.origin;
      ready = src.ready.then(() => {
        carryTimer = setTimeout(() => {
          if (activeTab() !== t || operation !== op || !origin) return;
          if (!op.arrivalPath) { op.hiddenPath = src.source; syncBranchState(); }
          Branch.carry(t, n, origin, flight);
        }, src.items > 256 ? 0 : 85);
      });
    } else {
      frameBranch(t, n);
      if (trash) {
        origin = Branch.snapshot(t, n);
        ready = Branch.cutForTrash(t, n, () => { op.cutPath = n.path; syncBranchState(); });
      } else Branch.sprout(t, n, growth);
    }
    const [result] = await Promise.all([
      transferItem({ action, sourceTabId: src.tabId, sourceRoot: src.sourceRoot, source: src.source, targetRoot: t.path, target: parent, view: { showHidden: hidden, maxNodes: limit, treeSignature: move && src.tabId === t.id ? src.treeSignature : undefined } }).catch(err => ({ error: err.message })),
      ready,
    ]);
    if (!result?.path) {
      clearTimeout(carryTimer);
      op.hiddenPath = null;
      syncBranchState();
      const old = sourceInView(activeTab(), src.source);
      if (move || trash) await Branch.repair(activeTab(), old, () => { src.cut = false; op.cutPath = null; syncBranchState(); });
      const reasons = { EEXIST: 'exists', ENOTEMPTY: 'exists', DESCENDANT: 'invalidTarget', SAME_PARENT: 'invalidTarget',
        OUTSIDE_ROOT: 'invalidTarget', ENOENT: 'missing', EACCES: 'denied', EPERM: 'denied', ENOSPC: 'fullDisk', BUSY: 'busy', TRASH_UNAVAILABLE: 'trashUnavailable' };
      notice = 'transferFailed';
      detail = { reason: reasons[result?.error] ? tr(reasons[result.error]) : result?.error || tr('missing') };
      return;
    }
    if (trash && activeTab() === t) {
      const old = sourceInView(t, src.source);
      if (old) {
        op.hiddenPath = src.source;
        syncBranchState();
        await Branch.fall(t, old, origin);
      }
    }
    if (!trash) op.hiddenPath = op.arrivalPath = result.path;
    const active = activeTab();
    const canPatch = active === t && clean && t.root === previousRoot && t.scanSerial === serial && !t.loading &&
      !t.dirty && hidden === showHidden && limit === scanLimit;
    invalidateTransfers(action, src, parent, result);
    renderTabs();
    if (!(canPatch && applyTransferView(t, n, src, action, result))) {
      if (active?.dirty) await loadTab(active, active === t && !trash ? result.path : null);
    }
    clearTimeout(carryTimer);
    if (activeTab() === t && op.arrival?._parent) {
      if (move && !result.sourceRetained) {
        await Branch.travel(t, op.arrival, origin, flight);
        op.hiddenPath = null;
        op.cutPath = result.path;
        syncBranchState();
        await Branch.repair(t, op.arrival, () => { op.cutPath = null; syncBranchState(); });
      } else await Branch.grow(t, op.arrival, growth);
    }
    notice = trash ? 'trashed' : result.sourceRetained ? 'retained' : move ? 'moved' : 'copied';
    detail = { name: basename(result.path), path: result.path };
  } finally {
    clearTimeout(carryTimer);
    finishMove(notice, detail);
  }
}

const renameDialog = $('renameDialog'), renameInput = $('renameInput'), renameError = $('renameError');
let renameTarget = null;

function placeRenameEditor() {
  if (!renameDialog.open) return;
  const rect = renameTarget.node._el?.getBoundingClientRect();
  const w = renameDialog.offsetWidth, h = renameDialog.offsetHeight;
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
  renameDialog.style.left = clamp(x - w / 2, 12, innerWidth - w - 12) + 'px';
  renameDialog.style.top = clamp(y - 23, 12, innerHeight - h - 12) + 'px';
}

function beginRename(tab, node) {
  if (operation || pendingMove || tab.loading || !node._parent || !node._el) return;
  hideTooltip();
  stopCamera(tab);
  if (stopLayoutTween(tab)) render();
  renameTarget = { tab, node };
  renameInput.value = node.name;
  renameInput.removeAttribute('aria-invalid');
  renameError.hidden = true;
  renameDialog.showModal();
  placeRenameEditor();
  renameInput.focus({ preventScroll: true });
  const dot = node.name.lastIndexOf('.');
  const hasExtension = !node.isDir && dot > 0 && dot < node.name.length - 1;
  renameInput.setSelectionRange(0, hasExtension ? dot : node.name.length);
}

function closeRename() {
  renameDialog.close();
  renameTarget = null;
}
function reportRenameError(key) {
  renameError.textContent = tr(key);
  renameError.hidden = false;
  renameInput.setAttribute('aria-invalid', 'true');
  placeRenameEditor();
}
renameInput.addEventListener('input', () => {
  renameError.hidden = true;
  renameInput.removeAttribute('aria-invalid');
});
renameDialog.addEventListener('cancel', e => {
  e.preventDefault();
  if (!operation) closeRename();
});
renameDialog.addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    if (!operation) closeRename();
  }
});
renameDialog.addEventListener('pointerdown', e => {
  if (e.target !== renameDialog || operation) return;
  const r = renameDialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeRename();
});
$('cancelRename').addEventListener('click', closeRename);
$('renameForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (operation || !renameTarget) return;
  const { tab, node } = renameTarget, name = renameInput.value;
  if (name === node.name || activeTab() !== tab) { closeRename(); return; }
  if (!name.trim() || name === '.' || name === '..' || /[\\/]/.test(name)) { reportRenameError('invalidName'); return; }
  const source = node.path, parent = node._parent.path, root = tab.root, serial = tab.scanSerial;
  operation = { action: 'rename', tabId: tab.id, source, parent };
  HistoryUI.sync();
  const form = event.currentTarget;
  for (const field of form.elements) field.disabled = true;
  try {
    const result = await transferItem({
      action: 'rename', sourceRoot: tab.path, source, name,
      view: { showHidden, maxNodes: scanLimit, treeSignature: node.treeSignature },
    }).catch(() => ({ error: 'EIO' }));
    if (!result?.path) {
      const messages = { INVALID_NAME: 'invalidName', ENAMETOOLONG: 'longName', EEXIST: 'exists', ENOTEMPTY: 'exists',
        EACCES: 'denied', EPERM: 'denied', ENOENT: 'missing', EBUSY: 'busy', ENOSPC: 'fullDisk' };
      reportRenameError(messages[result?.error] || 'renameFailed');
      return;
    }
    closeRename();
    const canPatch = activeTab() === tab && !tab.dirty && !tab.loading && tab.root === root && tab.scanSerial === serial;
    invalidateTransfers('rename', { source }, parent, result);
    renderTabs();
    if (!canPatch || !applyTransferView(tab, node, { source }, 'rename', result)) {
      const active = activeTab();
      if (active?.dirty) await loadTab(active);
    }
    Notices.transfer('renamed', { name });
  } finally {
    operation = null;
    HistoryUI.sync();
    for (const field of form.elements) field.disabled = false;
    if (renameDialog.open) renameInput.focus({ preventScroll: true });
  }
});

function openCtxMenu(t, n, x, y) {
  if (t.hoverNode) queueHighlight(t, null);
  const locked = t.locks.has(n);
  const items = [];
  const unavailable = !n._parent || !!operation || !!pendingMove || !!n.error;
  const tools = [];
  if (pendingMove && !operation) {
    if (n.isDir) tools.push({ ico: 'folder-symlink', label: tr('moveHere'), disabled: !canMoveTo(n), fn: () => runTransfer(t, n, 'move') });
    tools.push({ ico: 'x-lg', label: tr('cancelMove'), fn: clearMove });
  } else if (n._parent) {
    tools.push(
      { ico: 'copy', label: tr('copyItem'), disabled: unavailable, fn: () => runTransfer(t, n, 'copy') },
      { ico: 'arrows-move', label: tr('moveItem'), disabled: unavailable, fn: () => pickMove(t, n) },
      { ico: 'trash', label: tr('trashItem'), hint: tr('trashHint'), danger: true, disabled: unavailable, fn: () => runTransfer(t, n, 'trash') },
    );
  }
  items.push(
    { ico: n.isDir ? 'folder2-open' : 'box-arrow-up-right', label: n.isDir ? tr('openFolderSystem') : tr('openSystem'), fn: () => openInSystem(n.path) },
    { ico: 'pencil', label: tr('renameItem'), disabled: unavailable || t.loading || t.dirty, fn: () => beginRename(t, n) },
    { sep: true },

    { ico: 'clipboard', label: tr('copyFullPath'), fn: () => copyText(n.path, 'fullPathCopied') },
    { ico: 'tag', label: tr('copyName'), fn: () => copyText(n.name, 'nameCopied') },
    { sep: true },
    { ico: locked ? 'unlock' : 'lock', label: locked ? tr('unlockPath') : tr('lockPath'), disabled: !!operation, fn: () => toggleLock(t, n) },
  );
  if (n.isDir || n._dx || n._dy) {
    items.push({ ico: 'arrow-counterclockwise', label: tr('resetPosition'), disabled: !!operation, fn: () => resetSubtreePosition(t, n) });
  }
  if (n.isDir) {
    items.push({ ico: 'search', label: tr('searchUnderFolder'), disabled: !!operation, fn: () => HistoryUI.selectPaths(t, n, 'scope') });
  }
  items.push({ sep: true });
  items.push({ ico: 'folder-symlink', label: tr('showInFolder'), fn: () => window.api.showInFolder(n.path) });
  if (n.isDir && n.children && n.children.length) {
    items.push({ sep: true });
    items.push({ ico: 'arrows-expand', label: tr('expandChildren'), fn: () => { setAllOpen(n, true); render({ relayout: true, animate: true }); } });
    items.push({ ico: 'arrows-collapse', label: tr('collapseChildren'), fn: () => { setAllOpen(n, false); n._open = true; render({ relayout: true, animate: true }); } });
  }
  showMenu(n.name, items, x, y, tools);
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
    { ico: 'arrow-clockwise', label: tr('reload'), disabled: !tab.path, fn: () => { switchTab(tab.id); refreshActive(); } },
    { sep: true },
    { ico: 'clipboard', label: tr('copyFolderPath'), disabled: !tab.path, fn: () => copyText(tab.path, 'pathCopied') },
    { ico: 'folder2-open', label: tr('showInFolder'), disabled: !tab.path, fn: () => window.api.showInFolder(tab.path) },
  ];
  showMenu(tab.name, items, x, y);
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

function hasAncestor(node, ancestors) {
  for (let p = node._parent; p; p = p._parent) if (ancestors.has(p)) return true;
  return false;
}

// Update cards and edges together, including when a lock changes without a new layout.
function applyHighlight(t, hover = t.hoverNode) {
  t.paintedHover = hover;
  const g = t._highlight;
  if (!g) return;
  const focus = new Set(t.locks);
  if (t.searchFocus) focus.add(t.searchFocus);
  if (hover) focus.add(hover);
  if (!focus.size && !t.hadHighlight) return;
  t.hadHighlight = !!focus.size;
  // Only actual locks dim unrelated branches. Hover and search add temporary paths.
  const lockedPath = new Set();
  for (const f of t.locks) for (let n = f; n && !lockedPath.has(n); n = n._parent) lockedPath.add(n);
  const path = new Set(lockedPath);
  for (const f of [t.searchFocus, hover]) for (let n = f; n && !path.has(n); n = n._parent) path.add(n);
  const sub = new Set();
  for (const n of t._rendered) {
    const onPath = path.has(n);
    if (!onPath && focus.size && hasAncestor(n, focus)) sub.add(n);
    const outsideLocks = t.locks.size > 0 && !lockedPath.has(n) && !hasAncestor(n, t.locks);
    n._el.classList.toggle('dim', outsideLocks || (!!t.search && !n._isMatch));
    n._el.classList.toggle('path-hi', onPath);
    n._el.classList.toggle('sub-hi', sub.has(n));
  }
  t.pathEdges = [];
  t.subEdges = [];
  for (const edge of t._visEdges) {
    if (path.has(edge.c)) t.pathEdges.push(edge);
    else if (sub.has(edge.c)) t.subEdges.push(edge);
  }
  drawHighlight(t);
}

function drawHighlight(t) {
  const g = t._highlight;
  const path = t.pathEdges?.map(e => e.d).join(' ') || '';
  const sub = t.subEdges?.map(e => e.d).join(' ') || '';
  for (const [kind, d] of [['sub', sub], ['hi', path], ['particles', path]]) {
    let el = g.querySelector('.edge-' + kind);
    if (!d) { el?.remove(); continue; }
    if (!el) {
      el = document.createElementNS(SVGNS, 'path');
      el.setAttribute('class', 'edge edge-' + kind);
      g.append(el);
    }
    if (el.getAttribute('d') !== d) el.setAttribute('d', d);
  }
}

let hoverFrame = null;
function queueHighlight(t, node) {
  t.hoverNode = node;
  if (hoverFrame) return;
  hoverFrame = requestAnimationFrame(() => {
    hoverFrame = null;
    const tab = activeTab();
    if (tab?._highlight && tab.hoverNode !== tab.paintedHover) applyHighlight(tab);
  });
}

/* ===== 变换 / 平滑缩放 / 飞行 ===== */
function applyTransform() {
  const t = activeTab(); if (!t || !t.transform) return;
  const { scale, tx, ty } = t.transform;
  const rect = t._builtRect;
  if (!rect) return;
  canvas.style.transform = `translate(${tx + rect.l * scale}px,${ty + rect.t * scale}px) scale(${scale / t.builtScale})`;
  const percent = scale < 0.01 ? '<1%' : Math.round(scale * 100) + '%';
  if ($('zoomLevel').textContent !== percent) $('zoomLevel').textContent = percent;
  nodesLayer.classList.toggle('dots', scale < DOT_SCALE);
}
function computeFit(layout, vw = viewport.clientWidth, vh = viewport.clientHeight) {
  const { left, top, width, height } = layout.bounds;
  const scale = Math.max(0.000001, Math.min((vw - 80) / width, (vh - 80) / height, 1));
  return { scale, tx: (vw - width * scale) / 2 - left * scale, ty: (vh - height * scale) / 2 - top * scale };
}
function computeInitialView(t) {
  const fit = computeFit(t._layout);
  if (fit.scale >= 0.85) return fit;
  const s = 0.85, root = t.root, vw = viewport.clientWidth, vh = viewport.clientHeight;
  let ax, ay;
  if (t.layout === 'v') { ax = vw / 2; ay = vh * 0.8; }
  else if (t.layout === 'radial') { ax = vw / 2; ay = vh / 2; }
  else { ax = vw * 0.16; ay = vh / 2; }
  return { scale: s, tx: ax - root._cx * s, ty: ay - root._cy * s };
}

let rafId = null, lastTick = 0;
function tick(now) {
  const t = activeTab();
  if (!t || !t.target) { rafId = null; canvas.classList.remove('in-flight'); return; }
  const elapsed = lastTick ? Math.min(60, now - lastTick) : 16.7;
  lastTick = now;
  const cur = t.transform, tg = t.target, k = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 46);
  cur.scale += (tg.scale - cur.scale) * k; cur.tx += (tg.tx - cur.tx) * k; cur.ty += (tg.ty - cur.ty) * k;
  const done = Math.abs(tg.scale - cur.scale) < 0.002 && Math.abs(tg.tx - cur.tx) < 0.4 && Math.abs(tg.ty - cur.ty) < 0.4;
  if (done) {
    t.transform = { ...tg };
    t.target = null;
    rafId = null;
    canvas.classList.remove('in-flight');
  } else rafId = requestAnimationFrame(tick);
  applyTransform();
  maybeRefresh();
}
function stopCamera(t) {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  t.target = null;
  canvas.classList.remove('in-flight');
}
function startLoop() { if (!rafId) { canvas.classList.add('in-flight'); lastTick = 0; rafId = requestAnimationFrame(tick); } }
function zoomBy(cx, cy, factor) {
  const t = activeTab(); if (!t?.transform || !t._layout || t.limitHit) return;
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
  TreeLayout.resolve(t._layout, n);
  const cx = n._tx != null ? n._tx : n._cx, cy = n._ty != null ? n._ty : n._cy;  // 用目标坐标，避免动画中途定位偏
  t.target = { scale: ts, tx: vw / 2 - cx * ts, ty: vh / 2 - cy * ts };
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
  if (!e.deltaY || nodeGesture || activeTab()?.limitHit) return;
  e.preventDefault();
  if (panning) finishPan();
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
  if (activeTab()?.limitHit || e.button !== 0 || e.target.closest('button,.zoom-ctl,.canvas-help')) return; const t = activeTab(); if (!t || !t.transform) return;
  stopCamera(t);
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
let exportSerial = 0;
async function doExport(fmt) {
  const t = activeTab();
  const formats = { txt: 'Text', md: 'Markdown', html: 'HTML', json: 'JSON', copy: 'Text' };
  if (!t?.root || t.limitHit || !Object.hasOwn(formats, fmt)) return;
  const root = t.root, lang = currentLang;
  const suffix = fmt === 'txt' || fmt === 'html' ? tr('treeSuffix') : '';
  const id = ++exportSerial, revision = t.exportRevision;
  const valid = () => id === exportSerial && t.root === root && t.exportRevision === revision && tabs.includes(t);
  const show = (...args) => { if (id === exportSerial) Notices.export(...args); };
  show(fmt === 'copy' ? 'copyingTree' : 'exporting', { name: root.name }, 'progress');
  try {
    const content = await formatTree(root, fmt, valid);
    if (content === null || !valid()) { show('exportCancelled', {}, 'info'); return; }
    if (fmt === 'copy') { await window.api.copy(content); show('copiedTree'); return; }
    const res = await window.api.save({ content, defaultName: (root.name || 'folder') + suffix + '.' + fmt,
      filters: [{ name: formats[fmt], extensions: [fmt] }], lang });
    if (res.error) show('exportFailed', { reason: res.error }, 'error');
    else if (res.canceled || !res.path) show('exportCancelled', {}, 'info');
    else show('exported', { path: res.path });
  } catch (err) {
    show(fmt === 'copy' ? 'copyFailed' : 'exportFailed', { reason: err.message }, 'error');
  }
}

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
  ControlHints.set(layoutCurrent, tr('switchLayout'), tr(meta.key));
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
// Changing the projection preserves node identities, expansion, locks and markup.
// Express the old screen points in the new camera before the first tween frame.
let layoutFade = null;
function switchProjection(t) {
  nodeGesture?.cancel();
  stopCamera(t);
  hideTooltip();
  layoutFade?.cancel();
  if (t._layout.dense) stopLayoutTween(t);
  else if (t._lraf) {
    // Continue from the current frame when the next choice arrives mid-flight.
    cancelAnimationFrame(t._lraf);
    t._lraf = t._tweenNodes = null;
  }
  const from = t.transform;
  const layout = t._layout = TreeLayout.project(t._layout.plan, t.layout);
  const fit = t.transform = computeFit(layout);
  if (t.searchReturn) t.fitOnSearchExit = true;
  const tween = !reducedMotion.matches && layout.nodes.length <= 120 && !t.sampled &&
    t._rendered.length === layout.nodes.length && from.scale / fit.scale < 4;
  if (!layout.dense) {
    for (const n of layout.nodes) {
      TreeLayout.sync(layout, n);
      n._cx = tween ? (from.tx + n._cx * from.scale - fit.tx) / fit.scale : n._tx;
      n._cy = tween ? (from.ty + n._cy * from.scale - fit.ty) / fit.scale : n._ty;
      n._w = n._tw;
    }
  }
  renderScene(true);
  if (tween) startLayoutTween(t);
  else if (!reducedMotion.matches) {
    // Animate just the composite surface for overviews, never thousands of paths.
    layoutFade = canvas.animate({ opacity: [.32, 1] }, { duration: 185, easing: 'ease-out' });
  }
}
function setLayoutValue(value) {
  if (!layoutMeta[value]) return;
  layoutSel.value = value; syncLayoutPicker(value); closeLayoutMenu();
  const t = activeTab();
  if (!t || t.layout === value) return;
  t.layout = value;
  if (t._layout && t.transform && !t.limitHit) switchProjection(t);
  else render({ fit: true, relayout: true });
}

/* ===== 事件 ===== */
$('adjustLimit').addEventListener('click', () => Preferences.open('limit'));
$('pickSmaller').addEventListener('click', openFolderDialog);
$('btnOpenBig').addEventListener('click', openFolderDialog);
$('locationButton').addEventListener('click', () => {
  const t = activeTab();
  if (t?.path) copyText(t.path, 'pathCopied');
});
$('helpButton').addEventListener('click', () => setHelp($('helpPanel').hidden));
document.addEventListener('pointerdown', e => { if (!$('helpPanel').hidden && !e.target.closest('.canvas-help')) setHelp(false); });
$('btnExpand').addEventListener('click', () => { const t = activeTab(); if (t && t.root) { setAllOpen(t.root, true); render({ relayout: true, animate: true }); } });
$('btnCollapse').addEventListener('click', () => { const t = activeTab(); if (t && t.root) { setAllOpen(t.root, false); t.root._open = true; render({ relayout: true, animate: true }); } });
$('btnFit').addEventListener('click', animateFit);
layoutCurrent.addEventListener('click', (e) => { e.stopPropagation(); exportMenu.hidden = true; if (layoutMenu.hidden) openLayoutMenu(); else closeLayoutMenu(); });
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
// The timer refreshes only the currently visible tab.
let autoRefreshMs = 0, autoRefreshTimer = null;
function setAutoRefresh(ms) {
  const picker = $('refreshSetting');
  autoRefreshMs = [...picker.options].some(it => Number(it.value) === ms) ? ms : 0;
  picker.value = String(autoRefreshMs);
  clearInterval(autoRefreshTimer);
  if (autoRefreshMs) autoRefreshTimer = setInterval(() => {
    if (activeTab()?.root && !activeTab().limitHit && !$('settingsDialog').open) refreshActive(true);
  }, autoRefreshMs);
  try { localStorage.setItem('ft-auto', String(autoRefreshMs)); } catch {}
  $('btnRefresh').classList.toggle('toggled', !!autoRefreshMs);
}
$('btnRefresh').addEventListener('click', () => refreshActive());
$('btnRefresh').addEventListener('contextmenu', e => {
  e.preventDefault();
  Preferences.open('files');
  $('refreshSetting').focus();
});
$('zoomReset').addEventListener('click', animateFit);
$('zoomIn').addEventListener('click', () => zoomBy(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.25));
$('zoomOut').addEventListener('click', () => zoomBy(viewport.clientWidth / 2, viewport.clientHeight / 2, 1 / 1.25));
layoutSel.addEventListener('change', () => setLayoutValue(layoutSel.value));
// 窗口控制
$('winMin').addEventListener('click', () => window.api.win.minimize());
$('winMax').addEventListener('click', () => window.api.win.maxtoggle());
window.api.win.onCanRestore(canRestore => {
  const button = $('winMax');
  $('maximizeIcon').toggleAttribute('hidden', canRestore);
  $('restoreIcon').toggleAttribute('hidden', !canRestore);
  button.dataset.i18nTitle = canRestore ? 'restoreWindow' : 'maximize';
  ControlHints.set(button, tr(button.dataset.i18nTitle));
});
$('winClose').addEventListener('click', () => window.api.win.close());

const exportMenu = $('exportMenu');
$('btnExport').addEventListener('click', e => {
  e.stopPropagation(); closeLayoutMenu(); closeCtxMenu(); exportMenu.hidden = !exportMenu.hidden;
});
exportMenu.addEventListener('click', e => {
  const item = e.target.closest('.menu-item');
  if (item) { doExport(item.dataset.fmt); exportMenu.hidden = true; }
});
document.addEventListener('click', () => { exportMenu.hidden = true; closeLayoutMenu(); closeCtxMenu(); });
viewport.addEventListener('wheel', closeCtxMenu, { passive: true });

// 范围搜索标签 ×：取消范围 → 恢复全文搜索（保留高亮锁定）
$('scopeX').addEventListener('click', e => {
  e.stopPropagation();
  const t = activeTab();
  if (t?.searchScope) HistoryUI.selectPaths(t, t.searchScope, 'unscope');
});

let searchTimer = null;
function applyQuery(t, direction = 1, next = false) {
  clearTimeout(searchTimer);
  searchTimer = null;
  if (!t?.root || t.limitHit || t !== activeTab()) return;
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
function clearWorkspace() {
  clearTimeout(searchTimer); searchTimer = null;
  hideTooltip();
  if (pendingMove && !operation) clearMove();
  exportMenu.hidden = true;
  closeCtxMenu(); closeLayoutMenu();
  const t = activeTab(); if (!t) return;
  if (t.locks.size || t.searchScope) {
    HistoryUI.selectPaths(t, t.searchScope || t.root, 'clearLocks');
    return;
  }
  const had = t.search || t.searchFocus;
  searchInput.value = ''; $('searchClear').hidden = true;
  t.query = t.search = ''; t.searchFocus = null;
  if (had) render();
}
document.addEventListener('keydown', e => {
  if (renameDialog.open || $('settingsDialog').open || e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
  if (e.key === 'Escape') {
    if (!$('helpPanel').hidden) { setHelp(false); $('helpButton').focus(); return; }
    if (!ctxMenu.hidden || !layoutMenu.hidden || !exportMenu.hidden) {
      closeCtxMenu(); closeLayoutMenu(); exportMenu.hidden = true; return;
    }
    searchInput.blur();
    if (pendingMove && !operation) { clearMove(); return; }
  }
  Preferences.dispatch(e);
});

/* 拖放 —— 空白标签则填入，否则新开标签 */
let dragDepth = 0;
function hasDroppedFiles(e) { return e.dataTransfer?.types.includes('Files'); }
window.addEventListener('dragenter', (e) => { if (document.querySelector('dialog[open]') || !hasDroppedFiles(e)) return; e.preventDefault(); dragDepth++; dropOverlay.hidden = false; });
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('dragleave', (e) => { if (!dragDepth) return; e.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; dropOverlay.hidden = true; } });
window.addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0; dropOverlay.hidden = true;
  if (document.querySelector('dialog[open]')) return;
  const files = e.dataTransfer.files; if (!files || !files.length) return;
  for (const f of files) { let p = null; try { p = window.api.pathForFile(f); } catch (_) {} if (!p && f.path) p = f.path; if (p) loadIntoTarget(p); }
});

let resizeFrame = null, lastWidth, lastHeight;
window.addEventListener('resize', () => {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = null;
    const w = viewport.clientWidth, h = viewport.clientHeight;
    closeCtxMenu();
    const dx = (w - lastWidth) / 2, dy = (h - lastHeight) / 2;
    for (const tab of tabs) {
      if (!tab.transform) continue;
      const bounds = tab._layout?.bounds ?? tab.savedBounds;
      const oldFit = bounds && computeFit({ bounds }, lastWidth, lastHeight);
      const fits = view => oldFit && Math.abs(view.scale - oldFit.scale) < .002 &&
        Math.abs(view.tx - oldFit.tx) < 2 && Math.abs(view.ty - oldFit.ty) < 2;
      const resizeView = view => fits(view) ? computeFit({ bounds }, w, h) :
        { ...view, tx: view.tx + dx, ty: view.ty + dy };
      tab.transform = resizeView(tab.transform);
      if (tab.target) tab.target = resizeView(tab.target);
      if (tab.searchReturn) tab.searchReturn = resizeView(tab.searchReturn);
    }
    if (activeTab()?._layout) renderScene();
    lastWidth = w; lastHeight = h;
    positionTooltip();
    placeRenameEditor();
  });
});

(function init() {
  let ms = 0, limit = DEFAULT_SCAN_LIMIT;
  try {
    ms = Number(localStorage.getItem('ft-auto')) || 0;
    limit = normalizeScanLimit(localStorage.getItem('ft-scan-limit')) || DEFAULT_SCAN_LIMIT;
  } catch {}
  setAutoRefresh(ms);
  setScanLimit(limit, false);
  Preferences.init();
  // The first tab bar is mounted during initialization and changes the viewport height.
  lastWidth = viewport.clientWidth;
  lastHeight = viewport.clientHeight;
})();
