'use strict';

// Branch geometry lives in tree coordinates. Tools and moving cards are drawn in viewport
// coordinates so a cut stays on its branch while panning, and the tools stay legible at any zoom.
const Branch = (() => {
  const layer = document.getElementById('branchMotion');
  const ink = layer.querySelector('.motion-ink'), cards = layer.querySelector('.motion-cards');
  const tools = layer.querySelector('.motion-tools');
  const joint = .46;
  const lerp = (a, b, k) => a + (b - a) * k;
  const between = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  const ease = k => k * k * (3 - 2 * k);
  const part = (k, start, end) => Math.max(0, Math.min(1, (k - start) / (end - start)));
  let current = null;

  function curve(t, parent, child) {
    const a = [parent._cx, parent._cy], b = [child._cx, child._cy];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const dots = t.transform?.scale < DOT_SCALE;
    const radius = (t.dotSize || 24) / 2;
    const h = dots ? radius : NODE_H / 2;
    const aw = dots ? radius : parent._w / 2, bw = dots ? radius : child._w / 2;
    if (t.layout === 'radial') {
      const distance = Math.hypot(dx, dy);
      const contact = w => distance === 0 ? 0 : dots ? radius / distance : Math.min(dx ? w / Math.abs(dx) : Infinity, dy ? h / Math.abs(dy) : Infinity);
      const start = between(a, b, contact(aw)), end = between(b, a, contact(bw));
      return [start, between(start, end, 1 / 3), between(start, end, 2 / 3), end];
    }
    if (t.layout === 'v') {
      const inset = Math.sign(dy) * h;
      a[1] += inset; b[1] -= inset;
      const middle = (a[1] + b[1]) / 2;
      return [a, [a[0], middle], [b[0], middle], b];
    }
    const sign = Math.sign(dx);
    a[0] += sign * aw;
    b[0] -= sign * bw;
    const middle = (a[0] + b[0]) / 2;
    return [a, [middle, a[1]], [middle, b[1]], b];
  }

  function split(c, k) {
    const a = between(c[0], c[1], k), b = between(c[1], c[2], k), d = between(c[2], c[3], k);
    const ab = between(a, b, k), bd = between(b, d, k), p = between(ab, bd, k);
    return [[c[0], a, ab, p], [p, bd, d, c[3]]];
  }
  function path(c) { return 'M' + c[0] + ' C' + c[1] + ' ' + c[2] + ' ' + c[3]; }
  function at(c, k) {
    const u = 1 - k, a = u * u * u, b = 3 * u * u * k, d = 3 * u * k * k, e = k * k * k;
    return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
  }
  function cutEnds(c, scale) {
    const before = at(c, joint - .05), after = at(c, joint + .05);
    const gap = Math.min(.19, .55 / Math.max(.1, scale * Math.hypot(after[0] - before[0], after[1] - before[1])));
    return [split(c, joint - gap)[0], split(c, joint + gap)[1]];
  }
  // All branch curves are monotone on both axes. Trim exceptionally long ones
  // before painting so a highlighted offscreen branch cannot generate millions of dashes.
  function crossing(c, axis, limit) {
    const p0 = c[0][axis], p1 = c[1][axis], p2 = c[2][axis], p3 = c[3][axis];
    const increasing = p0 < p3;
    let low = 0, high = 1;
    for (let i = 0; i < 36; i++) {
      const k = (low + high) / 2, u = 1 - k;
      const value = u * u * (u * p0 + 3 * k * p1) + k * k * (3 * u * p2 + k * p3);
      if ((value < limit) === increasing) low = k;
      else high = k;
    }
    return (low + high) / 2;
  }

  function visiblePath(c, rect) {
    if (!rect) return path(c);
    const first = c[0], last = c[3];
    if (Math.abs(last[0] - first[0]) > rect.r - rect.l || Math.abs(last[1] - first[1]) > rect.b - rect.t) {
      let enter = 0, leave = 1;
      for (const [axis, low, high] of [[0, rect.l, rect.r], [1, rect.t, rect.b]]) {
        if (Math.max(first[axis], last[axis]) < low || Math.min(first[axis], last[axis]) > high) return '';
        if (first[axis] < low || first[axis] > high) enter = Math.max(enter, crossing(c, axis, first[axis] < low ? low : high));
        if (last[axis] < low || last[axis] > high) leave = Math.min(leave, crossing(c, axis, last[axis] < low ? low : high));
      }
      if (enter >= leave) return '';
      if (leave < 1) c = split(c, leave)[0];
      if (enter > 0) c = split(c, enter / leave)[1];
    }
    for (const point of c) { point[0] -= rect.l; point[1] -= rect.t; }
    return path(c);
  }

  function edge(t, p, n, state) {
    if (state === 'hidden') return '';
    const c = curve(t, p, n);
    // Radial curves have collinear control points. A straight segment is
    // identical and halves the SVG data for a dense overview. Keep the cubic
    // representation for clips, cuts and the travelling tools.
    if (!state && t.layout === 'radial') {
      const rect = t._builtRect, a = c[0], b = c[3];
      if (rect && Math.abs(a[0] - b[0]) <= rect.r - rect.l && Math.abs(a[1] - b[1]) <= rect.b - rect.t) {
        return 'M' + (a[0] - rect.l) + ',' + (a[1] - rect.t) + 'L' + (b[0] - rect.l) + ',' + (b[1] - rect.t);
      }
    }
    if (!state) return visiblePath(c, t._builtRect);
    const [trunk, twig] = cutEnds(c, t.transform.scale);
    const fixed = visiblePath(trunk, t._builtRect);
    return state === 'stump' ? fixed : fixed + ' ' + visiblePath(twig, t._builtRect);
  }

  function frame(t, n) {
    const { tx, ty, scale } = t.transform;
    const screen = ([x, y]) => [tx + x * scale, ty + y * scale];
    return { curve: curve(t, n._parent, n).map(screen), center: screen([n._cx, n._cy]), scale, width: n._w };
  }
  function snapshot(t, n) {
    const card = (n._el?._markup ? n._el : buildNodeEl(t, n, null, false)).cloneNode(true);
    card.classList.remove('branch-hidden', 'move-source', 'path-hi', 'sub-hi', 'dim', 'dragging', 'resizing');
    card.querySelector('.grip')?.remove();
    return { card, tabId: t.id, frame: frame(t, n) };
  }
  function setCard(card, center, scale, width, angle = 0, opacity = 1, dot = scale < DOT_SCALE) {
    if (!card.parentElement) {
      card.style.left = card.style.top = '0';
      cards.append(card);
    }
    if (card._motionDot !== dot) {
      card.classList.toggle('motion-dot', dot);
      if (dot) card.style.setProperty('--dot-size', (activeTab()?.dotSize || 24) + 'px');
      card._motionDot = dot;
    }
    if (card._motionWidth !== width) { card.style.width = width + 'px'; card._motionWidth = width; }
    card.style.opacity = opacity;
    card.style.transform = 'translate(' + center[0] + 'px,' + center[1] + 'px) translate(-50%,-50%) rotate(' + angle + 'deg) scale(' + scale + ')';
  }
  function svg(tag, cls, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    el.setAttribute('class', cls);
    parent.append(el);
    return el;
  }

  function stop() {
    if (!current) return;
    cancelAnimationFrame(current.raf);
    const done = current.done;
    current = null;
    layer.hidden = true;
    delete layer.dataset.phase;
    ink.replaceChildren(); cards.replaceChildren(); tools.replaceChildren();
    done();
  }
  function play(t, phase, ms, makeFrame) {
    stop();
    if (activeTab() !== t || !t?.transform || reducedMotion.matches || document.hidden) return Promise.resolve();
    layer.hidden = false;
    layer.dataset.phase = phase;
    const paint = makeFrame(), start = performance.now();
    return new Promise(done => {
      current = { done, raf: 0 };
      function tick(now) {
        const elapsed = Math.max(0, now - start), k = Math.min(1, elapsed / ms);
        if (activeTab() !== t || document.hidden || reducedMotion.matches) { stop(); return; }
        paint(k, elapsed);
        if (k >= 1) stop();
        else current.raf = requestAnimationFrame(tick);
      }
      tick(start);
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  function tool(markup) {
    const g = svg('g', 'branch-tool', tools);
    g.innerHTML = markup;
    return g;
  }
  const shears = '<g class="jaw lower"><path class="steel" d="M-4,-2 Q12,-5 33,-1 Q28,3 1,3 L-13,9 L-16,5Z"/><ellipse class="handle" cx="-19" cy="7" rx="8" ry="6" transform="rotate(-18 -19 7)"/></g>' +
    '<g class="jaw upper"><path class="steel" d="M-4,2 Q10,4 33,0 Q29,-4 1,-3 L-13,-9 L-16,-5Z"/><ellipse class="handle" cx="-19" cy="-7" rx="8" ry="6" transform="rotate(18 -19 -7)"/></g>' +
    '<circle class="rivet" r="3.1"/><circle fill="#674936" r="1"/>';
  const plaster = '<rect class="tape" x="-29" y="-10" width="58" height="20" rx="8"/>' +
    '<rect class="pad" x="-10" y="-7" width="20" height="14" rx="3"/>' +
    '<path class="weave" d="M-7,-2h14 M-7,2h14 M-4,-4v8 M0,-4v8 M4,-4v8"/>' +
    '<path class="vents" d="M-21,-3h.1m5,0h.1m-3,6h.1 M16,-3h.1m5,0h.1m-3,6h.1"/>';
  function workTool(t, n, repair, change) {
    let changed = false;
    const apply = () => { if (!changed) { changed = true; change(); } };
    if (!n?._parent || !t?.transform) { apply(); return Promise.resolve(); }
    return play(t, repair ? 'repair' : 'cut', repair ? 720 : 620, () => {
      const g = tool(repair ? plaster : shears);
      const upper = g.querySelector('.upper'), lower = g.querySelector('.lower');
      return k => {
        const c = frame(t, n).curve, before = at(c, joint - .02), after = at(c, joint + .02), pos = at(c, joint);
        const tangent = Math.atan2(after[1] - before[1], after[0] - before[0]) * 180 / Math.PI;
        const approach = ease(part(k, 0, .34)), leave = ease(part(k, .74, 1));
        g.style.opacity = Math.min(part(k, 0, .13), 1 - leave);
        if (repair) {
          // Lay the woven pad across the join, press it flat, then lift the tool overlay.
          const press = Math.sin(Math.PI * part(k, .34, .64));
          g.setAttribute('transform', 'translate(' + pos[0] + ',' + (pos[1] - 21 * (1 - approach)) +
            ') rotate(' + (tangent - 23) + ') scale(' + (1.15 + .08 * press) + ',' + (1.15 - .12 * press) + ')');
        } else {
          // The pivot sits behind the cut. Each blade and its handle share a hinge.
          const angle = 22 * (1 - ease(part(k, .33, .53))) + 7 * leave;
          upper.setAttribute('transform', 'rotate(' + -angle + ')');
          lower.setAttribute('transform', 'rotate(' + angle + ')');
          g.setAttribute('transform', 'translate(' + pos + ') rotate(' + (tangent - 57) +
            ') scale(1.22) translate(' + (-14 - 24 * (1 - approach) - 12 * leave) + ',0)');
        }
        if (k >= (repair ? .43 : .51)) apply();
      };
    }).then(apply);
  }

  function growthInk() {
    const twig = svg('path', 'motion-twig', ink), sap = svg('path', 'motion-sap', ink);
    const bud = svg('circle', 'motion-bud', ink);
    bud.setAttribute('r', 2.8);
    return (c, reach, elapsed, opacity) => {
      const grown = split(c, reach)[0];
      twig.setAttribute('d', path(grown));
      const pulse = .1 + .9 * ((elapsed % 740) / 740);
      const vein = split(grown, pulse)[0];
      sap.setAttribute('d', path(split(vein, Math.max(0, 1 - .23 / pulse))[1]));
      const tip = grown[3];
      bud.setAttribute('cx', tip[0]); bud.setAttribute('cy', tip[1]);
      sap.style.opacity = bud.style.opacity = opacity;
    };
  }
  function sprout(t, n, progress) {
    play(t, 'sprout', Infinity, () => {
      const draw = growthInk(), sibling = { _parent: n._parent };
      return (_, elapsed) => {
        sibling._w = n._w;
        sibling._cx = n._cx + (t.layout === 'v' ? n._w + HGAPX : 0);
        sibling._cy = n._cy + (t.layout === 'v' ? 0 : VGAP);
        progress.curve = frame(t, sibling).curve;
        progress.reach = .37 * ease(Math.min(1, elapsed / 520));
        progress.elapsed = elapsed;
        draw(progress.curve, progress.reach, elapsed, 1);
      };
    });
  }
  function grow(t, n, progress) {
    return play(t, 'grow', 850, () => {
      const draw = growthInk(), card = snapshot(t, n).card;
      const sprig = svg('g', 'motion-leaf', ink);
      sprig.innerHTML = '<path d="M0,0 Q2,-10 15,-10 Q14,0 0,0Z"/><path class="midrib" d="M1,-1 Q7,-4 12,-8"/>';
      return (k, elapsed) => {
        const end = frame(t, n), blend = ease(part(k, 0, .54));
        const c = progress.curve ? end.curve.map((p, i) => between(progress.curve[i], p, blend)) : end.curve;
        const reach = lerp(progress.reach || 0, 1, ease(part(k, 0, .59)));
        draw(c, reach, (progress.elapsed || 0) + elapsed, 1 - part(k, .6, .94));
        const tip = at(c, reach), angle = Math.atan2(c[3][1] - c[2][1], c[3][0] - c[2][0]) * 180 / Math.PI;
        sprig.setAttribute('transform', 'translate(' + tip + ') rotate(' + angle + ') scale(' + ease(part(k, .44, .65)) + ')');
        sprig.style.opacity = 1 - ease(part(k, .68, .9));
        const leaf = ease(part(k, .6, 1));
        const size = leaf + .055 * Math.sin(Math.PI * part(k, .73, 1));
        setCard(card, between(c[3], end.center, size), end.scale * size, end.width, -7 * (1 - leaf), Math.min(1, leaf * 3), end.scale < DOT_SCALE);
      };
    });
  }
  function departure(t, origin, destination) {
    const from = origin.frame, [x, y] = from.center, vw = viewport.clientWidth;
    const startX = origin.tabId === t.id ? clamp(x, -60, vw + 60) : destination[0] > vw / 2 ? -50 : vw + 50;
    const startY = clamp(y, 22, viewport.clientHeight - 22);
    return { center: [startX, startY], twig: cutEnds(from.curve, 1)[1].map(([px, py]) => [px + startX - x, py + startY - y]),
      scale: from.scale, width: from.width };
  }

  // On a slow disk keep the detached branch moving while the file operation is
  // pending. Its last displayed pose becomes the first frame of the arrival.
  function carry(t, parent, origin, flight) {
    play(t, 'carry', Infinity, () => {
      const twig = svg('path', 'motion-twig', ink);
      const target = () => [t.transform.tx + parent._cx * t.transform.scale, t.transform.ty + parent._cy * t.transform.scale];
      const start = departure(t, origin, target());
      twig.setAttribute('d', path(start.twig));
      return (_, elapsed) => {
        const reach = .62 * (1 - Math.exp(-elapsed / 380));
        const center = between(start.center, target(), reach);
        center[1] -= 12 * Math.sin(Math.PI * reach) + 2 * Math.sin(elapsed / 390);
        const dx = center[0] - start.center[0], dy = center[1] - start.center[1];
        twig.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
        flight.pose = { center, twig: start.twig.map(([x, y]) => [x + dx, y + dy]), scale: start.scale, width: start.width };
        setCard(origin.card, center, start.scale, start.width);
      };
    });
  }

  function travel(t, n, origin, flight) {
    return play(t, 'travel', 790, () => {
      const twig = svg('path', 'motion-twig', ink), stump = svg('path', 'motion-twig', ink);
      const from = flight.pose || departure(t, origin, frame(t, n).center);
      const [ex, ey] = from.center;
      const targetStyle = (n._el || buildNodeEl(t, n)).style;
      const age = targetStyle.getPropertyValue('--leaf-age'), inkColor = targetStyle.getPropertyValue('--leaf-ink');
      let recolored = false;
      return k => {
        const end = frame(t, n), [fixed, moving] = cutEnds(end.curve, 1);
        const u = ease(k), lift = Math.min(55, Math.hypot(end.center[0] - ex, end.center[1] - ey) * .11) * Math.sin(Math.PI * u);
        const glide = (a, b) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - lift];
        twig.setAttribute('d', path(from.twig.map((p, i) => glide(p, moving[i]))));
        stump.setAttribute('d', path(split(fixed, ease(part(k, .55, 1)))[0]));
        if (!recolored && u >= .38) {
          origin.card.classList.add('arriving');
          origin.card.style.setProperty('--leaf-age', age);
          origin.card.style.setProperty('--leaf-ink', inkColor);
          recolored = true;
        }
        setCard(origin.card, glide([ex, ey], end.center), lerp(from.scale, end.scale, u), lerp(from.width, end.width, u));
      };
    });
  }
  // The scissors can retreat while the detached twig starts to fall. A slow
  // trash operation still gates the drop, and a failed one repairs the cut.
  function cutForTrash(t, n, cut) {
    return new Promise((resolve, reject) => {
      workTool(t, n, false, () => { cut(); resolve(); }).catch(reject);
    });
  }
  function fall(t, n, origin) {
    const retreat = layer.dataset.phase === 'cut' && tools.firstElementChild;
    const duration = 720;
    return play(t, 'fall', duration, () => {
      if (retreat) {
        tools.append(retreat);
        retreat.animate([{ translate: '0 0' }, { translate: '-14px -12px', opacity: 0 }],
          { duration: 215, easing: 'ease-out', fill: 'forwards' });
      }

      // The cut end is the pivot of a single composited layer. Keep the SVG
      // shape and the card in its local space instead of redrawing both per frame.
      const drop = document.createElement('div');
      drop.className = 'motion-drop';
      cards.append(drop);
      const twig = svg('path', 'motion-twig', svg('svg', 'drop-ink', drop));
      let tx, ty, zoom;
      function position() {
        ({ tx, ty, scale: zoom } = t.transform);
        const f = frame(t, n), loose = cutEnds(f.curve, 1)[1], [x, y] = loose[0];
        drop.style.left = x + 'px'; drop.style.top = y + 'px';
        twig.setAttribute('d', path(loose.map(([px, py]) => [px - x, py - y])));
        setCard(origin.card, [f.center[0] - x, f.center[1] - y], f.scale, f.width);
        return f.center[0] >= x ? 1 : -1;
      }
      const sign = position();
      drop.append(origin.card);
      const frames = Array.from({ length: 25 }, (_, i) => {
        const k = i / 24, angle = sign * (18 * k * k + 4 * Math.sin(Math.PI * k));
        const dx = sign * 30 * ease(k), dy = 160 * k * k + 16 * k;
        return { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + 'deg)',
          opacity: 1 - ease(part(k, .43, 1)) };
      });
      drop.animate(frames, { duration, fill: 'both' });
      return () => {
        if (tx !== t.transform.tx || ty !== t.transform.ty || zoom !== t.transform.scale) position();
      };
    });
  }

  return { edge, stop, frame, snapshot, sprout, grow, carry, travel, cutForTrash, fall,
    cut: (t, n, cut) => workTool(t, n, false, cut), repair: (t, n, join) => workTool(t, n, true, join) };
})();
