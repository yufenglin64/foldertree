'use strict';

// One lightweight overlay for controls. File previews have their own lifetime and delay.
const ControlHints = (() => {
  const tip = document.getElementById('controlHint');
  const label = tip.querySelector('.hint-label');
  const keys = tip.querySelector('.hint-keys');
  const detail = tip.querySelector('.hint-detail');
  let anchor = null, timer = null, lastHidden = -Infinity;

  function set(el, text, info = '') {
    if (el.dataset.hint === text && (el.dataset.hintDetail || '') === info) return;
    if (anchor === el) hide();
    el.dataset.hint = text;
    if (info) el.dataset.hintDetail = info;
    else delete el.dataset.hintDetail;
    if (el.matches('button')) el.ariaLabel = text;
  }

  function hide() {
    if (!anchor) return;
    clearTimeout(timer);
    timer = null;
    if (tip.matches(':popover-open')) {
      tip.hidePopover();
      lastHidden = performance.now();
    }
    if (anchor.getAttribute('aria-describedby') === tip.id) anchor.removeAttribute('aria-describedby');
    anchor = null;
  }

  function renderKeys(el) {
    const action = el.dataset.hintAction;
    const primary = action ? Preferences.shortcut(action) : el.dataset.hintKey;
    const combos = [primary, action === 'refresh' && Preferences.shortcut('refreshAlt')].filter(Boolean);
    keys.replaceChildren();
    keys.hidden = !combos.length;
    for (const [i, combo] of combos.entries()) {
      if (i) keys.append(' / ');
      const group = document.createElement('span');
      for (const part of combo.replace('⌘ ', '⌘+').split('+')) {
        if (group.childElementCount) group.append('+');
        const cap = document.createElement('kbd');
        cap.textContent = part;
        group.append(cap);
      }
      keys.append(group);
    }
  }

  function show() {
    timer = null;
    if (!anchor?.isConnected || document.hidden || anchor.closest('[hidden]') ||
        anchor.matches('[aria-expanded="true"]')) return hide();
    const box = anchor.getBoundingClientRect();
    if (!box.width || !box.height) return hide();
    label.textContent = anchor.dataset.hint;
    detail.textContent = anchor.dataset.hintDetail || '';
    detail.hidden = !detail.textContent;
    renderKeys(anchor);
    // A modal dialog makes its siblings inert. Keep its tip in the same subtree.
    const host = anchor.closest('dialog') || document.body;
    if (tip.parentElement !== host) host.append(tip);
    tip.showPopover();
    const { width, height } = tip.getBoundingClientRect();
    const center = box.left + box.width / 2, gap = 10, margin = 10;
    const above = box.bottom + gap + height > innerHeight - margin;
    const left = clamp(center - width / 2, margin, innerWidth - width - margin);
    const top = above ? box.top - gap - height : box.bottom + gap;
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(clamp(top, margin, innerHeight - height - margin)) + 'px';
    tip.style.setProperty('--tip-x', Math.round(clamp(center - left, 14, width - 14)) + 'px');
    tip.classList.toggle('above', above);
    if (!keys.hidden || !detail.hidden) anchor.setAttribute('aria-describedby', tip.id);
  }

  function schedule(el, keyboard) {
    if (el === anchor) return;
    hide();
    if (!el || el.closest('[hidden]') || document.body.classList.contains('brand-playing')) return;
    anchor = el;
    const warm = performance.now() - lastHidden < 260;
    timer = setTimeout(show, keyboard || warm ? 90 : 360);
  }

  // Delegate across SVG children, dynamic tabs and preview buttons. No pointermove polling.
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'touch' && !e.buttons) schedule(e.target.closest('[data-hint]'), false);
  });
  document.addEventListener('pointerout', e => {
    if (anchor && !(e.relatedTarget instanceof Node && anchor.contains(e.relatedTarget))) hide();
  });
  document.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) schedule(e.target.closest('[data-hint]'), true);
  });
  document.addEventListener('focusout', e => { if (e.target === anchor) hide(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && anchor && tip.matches(':popover-open')) e.preventDefault();
    hide();
  }, true);
  for (const event of ['pointerdown', 'click', 'contextmenu', 'dragstart', 'scroll', 'close', 'visibilitychange']) {
    document.addEventListener(event, hide, true);
  }
  window.addEventListener('resize', hide);
  window.addEventListener('blur', hide);
  return { set, hide };
})();
