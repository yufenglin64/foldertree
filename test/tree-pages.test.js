'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createTreePages } = require('../lib/tree-pages');

function fixture() {
  const files = Array.from({ length: 4200 }, (_, i) => ({
    path: '/root/目录/项目' + i + '.txt', name: '项目' + i + '.txt', size: i, mtime: 10, isDir: false, ext: 'txt',
  }));
  const children = [
    { name: '空', path: '/root/空', isDir: true, children: [] },
    { name: '目录', path: '/root/目录', isDir: true, treeSignature: 'test', children: files },
    { name: '只读', path: '/root/只读', isDir: true, error: 'EACCES', children: [] },
  ];
  return { name: 'root', path: '/root', isDir: true, children, fileCount: files.length, dirCount: children.length };
}

test('tree paging keeps directory order, names and errors across a page boundary', () => {
  const store = createTreePages(), root = fixture();
  const copy = store.prepare(root), token = copy.pageToken;
  assert.deepEqual(copy.children, []);
  assert.equal(copy.path, '/root');
  const first = store.read(token), second = store.read(token);
  assert.equal(first.done, false);
  assert.equal(second.done, true);
  assert.equal(store.read(token), null);
  const [[index, dirs], [folder, start]] = JSON.parse(first.json);
  const [[same, rest]] = JSON.parse(second.json);
  assert.equal(index, 0);
  assert.equal(folder, 2);
  assert.equal(same, folder);
  assert.equal(dirs[1].treeSignature, 'test');
  assert.equal(dirs[2].error, 'EACCES');
  assert.equal(dirs[1].children, undefined);
  assert.equal(start[0].path, undefined);
  assert.deepEqual([...start, ...rest], root.children[1].children.map(({ path, ...entry }) => entry));
});

test('small trees bypass paging and cancelling one scan leaves other scans intact', () => {
  const store = createTreePages(), root = fixture();
  const small = { children: [], fileCount: 0, dirCount: 0 };
  assert.equal(store.prepare(small), small);
  assert.equal(store.prepare(null), null);
  const first = store.prepare(root), second = store.prepare(root);
  assert.equal(store.read(first.pageToken, true), null);
  assert.equal(store.read(first.pageToken), null);
  assert.equal(store.read(second.pageToken).done, false);
  store.clear();
  assert.equal(store.read(second.pageToken), null);
});
