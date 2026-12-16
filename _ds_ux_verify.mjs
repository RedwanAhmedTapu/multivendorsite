// Design Studio UX milestone verification — panels, focus mode, sticky bar, 8 widths.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const BASE = 'http://localhost:3000';
const PERSIST = fs.readFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json', 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
// evaluate with retry — dev-server recompiles can destroy the context mid-eval
const ev = async (p, fn, ...args) => {
  for (let i = 0; i < 4; i++) {
    try { return await p.evaluate(fn, ...args); } catch (e) {
      if (!/destroyed|navigation/i.test(String(e))) throw e;
      await sleep(1500);
    }
  }
  return null;
};
const results = [];
const log = (n, ok, d = '') => { results.push({ n, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

async function page(browser, w, h) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
  await p.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
  await p.goto(`${BASE}/admin-dashboard/theme-manage/design`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  try { await p.waitForFunction(() => document.querySelector('iframe') || document.body.innerText.includes('Access denied'), { timeout: 60000, polling: 1000 }); } catch {}
  await sleep(5000);
  return { p, errs };
}
const vis = async (p) => ev(p, () => {
  const r = (sel) => { const el = document.querySelector(`[data-studio-panel="${sel}"]`); return el ? getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0 : false; };
  return { nav: r('nav'), preview: r('preview'), inspector: r('inspector'), sw: document.documentElement.scrollWidth, iw: window.innerWidth };
});
const clickRail = (p, label) => ev(p, (lbl) => {
  const b = [...document.querySelectorAll('nav[aria-label="Design studio pages"] button')].find(x => x.textContent.includes(lbl));
  if (b) { b.click(); return true; } return false;
}, label);
const toggle = (p, label) => ev(p, (lbl) => {
  const b = [...document.querySelectorAll('button[aria-label]')].find(x => x.getAttribute('aria-label') === lbl);
  if (b) { b.click(); return true; } return false;
}, label);

(async () => {
  const browser = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--window-size=1440,900'] });

  // ── A. Desktop panel toggles ──────────────────────────────────────────
  {
    const { p, errs } = await page(browser, 1440, 900);
    let v = await vis(p);
    log('desktop all 3 panels visible', v.nav && v.preview && v.inspector, JSON.stringify(v));

    await toggle(p, 'Toggle navigation panel'); await sleep(400); v = await vis(p);
    log('hide nav', !v.nav && v.preview && v.inspector);
    await toggle(p, 'Toggle navigation panel'); await sleep(400); v = await vis(p);
    log('restore nav', v.nav && v.preview && v.inspector);

    await toggle(p, 'Toggle preview panel'); await sleep(400); v = await vis(p);
    log('hide preview → inspector expands', !v.preview && v.nav && v.inspector, `inspW check`);
    const inspW = await ev(p, () => { const a = document.querySelector('[data-studio-panel="inspector"]'); return a ? Math.round(a.getBoundingClientRect().width) : 0; });
    log('inspector expanded when preview hidden', inspW > 700, `w=${inspW}`);
    await toggle(p, 'Toggle preview panel'); await sleep(400); v = await vis(p);
    log('restore preview', v.nav && v.preview && v.inspector);

    await toggle(p, 'Toggle inspector panel'); await sleep(400); v = await vis(p);
    log('hide inspector', v.nav && v.preview && !v.inspector);
    await toggle(p, 'Toggle inspector panel'); await sleep(400); v = await vis(p);
    log('restore inspector', v.nav && v.preview && v.inspector);

    // ── C. Product Cards focus mode ─────────────────────────────────────
    await clickRail(p, 'Product Cards'); await sleep(4000); v = await vis(p);
    log('product-cards: nav+preview auto-hidden', !v.nav && !v.preview && v.inspector);
    const inspW2 = await ev(p, () => { const a = document.querySelector('[data-studio-panel="inspector"]'); return a ? Math.round(a.getBoundingClientRect().width) : 0; });
    log('product-cards: inspector wide', inspW2 > 700, `w=${inspW2}`);
    const hasEditor = await ev(p, () => document.body.innerText.includes('Product Card Design'));
    log('product-cards editor mounted', hasEditor);

    // manual restore nav inside focus mode
    await toggle(p, 'Toggle navigation panel'); await sleep(400); v = await vis(p);
    log('focus mode: manual nav restore works', v.nav && !v.preview && v.inspector);
    await toggle(p, 'Toggle navigation panel'); await sleep(300); // hide again
    await toggle(p, 'Toggle preview panel'); await sleep(400); v = await vis(p);
    log('focus mode: manual preview restore works', !v.nav && v.preview && v.inspector);
    await toggle(p, 'Toggle preview panel'); await sleep(300);

    // navigate away → normal prefs restored (all were visible before)
    await clickRail(p, 'Homepage'); await sleep(3000); v = await vis(p);
    log('leave product-cards → normal prefs restored', v.nav && v.preview && v.inspector, JSON.stringify(v));

    // ── B. Sticky toolbar ───────────────────────────────────────────────
    await clickRail(p, 'Homepage'); await sleep(3000);
    const sticky = await ev(p, () => {
      const bar = document.querySelector('[data-testid="theme-lifecycle-sticky-bar"]');
      if (!bar) return { found: false };
      const aside = bar.closest('aside');
      const before = bar.getBoundingClientRect().top;
      aside.scrollTop = 600;
      const after = bar.getBoundingClientRect().top;
      const cs = getComputedStyle(bar);
      return { found: true, sticky: cs.position, moved: Math.abs(after - before) < 40, top: after, h: Math.round(bar.getBoundingClientRect().height) };
    });
    log('lifecycle bar is sticky & stays on scroll', sticky.found && sticky.sticky === 'sticky' && sticky.moved, `h=${sticky.h} top=${Math.round(sticky.top ?? 0)}`);
    log('compact toolbar height < 90px', sticky.h < 90, `h=${sticky.h}`);
    const actionCount = await ev(p, () => [...document.querySelectorAll('[data-testid="theme-lifecycle-sticky-bar"] button')].length);
    log('all lifecycle actions present (>=7)', actionCount >= 7, `${actionCount} buttons`);

    const fatal = errs.filter(e => !/favicon|404|net::|resource|Download the React/i.test(e));
    log('desktop no fatal errors', fatal.length === 0, fatal.slice(0, 2).join('|'));
    await p.close();
  }

  // ── E. Responsive sweep ───────────────────────────────────────────────
  for (const w of [280, 320, 360, 390, 430, 768, 1024, 1440]) {
    const { p, errs } = await page(browser, w, w < 500 ? 800 : 900);
    const m = await vis(p);
    log(`${w}px no h-overflow`, m.sw <= m.iw, `sw=${m.sw} iw=${m.iw}`);
    // count visible panels
    const vp = [m.nav, m.preview, m.inspector].filter(Boolean).length;
    log(`${w}px panel strategy`, w < 1366 ? vp === 1 : vp === 3, `visible=${vp} nav=${m.nav} prev=${m.preview} insp=${m.inspector}`);
    // mobile switcher present <lg
    const sw = await ev(p, () => !!([...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Pages')));
    if (w < 1366) log(`${w}px mobile panel switcher`, sw);
    // switch to preview panel on mobile
    if (w < 1366) {
      await ev(p, () => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Preview'); b?.click(); });
      await sleep(1500);
      const v2 = await vis(p);
      log(`${w}px switch to preview panel`, v2.preview && !v2.inspector, `prev=${v2.preview} insp=${v2.inspector}`);
      await ev(p, () => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Pages'); b?.click(); });
      await sleep(800);
      const v3 = await vis(p);
      log(`${w}px switch to pages panel`, v3.nav && !v3.inspector, `nav=${v3.nav}`);
    }
    const fatal = errs.filter(e => !/favicon|404|net::|resource|Download the React/i.test(e));
    if (fatal.length) console.log(`   errors@${w}:`, fatal.slice(0, 2).join(' | '));
    await p.screenshot({ path: `../multivendorbackend/_ux_${w}.png` });
    await p.close();
  }

  // ── D. Unsaved state survives panel toggles ───────────────────────────
  {
    const { p } = await page(browser, 1440, 900);
    // dirty the draft: click first PresetPicker option in Homepage editor if present
    await clickRail(p, 'Homepage'); await sleep(3000);
    const dirtied = await ev(p, () => {
      // find a preset option button inside inspector and click it
      const btns = [...document.querySelectorAll('aside:last-of-type button')];
      const opt = btns.find(b => b.getAttribute('aria-pressed') === 'false' && b.closest('[class*="grid"]'));
      if (opt) { opt.click(); return opt.textContent?.slice(0, 40); }
      return null;
    });
    await sleep(800);
    const hadDirty = await ev(p, () => document.body.innerText.includes('Unsaved changes'));
    // toggle panels rapidly
    await toggle(p, 'Toggle navigation panel'); await sleep(200);
    await toggle(p, 'Toggle preview panel'); await sleep(200);
    await toggle(p, 'Toggle inspector panel'); await sleep(200);
    await toggle(p, 'Toggle inspector panel'); await sleep(200);
    await toggle(p, 'Toggle preview panel'); await sleep(200);
    await toggle(p, 'Toggle navigation panel'); await sleep(600);
    const stillDirty = await ev(p, () => document.body.innerText.includes('Unsaved changes'));
    log('unsaved state survives panel toggles', !dirtied || stillDirty, `dirtied=${dirtied ? 'yes' : 'no'} stillDirty=${stillDirty}`);
    // restore: reload page discards nothing server-side; reload draft via Reload button? Just close.
    await p.close();
  }

  await browser.close();
  const fails = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - fails}/${results.length} checks passed ===`);
})();
