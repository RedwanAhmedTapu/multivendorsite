import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/project/finixmartproject/multivendorbackend/package.json');
const puppeteer = require('puppeteer');
const [,, url, persistPath, tag] = process.argv;
const PERSIST = fs.readFileSync(persistPath, 'utf8').trim();
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
const pg = await b.newPage();
pg.on('pageerror', e => console.log('PAGEERR:', String(e).slice(0,150)));
await pg.setViewport({ width: 1440, height: 900 });
await pg.evaluateOnNewDocument((pr) => { try { localStorage.setItem('persist:root', pr); } catch {} }, PERSIST);
await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(9000);

// search enter navigation (no arrow — first result)
await pg.keyboard.down('Control'); await pg.keyboard.press('k'); await pg.keyboard.up('Control');
await sleep(500);
await pg.keyboard.type('commission', { delay: 40 });
await sleep(700);
const first = await pg.evaluate(() => document.querySelector('[role="option"]')?.textContent?.trim().slice(0,60));
console.log('first result:', first);
await pg.keyboard.press('Enter');
await sleep(4000);
console.log('url after enter:', pg.url());

// mobile drawer
await pg.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(8000);
await pg.setViewport({ width: 390, height: 844 }); await sleep(900);
await pg.click('header button[aria-label*="menu" i]');
await sleep(800);
const drawer = await pg.evaluate(() => {
  const asides=[...document.querySelectorAll('aside')].map(a=>{const r=a.getBoundingClientRect();return {l:r.left,w:r.width,pos:getComputedStyle(a).position,vis:r.width>0}});
  return asides;
});
console.log('asides@390:', JSON.stringify(drawer));
await pg.screenshot({ path: `${tag}_drawer.png` });
// click first nav link in open drawer
const clicked = await pg.evaluate(() => {
  const aside=[...document.querySelectorAll('aside')].find(a=>{const r=a.getBoundingClientRect();return r.left>-60&&r.width>200});
  if(!aside) return 'noaside';
  const l=[...aside.querySelectorAll('a')].find(a=>a.getBoundingClientRect().width>0);
  if(l){l.click(); return l.textContent.trim().slice(0,30)}
  return 'nolink';
});
console.log('clicked:', clicked);
await sleep(1500);
const closed = await pg.evaluate(() => {
  const aside=[...document.querySelectorAll('aside')].find(a=>{const r=a.getBoundingClientRect();return r.left>-60&&r.width>200});
  return aside ? Math.round(aside.getBoundingClientRect().left) : 'gone';
});
console.log('drawer left after nav:', closed, 'url:', pg.url());
await b.close();
