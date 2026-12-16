import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,200)));
pg.on('console', m => { if(m.type()==='error') console.log('CERR:', m.text().slice(0,200)); });
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/admin-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(9000);
await pg.evaluate(() => { [...document.querySelectorAll('button')].find(b=>/search pages/i.test(b.textContent))?.click(); });
await sleep(700);
await pg.keyboard.type('refunds', { delay: 40 });
await sleep(700);
const info = await pg.evaluate(() => ({
  opts: [...document.querySelectorAll('[role="option"]')].map(o=>o.textContent.trim().slice(0,40)),
}));
console.log(JSON.stringify(info));
// click first option directly
await pg.evaluate(() => document.querySelector('[role="option"]')?.dispatchEvent(new MouseEvent('click',{bubbles:true})));
await sleep(6000);
console.log('url after click:', pg.url());
await b.close();
