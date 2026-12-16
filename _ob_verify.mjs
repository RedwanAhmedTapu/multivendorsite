import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto('http://localhost:3000/vendor-dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(15000);
console.log('url:', pg.url());
let info;
for (let i = 0; i < 5; i++) {
  try {
    info = await pg.evaluate(() => ({
  hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  headings: [...document.querySelectorAll('h1,h2,h3')].map(h => h.textContent.trim()).slice(0, 10),
  steps: document.querySelectorAll('nav[aria-label="Onboarding steps"] li').length,
  pills: document.querySelectorAll('button[aria-current]').length,
  }));
    break;
  } catch (e) { console.log('eval retry', i, e.message.slice(0, 60)); await sleep(4000); }
}
console.log(JSON.stringify(info));
for (const w of [280, 390, 768, 1024, 1280, 1440]) {
  await pg.setViewport({ width: w, height: 900 }); await sleep(800);
  const r = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  console.log(w, 'hovf:', r.sw > r.cw + 1);
  await pg.screenshot({ path: `ob_${w}.png` });
}
// step navigation: click Address pill/step if present
await pg.setViewport({ width: 1440, height: 900 }); await sleep(500);
await pg.evaluate(() => {
  const btns = [...document.querySelectorAll('button')];
  const t = btns.find(b => /Address/.test(b.textContent) && b.closest('nav'));
  t?.click();
});
await sleep(1500);
await pg.screenshot({ path: 'ob_step2.png' });
console.log('step2 url ok');
await b.close();
