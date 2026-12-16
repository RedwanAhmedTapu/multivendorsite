import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1280, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/vendor-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(10000);
console.log('url:', pg.url());
for (const w of [280, 320, 360, 390, 430, 768, 1024, 1280, 1440]) {
  await pg.setViewport({ width: w, height: 900 }); await sleep(900);
  const r = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight }));
  console.log(w, JSON.stringify({ sw: r.sw, cw: r.cw, hovf: r.sw > r.cw + 1, sh: r.sh }));
  await pg.screenshot({ path: `vd_${w}.png` });
}
await b.close();
