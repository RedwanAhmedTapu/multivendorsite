import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,150)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/admin-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(9000);
// click the real input (no modal)
await pg.click('header input[aria-label="Search pages"]');
await sleep(400);
console.log('dialog?', await pg.evaluate(()=>!!document.querySelector('[role="dialog"]')));
await pg.keyboard.type('payout', { delay: 50 });
await sleep(800);
const st = await pg.evaluate(() => ({
  listbox: !!document.querySelector('#nav-search-listbox'),
  opts: document.querySelectorAll('[role="option"]').length,
  marks: document.querySelectorAll('mark').length,
  expanded: document.querySelector('header input')?.getAttribute('aria-expanded'),
}));
console.log(JSON.stringify(st));
await pg.screenshot({ path: 'nav_admin_inline.png' });
// Enter navigates
await pg.keyboard.press('Enter'); await sleep(5000);
console.log('url:', await pg.evaluate(()=>location.href));
// Ctrl+K focuses
await pg.keyboard.down('Control'); await pg.keyboard.press('k'); await pg.keyboard.up('Control');
await sleep(400);
console.log('focused after ctrl+k:', await pg.evaluate(()=>document.activeElement?.getAttribute('aria-label')));
await b.close();
