// node pack.mjs — собирает автономный файл без внешних запросов и зависимостей.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const read = file => readFileSync(new URL(file, import.meta.url));
const types = { '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
function data(file) {
  return 'data:' + types[extname(file)] + ';base64,' + read(file).toString('base64');
}

const source = read('index.html').toString();
const css = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>read(m[1])).join('\n')
  .replace(/url\((assets\/[^)]+)\)/g, (_,file) => 'url(' + data(file) + ')');
const scripts = [...source.matchAll(/<script defer src="([^"]+)">/g)].map(m=>read(m[1])).join('\n')
  .replace(/'(assets\/[^']+\.webp)'/g, (_,file) => "'" + data(file) + "'");
const licenses = ['assets/lora/LICENSE','assets/manrope/LICENSE','assets/Lucide-LICENSE.txt'].map(file=>read(file)).join('\n');

const html = source
  .replace(/  <script defer [^>]+><\/script>\r?\n/g, '')
  .replace(/"(assets\/[^"]+)"/g, (_,file) => '"' + data(file) + '"')
  .replace(/(?:  <link rel="stylesheet" href="[^"]+">\r?\n)+/, () => '<style>' + css + '</style>')
  .replace('</body>', () => '<script>\n' + scripts + '\n</script>\n<script type="text/plain" id="licenses">' + licenses + '</script>\n</body>');

writeFileSync(new URL('cabinet.html',import.meta.url), html);

// Сайт публикуется из отдельного каталога со строго заданным набором файлов.
if (process.argv.includes('--pages')) {
  const site = new URL('_site/', import.meta.url);
  mkdirSync(site, { recursive: true });
  writeFileSync(new URL('index.html',site), html);
  for (const file of ['cabinet.html','teacher.html','admin.html','director.html']) {
    writeFileSync(new URL(file,site), read(file));
  }
}
