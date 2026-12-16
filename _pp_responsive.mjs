// Single Product Page responsiveness sweep — real Chrome, public page.
import { createRequire } from 'node:module';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const BASE = 'http://localhost:3000';
const SLUG = 'lenovo-yoga-9i-intel-core-ultra-7-convertible';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WIDTHS = [280, 320, 360, 390, 430, 768, 1024, 1440];

const results = [];
const log = (n, ok, d = '') => { results.push({ n, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  for (const w of WIDTHS) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: w < 500 ? 800 : 900 });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e).slice(0, 150)));
    await page.goto(`${BASE}/products/${SLUG}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await new Promise(r => setTimeout(r, 7000));
    const m = await page.evaluate(() => {
      const doc = document.documentElement;
      // find widest offending elements (scrollWidth contributors)
      const wide = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > window.innerWidth + 1 && wide.length < 5) {
          wide.push(`${el.tagName}.${String(el.className).slice(0, 60)} w=${Math.round(r.width)}`);
        }
      });
      return {
        sw: doc.scrollWidth, iw: window.innerWidth,
        title: document.title.slice(0, 40),
        hasPrice: document.body.innerText.includes('৳') || document.body.innerText.includes('Tk'),
        hasTabs: !!document.body.innerText.match(/Description|Specification|Reviews/),
        hasSoldBy: document.body.innerText.includes('Sold by') || document.body.innerText.includes('Finixmart'),
        hasWarranty: /warranty/i.test(document.body.innerText),
        wide,
        imgBroken: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).length,
      };
    });
    const overflow = m.sw - m.iw;
    log(`${w}px no h-overflow`, overflow <= 0, `sw=${m.sw} iw=${m.iw} over=${overflow}`);
    if (overflow > 0) console.log('   offenders:', m.wide.join(' || '));
    log(`${w}px content present`, m.hasPrice && m.hasTabs && m.hasSoldBy, `price=${m.hasPrice} tabs=${m.hasTabs} soldby=${m.hasSoldBy} warranty=${m.hasWarranty}`);
    if (w === 390 || w === 768 || w === 1440) await page.screenshot({ path: `../multivendorbackend/_pp_${w}.png` });
    const fatal = errors.filter(e => !/favicon|404|net::|resource/i.test(e));
    if (fatal.length) console.log(`   pageerrors@${w}:`, fatal.slice(0, 2).join(' | '));
    await page.close();
  }
  await browser.close();
  const fails = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - fails}/${results.length} checks passed ===`);
})();
