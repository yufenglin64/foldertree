'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { orderEntries } = require('../lib/scan-order');

function fixture(count) {
  return Array.from({ length: count }, (_, i) => ({
    name: ['项目', 'item', 'é', 'e\u0301'][i % 4] + (i % 3 ? '' : '0') + (i * 137 % 97),
    isDirectory: () => i % 7 === 0,
    index: i,
  }));
}

test('directory order matches the stable native sort across run and merge boundaries', async () => {
  const collator = new Intl.Collator('zh-Hans-CN', { numeric: true });
  for (const count of [0, 1, 1024, 1025, 4096, 9217]) {
    const entries = Object.freeze(fixture(count));
    const expected = entries.slice().sort((a, b) =>
      Number(b.isDirectory()) - Number(a.isDirectory()) || collator.compare(a.name, b.name));
    const actual = await orderEntries(entries, {});
    assert.equal(actual.length, count);
    for (let i = 0; i < count; i++) assert.equal(actual[i], expected[i]);
    assert.deepEqual(await orderEntries(expected, {}), expected);
  }
});

test('a wide directory yields to pending IPC and cancellation before it finishes sorting', async () => {
  const entries = fixture(9000), counter = { cancelled: false };
  setImmediate(() => { counter.cancelled = true; });
  assert.equal(await orderEntries(entries, counter), null);
  assert.equal(await orderEntries([{ isDirectory: () => assert.fail() }, {}], counter), null);
});
