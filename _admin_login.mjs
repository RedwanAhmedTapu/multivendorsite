// One-time ADMIN login via the real UI; dumps persist:root for reuse.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--window-size=1440,900'] });
const pg = await b.newPage();
await pg.setViewport({ width: 1440, height: 900 });
pg.on('response', r => { if (r.url().includes('/api/auth/login')) console.log('LOGIN RESP:', r.status()); });
await pg.goto('http://localhost:3000/login', { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise(r => setTimeout(r, 2500));
const phoneBtn = await pg.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Phone'));
if (phoneBtn) { await phoneBtn.click(); await new Promise(r => setTimeout(r, 1000)); }
const phoneInput = await pg.$('input[name="phone"]');
await phoneInput.click({ clickCount: 3 }); await phoneInput.type('1951959919', { delay: 15 });
const pw = await pg.$('input[type="password"]');
await pw.click({ clickCount: 3 }); await pw.type('redwan12@#', { delay: 15 });
const signIn = await pg.evaluateHandle(() => [...document.querySelectorAll('button')].find(x => x.textContent?.trim() === 'Sign In'));
await signIn.click();
await new Promise(r => setTimeout(r, 10000));
console.log('URL:', pg.url());
const bodyText = await pg.$eval('body', el => el.innerText.slice(0, 300));
console.log('BODY:', bodyText.replace(/\n+/g, ' | '));
const pr = await pg.evaluate(() => localStorage.getItem('persist:root'));
fs.writeFileSync('C:/Users/redwa/AppData/Local/Temp/admin_persist.json', pr || '');
const parsed = pr ? JSON.parse(pr) : null;
console.log('role:', parsed?.auth?.user?.role, 'hasToken:', !!parsed?.auth?.accessToken);
await b.close();
