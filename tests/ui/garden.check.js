// Garden theme checks. Run: NODE_PATH=$(npm root -g) node garden.check.js [maxTask]
// Serves nothing itself: expects the app on http://localhost:8765/ (python3 -m http.server 8765 in the app folder).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const APP_DIR = process.env.APP_DIR || path.resolve(__dirname, '..', '..');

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
  page.on('console', m => { if (m.type() === 'error' && !(opts.block && /\/garden\//.test(m.location().url || ''))) page.errors.push(m.text()); });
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

  // ---------------- Task 2: swaying plants ----------------
  for (const vp of VIEWPORTS) {
    const tag = `[${vp.name}]`;
    const page = await newPage(browser, vp, {});
    await check(2, `${tag} sprigs drawn`, async () => {
      const n = await page.evaluate(() => document.querySelectorAll('.sprig').length);
      const cap = vp.width < 400 ? 6 : 8;
      if (n < 1 || n > cap) return `count ${n} (cap ${cap})`;
    });
    await check(2, `${tag} sprigs stay out of text`, async () => {
      const sprigs = await boxes(page, '.sprig');
      const sels = ['.focus-name', '.focus-actions', '.tile', '.topbar .brand', '.tabbar', '.topbar-actions'];
      for (const sel of sels) {
        const bs = sel === '.tile' ? (await boxes(page, sel)).slice(0, 1) : await boxes(page, sel);
        for (const b of bs) for (const sp of sprigs) if (overlaps(sp, b)) return `${sel} hit by sprig ${JSON.stringify(sp)}`;
      }
    });
    await check(2, `${tag} sprigs inert and behind`, async () => {
      const r = await page.evaluate(() => Array.from(document.querySelectorAll('.sprig')).map(e => getComputedStyle(e).pointerEvents));
      if (!r.length || r.some(x => x !== 'none')) return `pointer-events ${r}`;
      const inGarden = await page.evaluate(() => Array.from(document.querySelectorAll('.sprig')).every(e => e.closest('.garden')));
      if (!inGarden) return 'sprig outside .garden';
    });
    await check(2, `${tag} sway vars in range`, async () => {
      const r = await page.evaluate(() => Array.from(document.querySelectorAll('.sprig')).map(e => { const s = getComputedStyle(e); return [parseFloat(s.getPropertyValue('--sway-dur')), parseFloat(s.getPropertyValue('--sway-deg')), s.animationName]; }));
      for (const [d, g, n] of r) { if (!(d >= 6 && d <= 10) || !(g >= 1 && g <= 2) || n === 'none') return `bad ${d}s ${g}deg ${n}`; }
    });
    await check(2, `${tag} pauses when hidden`, async () => {
      const before = await page.evaluate(() => document.querySelectorAll('.sprig').length);
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      const hid = await page.evaluate(() => ({ cls: document.querySelector('.garden').classList.contains('is-paused'), st: getComputedStyle(document.querySelector('.sprig')).animationPlayState }));
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      const back = await page.evaluate(() => ({ cls: document.querySelector('.garden').classList.contains('is-paused'), n: document.querySelectorAll('.sprig').length }));
      if (!hid.cls || hid.st !== 'paused') return `hidden state ${JSON.stringify(hid)}`;
      if (back.cls || back.n !== before) return `resume state ${JSON.stringify(back)} vs ${before}`;
    });
    await check(2, `${tag} no console errors`, async () => page.errors.length ? page.errors.join(' | ') : true);
    await page.context().close();
    const rm = await newPage(browser, vp, { reducedMotion: 'reduce' });
    await check(2, `${tag} reduced motion stops sway`, async () => {
      const r = await rm.evaluate(() => Array.from(document.querySelectorAll('.sprig')).map(e => getComputedStyle(e).animationName));
      if (!r.length || r.some(x => x !== 'none')) return `animation-name ${r}`;
    });
    await rm.context().close();
  }

  // ---------------- Task 3: painted backdrops ----------------
  {
    const vp = VIEWPORTS[0];
    const page = await newPage(browser, vp, { block: '**/garden/**', wait: 1200 });
    await check(3, 'no painting, no errors', async () => {
      const r = await page.evaluate(() => { const g = document.querySelector('.garden'); const w = document.querySelector('.garden-wash');
        return { painted: g.classList.contains('has-painting'), wash: getComputedStyle(w).backgroundImage !== 'none' && w.getBoundingClientRect().width > 0, plants: document.querySelectorAll('.sprig').length }; });
      if (r.painted) return 'has-painting set with 404 files';
      if (!r.wash || r.plants < 1) return `wash/plants missing ${JSON.stringify(r)}`;
      if (page.errors.length) return page.errors.join(' | ');
    });
    await page.context().close();
  }
  const haveArt = ['backdrop-portrait.webp', 'backdrop-landscape.webp', 'tree-landscape.webp'].every(f => fs.existsSync(path.join(APP_DIR, 'garden', f)));
  for (const [vp, want] of [[VIEWPORTS[0], 'backdrop-portrait.webp'], [VIEWPORTS[3], 'backdrop-landscape.webp']]) {
    await check(3, `[${vp.name}] painting appears (${want})`, async () => {
      if (!haveArt) { console.log('NOTE: art files missing, painting check skipped'); return; }
      const page = await newPage(browser, vp, { wait: 100 });
      try {
        await page.waitForFunction(() => document.querySelector('.garden.has-painting'), null, { timeout: 3000 });
        const v = await page.evaluate(() => getComputedStyle(document.querySelector('.garden')).getPropertyValue('--garden-image'));
        if (!v.includes(want)) return `--garden-image ${v}`;
      } finally { await page.context().close(); }
    });
  }
  await check(3, 'size budget', async () => {
    const dir = path.join(APP_DIR, 'garden'); if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.webp')); let sum = 0;
    for (const f of files) { const n = fs.statSync(path.join(dir, f)).size; sum += n; if (n > 92160) return `${f} ${n} bytes`; }
    if (sum > 307200) return `total ${sum}`;
  });

  // ---------------- Task 4: tree landscape, grass, petals ----------------
  for (const vp of [VIEWPORTS[0], VIEWPORTS[3]]) {
    const tag = `[${vp.name}]`;
    const page = await newPage(browser, vp, { url: BASE + '#tree', wait: 1400 });
    await check(4, `${tag} tree scenery is still`, async () => {
      const r = await page.evaluate(() => { const sc = document.querySelector('#treeStage > .tree-scenery'); const cv = document.querySelector('#treeCanvas');
        return { has: !!sc, sibling: !!sc && sc.parentElement === cv.parentElement && !cv.contains(sc), box: sc && JSON.stringify(sc.getBoundingClientRect()) }; });
      if (!r.has || !r.sibling) return `scenery missing or inside canvas ${JSON.stringify(r)}`;
      await page.click('#zoomInBtn'); await page.click('#zoomInBtn'); await page.waitForTimeout(500);
      const after = await page.evaluate(() => JSON.stringify(document.querySelector('.tree-scenery').getBoundingClientRect()));
      if (after !== r.box) return `scenery moved ${r.box} -> ${after}`;
    });
    await check(4, `${tag} grass fades out`, async () => {
      const r = await page.evaluate(() => { const g = document.querySelector('.t-ground'); const grad = document.querySelector('#t-ground-fade');
        const stops = grad ? Array.from(grad.querySelectorAll('stop')).map(x => x.getAttribute('stop-opacity')) : [];
        return { fill: g ? getComputedStyle(g).fill : '', stops }; });
      if (!r.fill.includes('t-ground-fade')) return `fill ${r.fill}`;
      if (r.stops.length < 2 || r.stops[0] !== '0' || r.stops[r.stops.length - 1] !== '0') return `stops ${r.stops}`;
    });
    await check(4, `${tag} petals by day`, async () => {
      const n = await page.evaluate(() => document.querySelectorAll('.particle[data-kind="petals"]').length);
      if (n < 1 || n > 10) return `petal count ${n}`;
      if (vp.mobile) { await page.waitForTimeout(20000); const m = await page.evaluate(() => document.querySelectorAll('.particle').length); if (m !== n) return `count drifted ${n} -> ${m}`; }
    });
    await page.context().close();
    const rm = await newPage(browser, vp, { url: BASE + '#tree', reducedMotion: 'reduce', wait: 900 });
    await check(4, `${tag} no petals when reduced motion`, async () => {
      const n = await rm.evaluate(() => document.querySelectorAll('.particle').length);
      if (n !== 0) return `particles ${n}`;
    });
    await rm.context().close();
  }

  // ---------------- Task 5: night garden ----------------
  {
    const vp = VIEWPORTS[0];
    const kinds = p => p.evaluate(() => { const a = Array.from(document.querySelectorAll('.particle')); return { total: a.length, petals: a.filter(e => e.dataset.kind === 'petals').length, fireflies: a.filter(e => e.dataset.kind === 'fireflies').length }; });
    const setTheme = async (p, t) => { await p.click('#menuBtn'); await p.click(`[data-theme-set="${t}"]`); await p.keyboard.press('Escape'); await p.waitForTimeout(300); };
    await check(5, 'night swaps particles', async () => {
      const page = await newPage(browser, vp, { theme: 'light' });
      try {
        const out = [];
        for (const t of ['dark', 'light', 'dark', 'light']) {
          await setTheme(page, t); const k = await kinds(page); out.push(`${t}:${k.petals}p/${k.fireflies}f`);
          if (k.total > 10) return `too many ${k.total}`;
          if (t === 'dark' && !(k.fireflies >= 1 && k.petals === 0)) return out.join(' ');
          if (t === 'light' && !(k.petals >= 1 && k.fireflies === 0)) return out.join(' ');
        }
      } finally { await page.context().close(); }
    });
    await check(5, 'auto follows the phone', async () => {
      const page = await newPage(browser, vp, { theme: 'auto', colorScheme: 'dark' });
      try {
        let k = await kinds(page); if (!(k.fireflies >= 1 && k.petals === 0)) return `dark: ${JSON.stringify(k)}`;
        await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(400);
        k = await kinds(page); if (!(k.petals >= 1 && k.fireflies === 0 && k.total <= 10)) return `light: ${JSON.stringify(k)}`;
      } finally { await page.context().close(); }
    });
    await check(5, 'night garden is dimmed', async () => {
      const page = await newPage(browser, vp, { theme: 'dark', url: BASE + '#tree' });
      try {
        const r = await page.evaluate(() => ({ b: getComputedStyle(document.querySelector('.garden-backdrop')).filter, t: getComputedStyle(document.querySelector('.tree-scenery')).filter }));
        if (!/brightness/.test(r.b) || !/brightness/.test(r.t)) return JSON.stringify(r);
      } finally { await page.context().close(); }
    });
    for (const sel of ['.focus-name', '.tile-sub', '.group-title', '.brand-name']) {
      await check(5, `night contrast AA ${sel}`, async () => {
        const page = await newPage(browser, vp, { theme: 'dark' });
        try { const c = await contrast(page, sel); if (c.missing) return 'missing'; if (c.ratio < 4.5) return c.ratio.toFixed(2); } finally { await page.context().close(); }
      });
    }
  }

  // ---------------- Task 6: sheet sprig, offline list ----------------
  for (const theme of ['light', 'dark']) {
    for (const vp of [VIEWPORTS[0], VIEWPORTS[3]]) {
      const tag = `[${vp.name}/${theme}]`;
      const page = await newPage(browser, vp, { theme });
      await page.getByRole('button', { name: 'Open profile' }).first().click().catch(() => {});
      await page.waitForTimeout(500);
      await check(6, `${tag} sheet has a sprig`, async () => {
        const r = await page.evaluate(() => { const q = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
          return { sprig: q('.sheet-head .sheet-sprig'), title: q('.sheet-head .sheet-title'), close: q('.sheet-head [data-close]') }; });
        if (!r.sprig || !r.sprig.width) return `no sprig ${JSON.stringify(r)}`;
        if (overlaps(r.sprig, r.title) || overlaps(r.sprig, r.close)) return `overlap ${JSON.stringify(r)}`;
      });
      await check(6, `${tag} sheet stays readable`, async () => {
        const a = await alphaOf(page, 'dialog.sheet[open]'); if (a !== 1) return `sheet alpha ${a}`;
        for (const sel of ['.profile-name', '.facts dt']) { const c = await contrast(page, sel); if (c.missing) return `${sel} missing`; if (c.ratio < 4.5) return `${sel} ${c.ratio.toFixed(2)}`; }
      });
      await check(6, `${tag} no console errors`, async () => page.errors.length ? page.errors.join(' | ') : true);
      await page.context().close();
    }
  }
  await check(6, 'offline list', async () => {
    const t = fs.readFileSync(path.join(APP_DIR, 'sw.js'), 'utf8');
    if (!t.includes('garden.js') || !t.includes('soon-family-v3')) return 'sw.js missing garden.js or v3';
    if (!/backdrop-portrait\.webp/.test(t)) return 'sw.js missing paintings';
  });

  // ---------------- Final review fixes ----------------
  {
    const vp = VIEWPORTS[3];
    await check(7, 'print hides garden', async () => {
      const page = await newPage(browser, vp, { url: BASE + '#tree' });
      try {
        await page.emulateMedia({ media: 'print' }); await page.evaluate(() => document.body.classList.add('is-printing'));
        const r = await page.evaluate(() => [document.querySelector('.garden'), document.querySelector('.tree-scenery')].map(e => getComputedStyle(e).display));
        if (r.some(d => d !== 'none')) return `display ${r}`;
      } finally { await page.context().close(); }
    });
    await check(7, 'edge text stays AA over foliage', async () => {
      const page = await newPage(browser, VIEWPORTS[0], {});
      try {
        const r = await page.evaluate(() => {
          const cs = getComputedStyle(document.documentElement); const px = v => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = v.trim(); x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
          const edge = px(cs.getPropertyValue('--wash-edge')), stone = px(cs.getPropertyValue('--stone')); const foliage = [127, 174, 116];
          const bg = [0, 1, 2].map(k => edge[k] * edge[3] + foliage[k] * (1 - edge[3]));
          const L = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
          const a = L(bg) + 0.05, b = L(stone) + 0.05; return Math.max(a, b) / Math.min(a, b);
        });
        if (r < 4.5) return `stone over edge wash ${r.toFixed(2)}`;
      } finally { await page.context().close(); }
    });
    await check(7, 'no blur behind animation', async () => {
      const page = await newPage(browser, vp, {});
      try {
        const r = await page.evaluate(() => ['.topbar', '.tabbar', '.focus-card', '.people-list', '.people-controls'].map(s => { const e = document.querySelector(s); return e ? getComputedStyle(e).backdropFilter : 'none'; }));
        if (r.some(v => v !== 'none')) return JSON.stringify(r);
      } finally { await page.context().close(); }
    });
    await check(7, 'plants redraw on resize', async () => {
      const page = await newPage(browser, vp, {});
      try {
        const before = await page.evaluate(() => document.querySelectorAll('.sprig[data-anchor="bottom"]').length);
        await page.setViewportSize({ width: 600, height: 900 }); await page.waitForTimeout(700);
        const after = await page.evaluate(() => ({ b: document.querySelectorAll('.sprig[data-anchor="bottom"]').length, n: document.querySelectorAll('.sprig').length }));
        if (before < 1 || after.b !== 0 || after.n < 1) return `before ${before} after ${JSON.stringify(after)}`;
        await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(700);
        const back = await page.evaluate(() => document.querySelectorAll('.sprig[data-anchor="bottom"]').length);
        if (back !== before) return `back ${back} vs ${before}`;
      } finally { await page.context().close(); }
    });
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
