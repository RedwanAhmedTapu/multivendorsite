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
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,200)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(10000);
console.log('url:', pg.url());
const info = await pg.evaluate(() => ({
  header: !!document.querySelector('header'),
  searchBtn: [...document.querySelectorAll('button')].some(b => /search pages/i.test(b.getAttribute('aria-label')||b.textContent||'')),
  sidebarAsides: document.querySelectorAll('aside').length,
  hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  bodyText: document.body.innerText.slice(0,150).replace(/\n+/g,' | '),
}));
console.log(JSON.stringify(info));
await pg.screenshot({ path: `${prefix}_1440.png` });
// Open search palette via Ctrl+K
await pg.keyboard.down('Control'); await pg.keyboard.press('k'); await pg.keyboard.up('Control');
await sleep(1200);
const pal = await pg.evaluate(() => ({
  dialog: !!document.querySelector('[role="dialog"]'),
  input: !!document.querySelector('[role="combobox"]'),
  options: document.querySelectorAll('[role="option"]').length,
}));
console.log('palette:', JSON.stringify(pal));
await pg.screenshot({ path: `${prefix}_search.png` });
// type query
await pg.keyboard.type('payout');
await sleep(800);
const res = await pg.evaluate(() => [...document.querySelectorAll('[role="option"]')].slice(0,5).map(o => o.textContent.trim().slice(0,60)));
console.log('results:', JSON.stringify(res));
await pg.screenshot({ path: `${prefix}_search_q.png` });
// responsive widths
for (const w of [390, 768, 1024]) {
  await pg.setViewport({ width: w, height: 900 }); await sleep(900);
  const r = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, header: !!document.querySelector('header') }));
  console.log(w, 'hovf:', r.sw > r.cw + 1, 'header:', r.header);
  await pg.screenshot({ path: `${prefix}_${w}.png` });
}
await b.close();
