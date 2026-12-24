import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('เลขเวอร์ชันอ่านได้ และแคชออฟไลน์มีไฟล์ครบทุกไฟล์ที่หน้าเว็บใช้', () => {
  assert.match(read('js/version.js'), /CALI_VERSION = '\d+\.\d+\.\d+'/);
  const used = [...read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
  const sw = read('sw.js');
  for (const f of used) assert.ok(sw.includes(`'${f}'`), `sw.js ไม่มี ${f}`);
});
