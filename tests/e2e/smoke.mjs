// End-to-end smoke test against the PRODUCTION bundle.
//
//   npm run test:e2e
//
// Builds the app, serves dist/ with Vite's preview server, and drives Chrome through every route at
// desktop, tablet and mobile widths. Exits non-zero on the first failed assertion group.
//
// Chrome is found via CHROME_PATH, or a standard Windows/macOS/Linux install location.

import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE = `http://127.0.0.1:${PORT}/`;
const ROUTES = ['overview', 'financials', 'filings', 'data-quality', 'profile'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

function findChrome() {
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error('Chrome not found. Set CHROME_PATH to a Chrome or Edge executable.');
  }
  return found;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Network failures (offline font CDN) are not app errors; anything else logged as an error is. */
function isAppConsoleError(text) {
  return !/net::ERR_/.test(text);
}

const failures = [];
const passes = [];

async function check(label, fn) {
  try {
    await fn();
    passes.push(label);
  } catch (error) {
    failures.push(`${label}: ${error.message.split('\n')[0]}`);
  }
}

async function openPage(browser, viewport, errors) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on('console', (msg) => {
    if (msg.type() === 'error' && isAppConsoleError(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return page;
}

const kpiValues = (page) => page.$$eval('section[aria-label="Key figures"] p.font-heading', (els) => els.map((e) => e.textContent));

async function run(browser) {
  // Layout checks on every route at every width.
  for (const viewport of VIEWPORTS) {
    for (const route of ROUTES) {
      const label = `${viewport.name} /${route}`;
      await check(`${label}: renders without console errors`, async () => {
        const errors = [];
        const page = await openPage(browser, viewport, errors);
        try {
          await page.goto(`${BASE}#/${route}`, { waitUntil: 'load' });
          await page.waitForSelector('h1, h2');
          await wait(400);
          assert.deepEqual(errors, [], `console errors: ${errors.join(' | ')}`);
        } finally {
          await page.close();
        }
      });
      await check(`${label}: no horizontal page overflow`, async () => {
        const page = await openPage(browser, viewport, []);
        try {
          await page.goto(`${BASE}#/${route}`, { waitUntil: 'load' });
          await page.waitForSelector('h1, h2');
          await wait(300);
          const { scrollWidth, clientWidth } = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          assert.ok(scrollWidth <= clientWidth + 1, `scrollWidth ${scrollWidth} > clientWidth ${clientWidth}`);
        } finally {
          await page.close();
        }
      });
    }
  }

  // Interaction checks on desktop.
  const desktop = VIEWPORTS[0];
  const errors = [];
  const page = await openPage(browser, desktop, errors);
  try {
    await page.goto(`${BASE}#/overview`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await wait(300);

    await check('overview shows latest-year KPIs from the sample', async () => {
      const values = await kpiValues(page);
      assert.deepEqual(values.slice(0, 3), ['₹1,124.6 lakh', '₹102.3 lakh', '9.1%']);
      assert.equal(values[3], '9');
    });

    await check('selecting a missing year (FY 2020-21) shows "No filing" instead of zero', async () => {
      await page.select('#fy-select', '2020-21');
      await wait(200);
      const values = await kpiValues(page);
      assert.equal(values[0], 'No filing');
      assert.equal(values[1], 'No filing');
    });

    await check('selecting a revised year (FY 2021-22) uses revised figures', async () => {
      await page.select('#fy-select', '2021-22');
      await wait(200);
      const values = await kpiValues(page);
      assert.equal(values[0], '₹412.9 lakh');
      assert.equal(values[1], '₹29.8 lakh');
    });

    await check('sidebar navigation changes the route', async () => {
      await page.click('nav[aria-label="Main"] button:nth-of-type(3)');
      await page.waitForSelector('#filing-search');
      assert.equal(await page.evaluate(() => location.hash), '#/filings');
    });

    await check('filing search for S1081 returns both copies', async () => {
      await page.type('#filing-search', 'S1081');
      await wait(200);
      const rows = await page.$$eval('table tbody tr', (els) => els.length);
      assert.equal(rows, 2);
      await page.click('#filing-search', { clickCount: 3 });
      await page.keyboard.press('Backspace');
    });

    await check('form filter "Loan repaid" returns one filing', async () => {
      await page.select('#form-filter', 'Loan repaid');
      await wait(100);
      const rows = await page.$$eval('table tbody tr', (els) => els.length);
      assert.equal(rows, 1);
      await page.select('#form-filter', 'all');
    });

    await check('filing detail dialog opens and closes with Escape', async () => {
      await page.evaluate(() => [...document.querySelectorAll('button[aria-label^="View details for filing S1190"]')]
        .find((button) => button.offsetParent !== null).click());
      await page.waitForSelector('dialog[open]');
      await page.keyboard.press('Escape');
      await wait(200);
      assert.equal(await page.$('dialog'), null);
    });

    await check('issue filter and expansion work', async () => {
      await page.evaluate(() => { location.hash = '#/data-quality'; });
      await page.waitForSelector('[role="group"][aria-label="Filter issues by severity"]');
      const filters = await page.$$('[role="group"][aria-label="Filter issues by severity"] button');
      await filters[2].click(); // High
      await wait(150);
      assert.equal(await page.$$eval('article', (els) => els.length), 3);
      await page.click('article button[aria-expanded]');
      assert.equal(await page.$eval('article button[aria-expanded]', (b) => b.getAttribute('aria-expanded')), 'true');
    });

    await check('no console errors during interactions', async () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await page.close();
  }

  // Upload flow: malformed file, empty filings, then back to sample.
  const dir = mkdtempSync(join(tmpdir(), 'tarangini-e2e-'));
  const badFile = join(dir, 'bad.json');
  const emptyFile = join(dir, 'empty.json');
  writeFileSync(badFile, '{ "company": "X", "filings": [ ');
  writeFileSync(emptyFile, JSON.stringify({ company: 'Empty Co', filings: [] }));

  const uploadPage = await openPage(browser, desktop, []);
  try {
    await uploadPage.goto(`${BASE}#/data-quality`, { waitUntil: 'load' });
    await uploadPage.waitForSelector('input[type=file]');

    const upload = async (file) => {
      const input = await uploadPage.$('input[type=file]');
      await input.uploadFile(file);
      await wait(500);
    };

    await check('malformed JSON shows an error and keeps the sample dataset', async () => {
      await upload(badFile);
      const text = await uploadPage.$eval('[role="alert"]', (el) => el.textContent);
      assert.match(text, /not valid JSON/);
      const selected = await uploadPage.$eval('#company-select', (el) => el.selectedOptions[0].textContent);
      assert.equal(selected, 'Sample data (filings.json)');
    });

    await check('empty filings array loads and shows empty states', async () => {
      await upload(emptyFile);
      await uploadPage.evaluate(() => { location.hash = '#/financials'; });
      await wait(300);
      const text = await uploadPage.$eval('main', (el) => el.innerText);
      assert.match(text, /No accounts in this extract/);
    });

    await check('"Return to sample data" restores the sample', async () => {
      await uploadPage.evaluate(() => { location.hash = '#/data-quality'; });
      await uploadPage.waitForSelector('input[type=file]');
      await uploadPage.evaluate(() => [...document.querySelectorAll('button')]
        .find((button) => button.textContent.includes('Return to sample data')).click());
      await wait(300);
      const selected = await uploadPage.$eval('#company-select', (el) => el.selectedOptions[0].textContent);
      assert.equal(selected, 'Sample data (filings.json)');
    });
  } finally {
    await uploadPage.close();
  }

  // Mobile drawer.
  const mobile = VIEWPORTS[2];
  const drawerPage = await openPage(browser, mobile, []);
  try {
    await drawerPage.goto(`${BASE}#/overview`, { waitUntil: 'load' });
    await drawerPage.waitForSelector('h1');
    await check('mobile drawer opens, navigates and closes', async () => {
      await drawerPage.click('button[aria-label="Open navigation"]');
      await wait(200);
      assert.ok(await drawerPage.$('div[role="dialog"][aria-label="Navigation"]'), 'drawer did not open');
      await drawerPage.click('div[role="dialog"] nav button:nth-of-type(4)');
      await wait(200);
      assert.equal(await drawerPage.$('div[role="dialog"][aria-label="Navigation"]'), null);
      assert.equal(await drawerPage.evaluate(() => location.hash), '#/data-quality');
    });
  } finally {
    await drawerPage.close();
  }
}

async function main() {
  const { execSync } = await import('node:child_process');
  execSync('npm run build', { stdio: 'inherit' });

  const server = await preview({ preview: { port: PORT, strictPort: true, host: '127.0.0.1' } });
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    await run(browser);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.httpServer.close(resolve));
  }

  for (const label of passes) console.log(`  ok   ${label}`);
  for (const failure of failures) console.log(`  FAIL ${failure}`);
  console.log(`\n${passes.length} passed, ${failures.length} failed`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
