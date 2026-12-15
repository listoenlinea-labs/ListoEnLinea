const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const scenario of [
      { width: 1440, height: 900, variant: 'hd' },
      { width: 390, height: 844, variant: 'mobile' },
      { width: 1440, height: 900, variant: 'mobile', connection: { effectiveType: '3g' } },
      { width: 1440, height: 900, variant: 'mobile', connection: { saveData: true } },
    ]) {
      const page = await browser.newPage({ viewport: { width: scenario.width, height: scenario.height } });
      if (scenario.connection) await page.addInitScript(connection => {
        Object.defineProperty(navigator, 'connection', { configurable: true, value: connection });
      }, scenario.connection);
      await page.route('https://fonts.googleapis.com/**', r => r.abort());
      await page.route('https://fonts.gstatic.com/**', r => r.abort());
      const media = [];
      page.on('request', request => { if (request.url().includes('/assets/media/')) media.push(request.url()); });
      await page.goto('http://127.0.0.1:8080/index.html', { waitUntil: 'load' });
      assert.equal(media.length, 0, 'no video, poster or manifest download before user opens it');
      const video = page.locator('.hero-film-video');
      await page.locator('.hero-play').click();
      await video.waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.querySelector('video').currentTime > .3, { timeout: 15000 });
      const state = await video.evaluate(v => ({ src: v.currentSrc, poster: v.poster, duration: v.duration, width: v.videoWidth, error: v.error }));
      assert(state.src.endsWith(`-${scenario.variant}.mp4`), 'select correct connection/device variant');
      assert(state.poster.endsWith('-poster.webp'));
      assert(state.duration >= 47 && state.duration < 50, 'full uploaded clip retained');
      assert.equal(state.width, scenario.variant === 'hd' ? 1920 : 1280);
      assert.equal(state.error, null);
      assert.equal(await page.locator('[data-film-status]').isVisible(), false);
      await page.locator('[data-film-toggle]').click();
      assert(await video.evaluate(v => v.paused), 'pause button controls the real video');
      await page.locator('[data-film-toggle]').click();
      await page.waitForFunction(() => !document.querySelector('video').paused);
      await page.locator('[data-film-close]').click();
      assert.equal(await video.getAttribute('src'), null, 'closing releases the media source');
      assert.equal(await page.locator('#hero-film').isVisible(), false);
      await page.close();
    }
    const page = await browser.newPage();
    await page.route('**/assets/media/*.mp4', r => r.abort());
    await page.goto('http://127.0.0.1:8080/index.html');
    await page.locator('.hero-play').click();
    await page.waitForFunction(() => {
      const film = document.querySelector('#hero-film');
      return !film.hidden && film.querySelector('video').hidden && Number(film.querySelector('.reel-progress').getAttribute('aria-valuenow')) > 0;
    });
    assert.equal(await page.locator('[data-film-status]').isVisible(), false, 'failed video falls back to animated reel');
    await page.close();
    console.log('Studio media playback checks passed (desktop, mobile, slow connection, data saver, fallback).');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
