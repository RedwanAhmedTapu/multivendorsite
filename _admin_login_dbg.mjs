import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--window-size=1440,900'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1440, height: 900 });
pg.on('console', m => { const t = m.text(); if (/error|fail/i.test(t)) console.log('CONSOLE:', t.slice(0, 200)); });
await pg.goto('http://localhost:3000/login', { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise(r => setTimeout(r, 2500));
await pg.screenshot({ path: '_dbg_login1.png' });
console.log('BTNS:', await pg.$$eval('button', els => els.map(e => e.textContent?.trim()).filter(Boolean).slice(0, 30)));
console.log('INPUTS:', await pg.$$eval('input', els => els.map(e => ({ type: e.type, name: e.name, ph: e.placeholder }))));
const phoneBtn = await pg.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Phone'));
if (phoneBtn) { await phoneBtn.click(); await new Promise(r => setTimeout(r, 1000)); }
console.log('INPUTS2:', await pg.$$eval('input', els => els.map(e => ({ type: e.type, name: e.name, ph: e.placeholder }))));
await pg.screenshot({ path: '_dbg_login2.png' });
await b.close();
