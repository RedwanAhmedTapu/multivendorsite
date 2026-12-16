// Verify Single Product draft preview inside the Design Studio canvas.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const BASE = 'http://localhost:3000';
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--window-size=1440,900'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await page.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  await page.goto(`${BASE}/admin-dashboard/theme-manage/design`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  try {
    await page.waitForFunction(() => document.querySelector('iframe'), { timeout: 60000, polling: 1000 });
  } catch {}
  await sleep(6000);

  // Select "Single Product" in the rail
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('nav[aria-label="Design studio pages"] button')].find(b => b.textContent.includes('Single Product'));
    btn?.click();
  });
  await sleep(4000);

  // Find the preview iframe and inspect its document
  const frames = page.frames();
  const previewFrame = frames.find(f => f.url().includes('/storefront-preview'));
  console.log('preview frame found:', !!previewFrame, previewFrame?.url());
  if (previewFrame) {
    await sleep(9000); // product fetch + client render
    const inner = await previewFrame.evaluate(() => ({
      banner: document.body.innerText.slice(0, 200),
      hasProduct: /Lenovo|Yoga|৳|TK|Add to Cart/i.test(document.body.innerText),
      hasSoldBy: /Sold by|Finixmart/i.test(document.body.innerText),
      loading: document.body.innerText.includes('Loading product preview'),
      error: document.body.innerText.includes("Couldn't load the preview product"),
      tabs: /Description|Reviews/i.test(document.body.innerText),
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
    }));
    console.log(JSON.stringify(inner, null, 1));
    await previewFrame.evaluate(() => window.scrollTo(0, 600));
    await sleep(500);
    await page.screenshot({ path: '_ds_product_preview.png' });
  }
  const fatal = errors.filter(e => !/favicon|404|net::|resource|Download the React/i.test(e));
  console.log('pageerrors:', fatal.slice(0, 5));
  await browser.close();
})();
