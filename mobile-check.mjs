import { chromium } from '/Users/stefanrimola/.hermes/hermes-agent/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:4173/?mobile=1', { waitUntil: 'networkidle' });
await page.screenshot({ path: '/Users/stefanrimola/projects/daily-2026-04-27-threshold-atlas/mobile-check.png', fullPage: true });
const data = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll('button')].map((b) => ({ text: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width) }));
  const root = document.documentElement;
  const body = document.body;
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    scrollWidth: root.scrollWidth,
    clientWidth: root.clientWidth,
    bodyScrollWidth: body.scrollWidth,
    noteText: document.getElementById('terrainHint')?.textContent,
    buttons,
    topbarHeight: Math.round(document.querySelector('.topbar')?.getBoundingClientRect().height || 0),
    hudCount: document.querySelectorAll('.viewport-hud > div').length,
  };
});
console.log(JSON.stringify(data, null, 2));
await browser.close();