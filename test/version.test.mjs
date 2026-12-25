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

test('อุปกรณ์ทุกชนิดมีภาพ คำแนะนำ และท่าตัวอย่างที่ใช้อุปกรณ์นั้นจริง', async () => {
  for (const f of ['data', 'logic', 'poses', 'equipment']) await import(`../js/${f}.js`);
  for (const e of globalThis.CaliData.EQUIPMENT) {
    const g = globalThis.CaliEquip[e.id];
    assert.ok(g.art.startsWith('<svg') && g.cap && g.warn && g.pick.length === 3, e.id);
    assert.ok(globalThis.CaliLogic.exById[g.demo].req.some(all => all.includes(e.id)), e.id);
    assert.ok(globalThis.CaliPoses.POSES[g.demo], e.id);
  }
});
