import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json','utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
for (const [w,h,name] of [[390,844,'mobile'],[768,1024,'tablet'],[1366,768,'desktop']]) {
  const pg = await b.newPage();
  pg.on('pageerror', e => console.log(name,'PAGEERR:', String(e).slice(0,200)));
  await pg.setViewport({ width: w, height: h });
  await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  await pg.goto('http://localhost:3000/vendor-dashboard/support', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(12000);
  const info = await pg.evaluate(() => ({
    url: location.pathname,
    hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    hasHeader: document.body.innerText.includes('Contact Admin'),
    snippet: document.body.innerText.slice(0,150).replace(/\n/g,' | '),
  }));
  console.log(name, JSON.stringify(info));
  await pg.screenshot({ path: `_support_${name}.png` });
  await pg.close();
}
await b.close();
