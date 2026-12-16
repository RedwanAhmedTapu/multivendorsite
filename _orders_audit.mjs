// Orders page — real Chrome, saved VENDOR session.
// Captures screenshots + DOM measurements at 1440x900, 1280x800, 375x812.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const BASE = 'http://localhost:3000';
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vendor_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.argv[2] || 'E:/project/finixmartproject/multivendorsite/_orders_after';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const p = await browser.newPage();
  await p.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(`${BASE}/vendor-dashboard/orders`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(9000);

  for (const [w, h] of [[1440, 900], [1280, 800], [375, 812]]) {
    await p.setViewport({ width: w, height: h });
    await sleep(900);
    const res = await p.evaluate(() => {
      const cs = (el, props) => {
        if (!el) return null;
        const s = getComputedStyle(el);
        const out = {};
        props.forEach(k => (out[k] = s[k]));
        return out;
      };
      const chain = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          cls: (typeof el.className === 'string' ? el.className : '').slice(0, 130),
          rect: { top: Math.round(b.top), height: Math.round(b.height), bottom: Math.round(b.bottom) },
          style: cs(el, ['height', 'minHeight', 'maxHeight', 'flexGrow', 'flexShrink', 'flexBasis', 'overflowY', 'overflowX', 'position', 'marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'display']),
        };
      };
      const main = document.querySelector('main');
      const pageRoot = main?.querySelector(':scope > div > div');
      const card = document.querySelector('main .rounded-2xl.border');
      const pagination = document.querySelector('main nav[aria-label="Pagination"]');
      const footer = document.querySelector('main footer');
      const statGrid = document.querySelector('main .grid.grid-cols-2');
      const statCards = statGrid ? [...statGrid.children] : [];
      return {
        viewport: { w: innerWidth, h: innerHeight },
        docScrollH: document.documentElement.scrollHeight,
        scroller: main ? { scrollH: main.scrollHeight, clientH: main.clientHeight, over: main.scrollHeight - main.clientHeight } : null,
        main: chain(main),
        mainParent: chain(main?.parentElement),
        pageRoot: chain(pageRoot),
        tableCard: chain(card),
        pagination: chain(pagination),
        footer: chain(footer),
        statGrid: chain(statGrid),
        statCards: statCards.map((c) => {
          const s = getComputedStyle(c);
          const b = c.getBoundingClientRect();
          return {
            w: Math.round(b.width), h: Math.round(b.height),
            padding: s.padding, shadow: s.boxShadow, radius: s.borderRadius,
            border: s.borderTopWidth + ' ' + s.borderTopColor, bg: s.backgroundColor,
            text: c.textContent.replace(/\s+/g, ' ').trim().slice(0, 60),
          };
        }),
      };
    });
    console.log(`\n=== ${w}x${h} ===`);
    console.log(JSON.stringify(res, null, 1));
    await p.screenshot({ path: `${OUT}/orders_${w}x${h}.png` });
    if (w !== 375) {
      await p.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = m.scrollHeight; });
      await sleep(600);
      await p.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = m.scrollHeight; });
      await sleep(400);
      const bottom = await p.evaluate(() => {
        const m = document.querySelector('main');
        const pag = document.querySelector('main nav[aria-label="Pagination"]');
        const card = pag ? pag.parentElement : null;
        const wrap = m?.querySelector(':scope > div');
        return {
          scrollTop: m.scrollTop, maxScroll: m.scrollHeight - m.clientHeight,
          mainH: Math.round(m.getBoundingClientRect().height),
          pagBot: pag ? Math.round(pag.getBoundingClientRect().bottom) : null,
          cardBot: card ? Math.round(card.getBoundingClientRect().bottom) : null,
          wrapBot: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
          mainBot: Math.round(m.getBoundingClientRect().bottom),
          mainScrollH: m.scrollHeight, mainClientH: m.clientHeight,
          pageRootH: Math.round(document.querySelector('main > div > div')?.getBoundingClientRect().height || 0),
        };
      });
      console.log('BOTTOM:', JSON.stringify(bottom));
      await p.screenshot({ path: `${OUT}/orders_${w}x${h}_bottom.png` });
    }
  }
  await browser.close();
})();
