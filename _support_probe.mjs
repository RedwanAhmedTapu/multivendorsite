import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,200)));
await pg.setViewport({ width: 1366, height: 768 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/vendor-dashboard/support', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(14000);
const info = await pg.evaluate(() => ({
  contactAdmin: document.body.innerText.includes('Contact Admin'),
  supportText: document.body.innerText.includes('Finixmart Support') || document.body.innerText.includes('FinixMart Support'),
  convItems: document.querySelectorAll('[class*="conversation"], [class*="chat-item"]').length,
  textareas: document.querySelectorAll('textarea').length,
  imgs: [...document.querySelectorAll('img')].filter(i=>i.src.includes('chat')||i.alt).length,
}));
console.log(JSON.stringify(info));
await pg.screenshot({ path: '_support_desktop.png' });
await b.close();
