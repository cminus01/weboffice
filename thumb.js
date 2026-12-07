// 给一个网页拍一张小图：node thumb.js <网页文件> <输出.jpg>
// 要先 npm install playwright-core 并装好 chromium；浏览器不在默认位置就设环境变量 CHROME_PATH
const { chromium } = require('playwright-core');
(async () => {
  const [src, out] = process.argv.slice(2);
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  try {
    const pg = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5 });
    await pg.goto('file://' + encodeURI(src) + '?oe=off', { waitUntil: 'load', timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(2600);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 78, timeout: 25000, animations: 'disabled' });
  } finally { await b.close(); }
})().catch(e => { console.error(String(e).slice(0, 300)); process.exit(1); });
