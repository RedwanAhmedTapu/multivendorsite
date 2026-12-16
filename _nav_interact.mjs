import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const [,, url, persistPath, tag] = process.argv;
const PERSIST = fs.readFileSync(persistPath, 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,150)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(9000);

// 1. Collapse toggle inside sidebar header
const tog = await pg.evaluate(() => {
  const btn = document.querySelector('aside button[aria-label*="sidebar" i]');
  return btn ? btn.getAttribute('aria-label') : null;
});
console.log('toggle found:', tog);
if (tog) {
  const w1 = await pg.evaluate(() => document.querySelector('aside')?.getBoundingClientRect().width);
  await pg.click('aside button[aria-label*="sidebar" i]');
  await sleep(700);
  const w2 = await pg.evaluate(() => document.querySelector('aside')?.getBoundingClientRect().width);
  console.log('widths:', w1, '->', w2);
  await pg.click('aside button[aria-label*="sidebar" i]'); // expand back
  await sleep(500);
}

// 2. Search: open, type, check highlight + arrow + enter
await pg.keyboard.down('Control'); await pg.keyboard.press('k'); await pg.keyboard.up('Control');
await sleep(600);
await pg.keyboard.type('offer', { delay: 40 });
await sleep(700);
const hl = await pg.evaluate(() => ({
  marks: document.querySelectorAll('[role="dialog"] mark').length,
  opts: document.querySelectorAll('[role="option"]').length,
  first: document.querySelector('[role="option"]')?.textContent?.trim().slice(0,50),
}));
console.log('search offer:', JSON.stringify(hl));
await pg.keyboard.press('ArrowDown'); await sleep(200);
await pg.keyboard.press('Enter'); await sleep(1200);
console.log('after enter url:', pg.url());

// 3. Mobile drawer at 390px
await pg.setViewport({ width: 390, height: 844 }); await sleep(900);
const burger = await pg.evaluate(() => {
  const btns=[...document.querySelectorAll('header button')];
  return btns.map(b=>b.getAttribute('aria-label')).filter(Boolean);
});
console.log('mobile header buttons:', JSON.stringify(burger));
await pg.click('header button[aria-label*="menu" i]');
await sleep(800);
const drawer = await pg.evaluate(() => {
  const aside=[...document.querySelectorAll('aside')].find(a=>a.getBoundingClientRect().left>-50 && a.getBoundingClientRect().width>200);
  return aside ? {open:true, w:aside.getBoundingClientRect().width} : {open:false};
});
console.log('drawer:', JSON.stringify(drawer));
await pg.screenshot({ path: `${tag}_mobile_drawer.png` });
// Escape closes
await pg.keyboard.press('Escape'); await sleep(600);
const after = await pg.evaluate(() => {
  const aside=[...document.querySelectorAll('aside')].find(a=>a.getBoundingClientRect().left>-50 && a.getBoundingClientRect().width>200 && getComputedStyle(a).position==='fixed');
  return aside ? aside.getBoundingClientRect().left : null;
});
console.log('drawer left after Esc:', after);
// reopen + click a link -> closes
await pg.click('header button[aria-label*="menu" i]'); await sleep(700);
await pg.evaluate(() => { const l=[...document.querySelectorAll('aside a')].find(a=>/dashboard/i.test(a.textContent)); l?.click(); });
await sleep(1200);
console.log('after nav url:', pg.url());
await b.close();
