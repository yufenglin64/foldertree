'use strict';

// Electron takes rectangles in logical pixels. Merge adjoining scanlines with
// the same inset, so resizing never requires a full-window bitmap or overlay.
function windowShape(width, height, radius = 12) {
  const r = Math.min(radius, Math.floor(Math.min(width, height) / 2));
  const top = [];
  let y = 0;
  for (; y < r; y++) {
    const dy = r - y - 0.5;
    const x = Math.round(r - Math.sqrt(r * r - dy * dy));
    if (!x) break;
    const last = top.at(-1);
    if (last?.x === x) last.height++;
    else top.push({ x, y, width: width - 2 * x, height: 1 });
  }
  const bottom = top.map(row => ({ ...row, y: height - row.y - row.height })).reverse();
  // An empty region can make an X11 window invisible. Maximized windows need
  // one explicit rectangle covering the whole surface.
  return [...top, { x: 0, y, width, height: height - 2 * y }, ...bottom];
}

function attachWindowShape(win, screen) {
  // macOS rounds frameless windows natively.
  if (process.platform === 'darwin' || typeof win.setShape !== 'function') return;
  let last, unsupported = false;
  function update() {
    if (unsupported || win.isDestroyed() || win.isMinimized()) return;
    const bounds = win.getBounds();
    const { width, height } = bounds;
    if (width <= 0 || height <= 0) return;
    const scale = screen.getDisplayMatching(bounds).scaleFactor;
    const square = win.isMaximized() || win.isFullScreen();
    const key = [width, height, scale, square].join('/');
    if (key === last) return;
    try {
      win.setShape(windowShape(width, height, square ? 0 : 12));
      last = key;
    } catch (error) {
      // Some window managers don't support custom regions.
      unsupported = true;
      console.warn('Window shape unavailable', error.message);
    }
  }
  for (const event of ['resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore']) {
    win.on(event, update);
  }
  screen.on('display-metrics-changed', update);
  win.once('closed', () => screen.removeListener('display-metrics-changed', update));
  update();
}

module.exports = { windowShape, attachWindowShape };
