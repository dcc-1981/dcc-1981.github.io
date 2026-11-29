/**
 * Browser tests: serves the real pages (rendered by doGet through the Apps Script mock) and drives
 * them in Chromium with Playwright. google.script.run is replaced by a small shim that calls the
 * same server functions over HTTP, as the signed-in user for that "deployment".
 *   node tests/ui-tests.js            (screenshots → docs/screenshots, sample PDFs → docs/samples)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium, devices } = require('playwright');
const { loadProject } = require('./gas-mock');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const SAMPLES = path.join(ROOT, 'docs', 'samples');
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(SAMPLES, { recursive: true });
const ADMIN = 'secretary@wembleypc.org.au';
const results = [];
const log = (ok, name, detail) => { results.push({ ok, name, detail: detail || '' }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' – ' + detail : ''}`); };

/* ---------- data ---------- */
const g = loadProject();
g.as(ADMIN, true); g.fn('setupCards')();
let PORT = 0;
g.as(ADMIN);
g.fn('loadDemo_')();
const demo = g.fn('allCards_')().filter(c => c.demo);
// One finalised showcase card per design, ~30 messages each, for the recipient view and PDFs.
const words = g.val('DEMO_MESSAGES');
const showcase = {};
const DESIGN_KEYS = ['pandc', 'grow', 'celebrate', 'difference', 'classic'];
DESIGN_KEYS.forEach((design, i) => {
  const id = g.fn('createCard_')({ recipient: ['Ms Bella Russo', 'Mrs Helen Marsh', 'Mr Tom Brennan', 'Ms Grace Liu', 'Mr Sam Okafor'][i], className: ['Room 21', 'Room 12', 'Room 4', 'Room 7', 'Room 15'][i],
    yearLevel: ['Year 6', 'Year 3', 'Year 1', 'Year 2', 'Year 5'][i], occasion: 'End of year teacher thank you', year: '2026', design, deadline: '2026-12-31' }, ADMIN);
  g.fn('changeStatus_')([id], 'open', {}, ADMIN);
  const c = g.fn('findCard_')(id);
  g.as('');
  words.forEach((w, k) => g.fn('submitMessage')(c.ctoken, { submissionId: `show-${design}-${k}-xxxxxxxx`, name: w[0], text: w[1], style: ['sun', 'sky', 'rose', 'mint', 'lilac', 'paper'][(k + i) % 6], device: 'd' + k + design, composeMs: 9000 }));
  g.as(ADMIN);
  g.fn('changeStatus_')([id], 'finalise', {}, ADMIN);
  showcase[design] = g.fn('findCard_')(id);
});
const openCard = demo.filter(c => c.status === 'Open' && c.design === 'pandc')[0];
const closedCard = demo.filter(c => c.status === 'Closed')[0];

