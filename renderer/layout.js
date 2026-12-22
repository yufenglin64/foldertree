'use strict';

// A change of direction keeps the same expanded tree. Keep the topology and the
// three projections together so expanding, resizing or reloading discards them all.
const TreeLayout = (() => {
  const BLOCK = 128;
  const DENSE = 4000;
  let projection = 0;
  function prepare(root, searchOpen) {
    const nodes = [], widths = [], offsets = new Map();
    // Keep the hot projection inputs together. Reading hundreds of thousands
    // of file records for each pass is expensive even before painting.
    const order = [], vertical = [], half = [], levels = [], ranks = [];
    let leaves = 0, cursor = 0;
    function visit(n, depth, parent) {
      const index = n._seq = nodes.length;
      nodes.push(n);
      n._depth = depth; n._parent = parent; n._tw = nodeWidth(n);
      widths[depth] = Math.max(widths[depth] || 0, n._tw);
      order.push(0); vertical.push(0); half.push(n._tw / 2);
      levels.push(depth); ranks.push(n.isDir ? 1 : 2);
      if (n._dx || n._dy) offsets.set(n._seq, [n._dx || 0, n._dy || 0]);
      const kids = n.isDir && (n._open || searchOpen?.has(n)) && n.children?.length ? n.children : null;
      n._kids = kids || EMPTY;
      if (!kids) {
        order[index] = leaves++;
        vertical[index] = cursor + n._tw / 2;
        cursor += n._tw + HGAPX;
      } else {
        for (const k of kids) visit(k, depth + 1, n);
        const first = kids[0]._seq, last = kids[kids.length - 1]._seq;
        order[index] = (order[first] + order[last]) / 2;
        vertical[index] = (vertical[first] + vertical[last]) / 2;
      }
    }
    visit(root, 0, null);
    const columns = [0];
    for (let d = 1; d < widths.length; d++) columns[d] = columns[d - 1] + widths[d - 1] + HGAPX;
    return { nodes, leaves, columns, offsets, order, vertical, half, levels, ranks, views: new Map() };
  }
  const EMPTY = Object.freeze([]);

  function project(plan, mode) {
    if (plan.views.has(mode)) return plan.views.get(mode);
    const { nodes, columns, leaves, order, levels, half, vertical } = plan, size = nodes.length;
    const x = new Float64Array(size), y = new Float64Array(size);
    if (mode === 'h') {
      for (let i = 0; i < size; i++) {
        x[i] = columns[levels[i]] + half[i];
        y[i] = order[i] * VGAP;
      }
    } else if (mode === 'v') {
      for (let i = 0; i < size; i++) {
        x[i] = vertical[i];
        y[i] = -levels[i] * VLEVEL;
      }
    } else {
      const step = Math.max(RING, leaves * MIN_ARC / (2 * Math.PI) / Math.max(1, columns.length - 1));
      for (let i = 0; i < size; i++) {
        const angle = order[i] / leaves * Math.PI * 2;
        const jitter = Math.sin(order[i] * 12.9898 + levels[i] * 78.233) * 43758.5453;
        const radius = levels[i] * step * (.8 + (jitter - Math.floor(jitter)) * .4);
        x[i] = Math.cos(angle) * radius;
        y[i] = Math.sin(angle) * radius;
      }
      if (size <= DENSE) relaxOverlap(nodes, x, y);
    }
    let left = Infinity, top = Infinity;
    for (let i = 0; i < size; i++) {
      left = Math.min(left, x[i] - half[i]);
      top = Math.min(top, y[i]);
    }
    // Keep the vertical root stationary as children grow upwards.
    const ox = PAD - left, oy = PAD + 30 - (mode === 'v' ? 0 : top);
    for (let i = 0; i < size; i++) { x[i] += ox; y[i] += oy; }
    for (const [i, delta] of plan.offsets) { x[i] += delta[0]; y[i] += delta[1]; }
    const layout = { id: ++projection, plan, nodes, x, y, blocks: [], dense: size > DENSE };
    for (let i = 0; i < size; i += BLOCK) indexBlock(layout, i);
    bounds(layout);
    plan.views.set(mode, layout);
    return layout;
  }

  // Siblings are adjacent in depth-first order for all three projections. Bound
  // short runs instead of sorting the whole tree again for every direction.
  function indexBlock({ nodes, plan, x, y, blocks }, start) {
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    const end = Math.min(nodes.length, start + BLOCK);
    for (let i = start; i < end; i++) {
      const half = plan.half[i];
      l = Math.min(l, x[i] - half); r = Math.max(r, x[i] + half);
      t = Math.min(t, y[i]); b = Math.max(b, y[i]);
    }
    blocks[start / BLOCK] = { l, r, t: t - NODE_H / 2, b: b + NODE_H / 2, start, end };
  }
  function bounds(layout) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const block of layout.blocks) {
      left = Math.min(left, block.l); right = Math.max(right, block.r);
      top = Math.min(top, block.t); bottom = Math.max(bottom, block.b);
    }
    const padY = PAD + 30 - NODE_H / 2;
    layout.bounds = { left: left - PAD, top: top - padY, width: right - left + 2 * PAD, height: bottom - top + 2 * padY };
  }
  function visitRect(layout, rect, visit) {
    const { nodes, x, y } = layout;
    const low = rect.t - NODE_H / 2, high = rect.b + NODE_H / 2;
    for (const block of layout.blocks) {
      if (block.l > rect.r || block.r < rect.l || block.b < rect.t || block.t > rect.b) continue;
      if (block.l >= rect.l && block.r <= rect.r && block.t >= rect.t && block.b <= rect.b) {
        for (let i = block.start; i < block.end; i++) {
          if (visit(nodes[i], x[i], y[i], i) === false) return;
        }
        continue;
      }
      for (let i = block.start; i < block.end; i++) {
        if (y[i] < low || y[i] > high) continue;
        const half = layout.plan.half[i];
        if (x[i] + half >= rect.l && x[i] - half <= rect.r && visit(nodes[i], x[i], y[i], i) === false) return;
      }
    }
  }
  function sync(layout, n) {
    const i = n._seq, delta = layout.plan.offsets.get(i);
    n._tx = layout.x[i]; n._ty = layout.y[i];
    n._bx = n._tx - (delta?.[0] || 0); n._by = n._ty - (delta?.[1] || 0);
  }
  // Full overviews sample only a few hundred cards. Resolve object coordinates
  // for those cards, their parents and explicit interactions on demand.
  function resolve(layout, n) {
    if (!layout?.dense || !n || n._projection === layout.id || layout.nodes[n._seq] !== n) return;
    sync(layout, n);
    n._cx = n._tx; n._cy = n._ty; n._w = n._tw;
    n._projection = layout.id;
  }
  function reposition(layout, n, place) {
    if (layout.nodes[n._seq] !== n) return;
    resolve(layout, n);
    const { plan } = layout, i = n._seq;
    const old = plan.offsets.get(i) || [0, 0];
    sync(layout, n);
    place();
    const dx = n._tx - n._bx, dy = n._ty - n._by;
    if (dx || dy) plan.offsets.set(i, [dx, dy]);
    else plan.offsets.delete(i);
    for (const view of plan.views.values()) {
      view.overview = null;
      view.x[i] += dx - old[0]; view.y[i] += dy - old[1];
      indexBlock(view, i - i % BLOCK);
      bounds(view);
    }
  }
  // At most 4000 nodes are relaxed. Even the deepest ring spans fewer
  // than 65536 cells, so neighbouring buckets can use integer keys.
  function relaxOverlap(nodes, x, y) {
    const CELL = 220, ROW = 65536, rounds = nodes.length > 900 ? 6 : 28;
    const grid = new Map(), next = new Int32Array(nodes.length);
    for (let it = 0; it < rounds; it++) {
      grid.clear();
      for (let i = nodes.length - 1; i >= 0; i--) {
        const key = Math.floor(x[i] / CELL) * ROW + Math.floor(y[i] / CELL);
        next[i] = grid.get(key) ?? -1;
        grid.set(key, i);
      }
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        const key = Math.floor(x[i] / CELL) * ROW + Math.floor(y[i] / CELL);
        for (let dx = -ROW; dx <= ROW; dx += ROW) for (let dy = -1; dy <= 1; dy++) {
          for (let j = grid.get(key + dx + dy) ?? -1; j >= 0; j = next[j]) {
            if (j <= i) continue;
            const gapX = x[j] - x[i], gapY = y[j] - y[i];
            const ox = (nodes[i]._tw + nodes[j]._tw) / 2 + 12 - Math.abs(gapX);
            const oy = NODE_H + 10 - Math.abs(gapY);
            if (ox <= .2 || oy <= .2) continue;
            moved = true;
            if (ox < oy) { const p = ox / 2 * (gapX >= 0 ? 1 : -1); if (i) x[i] -= p; x[j] += p; }
            else { const p = oy / 2 * (gapY >= 0 ? 1 : -1); if (i) y[i] -= p; y[j] += p; }
          }
        }
      }
      if (!moved) break;
    }
  }
  return { prepare, project, visitRect, sync, resolve, reposition };
})();
