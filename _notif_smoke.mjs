import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,300)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/admin-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(9000);

// 1. Bell button present?
const bell = await pg.evaluate(() => {
  const btn = document.querySelector('button[aria-label^="Notifications"]');
  return btn ? { label: btn.getAttribute('aria-label'), badge: btn.querySelector('span')?.textContent ?? null } : null;
});
console.log('BELL:', JSON.stringify(bell));

// 2. Open dropdown
await pg.evaluate(() => {
  const btn = document.querySelector('button[aria-label^="Notifications"]');
  btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await sleep(1200);
const dd = await pg.evaluate(() => {
  const menu = document.querySelector('[role="menu"]');
  return menu ? { items: menu.querySelectorAll('button[role="menuitem"], a[role="menuitem"]').length, text: menu.textContent.slice(0, 300) } : null;
});
console.log('DROPDOWN:', JSON.stringify(dd));

// 3. History page
await pg.goto('http://localhost:3000/admin-dashboard/notifications', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(6000);
const hist = await pg.evaluate(() => ({
  h1: document.querySelector('h1')?.textContent ?? null,
  tabs: [...document.querySelectorAll('button')].filter(b => ['All','Unread','Read'].includes(b.textContent.trim())).length,
  rows: document.querySelectorAll('button').length,
}));
console.log('HISTORY:', JSON.stringify(hist));
await b.close();
