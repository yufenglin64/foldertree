'use strict';

// Traverse the live tree without following UI references or building a second tree.
function* exportEntries(root) {
  const stack = [{ node: root, index: -1, depth: 0, prefix: '', last: true }];
  while (stack.length) {
    const frame = stack[stack.length - 1];
    if (frame.index === -1) {
      frame.index = 0;
      yield { frame, opening: true };
    } else if (frame.index < (frame.node.children?.length || 0)) {
      const child = frame.node.children[frame.index++];
      stack.push({ node: child, index: -1, depth: frame.depth + 1, last: frame.index === frame.node.children.length,
        prefix: frame.prefix + (frame.depth === 0 ? '' : frame.last ? '    ' : '│   ') });
    } else {
      stack.pop();
      yield { frame, opening: false };
    }
  }
}

function jsonEntry(frame, opening) {
  const { node, depth, last } = frame;
  const kids = !!node.children?.length;
  if (!opening && !kids) return last ? '' : ',\n';
  const pad = '    '.repeat(depth);
  if (!opening) return '\n' + pad + '  ]\n' + pad + '}' + (last ? '' : ',\n');
  const fields = { name: node.name, type: node.isDir ? 'dir' : 'file' };
  if (node.isDir) Object.assign(fields, { fileCount: node.fileCount, dirCount: node.dirCount, size: node.size });
  else Object.assign(fields, { size: node.size, mtime: node.mtime });
  const object = JSON.stringify(fields, null, 2);
  const header = kids ? object.slice(0, -2) + ',\n  "children": [' : object;
  return pad + header.replaceAll('\n', '\n' + pad) + (kids ? '\n' : '');
}

function htmlWriter(root) {
  const style = 'body{background:#fff;color:#263b2e;font:14px/1.55 system-ui,sans-serif;padding:28px}h1{color:#285e45;font-size:22px;margin:0 0 8px}ul{list-style:none;padding-left:18px;border-left:1px solid #d8e0d6;margin:2px 0}li{padding:3px 0}.d{font-weight:600}.s{color:#607667;font-size:12px;margin-left:8px}.wrap{max-width:900px;margin:auto}.m{color:#576d60;font-size:12px;margin-bottom:18px}';
  const name = escapeHtml(root.name);
  const countText = tr('htmlItems', { count: '{count}' });
  const meta = tr('htmlMeta', { dirs: root.dirCount || 0, files: root.fileCount || 0, size: fmtSize(root.size || 0), date: fmtDate(Date.now()) });
  const header = '<!DOCTYPE html><html lang="' + document.documentElement.lang + '"><head><meta charset="UTF-8"><title>' + name + ' · ' + tr('htmlTitleSuffix') + '</title><style>' + style + '</style></head><body><div class="wrap"><h1>🌳 ' + name + '</h1><div class="m">' + meta + '</div>';
  return ({ node, depth }, opening) => {
    const children = !!node.children?.length;
    if (!opening) return (children ? '</ul>' : '') + (depth === 0 ? '</div></body></html>' : '</li>');
    if (depth === 0) return header + (children ? '<ul>' : '');
    const count = (node.dirCount || 0) + (node.fileCount || 0);
    const detail = node.isDir ? countText.replace('{count}', String(count)) : fmtSize(node.size || 0);
    return '<li><span class="' + (node.isDir ? 'd' : '') + '">' + iconFor(node, true) + ' ' + escapeHtml(node.name) + '</span><span class="s">' + detail + '</span>' + (children ? '<ul>' : '');
  };
}

function markdownName(name) {
  return name.replace(/[\\`*_\[\]<>~&|]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

async function formatTree(root, format, valid = () => true) {
  if (!valid()) return null;
  const html = format === 'html' ? htmlWriter(root) : null;
  const parts = [];
  let output = '';
  let steps = 0, sliceStart = performance.now();
  for (const { frame, opening } of exportEntries(root)) {
    const { node, depth, prefix, last } = frame;
    if (html) parts.push(html(frame, opening));
    else if (format === 'json') parts.push(jsonEntry(frame, opening));
    else if (opening && format === 'md') {
      if (depth === 0) parts.push('# ' + markdownName(node.name) + '\n\n');
      else parts.push('  '.repeat(depth - 1) + '- ' + (node.isDir ? '📁 ' : '📄 ') + markdownName(node.name) + (node.isDir ? '/' : ' ' + '`' + fmtSize(node.size || 0) + '`') + '\n');
    } else if (opening) {
      const name = node.name.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
      parts.push(depth === 0 ? '📁 ' + name + '\n' : prefix + (last ? '└── ' : '├── ') + name + (node.isDir ? '/' : '') + '\n');
    }
    // Flatten short batches while yielding, instead of retaining a string per node
    // until one large, synchronous join at the end.
    if (parts.length >= 1024) { output += parts.join(''); parts.length = 0; }
    if (++steps % 256 === 0 && performance.now() - sliceStart >= 6) {
      await new Promise(resolve => setTimeout(resolve, 0));
      // A newer request or an in-place edit can invalidate the traversal while yielding.
      if (!valid()) return null;
      sliceStart = performance.now();
    }
  }
  return output + parts.join('');
}
