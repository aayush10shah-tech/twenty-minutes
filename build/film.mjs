// Records the demo against the live site, timed to work/timeline.json. Cards are drawn in the page in the app's own style.
// Writes work/frames/*.jpg, work/frames.txt (ffmpeg concat list), work/events.json (sounds) and ../screenshots/*.png.
// node film.mjs [stills]   "stills" only takes the screenshots.
import { chromium } from '../../twenty-minutes/node_modules/playwright-core/index.mjs';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const base = process.env.BASE ?? 'https://aayush10shah-tech.github.io/twenty-minutes/';
const tl = JSON.parse(readFileSync('work/timeline.json', 'utf8'));
const S = Object.fromEntries(tl.scenes.map((s) => [s.scene, s]));
const W = 1536, H = 864, CAP = 92; // times 1.25 = 1920 x 1080, with a caption strip at the bottom
mkdirSync('../screenshots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const settled = (p) => p.locator('[aria-busy="true"]').waitFor({ state: 'detached' });

// ---- Stills
{
  const c = await b.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.5 });
  const p = await c.newPage();
  const shot = async (hash, name, prepare) => { await p.goto(base + hash); await p.reload(); await settled(p); await p.evaluate(() => document.fonts.ready); await prepare?.(); await p.mouse.move(2, 2); await p.waitForTimeout(350); await p.screenshot({ path: `../screenshots/${name}.png` }); };
  await shot('#/', '01-start');
  await shot('#/seat/sample', '02-time-to-eat');
  await shot('#/fix/sample', '03-fixes', async () => { await p.getByRole('button', { name: /^Two waves, 10/ }).click(); await p.evaluate(() => window.scrollTo(0, 100)); });
  await shot('#/brief/sample', '04-brief', () => p.evaluate(() => window.scrollTo(0, 215)));
  const m = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const q = await m.newPage(); await q.goto(`${base}#/count`); await q.getByRole('button', { name: 'Start counting' }).click();
  for (let i = 0; i < 12; i += 1) { await q.getByRole('button', { name: /^Tray/ }).click(); await q.waitForTimeout(40); }
  await q.waitForTimeout(300); await q.screenshot({ path: '../screenshots/05-counting-on-a-phone.png' });
  await c.close(); await m.close();
  if (process.argv[2] === 'stills') { await b.close(); process.exit(0); }
}

