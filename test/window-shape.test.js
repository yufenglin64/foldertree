'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { EventEmitter } = require('node:events');
const { windowShape, attachWindowShape } = require('../lib/window-shape');

test('corner regions are symmetric and cover every scanline without gaps', () => {
  for (const [width, height] of [[720,500],[1325,853],[1920,1080],[2560,1440]]) {
    const shape = windowShape(width, height);
    assert.ok(shape.length <= 25 && shape[0].x > 0);
    let y = 0;
    for (const [i, row] of shape.entries()) {
      assert.equal(row.y, y);
      assert.ok(row.width > 0 && row.height > 0);
      assert.equal(row.width + 2 * row.x, width);
      assert.equal(row.x, shape.at(-1 - i).x);
      assert.equal(row.height, shape.at(-1 - i).height);
      y += row.height;
    }
    assert.equal(y, height);
    assert.equal(shape[Math.floor(shape.length / 2)].width, width);
    assert.deepEqual(windowShape(width, height, 0), [{ x: 0, y: 0, width, height }]);
  }
});

test('resize, zoom and restore update the region without reapplying it for every move',
  { skip: process.platform === 'darwin' }, () => {
    const calls = [], win = new EventEmitter(), screen = new EventEmitter();
    let width = 820, full = false, max = false, scaleFactor = 1;
    screen.getDisplayMatching = () => ({ scaleFactor });
    Object.assign(win, {
      isDestroyed: () => false, isMinimized: () => false, isMaximized: () => max, isFullScreen: () => full,
      getBounds: () => ({ x: 0, y: 0, width, height: 600 }), setShape: shape => calls.push(shape),
    });
    attachWindowShape(win, screen);
    win.emit('move'); win.emit('resize');
    assert.equal(calls.length, 1);
    width = 1031;
    win.emit('resize');
    assert.deepEqual(calls.at(-1), windowShape(width, 600));
    scaleFactor = 1.5;
    win.emit('move');
    assert.equal(calls.length, 3);
    max = true;
    win.emit('maximize');
    assert.deepEqual(calls.at(-1), windowShape(width, 600, 0));
    max = false;
    win.emit('unmaximize');
    assert.deepEqual(calls.at(-1), windowShape(width, 600));
    full = true;
    win.emit('enter-full-screen');
    assert.equal(calls.at(-1).length, 1);
    full = false;
    win.emit('leave-full-screen');
    assert.deepEqual(calls.at(-1), windowShape(width, 600));
    win.emit('closed');
    assert.equal(screen.listenerCount('display-metrics-changed'), 0);
  });
