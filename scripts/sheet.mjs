/** Tile several screenshots into one review image: node scripts/sheet.mjs out.png a.png b.png ... */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [out, ...files] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: Math.ceil(files.length / 2) * 360 } });
const img = (f) => `<img width="640" height="360" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`;
await page.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${files.map(img).join('')}</body>`);
await page.screenshot({ path: out });
await browser.close();
