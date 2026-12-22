'use strict';

// Keep the destination prompt and its cancel button available across tabs,
// even while a separate export or clipboard action reports its result.
const Notices = (() => {
  const stack = document.createElement('div');
  stack.id = 'notices';
  document.getElementById('viewport').append(stack);
  const icons = { choice: 'arrows-move', success: 'check2', info: 'arrow-counterclockwise',
    warning: 'exclamation-circle', error: 'exclamation-circle' };
  const refresh = [];

  function makeRow(id) {
    const row = document.createElement('div');
    row.className = 'notice';
    row.hidden = true;
    row.innerHTML = '<span class="notice-icon" aria-hidden="true"></span><span class="notice-text" role="status" aria-atomic="true" hidden></span>';
    const [icon, label] = row.children;
    label.id = id;
    stack.append(row);
    let cancel;
    if (id === 'transferStatus') {
      cancel = document.createElement('button');
      cancel.id = 'cancelMove';
      cancel.type = 'button';
      cancel.dataset.i18n = 'cancelMove';
      cancel.hidden = true;
      row.append(cancel);
    }
    let timer, params;
    function translate() {
      const values = params?.actionKey ? { ...params, action: tr(params.actionKey) } : params;
      label.textContent = label.dataset.key ? tr(label.dataset.key, values) : '';
    }
    refresh.push(translate);
    function show(key, values, kind = 'success') {
      clearTimeout(timer);
      params = values;
      row.hidden = label.hidden = !key;
      label.dataset.key = key || '';
      row.dataset.kind = key ? kind : '';
      if (cancel) cancel.hidden = kind !== 'choice';
      translate();
      if (!key) return;
      icon.dataset.icon = icons[kind] || '';
      if (kind !== 'progress' && kind !== 'choice') {
        timer = setTimeout(show, kind === 'warning' || kind === 'error' ? 6000 : 3200);
      }
    }
    return show;
  }

  return {
    transfer: makeRow('transferStatus'),
    export: makeRow('exportStatus'),
    action: makeRow('actionStatus'),
    translate() { refresh.forEach(update => update()); },
  };
})();
