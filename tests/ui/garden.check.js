// Garden theme checks. Run: NODE_PATH=$(npm root -g) node garden.check.js [maxTask]
// Serves nothing itself: expects the app on http://localhost:8765/ (python3 -m http.server 8765 in the app folder).
const { chromium } = require('playwright');

const MAX_TASK = parseInt(process.argv[2] || '9', 10);
const BASE = process.env.BASE || 'http://localhost:8765/index.html';
const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844, mobile: true },
  { name: 'small', width: 320, height: 568, mobile: true },
  { name: 'landscape', width: 844, height: 390, mobile: true },
  { name: 'desktop', width: 1280, height: 800, mobile: false }
];

const results = [];
function record(task, name, ok, detail) { results.push({ task, name, ok, detail }); }

async function newPage(browser, vp, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: vp.mobile, isMobile: vp.mobile,
    reducedMotion: opts.reducedMotion || 'no-preference', colorScheme: opts.colorScheme || 'light'
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  if (opts.block) await page.route(opts.block, r => r.fulfill({ status: 404, body: '' }));
  const settings = Object.assign({ meId: 244, theme: opts.theme || 'light', photosV2: true, showPhotos: true }, opts.settings || {});
  await page.addInitScript(s => { try { localStorage.setItem('familyTreeSettings', JSON.stringify(s)); } catch (e) {} }, settings);
  await page.goto(opts.url || BASE + '#family/244');
  await page.waitForTimeout(opts.wait || 900);
  return page;
}

/** Worst-case contrast of an element's text: composite its ancestors' backgrounds over white and over black, keep the lower ratio. */
async function contrast(page, selector) {
  return page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (!el) return { ratio: 0, missing: true };
    const parse = c => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1;
      const x = cv.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 1, 1); x.fillStyle = '#000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1);
      const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
    };
    const layers = [];
    for (let n = el; n; n = n.parentElement) { const bg = parse(getComputedStyle(n).backgroundColor); if (bg[3] > 0) layers.push(bg); if (bg[3] >= 1) break; }
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const fg = parse(getComputedStyle(el).color);
    const ratioOver = base => {
      let bg = base.slice();
      for (let i = layers.length - 1; i >= 0; i--) { const l = layers[i]; bg = [0, 1, 2].map(k => l[k] * l[3] + bg[k] * (1 - l[3])); }
      const text = [0, 1, 2].map(k => fg[k] * fg[3] + bg[k] * (1 - fg[3]));
      const a = lum(text) + 0.05, b = lum(bg) + 0.05; return Math.max(a, b) / Math.min(a, b);
    };
    return { ratio: Math.min(ratioOver([255, 255, 255]), ratioOver([0, 0, 0])) };
  }, selector);
}

async function alphaOf(page, selector) {
  return page.evaluate(sel => {
    const el = document.querySelector(sel); if (!el) return -1;
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const x = cv.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 1, 1); x.fillStyle = getComputedStyle(el).backgroundColor; x.fillRect(0, 0, 1, 1);
    return x.getImageData(0, 0, 1, 1).data[3] / 255;
  }, selector);
}

const overlaps = (a, b) => a && b && a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

async function boxes(page, selector) {
  return page.evaluate(sel => Array.from(document.querySelectorAll(sel)).map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }), selector);
}

async function check(task, name, fn) {
  if (task > MAX_TASK) return;
  try { const out = await fn(); record(task, name, out === undefined || out === true, out === undefined || out === true ? '' : String(out)); }
  catch (e) { record(task, name, false, e.message.split('\n')[0]); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });

  // ---------------- Task 1: layers, wash, paper ----------------
  for (const vp of VIEWPORTS) {
    for (const theme of ['light', 'dark']) {
      const tag = `[${vp.name}/${theme}]`;
      const page = await newPage(browser, vp, { theme });
      await check(1, `${tag} garden layer exists`, async () => {
        const g = await page.evaluate(() => {
          const el = document.querySelector('.garden'); if (!el) return null;
          const s = getComputedStyle(el); const m = getComputedStyle(document.querySelector('.main'));
          return { pos: s.position, top: s.top, left: s.left, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height,
            z: parseInt(s.zIndex, 10) || 0, mz: parseInt(m.zIndex, 10) || 0, hidden: el.getAttribute('aria-hidden'), pe: s.pointerEvents };
        });
        if (!g) return 'no .garden';
        if (g.pos !== 'fixed' || g.w < vp.width - 1 || g.h < vp.height - 1) return `not full-screen fixed: ${JSON.stringify(g)}`;
        if (g.hidden !== 'true' || g.pe !== 'none') return `a11y/pointer: ${JSON.stringify(g)}`;
        if (!(g.z <= 0 && g.mz > g.z)) return `z-order: ${JSON.stringify(g)}`;
      });
      await check(1, `${tag} cards are pressed paper`, async () => {
        const a = await alphaOf(page, '.focus-card');
        if (!(a >= 0.88 && a <= 0.92)) return `focus-card alpha ${a}`;
      });
      for (const sel of ['.focus-name', '.tile-sub', '.group-title', '.brand-name']) {
        await check(1, `${tag} contrast AA ${sel}`, async () => {
          const c = await contrast(page, sel);
          if (c.missing) return `${sel} missing`;
          if (c.ratio < 4.5) return `${sel} ${c.ratio.toFixed(2)}`;
        });
      }
      await check(1, `${tag} no console errors`, async () => page.errors.length ? page.errors.join(' | ') : true);
      await page.context().close();
    }
  }

  await browser.close();
  const failed = results.filter(r => !r.ok);
  const byTask = {};
  results.forEach(r => { (byTask[r.task] = byTask[r.task] || { pass: 0, fail: 0 })[r.ok ? 'pass' : 'fail']++; });
  failed.slice(0, 40).forEach(r => console.log(`FAIL T${r.task} ${r.name} - ${r.detail}`));
  if (failed.length > 40) console.log(`... ${failed.length - 40} more failures`);
  console.log(JSON.stringify(byTask));
  console.log(failed.length ? `${failed.length} FAILED of ${results.length}` : `ALL ${results.length} PASSED`);
  process.exit(failed.length ? 1 : 0);
})();
