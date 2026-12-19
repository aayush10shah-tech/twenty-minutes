/**
 * Uses the finished app the way people do, in a real browser: `npm run build && npm run e2e`.
 * Set BASE to check the published site instead: BASE=https://... npm run e2e
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const own = process.env.BASE ? null : await serve();
const base = process.env.BASE ?? own.url;
const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'chrome' });
const SCREENS = { home: '#/', start: '#/count', seat: '#/seat/sample', fix: '#/fix/sample', brief: '#/brief/sample', how: '#/how', practice: '#/practice' };
const ready = (page) => page.locator('[aria-busy="true"]').waitFor({ state: 'detached' });

/** A fresh phone or laptop. Any console error or any request to another site fails the check. */
async function visit(hash, options = {}, run) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, bypassCSP: false, ...options });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => r.url().startsWith('http') && !r.url().startsWith(base) && problems.push(`asked another site: ${r.url()}`));
  await page.goto(base + hash);
  await run(page, context);
  assert.deepEqual(problems, []);
  await context.close();
}

const checks = {
  'the sample day reads out single students': () =>
    visit(SCREENS.seat, {}, async (page) => {
      await page.getByRole('heading', { level: 1 }).getByText('61 OF 176 GOT 20 MINUTES').waitFor({ state: 'attached' });
      await page.getByRole('slider', { name: 'Pick a student' }).fill('175');
      await page.getByText(/^Number 176 of 176: waited \d+:\d\d, tray at 19:\d\d, 7:\d\d to eat\.$/).waitFor();
      await page.getByText('The same numbers as a table').click();
      const students = await page.locator('tbody tr td:nth-child(2)').allInnerTexts();
      assert.equal(students.reduce((a, b) => a + Number(b), 0), 176);
    }),

  'fixes: the menu and your own mix agree': () =>
    visit(SCREENS.fix, {}, async (page) => {
      await ready(page);
      const price = async (name) => Number(await page.getByRole('button', { name }).locator('.price').innerText());
      const one = await price(/One more register/);
      assert.ok(one > Number(await page.locator('.today .price').innerText()));
      await page.getByRole('button', { name: /One more register/ }).click();
      await page.getByRole('heading', { name: 'One more register' }).waitFor();
      await page.getByRole('button', { name: 'More registers: more' }).click();
      await page.getByRole('heading', { name: '1 more register' }).waitFor();
      assert.equal(await price(/Your mix/), one);
      await page.getByRole('button', { name: 'More minutes of lunch: more' }).click();
      await page.getByRole('heading', { name: '1 more register, 1 more minute' }).waitFor();
      assert.ok((await price(/Your mix/)) >= one);
    }),

  'the brief fits on one page and copies as text': () =>
    visit(SCREENS.brief, { permissions: ['clipboard-read', 'clipboard-write'] }, async (page) => {
      await ready(page);
      await page.getByRole('button', { name: 'Copy as text' }).click();
      await page.getByText('Copied.').waitFor();
      const text = await page.evaluate(() => navigator.clipboard.readText());
      assert.ok(text.startsWith('SAMPLE. These numbers are made up.'));
      assert.ok(text.includes('What could help'));
      for (const format of ['Letter', 'A4']) {
        const pdf = (await page.pdf({ format })).toString('latin1');
        assert.equal((pdf.match(/\/Type\s*\/Page\b/g) ?? []).length, 1, `the printed brief should be one ${format} page`);
      }
    }),

  'a whole 30-minute lunch, with the page reloaded halfway': () =>
    visit(SCREENS.start, { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true }, async (page) => {
      // A clock that only moves when told to, so thirty minutes take a few seconds.
      await page.clock.install({ time: new Date('2027-01-11T11:39:59') });
      await page.clock.pauseAt(new Date('2027-01-11T11:40:00'));
      await page.reload();
      await page.getByLabel('Which lunch?').fill('B lunch');
      await page.getByRole('button', { name: 'Start counting' }).click();
      const tray = page.getByRole('button', { name: /^Tray/ });
      const bottom = await page.getByRole('button', { name: 'Stop counting' }).boundingBox();
      assert.ok(bottom.y + bottom.height <= 667, 'everything fits on the phone without scrolling');

      // A tray every 8 seconds. A look at the line every minute. 7:00 is the last tray that leaves 20 minutes.
      for (let s = 8; s < 1800; s += 8) {
        await page.clock.fastForward(8000);
        if (s === 904) {
          await page.reload();
          await page.getByRole('button', { name: 'Tray. 112 so far.' }).waitFor();
        }
        await tray.click();
        if (s % 64 === 0) await page.getByRole('button', { name: '30', exact: true }).click();
        if (s === 80) {
          await tray.click();
          await page.getByRole('button', { name: 'Undo last tap' }).click();
        }
        if (s === 416) await page.getByText('for the next student who gets a tray').waitFor();
        if (s === 424) await page.getByText('leave less than 20 minutes').waitFor();
      }
      await page.clock.fastForward(9000);
      await page.getByRole('heading', { level: 1 }).getByText(/^52 OF 2\d\d GOT 20 MINUTES$/).waitFor({ state: 'attached' });
      await page.getByText('B lunch, Monday, January 11, 2027. 30 minutes, 2 registers.').waitFor();
      await page.goto(`${base}#/`);
      await page.getByText(/^52 of 2\d\d had 20 minutes$/).waitFor();
    }),

  'a downloaded count opens again, and a wrong file is refused': () =>
    visit(SCREENS.home, {}, async (page) => {
      const file = (name, body) => ({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
      const count = { id: 'x', setup: { name: 'C lunch', date: '2027-01-12', length: 30, lines: 1, walk: 1, cleanup: 2 }, trays: Array.from({ length: 60 }, (_, i) => 10 + i * 10), checks: [], stopped: 700 };
      await page.getByLabel('Downloaded count').setInputFiles(file('c.json', JSON.stringify(count)));
      await page.getByText('42 of 60 had 20 minutes').waitFor();
      await page.getByLabel('Downloaded count').setInputFiles(file('homework.json', '{"trays": "lots"}'));
      await page.getByText('homework.json is not a count saved by this app.').waitFor();
      const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download', exact: true }).click()]);
      assert.equal(saved.suggestedFilename(), 'C-lunch-2027-01-12.json');
      assert.deepEqual(JSON.parse(await readFile(await saved.path(), 'utf8')).trays, count.trays);
    }),

  'practice runs for a minute and gives a score': () =>
    visit(SCREENS.practice, {}, async (page) => {
      await page.clock.install();
      await page.reload();
      await page.getByRole('button', { name: 'Start the minute' }).click();
      await page.clock.runFor(16_000);
      await page.getByText('Look now:').waitFor();
      await page.getByRole('button', { name: '10', exact: true }).click();
      await page.getByRole('button', { name: /^Tray/ }).click();
      await page.clock.runFor(46_000);
      await page.getByRole('heading', { name: /^You caught \d+ of \d+ trays$/ }).waitFor();
      await page.getByText(/Your looks at the line were off by/).waitFor();
    }),

  'works with no connection after the first visit': () =>
    visit(SCREENS.home, {}, async (page, context) => {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(async () => (await caches.keys()).some((k) => k.startsWith('twenty-minutes-')));
      await context.setOffline(true);
      await page.goto(`${base}#/fix/sample`);
      await page.reload();
      await ready(page);
      await page.getByRole('button', { name: /One more register/ }).waitFor();
      assert.ok(await page.evaluate(() => document.fonts.check("20px 'League Gothic'")));
    }),

  'every screen passes the accessibility rules and fits a phone': async () => {
    for (const [name, hash] of Object.entries(SCREENS)) {
      await visit(hash, { viewport: { width: 375, height: 667 }, bypassCSP: true }, async (page) => {
        await ready(page);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, `${name} scrolls sideways`);
        await page.addScriptTag({ content: axe });
        const found = await page.evaluate(() => window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
        assert.deepEqual(found.violations.map((v) => `${name}: ${v.id} ${v.nodes[0].html.slice(0, 120)}`), []);
      });
    }
  },
};

// The checks do not share anything, so they run at the same time.
const results = await Promise.all(
  Object.entries(checks).map(async ([name, check]) => {
    const began = Date.now();
    try {
      await check();
      console.log(`ok    ${name} (${((Date.now() - began) / 1000).toFixed(1)} s)`);
      return true;
    } catch (error) {
      console.log(`FAIL  ${name}\n${error.message}\n`);
      return false;
    }
  }),
);
await browser.close();
own?.close();
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} checks failed` : `all ${results.length} checks passed on ${base}`);
process.exitCode = failed ? 1 : 0;
