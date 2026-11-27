// Saves each screen in design/screens.html to public/img/<id>.jpg.
// Run: node design/shoot.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1.5 });
  await page.goto('file://' + path.join(__dirname, 'screens.html'));
  await page.evaluate(() => document.fonts.ready);
  for (const screen of await page.locator('.screen').all()) {
    const id = await screen.getAttribute('id');
    await screen.scrollIntoViewIfNeeded();
    const box = await screen.boundingBox();
    // 6% of margin on every side, so the 4:5 shape is kept.
    const clip = { x: box.x - 43.2, y: box.y - 54, width: box.width + 86.4, height: box.height + 108 };
    await page.screenshot({ path: path.join(__dirname, '../public/img', id + '.jpg'), type: 'jpeg', quality: 86, clip });
    console.log(id);
  }
  await browser.close();
})();
