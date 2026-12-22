'use strict';

// History belongs to the open folder in each tab. Entries contain paths and changed coordinates,
// never DOM elements, complete trees or file contents.
const HistoryUI = (() => {
  function nextEntry(redo) {
    const t = activeTab();
    if (!t?.root || t.limitHit || t.loading || t.dirty) return;
    return (redo ? t.history.future : t.history.past).at(-1);
  }
  const labels = { copy: 'copyItem', move: 'moveItem', rename: 'renameItem', trash: 'trashItem',
    lock: 'lockPath', unlock: 'unlockPath', scope: 'searchUnderFolder', unscope: 'cancelScopeSearch', clearLocks: 'clearLocks',
    position: 'moveCard', width: 'resizeCard', reset: 'resetPosition' };
  const buttons = { undo: document.getElementById('btnUndo'), redo: document.getElementById('btnRedo') };

  function sync() {
    for (const [id, button] of Object.entries(buttons)) {
      const entry = nextEntry(id === 'redo');
      const cancel = pendingMove && pendingMove.tabId === activeId && id === 'undo';
      const detail = entry && !cancel ? tr(labels[entry.action]) + ' · ' + basename(entry.to) : '';
      ControlHints.set(button, cancel ? tr('cancelMove') : tr(id), detail);
      button.disabled = !!operation || (!cancel && (!!pendingMove || !entry));
    }
  }

  // Snapshot only non-default cards, without retaining nodes, DOM or layouts.
  function rememberBranch(t, entry, root) {
    if (!root) return;
    const cards = new Map();
    function visit(n) {
      if (n._open || n._dx || n._dy || n._userW) {
        cards.set(n.path, { _dx: n._dx, _dy: n._dy, _userW: n._userW, _open: n._open });
      }
      n.children?.forEach(visit);
    }
    visit(root);
    const paths = [...t.locks].map(n => n.path).filter(path => insidePath(root.path, path));
    entry.branch = { root: root.path, cards, paths, scope: paths.includes(t.searchScope?.path) ? t.searchScope.path : null };
  }

  function discard(t, entries) {
    const ids = entries.filter(entry => entry.id).map(entry => entry.id);
    if (ids.length) window.api.discardHistory(t.id, ids);
  }

  function record(t, entry) {
    const { past, future } = t.history;
    discard(t, future);
    future.length = 0;
    if (entry) {
      if (entry.action === 'trash') rememberBranch(t, entry, findTreeNode(t.root, entry.from));
      past.push(entry);
      if (past.length > 50) discard(t, [past.shift()]);
    }
    sync();
  }

  function canvas(t, node, action, changes) {
    if (!changes.length || operation) return;
    record(t, { to: node.path, changes, action });
  }

  // Keep only the paths affected by this action. In particular, choosing a
  // search scope on an already locked folder must not unlock it on undo.
  let searchEntry = null;
  const search = document.getElementById('search');
  for (const event of ['input', 'blur']) search.addEventListener(event, () => { searchEntry = null; });

  function acceptsScopeKey(id) {
    const entry = nextEntry(id === 'redo');
    return !!searchEntry && entry === searchEntry && entry.tabId === activeId;
  }

  function selectPaths(t, node, action) {
    if (operation || !t?.root || t !== activeTab()) return;
    const before = t.searchScope?.path || null;
    let after = before, add = [], remove = [];
    if (action === 'clearLocks') {
      after = null;
      remove = Array.from(t.locks, n => n.path);
    } else if (action === 'unscope') {
      after = null;
    } else if (action === 'unlock') {
      remove = [node.path];
      if (node === t.searchScope) after = null;
    } else {
      if (!t.locks.has(node)) add = [node.path];
      after = node.path;
    }
    if (before !== after || add.length || remove.length) {
      const selection = { add, remove, before, after };
      if (action === 'clearLocks') selection.query = t.query || t.search || '';
      const entry = { tabId: t.id, action, to: node.path, selection };
      if (!applySelection(t, selection, true, node)) return;
      record(t, entry);
    }
    if (action === 'scope') {
      search.focus();
      // Only this new scope may consume Undo while the input is focused.
      // Typing or leaving it immediately restores native text editing.
      const last = t.history.past.at(-1);
      searchEntry = last?.action === 'scope' && last.tabId === t.id && last.to === node.path ? last : null;
    }
  }

  function applySelection(t, selection, forward, known) {
    const { add, remove, before, after, query } = selection;
    const scopePath = forward ? after : before;
    const resolve = path => known?.path === path ? known : findTreeNode(t.root, path);
    const scope = scopePath && resolve(scopePath);
    const restore = (forward ? add : remove).map(resolve);
    if ((scopePath && !scope) || restore.some(n => !n)) return false;
    const drop = new Set(forward ? remove : add);
    if (drop.size) for (const n of t.locks) if (drop.has(n.path)) t.locks.delete(n);
    for (const n of restore) t.locks.add(n);
    t.searchScope = scope || null;
    // A match in the old scope can still be a match in the wider search.
    // Keep the text, but retire its focused path and any delayed jump to it.
    clearTimeout(searchTimer); searchTimer = null;
    if (t.searchFocus && t.target) stopCamera(t);
    t.searchFocus = t.hoverNode = null;
    t._matchIdx = -1;
    if (query !== undefined && search.value === (forward ? query : '')) {
      search.value = t.query = forward ? '' : query;
      t.search = t.query.trim().toLowerCase();
      $('searchClear').hidden = !t.query;
    }
    updateScopeChip(t);
    if (t.search || t.searchState?.term || t.sampled) render({ animate: true });
    else applyHighlight(t);
    return true;
  }

  function clearTab(t) {
    t.pendingBranch = null;
    t.history.past.length = t.history.future.length = 0;
    if (searchEntry?.tabId === t.id) searchEntry = null;
    window.api.discardHistory(t.id);
    sync();
  }

  // Moving into another tree isn't an undo step. Forget only records that
  // pointed to the departed subtree. Other edits and redo in both tabs remain.
  function leaveTree(id, path) {
    const t = tabs.find(tab => tab.id === id);
    if (!t) return;
    const removed = [];
    for (const stack of [t.history.past, t.history.future]) {
      const undo = stack === t.history.past;
      // Follow the departed paths in the order these steps would be replayed.
      // A rename changes the spelling, a copy starts a separate item.
      let missing = [path];
      const affected = item => item && missing.some(root => insidePath(root, item));
      for (let i = stack.length - 1; i >= 0 && missing.length; i--) {
        const entry = stack[i], selection = entry.selection;
        let drop = affected(entry.to);
        if (selection) {
          if (affected(selection.before)) selection.before = null;
          if (affected(selection.after)) selection.after = null;
          selection.add = selection.add.filter(item => !affected(item));
          selection.remove = selection.remove.filter(item => !affected(item));
          if (entry.action === 'clearLocks' && selection.remove.length) {
            if (drop) entry.to = t.path;
            drop = false;
          }
        } else if (entry.changes) {
          entry.changes = entry.changes.filter(change => !affected(change.path));
          drop = !entry.changes.length;
        } else if (entry.action === 'rename' || entry.action === 'move') {
          const from = undo ? entry.to : entry.from, to = undo ? entry.from : entry.to;
          drop = affected(from) || affected(to);
          missing = missing.map(root => insidePath(from, root) ? to + root.slice(from.length) : root);
          if (drop && !affected(to)) missing.push(to);
        } else if (entry.action === 'copy' || entry.action === 'trash') {
          // An earlier deletion or a future copy can legitimately reuse this name.
          const disappears = undo === (entry.action === 'copy');
          if (!disappears && missing.some(root => pathKey(root) === pathKey(entry.to))) drop = false;
          missing = missing.filter(root => !insidePath(entry.to, root));
        }
        if (drop) removed.push(...stack.splice(i, 1));
      }
    }
    discard(t, removed);
    sync();
  }

  function applyCanvas(t, entry, redo) {
    if (entry.selection) return applySelection(t, entry.selection, redo);
    const edits = entry.changes.map(change => [findTreeNode(t.root, change.path), redo ? change.after : change.before]);
    if (edits.some(([n]) => !n)) return false;
    const single = edits.length === 1 ? edits[0][0] : null;
    for (const [node, values] of edits) Object.assign(node, values);
    // Only the block containing this card needs to be indexed again.
    if (single && entry.action === 'position' && !t._lraf && t._layout.nodes[single._seq] === single) {
      TreeLayout.reposition(t._layout, single, () => {
        single._tx = single._bx + single._dx;
        single._ty = single._by + single._dy;
      });
      startLayoutTween(t, [single]);
    } else render({ relayout: true, animate: true });
    return true;
  }

  function complete(t, entry, redo, noReverse = false) {
    const { past, future } = t.history;
    const source = redo ? future : past, dest = redo ? past : future;
    source.pop();
    if (noReverse) dest.length = 0;
    else dest.push(entry);
    sync();
  }

  function message(code) {
    return { CHANGED: 'historyChanged', HISTORY_GONE: 'historyGone', EEXIST: 'exists',
      ENOTEMPTY: 'exists', ENOENT: 'historyMissing', EACCES: 'denied', EPERM: 'denied',
      ENOSPC: 'fullDisk', OUTSIDE_ROOT: 'historyChanged' }[code] || 'historyFailed';
  }

  async function replay(t, entry, redo) {
    const { action: original, id } = entry;
    const action = original === 'copy' ? (redo ? 'restore' : 'trash') :
      original === 'trash' ? (redo ? 'trash' : 'restore') : original;
    const move = action === 'move', restore = action === 'restore', trash = action === 'trash';
    const reverse = !redo && original !== 'copy';
    const source = redo && original !== 'copy' ? entry.from : entry.to;
    const parent = reverse ? entry.fromParent : entry.toParent;
    if (entry.fromRoot !== t.path || entry.toRoot !== t.path) {
      Notices.action('historyGone', {}, 'warning');
      return;
    }
    const op = operation = { action, source, parent, tabId: t.id };
    sync();
    const detail = { actionKey: labels[original], name: basename(source) };
    Notices.transfer(redo ? 'redoing' : 'undoing', detail, 'progress');
    let committed = false, carryTimer;
    try {
      const node = !restore ? sourceInView(t, source, true) : null;
      let cut = Promise.resolve(), origin;
      if (node && (trash || move)) {
        frameBranch(t, node);
        origin = Branch.snapshot(t, node);
        const sever = () => { op.cutPath = source; syncBranchState(); };
        cut = trash ? Branch.cutForTrash(t, node, sever) : Branch.cut(t, node, sever);
      }
      const limit = scanLimit, hidden = showHidden;
      const initial = t.root, serial = t.scanSerial;
      const flight = {};
      if (origin && move) {
        cut.then(() => {
          carryTimer = setTimeout(() => {
            if (operation !== op || activeTab() !== t) return;
            const target = findTreeNode(t.root, parent);
            if (!target || t._layout?.nodes[target._seq] !== target) return;
            op.hiddenPath = source;
            syncBranchState();
            TreeLayout.resolve(t._layout, target);
            Branch.carry(t, target, origin, flight);
          }, 65);
        });
      }
      const [result] = await Promise.all([
        transferItem({ action: redo ? 'redo' : 'undo', id, sourceRoot: t.path, view: { showHidden: hidden, maxNodes: limit,
          treeSignature: node?.treeSignature } }).catch(() => ({ error: 'EIO' })), cut,
      ]);
      clearTimeout(carryTimer);
      if (!result?.path) {
        op.hiddenPath = null;
        syncBranchState();
        if (origin && activeTab() === t) await Branch.repair(t, node, () => { op.cutPath = null; syncBranchState(); });
        Notices.transfer(message(result?.error), {}, 'error');
        return;
      }

      if (trash && node) rememberBranch(t, entry, node);
      if (restore) t.pendingBranch = entry.branch;
      complete(t, entry, redo, result.noReverse);
      committed = true;
      if (trash && origin && activeTab() === t) {
        op.hiddenPath = source;
        syncBranchState();
        await Branch.fall(t, node, origin);
      }
      op.cutPath = null;
      if (move || restore) op.hiddenPath = op.arrivalPath = result.path;
      const canPatch = activeTab() === t && t.root === initial && t.scanSerial === serial &&
        !t.loading && !t.dirty && !t.pathChanges && hidden === showHidden && limit === scanLimit;
      const selected = canPatch && (move || restore ? findTreeNode(initial, parent) : node);
      const src = { source };
      invalidateTransfers(action, src, parent, result);
      renderTabs();
      if (!(selected && applyTransferView(t, selected, src, action, result))) {
        const active = activeTab();
        if (active?.dirty) await loadTab(active, active === t && !trash ? result.path : null);
      }
      if (activeTab() === t && op.arrival?._parent) {
        if (move && origin && !result.sourceRetained) {
          await Branch.travel(t, op.arrival, origin, flight);
          op.hiddenPath = null;
          op.cutPath = result.path;
          syncBranchState();
          await Branch.repair(t, op.arrival, () => { op.cutPath = null; syncBranchState(); });
        } else if (restore || move) await Branch.grow(t, op.arrival, {});
      }
      if (result.sourceRetained) Notices.transfer('retained', { path: result.path }, 'warning');
      else if (result.noReverse) Notices.transfer('historyUnavailable', {}, 'warning');
      else Notices.transfer(redo ? 'redone' : 'undone', detail);
    } catch {
      // A completed file operation cannot be retried just because painting failed.
      if (committed && activeTab() === t) await loadTab(t);
      Notices.transfer(committed ? 'historyRefresh' : 'historyFailed', {}, 'warning');
    } finally {
      clearTimeout(carryTimer);
      Branch.stop();
      operation = null;
      syncBranchState();
      sync();
    }
  }

  function run(redo) {
    if (operation || nodeGesture || renameDialog.open || $('settingsDialog').open) return;
    if (pendingMove) { if (!redo && pendingMove.tabId === activeId) clearMove(); return; }
    const t = activeTab(), entry = nextEntry(redo);
    if (!entry) return;
    hideTooltip(); closeCtxMenu(); closeLayoutMenu(); exportMenu.hidden = true;
    if (entry.changes || entry.selection) {
      if (!applyCanvas(t, entry, redo)) {
        // An external change invalidated this view edit. Don't run another step on the same click.
        (redo ? t.history.future : t.history.past).pop();
        if (entry === searchEntry) searchEntry = null;
        sync();
        Notices.action('viewHistoryMissing', {}, 'warning');
        return;
      }
      if (!redo && entry === searchEntry && !search.value) search.blur();
      complete(t, entry, redo);
      Notices.action(redo ? 'redone' : 'undone', { actionKey: labels[entry.action], name: basename(entry.to) });
    } else return replay(t, entry, redo);
  }

  buttons.undo.addEventListener('click', () => run(false));
  buttons.redo.addEventListener('click', () => run(true));
  return { record, canvas, sync, clearTab, leaveTree, selectPaths, acceptsScopeKey };
})();
