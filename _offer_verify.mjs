import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const [,, url, persistPath, prefix] = process.argv;
const PERSIST = fs.readFileSync(persistPath, 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(12000);
console.log('url:', pg.url());
let info;
for (let i = 0; i < 5; i++) {
  try {
    info = await pg.evaluate(() => ({
      hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      h1: [...document.querySelectorAll('h1,h2')].map(h => h.textContent.trim()).slice(0, 6),
      rows: document.querySelectorAll('tbody tr').length,
      cards: document.querySelectorAll('table').length,
    }));
    break;
  } catch (e) { console.log('eval retry', i); await sleep(4000); }
}
console.log(JSON.stringify(info));
for (const w of [280, 390, 768, 1024, 1280, 1440]) {
  await pg.setViewport({ width: w, height: 900 }); await sleep(800);
  const r = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  console.log(w, 'hovf:', r.sw > r.cw + 1);
  await pg.screenshot({ path: `${prefix}_${w}.png` });
}
await b.close();
