import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--window-size=1440,900'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1440, height: 900 });
await pg.goto('http://localhost:3000/login', { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise(r => setTimeout(r, 2500));
const phoneBtn = await pg.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Phone'));
if (phoneBtn) { await phoneBtn.click(); await new Promise(r => setTimeout(r, 1000)); }
const phoneInput = await pg.$('input[name="phone"]');
await phoneInput.click({ clickCount: 3 }); await phoneInput.type('1876404904', { delay: 15 });
const pw = await pg.$('input[type="password"]');
await pw.click({ clickCount: 3 }); await pw.type('redwan12@#', { delay: 15 });
const signIn = await pg.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Sign In'));
await signIn.click();
await new Promise(r => setTimeout(r, 14000));
console.log('URL:', pg.url());
const keys = await pg.evaluate(() => Object.keys(localStorage));
console.log('KEYS:', JSON.stringify(keys));
for (const k of keys) {
  const v = await pg.evaluate(k2 => localStorage.getItem(k2), k);
  fs.writeFileSync(`C:/Users/redwa/AppData/Local/Temp/ls_${k.replace(/[^\w]/g,'_')}.txt`, v || '');
  console.log(k, 'len', (v||'').length);
}
await b.close();
