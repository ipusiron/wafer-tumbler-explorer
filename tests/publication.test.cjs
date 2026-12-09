'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('the page names the project and its planned address', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/ipusiron\.github\.io\/wafer-tumbler-explorer\/">/);
  assert.match(html, /<meta property="og:title" content="Wafer Tumbler Explorer">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/ipusiron\.github\.io\/wafer-tumbler-explorer\/">/);
  assert.match(read('app.js'), /https:\/\/github\.com\/ipusiron\/wafer-tumbler-explorer/);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.name, 'wafer-tumbler-explorer');
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');
  assert.deepEqual(Object.keys(pkg).filter(key => /dependencies/i.test(key)), []);
});

test('the meta description is the same Japanese sentence that app.js puts back on a language change', () => {
  const html = read('index.html');
  const meta = html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(read('app.js').includes("U('" + meta + "'"), meta);
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.equal(title, 'Wafer Tumbler Explorer — 鍵と板の動きでわかるディスクタンブラー錠の仕組み');
});

test('the help says what the model leaves out', () => {
  const content = read('content.js');
  for (const sentence of [
    '5枚の板を持つ架空の錠前です。',
    '寸法は教材上の値で、実在の製品のものではありません。',
    '上に出る板と下に出る板を交互に並べたのは、この模型の決め事です。',
    '回る角度の90°は一例です。',
    'ばねの力と摩擦は計算していません。',
    '扉や引き出しが開くまでの動きと、鍵を使わずに開けるためのこつは扱いません。'
  ]) assert.ok(content.includes(sentence), sentence);
});
