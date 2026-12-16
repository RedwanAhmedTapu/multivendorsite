// Store Editor redesign verification — real Chrome, vendor session injected.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');

const BASE = 'http://localhost:3000';
const TOKEN = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/vtok.txt', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const persistRoot = JSON.stringify({
  auth: {
    user: {
      id: 'cmiu7fdrq0000h9eafdh98xru',
      rawId: 'cmiu7fduh0002h9ea78y4acau',
      name: 'Demo Vendor',
      email: 'redwan25880@gmail.com',
      role: 'VENDOR',
      vendorId: 'cmiu7fdrq0000h9eafdh98xru',
      employeeId: null,
    },
    accessToken: TOKEN,
  },
  _persist: { version: -1, rehydrated: true },
});

const results = [];
const log = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: CHROME,
    args: ['--no-sandbox', '--window-size=1440,900'],
  });

  // ── Pass 1: responsive sweep ────────────────────────────────────────────
  for (const w of [390, 430, 768, 1366, 1440, 1920]) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: w < 500 ? 844 : 900 });
    await page.evaluateOnNewDocument((pr) => {
      try { localStorage.setItem('persist:root', pr); } catch {}
    }, persistRoot);
    await page.goto(`${BASE}/store-editor`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await new Promise(r => setTimeout(r, 9000));
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      title: document.title,
      hasTopbar: !!document.querySelector('h-16'),
      moduleCards: document.querySelectorAll('[draggable="true"]').length,
      fab: [...document.querySelectorAll('button')].some(b => /Modules|Configure/.test(b.textContent || '')),
      modulesBtn: [...document.querySelectorAll('button')].some(b => (b.getAttribute('aria-label') || '').includes('module palette')),
    }));
    const overflow = m.sw - m.iw;
    log(`viewport ${w}px`, overflow <= 0, `scrollWidth=${m.sw} innerWidth=${m.iw} overflow=${overflow}px modules=${m.moduleCards} fab=${m.fab} paletteBtn=${m.modulesBtn}`);
    await page.screenshot({ path: `se_${w}.png` });
    await page.close();
  }

  // ── Pass 2: desktop interactions at 1366 ────────────────────────────────
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 768 });
    await page.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, persistRoot);
    await page.goto(`${BASE}/store-editor`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await new Promise(r => setTimeout(r, 10000));

    // Click first gallery row → config form should open
    const galleryRow = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('div[role="button"]')].filter(d => d.querySelector('img'));
      return rows.length;
    });
    log('gallery rows present', galleryRow > 0, `${galleryRow} rows`);

    // Click a module card on canvas (draggable wrapper with ring on select)
    const clicked = await page.evaluate(() => {
      const wrappers = [...document.querySelectorAll('div[draggable="true"]')];
      if (wrappers.length > 1) { wrappers[1].dispatchEvent(new MouseEvent('click', { bubbles: true })); return wrappers.length; }
      return 0;
    });
    await new Promise(r => setTimeout(r, 1500));
    const cfg = await page.evaluate(() => ({
      configHeader: document.body.innerText.includes('Common') || document.body.innerText.includes('Save changes'),
      saveBtn: [...document.querySelectorAll('button')].some(b => /Save changes|Waiting for server/.test(b.textContent || '')),
    }));
    log('canvas module select → config panel', cfg.saveBtn, `wrappers=${clicked} saveBtn=${cfg.saveBtn}`);
    await page.screenshot({ path: 'se_1366_config.png' });

    // Demo modal: click a palette module card
    await page.evaluate(() => {
      const cards = [...document.querySelectorAll('div[role="button"][draggable="true"]')];
      // ModuleItemCard has role=button + draggable; pick one in left sidebar (first match)
      if (cards.length) cards[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await new Promise(r => setTimeout(r, 1500));
    const modal = await page.evaluate(() => ({
      open: !!document.querySelector('[role="dialog"][aria-modal="true"]'),
      hasScrim: !!document.querySelector('.bg-foreground\\/50, [class*="bg-foreground/50"]'),
    }));
    log('demo modal opens with scrim', modal.open, `scrim=${modal.hasScrim}`);
    await page.screenshot({ path: 'se_1366_modal.png' });
    await page.keyboard.press('Escape');
    await page.close();
  }

  // ── Pass 3: mobile interactions at 390 ─────────────────────────────────
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await page.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, persistRoot);
    await page.goto(`${BASE}/store-editor`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await new Promise(r => setTimeout(r, 10000));

    // TopBar Modules button → palette sheet
    const palBtn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '') === 'Open module palette'));
    const palExists = await palBtn.evaluate(b => !!b);
    log('mobile palette button', palExists);
    if (palExists) {
      await palBtn.click();
      await new Promise(r => setTimeout(r, 1200));
      const sheet = await page.evaluate(() => ({
        open: document.body.innerText.includes('Store Modules'),
        search: !!document.querySelector('input[aria-label="Search modules"], input[placeholder*="Search modules"]'),
      }));
      log('mobile palette sheet opens + search', sheet.open && sheet.search, JSON.stringify(sheet));
      await page.screenshot({ path: 'se_390_palette.png' });
      await page.keyboard.press('Escape');
      await new Promise(r => setTimeout(r, 800));
    }

    // FAB → right sheet (gallery)
    const fab = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => /Modules|Configure/.test(b.textContent || '') && b.className.includes('fixed')));
    const fabExists = await fab.evaluate(b => !!b);
    log('mobile FAB', fabExists);
    if (fabExists) {
      await fab.click();
      await new Promise(r => setTimeout(r, 1200));
      const right = await page.evaluate(() => document.body.innerText.includes('Added Modules'));
      log('mobile right sheet (gallery)', right);
      await page.screenshot({ path: 'se_390_sheet.png' });
      await page.keyboard.press('Escape');
    }
    await page.close();
  }

  await browser.close();
  const fails = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - fails}/${results.length} checks passed ===`);
})();
