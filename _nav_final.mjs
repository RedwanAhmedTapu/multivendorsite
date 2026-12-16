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
// collapse toggle
const w1 = await pg.evaluate(() => document.querySelector('aside')?.getBoundingClientRect().width);
await pg.click('aside button[aria-label*="sidebar" i]'); await sleep(700);
const w2 = await pg.evaluate(() => document.querySelector('aside')?.getBoundingClientRect().width);
console.log('sidebar widths:', w1, '->', w2);
await pg.click('aside button[aria-label*="sidebar" i]'); await sleep(500);
// profile dropdown
await pg.click('header button[aria-label="Account menu"]'); await sleep(500);
const menu = await pg.evaluate(() => ({
  open: !!document.querySelector('[role="menu"]'),
  items: [...document.querySelectorAll('[role="menuitem"], [role="menu"] a')].map(e=>e.textContent.trim()).slice(0,5),
}));
console.log('profile:', JSON.stringify(menu));
await pg.screenshot({ path: `${tag}_profile.png` });
await pg.keyboard.press('Escape');
// search empty state + clear
await pg.evaluate(() => { [...document.querySelectorAll('button')].find(b=>/search pages/i.test(b.textContent))?.click(); });
await sleep(500);
await pg.keyboard.type('zzzznothing', { delay: 30 }); await sleep(600);
const empty = await pg.evaluate(() => document.body.innerText.includes('No pages match'));
console.log('empty state:', empty);
await b.close();