/* ---------- server ---------- */
const control = { failAfterSave: 0 };
function shim(realm) {
  return `<script>window.google={script:{run:(function mk(s,f){return new Proxy({},{get(_,k){if(k==='withSuccessHandler')return h=>mk(h,f);if(k==='withFailureHandler')return h=>mk(s,h);
    return(...args)=>{fetch('/rpc/${realm}',{method:'POST',body:JSON.stringify({fn:k,args})}).then(r=>r.json()).then(j=>{if(j.ok)s&&s(j.value);else f&&f(new Error(j.error));}).catch(e=>f&&f(e));};}});})(null,null)}};</script>`;
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const realm = url.pathname.split('/')[1] === 'admin' ? 'admin' : 'public';
  const user = realm === 'admin' ? ADMIN : '';
  if (req.method === 'POST' && url.pathname.startsWith('/rpc/')) {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      const { fn, args } = JSON.parse(body);
      g.as(url.pathname.endsWith('/admin') ? ADMIN : '');
      let out;
      try {
        if (/_$/.test(fn)) throw new Error('Script function not found: ' + fn); // Apps Script never exposes private functions
        const value = JSON.parse(JSON.stringify(g.fn(fn)(...args)));
        if (fn === 'submitMessage' && control.failAfterSave > 0) { control.failAfterSave--; res.writeHead(500); res.end('{"ok":false,"error":"NetworkError: connection lost"}'); return; }
        out = { ok: true, value };
      } catch (e) { out = { ok: false, error: e.message }; }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
    });
    return;
  }
  if (url.pathname.endsWith('/exec')) {
    g.as(user);
    const p = {}; url.searchParams.forEach((v, k) => { p[k] = v; });
    const html = g.fn('doGet')({ parameter: p }).getContent();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html.replace('<head>', '<head>' + shim(realm)));
    return;
  }
  res.writeHead(404); res.end();
});

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  PORT = server.address().port;
  const base = `http://127.0.0.1:${PORT}`;
  g.as(ADMIN);
  g.fn('setSetting_')('Family & teacher page address', 'https://script.google.com/macros/s/PUBLIC/exec');
  g.fn('setSetting_')('Admin dashboard address', 'https://script.google.com/macros/s/ADMIN/exec');
  let browser;
  try { browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY || 'http://127.0.0.1:33045', bypass: '127.0.0.1,localhost' } }); }
  catch (e) { browser = await chromium.launch(); }
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const desk = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const shot = async (page, name, full) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full }); };
  const noSideScroll = async (page, name) => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    log(w[0] <= w[1] + 1, `No sideways scrolling on phone: ${name}`, `${w[0]}px content in ${w[1]}px screen`);
  };
  const count = id => g.fn('messagesFor_')(id).length;

  /* ---- Family page on a phone ---- */
  {
    const page = await phone.newPage();
    await page.goto(`${base}/public/exec?m=${openCard.ctoken}`);
    await page.waitForSelector('#text');
    await page.waitForTimeout(800);
    await shot(page, '01-family-phone-top');
    await noSideScroll(page, 'family page');
    const before = count(openCard.id);
    await page.fill('#name', 'Matilda');
    await page.fill('#text', 'Thank you for making Year 3 the best year ever. I loved our class garden and the worm farm!');
    await page.check('input[value=mint]', { force: true });
    await page.click('#send');
    await page.waitForSelector('.callout.err');
    const tooFast = await page.textContent('#err');
    log(/tap Send again|check your message/i.test(tooFast) && count(openCard.id) === before, 'Sending within 3 seconds of starting is asked again, not saved', tooFast.trim());
    await page.waitForTimeout(3200);
    await page.locator('#preview').scrollIntoViewIfNeeded();
    await shot(page, '02-family-phone-preview');
    // Double tap: two quick clicks must save one message.
    await page.click('#send', { clickCount: 2, delay: 30 }).catch(() => {});
    await page.locator('#send').click({ force: true, timeout: 500 }).catch(() => {});
    await page.waitForSelector('.done', { timeout: 15000 });
    await shot(page, '03-family-phone-thanks');
    log(count(openCard.id) === before + 1, 'Double and triple taps on Send save exactly one message', `${count(openCard.id) - before} saved`);
    // Add another message, then lose the connection after the server saved it: the retry must not duplicate.
    await page.click('#again');
    await page.fill('#text', 'From Matilda\'s little brother Sam: thank you for always saying hello to me at pick-up!');
    await page.waitForTimeout(3200);
    control.failAfterSave = 1;
    await page.click('#send');
    await page.waitForSelector('.done', { timeout: 20000 });
    const doneText = await page.textContent('.done');
    log(count(openCard.id) === before + 2, 'A lost connection after saving is retried safely (no duplicate)', doneText.includes('already saved') ? 'page reports it was already saved' : doneText.slice(0, 60));
    // Refresh keeps an unsent draft (browser convenience only; the message itself lives on the server).
    await page.click('#again');
    await page.fill('#text', 'Draft that survives a refresh');
    await page.reload(); await page.waitForSelector('#text');
    log((await page.inputValue('#text')) === 'Draft that survives a refresh', 'An unsent message survives a page refresh');
    await page.close();
  }
  {
    const page = await phone.newPage();
    await page.goto(`${base}/public/exec?m=${closedCard.ctoken}`); await page.waitForSelector('.state');
    log(/closed/i.test(await page.textContent('.state')) && !(await page.$('#text')), 'Closed card shows a friendly closed message and no form');
    await shot(page, '04-family-phone-closed');
    await page.goto(`${base}/public/exec?m=${'x'.repeat(43)}`);
    log(/Link not found/.test(await page.content()), 'Unknown family link shows "Link not found"');
    await shot(page, '05-link-not-found');
    await page.goto(`${base}/public/exec`);
    log(/Link not found/.test(await page.content()), 'The bare public address shows no directory of cards');
    // A family page cannot call admin functions, even by hand.
    await page.goto(`${base}/public/exec?m=${openCard.ctoken}`); await page.waitForSelector('#text');
    const err = await page.evaluate(() => new Promise(r => google.script.run.withSuccessHandler(v => r('LEAK ' + JSON.stringify(v).slice(0, 40))).withFailureHandler(e => r(e.message)).admListCards()));
    log(/administrator/.test(err), 'Calling an admin function from the family page is refused', err);
    await page.close();
  }
  for (const d of DESIGN_KEYS) {
    const page = await phone.newPage();
    const c = showcase[d];
    g.as(ADMIN); g.fn('changeStatus_')([c.id], 'revise', {}, ADMIN); g.fn('changeStatus_')([c.id], 'open', {}, ADMIN);
    await page.goto(`${base}/public/exec?m=${c.ctoken}`); await page.waitForSelector('#text'); await page.waitForTimeout(500);
    await shot(page, `06-family-phone-${d}`);
    g.as(ADMIN); g.fn('changeStatus_')([c.id], 'finalise', {}, ADMIN);
    await page.close();
  }

  /* ---- Recipient card: phone, desktop and PDF for each design ---- */
  for (const d of DESIGN_KEYS) {
    const c = showcase[d];
    const page = await phone.newPage();
    await page.goto(`${base}/public/exec?r=${c.rtoken}`); await page.waitForSelector('.gc-cover'); await page.waitForTimeout(900);
    await shot(page, `10-card-phone-${d}-cover`);
    await page.click('.open', { force: true }); await page.waitForTimeout(1200);
    await shot(page, `11-card-phone-${d}-inside`);
    await noSideScroll(page, 'card ' + d);
    const n = await page.$$eval('.gc-msg', x => x.length);
    log(n === words.length, `Teacher card (${d}) shows every visible message`, `${n} notes`);
    await page.close();
    const dp = await desk.newPage();
    await dp.goto(`${base}/public/exec?r=${c.rtoken}`); await dp.waitForSelector('.gc-cover'); await dp.waitForTimeout(900);
    await dp.evaluate(() => document.querySelectorAll('.gc-msg').forEach(n => n.classList.add('in')));
    await shot(dp, `12-card-desktop-${d}`, true);
    await dp.emulateMedia({ media: 'print' });
    const pdf = path.join(SAMPLES, `card-${d}.pdf`);
    await dp.pdf({ path: pdf, format: 'A4', printBackground: true, preferCSSPageSize: true });
    const pages = Number((execFileSync('pdfinfo', [pdf]).toString().match(/Pages:\s+(\d+)/) || [])[1]);
    log(pages >= 3 && pages <= 8, `PDF (${d}): A4, cover on its own page`, `${pages} pages for ${words.length} messages`);
    execFileSync('pdftoppm', ['-png', '-r', '50', '-f', '1', '-l', '3', pdf, path.join(SHOTS, `13-pdf-${d}`)]);
    await dp.close();
  }

  /* ---- Admin dashboard ---- */
  {
    const page = await desk.newPage();
    await page.goto(`${base}/admin/exec`); await page.waitForSelector('.tiles');
    await page.check('#fdemo'); await page.waitForTimeout(300);
    await page.selectOption('#fy', '');
    await page.waitForTimeout(300);
    await shot(page, '20-admin-cards', true);
    const rows = await page.$$eval('tr.row', x => x.length);
    log(rows === 10, 'Dashboard lists the cards, archived ones hidden by default', `${rows} rows (5 demo + 5 showcase; 1 archived demo hidden)`);
    await page.click(`[data-open="${closedCard.id}"]`); await page.waitForSelector('#mlist');
    await shot(page, '21-admin-card-review', true);
    // Approve both held messages, then finalise.
    while (await page.$('[data-mod=approve]')) { await page.click('[data-mod=approve]'); await page.waitForTimeout(150); await page.waitForSelector('#mlist'); }
    await page.click('[data-act=finalise]'); await page.click('#cYes'); await page.waitForTimeout(400);
    const st = g.fn('findCard_')(closedCard.id).status;
    log(st === 'Finalised', 'Admin reviews held messages and finalises from the dashboard', st);
    await shot(page, '22-admin-card-finalised');
    await page.click('#prev'); await page.waitForSelector('#previewWrap .gc-cover'); await page.waitForTimeout(500);
    await shot(page, '23-admin-preview');
    await page.click('#pClose');
    await page.click('[data-tab=create]'); await page.waitForSelector('#bGo');
    await shot(page, '24-admin-create', true);
    await page.click('[data-tab=classes]'); await page.waitForSelector('#cImport');
    await page.selectOption('#cYear', 'DEMO'); await page.waitForTimeout(200);
    await shot(page, '25-admin-classes', true);
    // Links register
    await page.click('[data-tab=cards]'); await page.waitForSelector('#selAll');
    await page.click('#selAll'); await page.waitForSelector('#selbar:not([hidden])');
    await page.click('[data-links=contribute]'); await page.waitForSelector('#lOut');
    const text = await page.inputValue('#lOut');
    log(/\?m=/.test(text), 'Copy all family links gives a distribution-ready list', text.split('\n')[0]);
    await shot(page, '26-admin-links');
    await page.close();
    const mp = await phone.newPage();
    await mp.goto(`${base}/admin/exec`); await mp.waitForSelector('.tiles'); await mp.check('#fdemo'); await mp.waitForTimeout(300);
    await shot(mp, '27-admin-phone');
    await mp.close();
  }
  await browser.close();
  server.close();
  const passed = results.filter(r => r.ok).length;
  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'results', 'ui-results.json'), JSON.stringify({ when: new Date().toISOString(), passed, total: results.length, results }, null, 2));
  console.log(`\n${passed}/${results.length} browser checks passed.`);
  process.exit(passed === results.length ? 0 : 1);
}
main().catch(e => { console.error(e); server.close(); process.exit(1); });
