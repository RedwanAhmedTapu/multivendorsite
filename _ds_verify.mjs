// Design Studio verification — real Chrome, ADMIN session injected.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');

const BASE = 'http://localhost:3000';
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const results = [];
const log = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

async function newAdminPage(browser, w, h) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  return { page, errors };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--window-size=1440,900'] });

  // ── Desktop pass ──────────────────────────────────────────────────────
  {
    const { page, errors } = await newAdminPage(browser, 1440, 900);
    await page.goto(`${BASE}/admin-dashboard/theme-manage/design`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    try {
      await page.waitForFunction(
        () => document.body.innerText.includes('Design Studio') || document.body.innerText.includes('Access denied') || document.querySelector('iframe'),
        { timeout: 60000, polling: 1000 },
      );
    } catch { /* fall through to evaluate anyway */ }
    await sleep(6000);

    const m = await page.evaluate(() => ({
      url: location.pathname,
      title: document.body.innerText.includes('Design Studio'),
      railButtons: [...document.querySelectorAll('nav[aria-label="Design studio pages"] button')].map(b => b.textContent.trim()),
      hasIframe: !!document.querySelector('iframe'),
      iframeSrc: document.querySelector('iframe')?.src || '',
      layoutBtns: [...document.querySelectorAll('[aria-label="Preview layout"] button')].map(b => b.textContent.trim()),
      deviceBtns: document.querySelectorAll('[aria-label="Preview device"] button').length,
      denied: document.body.innerText.includes('Access denied'),
    }));
    log('studio loads for ADMIN', m.title && !m.denied, `url=${m.url}`);
    log('rail has 12 entries', m.railButtons.length === 12, `${m.railButtons.length}: ${m.railButtons.slice(0, 5).join(',')}…`);
    log('preview iframe present', m.hasIframe, m.iframeSrc);
    log('layout selector present', m.layoutBtns.length === 3, m.layoutBtns.join(','));
    log('device switcher present', m.deviceBtns === 3, `${m.deviceBtns} buttons`);
    await page.screenshot({ path: '_ds_desktop.png', fullPage: false });

    // Click each rail entry, verify inspector swaps
    const railLabels = ['Header & Navigation', 'Homepage', 'Footer', 'Product Listing', 'Single Product', 'Cart', 'Checkout', 'Layout & Spacing', 'Product Cards & Listing Grid', 'Colors & Theme', 'Sliders & Banners'];
    let swaps = 0;
    for (const label of railLabels) {
      const clicked = await page.evaluate((lbl) => {
        const btn = [...document.querySelectorAll('nav[aria-label="Design studio pages"] button')].find(b => b.textContent.includes(lbl));
        if (btn) { btn.click(); return true; } return false;
      }, label);
      if (clicked) { await sleep(2500); swaps++; }
    }
    log('rail navigation swaps inspector', swaps === railLabels.length, `${swaps}/${railLabels.length} clicked`);
    const afterNav = await page.evaluate(() => ({
      sub: document.body.innerText.slice(0, 400),
      hasLifecycle: document.body.innerText.includes('Publish') || document.body.innerText.includes('draft'),
      iframeStill: !!document.querySelector('iframe'),
    }));
    log('inspector renders content after nav', afterNav.hasLifecycle || afterNav.sub.length > 100, '');
    await page.screenshot({ path: '_ds_after_nav.png' });

    // Device switcher: click mobile, check iframe max-width style
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll('[aria-label="Preview device"] button')];
      btns[2]?.click();
    });
    await sleep(800);
    const dev = await page.evaluate(() => {
      const f = document.querySelector('iframe');
      return { w: f ? getComputedStyle(f).maxWidth : null, pressed: [...document.querySelectorAll('[aria-label="Preview device"] button')].map(b => b.getAttribute('aria-pressed')) };
    });
    log('mobile device width applies', dev.w === '390px', `maxWidth=${dev.w} pressed=${dev.pressed}`);

    // Layout selector: click Layout 2
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('[aria-label="Preview layout"] button')].find(b => b.textContent.includes('Layout 2'));
      btn?.click();
    });
    await sleep(800);
    const lay = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Preview layout"] button')].map(b => b.getAttribute('aria-pressed')));
    log('layout selector toggles', lay[1] === 'true', lay.join(','));

    const fatal = errors.filter(e => !/favicon|404|net::|Failed to load resource/i.test(e));
    log('no fatal page errors (desktop)', fatal.length === 0, fatal.slice(0, 3).join(' | '));
    await page.close();
  }

  // ── Tablet + mobile studio chrome ─────────────────────────────────────
  for (const [w, h, name] of [[768, 1024, 'tablet'], [390, 844, 'mobile']]) {
    const { page, errors } = await newAdminPage(browser, w, h);
    await page.goto(`${BASE}/admin-dashboard/theme-manage/design`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    try {
      await page.waitForFunction(() => document.querySelector('iframe') || document.body.innerText.includes('Access denied'), { timeout: 60000, polling: 1000 });
    } catch {}
    await sleep(5000);
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      railVisible: !!document.querySelector('nav[aria-label="Design studio pages"]'),
      iframe: !!document.querySelector('iframe'),
    }));
    log(`studio ${name} no h-overflow`, m.sw <= m.iw, `sw=${m.sw} iw=${m.iw}`);
    log(`studio ${name} rail+preview render`, m.railVisible && m.iframe);
    await page.screenshot({ path: `_ds_${name}.png` });
    const fatal = errors.filter(e => !/favicon|404|net::|Failed to load resource/i.test(e));
    log(`studio ${name} no fatal errors`, fatal.length === 0, fatal.slice(0, 2).join(' | '));
    await page.close();
  }

  await browser.close();
  const fails = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - fails}/${results.length} checks passed ===`);
})();
