import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,300)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/vendor-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(10000);
console.log('URL:', pg.url());
const bell = await pg.evaluate(() => {
  const btn = document.querySelector('button[aria-label^="Notifications"]');
  return btn ? { label: btn.getAttribute('aria-label') } : null;
});
console.log('BELL:', JSON.stringify(bell));
await pg.goto('http://localhost:3000/vendor-dashboard/notifications', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(6000);
const hist = await pg.evaluate(() => ({
  url: location.pathname,
  tabs: [...document.querySelectorAll('button')].filter(b => ['All','Unread','Read'].includes(b.textContent.trim())).length,
}));
console.log('HISTORY:', JSON.stringify(hist));
await b.close();
