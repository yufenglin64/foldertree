'use strict';

// UI preferences stay on this device. The effective light/dark palette is separate
// from the user's choice so waking from sleep cannot overwrite automatic mode.
const Preferences = (() => {
  const dialog = document.getElementById('settingsDialog');
  const mac = window.api.platform === 'darwin';
  const mod = mac ? 'Meta' : 'Ctrl';
  const read = key => { try { return localStorage.getItem('ft-' + key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem('ft-' + key, value); } catch {} };
  let theme = 'light', clockTimer, recording = null;
  const actions = {
    open:     ['openFolder', mod + '+O', 'btnOpenBig'],
    undo:     ['undo', mod + '+Z', 'btnUndo'],
    redo:     ['redo', mac ? 'Meta+Shift+Z' : 'Ctrl+Y', 'btnRedo'],
    search:   ['searchAction', mod + '+F', () => { searchInput.focus(); searchInput.select(); }],
    next:     ['nextMatch', 'Enter', () => applyQuery(activeTab(), 1, true)],
    previous: ['previousMatch', 'Shift+Enter', () => applyQuery(activeTab(), -1, true)],
    clear:    ['cancelAction', 'Escape', () => clearWorkspace()],
    newTab:   ['addTabTitle', mod + '+T', () => newBlankTab()],
    closeTab: ['closeTabAction', mod + '+W', () => { if (activeId) closeTab(activeId); }],
    refresh:  ['reload', mod + '+R', 'btnRefresh'],
    refreshAlt: ['alternateRefresh', 'F5', 'btnRefresh'],
    export:   ['export', mod + '+E', 'btnExport'],
    fit:      ['fitWindow', mod + '+0', 'btnFit'],
    zoomIn:   ['zoomIn', mod + '+=', 'zoomIn'],
    zoomOut:  ['zoomOut', mod + '+-', 'zoomOut'],
    expand:   ['expandAll', '', 'btnExpand'],
    collapse: ['collapseAll', '', 'btnCollapse'],
    layout:   ['switchLayout', '', 'layoutCurrent'],
    hidden:   ['showHidden', '', 'btnHidden'],
    theme:    ['toggleTheme', '', 'btnTheme'],
    settings: ['settings', mod + '+,', 'btnSettings'],
    playLogo: ['playLogo', mod + '+Shift+L', 'brandPlay'],
  };
  const defaults = Object.fromEntries(Object.entries(actions).map(([id, a]) => [id, a[1]]));
  let keys = { ...defaults };

  function syncClock() {
    clearTimeout(clockTimer);
    const now = new Date();
    const light = theme === 'auto' ? now.getHours() >= 7 && now.getHours() < 19 : theme === 'light';
    document.body.classList.toggle('light', light);
    $('btnTheme').dataset.icon = light ? 'moon-stars' : 'sun';
    if (theme === 'auto' && !document.hidden) {
      clockTimer = setTimeout(syncClock, 60000 - now.getSeconds() * 1000 - now.getMilliseconds());
    }
  }
  function setTheme(value, persist = true) {
    theme = ['light', 'dark', 'auto'].includes(value) ? value : 'light';
    if (persist) save('theme', theme);
    for (const button of $('themeModes').children) button.setAttribute('aria-pressed', String(button.dataset.mode === theme));
    syncClock();
  }

  const physical = { Equal: '=', Minus: '-', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Backquote: '`', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Quote: "'" };
  function keyName(e) {
    if (['Control', 'Meta', 'Alt', 'AltGraph', 'Shift', 'CapsLock'].includes(e.key)) return '';
    let key = physical[e.code] || e.key;
    if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
    if (/^Key[A-Z]$/.test(e.code) && !/^[a-z]$/i.test(key)) key = e.code.slice(3);
    if (key === ' ') key = 'Space';
    return [e.ctrlKey && 'Ctrl', e.metaKey && 'Meta', e.altKey && 'Alt', e.shiftKey && 'Shift',
      key.length === 1 ? key.toUpperCase() : key].filter(Boolean).join('+');
  }
  function allowed(id, combination) {
    if (typeof combination !== 'string') return false;
    if (!combination) return true;
    if (combination === 'Escape') return id === 'clear';
    if (/^(Shift\+)?Enter$/.test(combination)) return id === 'next' || id === 'previous';
    if (/^(Shift\+)?F([1-9]|1[0-9]|2[0-4])$/.test(combination)) return true;
    // Keep native undo/redo bindings reserved for the corresponding history action.
    if (combination === defaults.undo) return id === 'undo';
    if (combination === defaults.redo || (!mac && combination === 'Ctrl+Shift+Z')) return id === 'redo';
    // Leave standard text editing and system keys to the native controls.
    if (/^(Ctrl|Meta)\+(Shift\+)?[ACVXYZ]$/.test(combination) ||
        ['Alt+F4','Meta+Q','Meta+H','Meta+M','Ctrl+Alt+Delete'].includes(combination)) return false;
    return /^(?=(?:Ctrl|Meta|Alt)\+)(?:Ctrl\+)?(?:Meta\+)?(?:Alt\+)?(?:Shift\+)?(?:[A-Z0-9=,./;'\[\]\\`-]|Space|F[1-9]\d?)$/.test(combination);
  }
  function label(key) {
    return key ? key.replace('Meta+', mac ? '⌘ ' : 'Win+').replace('Escape', 'Esc') : tr('notBound');
  }
  function shortcut(id) {
    return keys[id] ? label(keys[id]) : '';
  }
  function restoreKeys() {
    let values;
    try { values = JSON.parse(read('shortcuts')); } catch { return; }
    if (!values || typeof values !== 'object') return;
    const unique = new Set();
    const proposed = { ...defaults };
    for (const id of Object.keys(actions)) {
      // An older profile may already use a new action's default shortcut.
      const value = values[id] ?? (unique.has(defaults[id]) ? '' : defaults[id]);
      if (!allowed(id, value) || (value && unique.has(value))) return;
      if (value) unique.add(value);
      proposed[id] = value;
    }
    keys = proposed;
  }
  function updateKeys() {
    for (const kbd of document.querySelectorAll('[data-shortcut]')) kbd.textContent = label(keys[kbd.dataset.shortcut]);
    ControlHints.hide();
    for (const button of $('shortcutList').children) {
      const id = button.dataset.action;
      button.querySelector('span').textContent = tr(actions[id][0]);
      button.querySelector('kbd').textContent = label(keys[id]);
      button.classList.toggle('unbound', !keys[id]);
    }
    HistoryUI.sync();
  }
  function hint(key = 'shortcutHint', error = false, vars) {
    $('shortcutInfo').textContent = tr(key, vars);
    $('shortcutInfo').classList.toggle('error', error);
  }
  function stopRecording() {
    if (!recording) return;
    recording.classList.remove('listening');
    recording.querySelector('kbd').textContent = label(keys[recording.dataset.action]);
    recording = null;
    hint();
  }
  function listen(button) {
    const previous = recording;
    stopRecording();
    if (previous === button) return;
    button.focus({ preventScroll: true });
    recording = button;
    recording.classList.add('listening');
    recording.querySelector('kbd').textContent = tr('pressKey');
    hint('listenHint');
  }
  function record(e) {
    if (!recording || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Tab') { stopRecording(); return; }
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { stopRecording(); return; }
    const id = recording.dataset.action, combination = keyName(e);
    if (e.repeat || !combination) return;
    const next = ['Backspace', 'Delete'].includes(combination) ? '' : combination;
    if (!allowed(id, next)) { hint('invalidKey', true); return; }
    const other = next && Object.keys(keys).find(key => keys[key] === next && key !== id);
    if (other) { hint('conflictKey', true, { key: label(next), name: tr(actions[other][0]) }); return; }
    keys[id] = next;
    save('shortcuts', JSON.stringify(keys));
    stopRecording();
    updateKeys();
    hint('savedKeys');
  }
  function dispatch(e) {
    if (e.getModifierState?.('AltGraph')) return;
    const combination = keyName(e);
    if (!combination) return;
    let id = Object.keys(keys).find(key => keys[key] === combination);
    if (!id && !mac && keys.redo === defaults.redo && combination === 'Ctrl+Shift+Z') id = 'redo';
    if (!id) return;
    if ((id === 'undo' || id === 'redo') &&
        !(e.target === searchInput && HistoryUI.acceptsScopeKey(id)) &&
        (e.target.isContentEditable || e.target.closest?.('input,textarea,select,[role="textbox"]'))) return;
    if (combination.endsWith('Enter') && e.target !== searchInput) return;
    if ((id === 'next' || id === 'previous') && !activeTab()?.search) return;
    e.preventDefault();
    if (e.repeat && !['zoomIn', 'zoomOut', 'next', 'previous'].includes(id)) return;
    closeCtxMenu();
    const action = actions[id][2];
    if (typeof action === 'string') $(action).click();
    else action();
  }
  function showPane(next) {
    stopRecording();
    for (const button of dialog.querySelectorAll('[role=tab]')) {
      const selected = button === next;
      button.tabIndex = selected ? 0 : -1;
      button.setAttribute('aria-selected', String(selected));
      $(button.getAttribute('aria-controls')).hidden = !selected;
    }
    next.focus({ preventScroll: true });
  }
  let desktop, busy = false;
  function describeDesktop() {
    $('gpuHint').textContent = tr(desktop?.restartRequired ? 'restartNeeded' : 'gpuHint');
    $('gpuHint').classList.toggle('changed', !!desktop?.restartRequired);
    $('loginHint').textContent = tr(desktop?.loginSupported === false ? 'loginUnavailable' : 'loginHint');
  }
  async function desktopChange(key) {
    if (busy) return;
    busy = true;
    const gpu = $('hardwareAcceleration'), login = $('launchAtLogin');
    gpu.disabled = login.disabled = true;
    $('desktopFeedback').hidden = true;
    try {
      desktop = key ? await window.api.setDesktopSetting(key, !desktop[key]) : await window.api.desktopSettings();
      gpu.setAttribute('aria-checked', String(desktop.hardwareAcceleration));
      login.setAttribute('aria-checked', String(desktop.launchAtLogin));
      describeDesktop();
    } catch {
      const error = $('desktopFeedback');
      error.textContent = tr('desktopError');
      error.hidden = false;
      if (dialog.open && !$('generalPane').hidden) error.scrollIntoView({ block:'nearest' });
    } finally {
      busy = false;
      gpu.disabled = !desktop;
      login.disabled = !desktop?.loginSupported;
    }
  }
  function bindSwitch(id, defaultValue, onChange) {
    const button = $(id);
    const set = value => {
      button.setAttribute('aria-checked', String(value));
      onChange?.(value);
    };
    set(read(id) === null ? defaultValue : read(id) === 'true');
    button.addEventListener('click', () => {
      const value = button.getAttribute('aria-checked') !== 'true';
      set(value);
      save(id, String(value));
    });
  }
  function hoverEnabled() { return $('hoverPreview').getAttribute('aria-checked') === 'true'; }

  function retryTarget() {
    const tab = activeTab(), hit = tab?.limitHit;
    return hit && !tab.loading && hit.limit < MAX_SCAN_LIMIT && hit.minimum <= MAX_SCAN_LIMIT ? tab : null;
  }
  function limitState() {
    const retry = retryTarget(), value = normalizeScanLimit($('limitInput').value);
    $('limitContext').textContent = tr(retry ? 'scanRetry' : 'scanCurrent', { limit: fmtInt(retry?.limitHit.limit ?? scanLimit) });
    $('limitApply').textContent = tr(retry ? 'applyAndRetry' : 'applyLimit');
    $('limitHint').textContent = tr(value > DEFAULT_SCAN_LIMIT ? 'memoryWarning' : 'limitHint');
    for (const button of $('limitChoices').children) {
      const count = Number(button.dataset.count);
      button.setAttribute('aria-pressed', String(count === value));
      button.disabled = !!retry && count < retry.limitHit.minimum;
    }
  }
  function setLimitInput(value) {
    $('limitInput').value = value;
    $('limitFeedback').hidden = true;
    limitState();
  }
  function saveLimit(e) {
    e.preventDefault();
    const input = $('limitInput'), value = normalizeScanLimit(input.value), feedback = $('limitFeedback');
    const retry = retryTarget();
    const invalid = !value || (retry && value < retry.limitHit.minimum);
    feedback.classList.toggle('error', !!invalid);
    if (invalid) {
      feedback.textContent = value ? tr('scanIncrease', { limit: fmtInt(retry.limitHit.minimum) }) : tr('invalidLimit');
      input.focus();
      input.select();
    } else {
      setScanLimit(value);
      limitState();
      if (retry) {
        dialog.close();
        loadTab(retry);
        return;
      }
      feedback.textContent = tr('scanLimitSet', { limit: fmtInt(value) });
    }
    feedback.hidden = false;
    feedback.scrollIntoView({ block:'nearest' });
  }
  function open(page = 'general') {
    if (dialog.open || renameDialog.open) return;
    hideTooltip(); setHelp(false); closeLayoutMenu(); closeCtxMenu(); exportMenu.hidden = true;
    const retry = retryTarget();
    const suggested = retry && Math.max(scanLimit, DEFAULT_SCAN_LIMIT, Math.ceil(retry.limitHit.minimum / 250000) * 250000);
    setLimitInput(suggested || scanLimit);
    $('btnHidden').disabled = !!operation;
    hint();
    desktopChange();
    dialog.showModal();
    const tab = page === 'limit' || page === 'files' ? 'filesTab' : page === 'shortcuts' ? 'shortcutsTab' : 'generalTab';
    showPane($(tab));
    for (const pane of dialog.querySelectorAll('.prefs-pane')) pane.scrollTop = 0;
    if (page === 'limit') {
      $('limitInput').focus({ preventScroll:true });
      $('limitInput').select();
    }
  }
  function translate() {
    $('languageSetting').value = currentLang;
    describeDesktop();
    limitState();
    hint();
    updateKeys();
  }

  function init() {
    bindSwitch('reduceMotion', false, on => document.body.classList.toggle('reduce-motion', on));
    bindSwitch('hoverPreview', true, on => { if (!on) hideTooltip(); });
    for (const id of ['launchAtLogin','hardwareAcceleration']) $(id).addEventListener('click', () => desktopChange(id));
    $('appVersion').textContent = 'v' + window.api.version;
    setTheme(read('theme'), false);
    document.addEventListener('visibilitychange', syncClock);
    window.addEventListener('focus', syncClock);
    $('themeModes').addEventListener('click', e => {
      const button = e.target.closest('[data-mode]');
      if (button) setTheme(button.dataset.mode);
    });
    $('btnTheme').addEventListener('click', () => setTheme(document.body.classList.contains('light') ? 'dark' : 'light'));
    $('btnSettings').addEventListener('click', () => open());
    $('editShortcuts').addEventListener('click', () => open('shortcuts'));
    $('closeSettings').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { stopRecording(); $('btnHidden').disabled = false; });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('keydown', record, true);
    for (const tab of dialog.querySelectorAll('[role=tab]')) {
      tab.addEventListener('click', () => showPane(tab));
      tab.addEventListener('keydown', e => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const tabs = [...dialog.querySelectorAll('[role=tab]')];
        const next = tabs.indexOf(tab) + (e.key === 'ArrowLeft' ? -1 : 1);
        showPane(e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : tabs[(next + tabs.length) % tabs.length]);
      });
    }
    $('languageSetting').addEventListener('change', e => {
      $('limitFeedback').hidden = true;
      setLang(e.target.value);
    });
    $('refreshSetting').addEventListener('change', e => setAutoRefresh(Number(e.target.value)));
    $('scanSettings').addEventListener('submit', saveLimit);
    $('limitChoices').addEventListener('click', e => {
      const count = e.target.closest('button')?.dataset.count;
      if (count) setLimitInput(count);
    });
    $('limitInput').addEventListener('input', () => { $('limitFeedback').hidden = true; limitState(); });
    showHidden = read('hidden') === 'true';
    $('btnHidden').setAttribute('aria-checked', String(showHidden));
    $('btnHidden').addEventListener('click', () => {
      if (operation) return;
      showHidden = !showHidden;
      save('hidden', String(showHidden));
      $('btnHidden').setAttribute('aria-checked', String(showHidden));
      const t = activeTab();
      if (!dialog.open) Notices.action(showHidden ? 'hiddenOn' : 'hiddenOff');
      if (t?.path) loadTab(t).then(() => { if (dialog.open) limitState(); });
    });
    restoreKeys();
    for (const id of Object.keys(actions)) {
      const target = actions[id][2];
      if (typeof target === 'string' && id !== 'refreshAlt') $(target).dataset.hintAction = id;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'shortcut-row';
      button.dataset.action = id;
      button.append(document.createElement('span'), document.createElement('kbd'));
      button.addEventListener('click', () => listen(button));
      button.addEventListener('blur', stopRecording);
      $('shortcutList').append(button);
    }
    $('resetShortcuts').addEventListener('click', () => {
      stopRecording();
      keys = { ...defaults };
      save('shortcuts', JSON.stringify(keys));
      updateKeys();
      hint('resetKeysDone');
    });
    const lang = read('lang') || (navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en');
    setLang(lang, false);
  }
  function isLogoShortcut(e) {
    return !!keys.playLogo && !e.getModifierState?.('AltGraph') && keyName(e) === keys.playLogo;
  }

  return { init, translate, open, dispatch, setTheme, hoverEnabled, shortcut, isLogoShortcut };
})();