// ---- Film
rmSync('work/frames', { recursive: true, force: true }); mkdirSync('work/frames', { recursive: true });
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25, bypassCSP: true, serviceWorkers: 'block' });
const p = await c.newPage();
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
// The count scene moves the app's clock forward between taps. The film says so on screen.
await p.addInitScript(() => { const real = Date.now.bind(Date); let skip = 0; Date.now = () => real() + skip; window.__skip = (ms) => { skip += ms; }; });
const cdp = await c.newCDPSession(p);
const frames = [], events = [];
cdp.on('Page.screencastFrame', (f) => {
  const file = `frames/${String(frames.length).padStart(5, '0')}.jpg`;
  writeFileSync(`work/${file}`, Buffer.from(f.data, 'base64')); frames.push([f.metadata.timestamp, file]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
let t0 = 0;
const now = () => (performance.now() - t0) / 1000;
const at = async (t) => { const w = (t - now()) * 1000; if (w > 0) await p.waitForTimeout(w); };
const sound = (kind, gain = 1, t = now()) => events.push({ t: Math.round(t * 1000) / 1000, kind, gain });
const line = (scene, i) => S[scene].lines[i].start;
const caption = (text) => p.evaluate((t) => { const e = document.getElementById('cap'); if (e) e.textContent = t; }, text);
const all = tl.scenes.flatMap((s) => s.lines);

const CSS = `
  .top, .tabs, footer, .next { display: none !important; }
  html { overflow: hidden; scroll-behavior: smooth; } body { padding-bottom: 130px; } main { padding-top: 14px !important; }
  #cap { position: fixed; left: 0; right: 0; bottom: 0; height: ${CAP}px; z-index: 20; background: #1d1d1b; color: #f6f3ea; display: flex; align-items: center; justify-content: center; text-align: center; padding: 0 120px; font: 27px/1.25 'Atkinson Hyperlegible'; text-wrap: balance; }
  #card { position: fixed; inset: 0 0 ${CAP}px; z-index: 10; background: #e9e1d0; display: grid; place-items: center; }
  #card .board { width: 1330px; min-height: 620px; padding: 44px 60px; border-width: 16px; display: flex; flex-direction: column; justify-content: center; }
  #card .letters { font-size: 64px; } #card .xl .letters { font-size: 208px; line-height: 1; } #card .l .letters { font-size: 84px; }
  #card .letters .word span, #card .fade { opacity: 0; } #card .on { opacity: 1 !important; transition: opacity .08s; }
  #card p { margin: 0 0 18px; } #card .small { font-size: 25px; line-height: 1.35; color: #b9b3a4; }
  #card .sheet { width: 1400px; min-height: 640px; padding: 44px 52px; display: grid; grid-template-columns: minmax(0, 0.78fr) minmax(0, 1.22fr); gap: 44px; align-items: center; margin: 0; }
  #card .sheet h2 { font-size: 40px; margin: 0 0 18px; } #card .row { font-size: 28px; line-height: 1.32; padding: 15px 0; border-top: 2px solid #d8cfbc; opacity: 0; transition: opacity .3s; }
  #card pre { margin: 0; background: #1d1d1b; color: #f6f3ea; border-radius: 4px; padding: 26px 28px; font: 15.8px/1.65 Consolas, monospace; overflow: hidden; } #card pre b { color: #f2b632; font-weight: 400; }
  #tap { position: fixed; z-index: 30; width: 54px; height: 54px; margin: -27px; border-radius: 50%; background: #f2b632bb; border: 4px solid #fff; pointer-events: none; opacity: 0; }
  #tap.go { animation: tap .32s; } @keyframes tap { 0% { opacity: 0; transform: scale(1.5); } 25% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(.8); } }
  #side { position: fixed; left: 130px; top: 90px; width: 690px; z-index: 5; } #side .board { padding: 34px 40px; } #side .letters { font-size: 49px; white-space: nowrap; } #side p { margin: 0 0 22px; opacity: .32; } #side p.on { opacity: 1; }
  #side .note { margin: 18px 0 0; opacity: 1; font-size: 22px; color: #5a564c; }
  .phone main { position: fixed; left: 930px; top: 18px; width: 416px; height: 736px; margin: 0; padding: 14px 14px !important; border: 13px solid #1d1d1b; border-radius: 46px; background: #e9e1d0; overflow: hidden; }
  .phone .counting { max-width: none; padding: 0; } .phone .tray-key { height: 208px; }`;

async function open(hash, zoom = 1, phone = false) {
  await p.goto('about:blank'); await p.goto(base + hash); await p.evaluate(() => document.fonts.ready);
  await settled(p);
  await p.addStyleTag({ content: CSS });
  await p.evaluate(([z, ph]) => {
    document.body.classList.toggle('phone', ph); if (z !== 1) document.querySelector('main').style.zoom = z;
    for (const id of ['cap', 'tap']) { const e = document.createElement('div'); e.id = id; document.body.append(e); }
  }, [zoom, phone]);
}
/** The app's own letterboard letters, for the cards. */
const letters = (text) => { let i = 0; return `<span class="letters">${text.split(' ').map((w) => `<span class="word">${[...w].map((ch) => { const k = i++; return `<span style="transform:translateY(${(((k * 37) % 5) - 2) * 0.6}%) rotate(${(((k * 53) % 7) - 3) * 0.22}deg)">${ch}</span>`; }).join('')}</span>`).join('')}</span>`; };
const card = (html) => p.evaluate((h) => { document.getElementById('card')?.remove(); const d = document.createElement('div'); d.id = 'card'; d.innerHTML = h; document.body.append(d); }, html);
/** Pushes the letters of one row in, one by one. */
async function push(row, each = 0.045) {
  const n = await p.evaluate(([r, ms]) => { const l = [...document.querySelectorAll('#card .push')[r].querySelectorAll('.word > span')]; l.forEach((e, i) => setTimeout(() => e.classList.add('on'), i * ms)); return l.length; }, [row, each * 1000]);
  const t = now(); for (let i = 0; i < n; i += 1) sound('letter', 0.5, t + i * each);
}
const show = (q, i = 0) => p.evaluate(([s, k]) => document.querySelectorAll(s)[k]?.classList.add('on'), [q, i]);
const tapOn = async (locator, kind = 'click', gain = 0.8) => {
  const r = await locator.boundingBox();
  await p.evaluate(([x, y]) => { const e = document.getElementById('tap'); e.style.left = `${x}px`; e.style.top = `${y}px`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }, [r.x + r.width / 2, r.y + r.height / 2]);
  await p.waitForTimeout(90); sound(kind, gain); await locator.dispatchEvent('click');
};

// A count in progress at 6:26 after the bell: the first minutes of the app's own sample day.
await p.goto(`${base}#/`);
const sample = JSON.parse(readFileSync('work/sample.json', 'utf8'));
const START = 386;

await open('#/');
await card(`<div class="board"><p class="push xl">${letters('TWENTY MINUTES')}</p><p class="push l">${letters('TO SIT DOWN AND EAT')}</p><p class="small" style="font-size:38px;color:#f2b632;margin-top:26px">Middle/High School division</p><p class="small" style="font-size:30px">Cosmo Hacks 2026 &nbsp;·&nbsp; Aayush Shah</p></div>`);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 1920, maxHeight: 1080 });
await p.waitForTimeout(500);
t0 = performance.now(); const wall0 = Date.now() / 1000;

// Captions run on their own, next to the pictures.
const captions = (async () => { for (const l of all) { await new Promise((r) => setTimeout(r, Math.max(0, (l.start - 0.05 - now()) * 1000))); await caption(l.text).catch(() => {}); globalThis.said = l.text; } })();
const again = () => caption(globalThis.said ?? ''); // a new page starts with an empty strip

sound('bell', 0.5, 0.1); await at(0.35); await push(0); await at(1.2); await push(1, 0.04);

await at(S.problem.start + 0.05);
await card(`<div class="board"><p class="push">${letters('THE BELL SCHEDULE SAYS 30 MINUTES')}</p><p class="push">${letters('CDC: AT LEAST 20 MINUTES TO EAT')}</p><p class="push">${letters('LESS THAN 20: 13% LESS ENTRÉE')}</p><p class="push">${letters('AND 12% LESS VEGETABLES')}</p><p class="small fade" style="margin-top:22px">CDC, Making Time for Lunch, 2024. &nbsp;Cohen et al., J Acad Nutr Diet, 2016: 1,001 students in grades 3 to 8, less than 20 minutes against at least 25.</p></div>`);
await at(line('problem', 0)); await push(0);
await at(line('problem', 1)); await push(1);
await at(line('problem', 2)); await show('#card .fade'); await at(line('problem', 2) + 2.2); await push(2); await at(line('problem', 2) + 4.6); await push(3);

// Counting, on a phone
await at(S.count.start - 0.5);
await p.evaluate(([s, start]) => localStorage.setItem('twenty-minutes', JSON.stringify({ counts: [], live: { bell: Date.now() - start * 1000, count: { id: 'film', setup: { ...s.setup, name: 'Demo lunch' }, trays: s.trays.filter((t) => t < start), checks: s.checks.filter((k) => k.at < start - 30), stopped: 0 } } })), [sample, START]);
await open('#/count', 1, true); await again();
await p.evaluate((h) => { const d = document.createElement('div'); d.id = 'side'; d.innerHTML = h; document.body.append(d); }, `<div class="board"><p>${letters('TAP FOR EVERY TRAY')}</p><p>${letters('ONCE A MINUTE, LOOK AT THE LINE')}</p><p>${letters('WATCH THE MINUTES LEFT')}</p><p style="margin:0">${letters('NO WI-FI, NAMES OR PHOTOS')}</p></div><p class="note">Demo count. The clock between taps is sped up.</p>`);
const tray = p.getByRole('button', { name: /^Tray/ });
const trayTap = async (skip) => { await p.evaluate((ms) => window.__skip(ms), skip); await tapOn(tray, 'tray', 0.9); };
const tapsUntil = async (end, every, skip) => { while (now() < end) { const n = now(); await trayTap(skip); await at(n + every); } };
await at(line('count', 0)); await show('#side p', 0);
await tapsUntil(line('count', 1) - 0.3, 0.85, 900);
await at(line('count', 1)); await show('#side p', 1); await at(line('count', 1) + 2.4); await tapOn(p.getByRole('button', { name: '80', exact: true }));
await tapsUntil(line('count', 2) - 0.2, 0.8, 1200);
await at(line('count', 2)); await show('#side p', 2);
await tapsUntil(line('count', 3) - 0.2, 0.75, 5200);
await at(line('count', 3)); await show('#side p', 3);
await tapsUntil(S.count.end - 0.9, 0.9, 3000);

// The sample day
await at(S.seat.start - 0.35); await open('#/seat/sample', 1.12); await again();
const pick = (i) => p.evaluate((v) => { const e = document.querySelector('.reader input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); }, String(i));
await at(line('seat', 0) + 1.2); await p.evaluate(() => window.scrollTo(0, 190));
await at(line('seat', 0) + 2.6);
for (let i = 0; i <= 175; i += 5) { await pick(i); await at(line('seat', 0) + 2.6 + (i / 175) * 5.6); }
await at(line('seat', 1)); await p.evaluate(() => window.scrollTo(0, 0)); await pick(60);
await at(line('seat', 1) + 4.2); await p.evaluate(() => window.scrollTo(0, 190)); await pick(175);

// Fixes
await at(S.fix.start - 0.35); await open('#/fix/sample', 0.94); await again();
const choose = (name) => tapOn(p.getByRole('button', { name }));
await at(line('fix', 1) + 3.4); await choose(/^One more register/);
await at(line('fix', 2) + 0.2); await choose(/^Two waves, 10/);
await at(line('fix', 3) + 0.5); await p.evaluate(() => window.scrollTo(0, 74));
await at(line('fix', 3) + 1.4); await choose('More registers: more');
for (let i = 0; i < 5; i += 1) { await at(line('fix', 3) + 2.5 + i * 0.28); await choose('More minutes of lunch: more'); }
await p.waitForTimeout(900);
console.log('mix on screen:', await p.locator('.compare h2').innerText(), '|', await p.locator('.compare p').first().innerText());

// The brief
await at(S.brief.start - 0.35); await open('#/brief/sample', 1.1); await again();
await p.evaluate(() => { document.querySelector('.tools').style.display = 'none'; document.querySelector('.made-up').style.display = 'none'; document.documentElement.style.scrollBehavior = 'auto'; });
const far = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
{ const a = line('brief', 0) + 1.6, z = S.brief.end - 0.9; while (now() < z) { const k = Math.min(1, Math.max(0, (now() - a) / (z - a))); await p.evaluate((y) => window.scrollTo(0, y), far * (k * k * (3 - 2 * k))); await p.waitForTimeout(30); } }

// How it was built, with the real queue function on screen
await at(S.how.start + 0.05);
const source = readFileSync('../../twenty-minutes/src/engine/simulate.ts', 'utf8').replace(/\r/g, '');
const code = source.slice(source.indexOf('export function serve('), source.indexOf('/** Plays one lunch like')).trim().replace('(arrivals: readonly number[], service: readonly number[], registers: number): number[]', '(arrivals, service, registers)').replace('const free: number[] =', 'const free =').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\b(export function|const|return|let|for|if)\b/g, '<b>$1</b>');
await card(`<div class="sheet"><div><h2>How it was built</h2>${['TypeScript and React. No server.', 'Joined so far = trays out + people waiting. It can only grow.', 'Line simulator: within 2% of the textbook formulas (Erlang C).', '200 made-up lunches with a known answer. One more register: typically 1.1 points off.', 'No real cafeteria counted yet.'].map((t) => `<div class="row">${t}</div>`).join('')}</div><div><pre>${code}</pre><p style="margin:14px 0 0;font-size:22px;color:#5a564c">The whole waiting line, from src/engine/simulate.ts (types left out)</p></div></div>`);
for (let i = 0; i < 5; i += 1) { await at(line('how', i)); await show('#card .row', i); sound('click', 0.35); }

await at(S.end.start + 0.05);
await card(`<div class="board"><p class="push xl">${letters('TWENTY MINUTES')}</p><p class="small fade" style="font-size:36px;color:#f6f3ea;margin-top:22px">aayush10shah-tech.github.io/twenty-minutes</p><p class="small fade" style="font-size:28px">Free. No account. Works offline.</p><p class="small fade" style="font-size:26px;margin-top:22px">Made by Aayush Shah with the assistance of Claude Code. The app itself uses no AI.</p></div>`);
await at(line('end', 0)); await show('#card .fade', 2); await at(line('end', 0) + 0.4); await push(0);
await at(line('end', 1)); await show('#card .fade', 0); await show('#card .fade', 1); sound('bell', 0.28, tl.duration - 1.5);
await at(tl.duration + 0.4); await captions;
await cdp.send('Page.stopScreencast');

const end = wall0 + tl.duration + 0.6;
const keep = frames.filter((f, i) => i === frames.length - 1 || frames[i + 1][0] > wall0);
let list = '';
keep.forEach(([t, file], i) => { const a = Math.max(t, wall0), z = i + 1 < keep.length ? keep[i + 1][0] : end; if (z > a) list += `file '${file}'\nduration ${(z - a).toFixed(4)}\n`; });
list += `file '${keep[keep.length - 1][1]}'\n`;
writeFileSync('work/frames.txt', list); writeFileSync('work/events.json', JSON.stringify(events));
console.log('frames', frames.length, 'kept', keep.length, 'sounds', events.length, 'late by', (now() - tl.duration - 0.4).toFixed(2), 's');
await b.close();
