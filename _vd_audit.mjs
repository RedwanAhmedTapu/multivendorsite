// Vendor dashboard audit — real Chrome, VENDOR session.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const BASE = 'http://localhost:3000';
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--window-size=1440,900'] });
  const p = await browser.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const reqs = [];
  p.on('request', r => { if (r.url().includes('/api/')) reqs.push(`${r.method()} ${r.url().replace('http://localhost:5000/api', '')}`); });
  await p.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  await p.goto(`${BASE}/vendor-dashboard`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(12000);

  const m = await p.evaluate(() => {
    const text = document.body.innerText;
    return {
      url: location.pathname,
      hasKpi: /total sales|revenue|earnings|order count/i.test(text),
      hasOnboarding: /onboarding|store name|document|bank/i.test(text),
      headings: [...document.querySelectorAll('h1,h2,h3')].map(h => h.textContent.trim()).filter(Boolean).slice(0, 25),
      cards: document.querySelectorAll('[class*="rounded"][class*="border"], [class*="card"]').length,
      charts: document.querySelectorAll('canvas, svg.recharts-surface, [class*="recharts"]').length,
      textSample: text.slice(0, 1500),
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
    };
  });
  console.log('URL:', m.url);
  console.log('KPI-ish text:', m.hasKpi, '| onboarding-ish:', m.hasOnboarding);
  console.log('HEADINGS:', JSON.stringify(m.headings, null, 1));
  console.log('cards~:', m.cards, 'charts:', m.charts, 'overflow:', m.sw - m.iw);
  console.log('TEXT:', m.textSample.replace(/\n+/g, ' | ').slice(0, 1200));
  console.log('\nAPI REQUESTS:');
  [...new Set(reqs)].forEach(r => console.log(' ', r));
  await p.screenshot({ path: '../multivendorbackend/_vd_1440.png', fullPage: false });
  await browser.close();
})();
