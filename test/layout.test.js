'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'layout.js'), 'utf8');
const layout = vm.runInNewContext(code + '\nTreeLayout', {
  PAD: 60, NODE_H: 34, HGAPX: 66, VGAP: 48, VLEVEL: 100, RING: 128, MIN_ARC: 116,
  nodeWidth: n => n._userW || 200,
});
function fixture(size) {
  const children = Array.from({ length: size }, (_, i) => ({ _userW: i % 23 === 0 ? 440 : 200 }));
  const branch = { isDir: true, _open: true, children };
  return { isDir: true, _open: true, children: [branch, {}] };
}
const modes = ['h', 'v', 'radial'];

test('projections preserve visible order, root direction, search expansion and custom widths', () => {
  const root = fixture(20), branch = root.children[0];
  branch._open = false;
  const collapsed = layout.prepare(root);
  assert.equal(collapsed.nodes.length, 3);
  const plan = layout.prepare(root, new Set([branch]));
  assert.equal(plan.nodes.length, 23);
  const h = layout.project(plan, 'h'), v = layout.project(plan, 'v');
  assert.equal(layout.project(plan, 'h'), h);
  assert.ok(h.x[0] < h.x[1] && h.x[1] < h.x[2]);
  assert.ok(v.y[0] > v.y[1] && v.y[1] > v.y[2]);
  assert.equal(v.x[3] - v.x[2], 440 / 2 + 200 / 2 + 66);
  assert.equal(v.y[0], layout.project(collapsed, 'v').y[0]);
  assert.equal(branch._open, false);
});

test('viewport blocks agree with full intersection tests at both sides of the sampling threshold', () => {
  for (const count of [3999, 4000, 4001, 22000]) {
    const root = fixture(count - 3), plan = layout.prepare(root);
    for (const mode of modes) {
      const view = layout.project(plan, mode);
      assert.equal(view.dense, count > 4000);
      for (const k of [0, 127, 128, 251, count - 1]) {
        const x = view.x[k], y = view.y[k];
        const rect = { l: x - 600, r: x + 200, t: y - 200, b: y + 500 };
        const actual = [];
        layout.visitRect(view, rect, n => actual.push(n._seq));
        const expected = [];
        plan.nodes.forEach((n, i) => {
          if (view.x[i] + n._tw / 2 >= rect.l && view.x[i] - n._tw / 2 <= rect.r &&
              view.y[i] + 17 >= rect.t && view.y[i] - 17 <= rect.b) expected.push(i);
        });
        assert.deepEqual(actual, expected);
      }
    }
  }
});

test('drag and undo update cached views, including offscreen nodes and extreme bounds', () => {
  const root = fixture(5000), plan = layout.prepare(root);
  const views = modes.map(mode => layout.project(plan, mode)), n = plan.nodes[4097];
  const initial = views.map(view => ({ x: view.x[n._seq], y: view.y[n._seq], bounds: { ...view.bounds } }));
  for (const distance of [48000000, -1200, 0]) {
    n._dx = distance; n._dy = -distance;
    layout.reposition(views[1], n, () => { n._tx = n._bx + n._dx; n._ty = n._by + n._dy; });
    for (const [k, view] of views.entries()) {
      layout.resolve(view, n);
      assert.ok(Math.abs(n._tx - initial[k].x - distance) < .0001);
      assert.ok(Math.abs(n._ty - initial[k].y + distance) < .0001);
      const { left, top, width, height } = view.bounds;
      assert.ok(n._tx >= left && n._tx < left + width && n._ty >= top && n._ty < top + height);
      if (distance === 0) assert.deepEqual({ ...view.bounds }, initial[k].bounds);
    }
  }
});

test('a gesture cancelled by collapse cannot change the next card at the old index', () => {
  const root = fixture(4);
  const before = layout.prepare(root);
  const old = before.nodes[2];
  root.children[0]._open = false;
  const after = layout.project(layout.prepare(root), 'h');
  assert.notEqual(old, after.nodes[old._seq]);
  layout.reposition(after, old, () => assert.fail('stale gesture'));
});
