import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const site = new URL('../_site/', import.meta.url);
assert.deepEqual(readdirSync(site).sort(), ['admin.html','cabinet.html','director.html','index.html','teacher.html']);
const html = readFileSync(new URL('index.html',site), 'utf8');
assert.ok(!/(?:src|href)="assets\/|url\(assets\/|<script[^>]+ src=/.test(html), 'Found unpacked dependencies');
const chrome = process.env.CHROME_BIN || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome');

const checks = [
  ['index.html', ['id="phone"', 'Открыть демо без СМС']],
  ['index.html?role=student#demo', ['Здравствуйте, Анна!', 'Журнал посещений']],
  ['teacher.html', ['Здравствуйте, Елена!', 'Отметить посещаемость']],
  ['admin.html', ['Ирина Орлова', 'Обращения', 'data-inbox="mine"']],
  ['director.html', ['Марина Кузмичева', 'Руководитель школы', 'data-inbox="students"']],
  ['index.html?role=marina#demo', ['Здравствуйте, Марина!', 'Конструирование']]
];
for (const [page, markers] of checks) {
  const profile = mkdtempSync(join(tmpdir(), 'school-test-'));
  try {
    const output = execFileSync(chrome, [
      '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--window-size=390,900', '--virtual-time-budget=2000',
      '--user-data-dir=' + profile, '--dump-dom', new URL(page,site).href
    ], { encoding:'utf8', windowsHide:true, maxBuffer:16*1024*1024, timeout:30000,
      stdio:['ignore','pipe','pipe'] });
    const main = output.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    const header = output.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1];
    assert.ok(main, 'Empty screen for ' + page);
    for (const marker of markers) {
      assert.ok((header+main).includes(marker), page+' is missing '+marker);
    }
    console.log('OK',page);
  } finally {
    rmSync(profile, {recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
}
