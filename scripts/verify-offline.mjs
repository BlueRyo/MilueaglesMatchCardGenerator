import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const source = readFileSync('index.html', 'utf8');
const built = readFileSync('dist/index.html', 'utf8');

assert.ok(/location\.protocol === 'file:'/.test(source), '原始入口應處理 file: 網址');
assert.ok(/\.\/dist\/index\.html/.test(source), '原始入口應導向離線建置檔');
assert.ok(/<style[^>]*>/.test(built), '樣式應內嵌');
assert.ok(/<script type="module"[^>]*>/.test(built), '應內嵌 JS 模組');
assert.ok(/data:image\/jpeg;base64,/.test(built), '底圖應內嵌');
assert.ok(/data:image\/png;base64,/.test(built), 'HEADER 隊徽應內嵌');
assert.ok(built.includes('MILUEAGLES BASEBALL'), '英文隊名應更新');
assert.ok(built.includes('id="outline-width"'), '外框寬度設定應存在');
assert.ok(!/<(?:script|link)[^>]+(?:src|href)="/.test(built), '不得依賴外部 JS 或 CSS');
assert.deepEqual(readdirSync('dist'), ['index.html'], '離線建置應只有一個 HTML 檔');

console.log('離線 HTML 驗證通過');
