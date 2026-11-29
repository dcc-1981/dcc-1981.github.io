/**
 * End-to-end workflow tests for the server code, run against the in-memory Apps Script mock.
 *   node tests/run-tests.js
 * Writes tests/results/server-results.json and exits non-zero if anything fails.
 */
const fs = require('fs');
const path = require('path');
const { loadProject } = require('./gas-mock');

const ADMIN = 'secretary@wembleypc.org.au';
const ADMIN2 = 'president@wembleypc.org.au';
const results = [];
let current = null;

function test(group, name, fn) {
  current = { group, name, checks: 0, ok: true, error: '' };
  try { fn(); } catch (e) { current.ok = false; current.error = (e && e.stack) || String(e); }
  results.push(current);
}
function check(cond, msg) { current.checks++; if (!cond) throw new Error('Check failed: ' + msg); }
function eq(a, b, msg) { current.checks++; if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`Check failed: ${msg}\n  expected ${JSON.stringify(b)}\n  got      ${JSON.stringify(a)}`); }
function throws(fn, re, msg) {
  current.checks++;
  try { fn(); } catch (e) { if (re && !re.test(String(e.message || e))) throw new Error(`Check failed: ${msg}: wrong error ${e.message}`); return e; }
  throw new Error('Check failed: expected an error: ' + msg);
}

/* ---------- fixtures ---------- */

const SCHOOL = (() => {
  const levels = [['Kindy', 2], ['Pre-primary', 4], ['Year 1', 4], ['Year 2', 4], ['Year 3', 4], ['Year 4', 4], ['Year 5', 5], ['Year 6', 5]];
  const first = ['Anna', 'Ben', 'Cara', 'David', 'Emma', 'Farid', 'Gemma', 'Hamish', 'Ivy', 'James', 'Kate', 'Liam', 'Maya', 'Nick', 'Olive', 'Paul', 'Quinn', 'Rosa', 'Sean', 'Tara', 'Uma', 'Vince', 'Wendy', 'Xavier', 'Yasmin', 'Zac', 'Alice', 'Bruno', 'Clare', 'Dev', 'Elle', 'Finn'];
  const last = ['Adams', 'Brown', 'Clarke', 'Dixon', 'Evans', 'Fraser', 'Gill', 'Hughes', 'Irwin', 'Jones', 'King', 'Lee', 'Moore', 'Nash', 'Owen', 'Price', 'Quigley', 'Reid', 'Shaw', 'Tran', 'Usman', 'Vu', 'Walsh', 'Xu', 'Young', 'Zhou', 'Allen', 'Bell', 'Cole', 'Dunn', 'Ellis', 'Ford'];
  const rows = []; let room = 1, k = 0;
  levels.forEach(([lvl, n]) => { for (let i = 0; i < n; i++) { rows.push([`Room ${room++}`, lvl, `${k % 2 ? 'Mr' : 'Mrs'} ${first[k]} ${last[k]}`, i === 0 ? 'Ms Pat Helper' : '']); k++; } });
  return rows;
})();

function fresh() {
  const g = loadProject();
  g.as(ADMIN, true);
  g.fn('setupCards')();
  g.fn('setSetting_')('Family & teacher page address', 'https://script.google.com/macros/s/PUBLIC_ID/exec');
  g.fn('setSetting_')('Admin dashboard address', 'https://script.google.com/macros/s/ADMIN_ID/exec');
  g.fn('setSetting_')('Administrators', ADMIN + ', ' + ADMIN2);
  g.as(ADMIN, false);
  return g;
}
const classText = () => 'Class\tYear level\tTeacher\tAdditional recipients\n' + SCHOOL.map(r => r.join('\t')).join('\n');
let sidN = 0;
const sid = () => 'sid-' + (++sidN).toString().padStart(6, '0') + '-' + Math.random().toString(36).slice(2, 10);
const msg = (over) => Object.assign({ submissionId: sid(), name: 'Olivia', text: 'Thank you for a wonderful year!', style: 'sun', device: 'dev-' + Math.random().toString(36).slice(2, 8), composeMs: 60000 }, over || {});

function schoolSetup(g, year) {
  g.as(ADMIN);
  g.fn('importClasses_')(year || '2026', classText(), ADMIN);
  const classes = g.fn('allClasses_')().filter(c => c.year === (year || '2026'));
  const r = g.fn('bulkCreate_')({ year: year || '2026', occasion: 'End of year teacher thank you', design: 'grow', deadline: dateIn(10), classIds: classes.map(c => c.id), includeExtra: false, openNow: true }, ADMIN);
  return { classes, r, cards: g.fn('allCards_')() };
}
function dateIn(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10).replace(/T.*/, '') && new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Perth' }).format(d); }
const submit = (g, token, p) => { g.as(''); return g.fn('submitMessage')(token, p); };
const msgs = (g, cardId) => g.fn('messagesFor_')(cardId);

/* ============================== Setup, schema, updates ============================== */

test('Setup & updates', 'Setup / repair creates every tab, heading, setting and occasion', () => {
  const g = fresh();
  ['Cards', 'Messages', 'Classes', 'Occasions', 'Settings', 'Activity log'].forEach(t => check(g.ss.getSheetByName(t), 'tab ' + t));
  check(!g.ss.getSheetByName('Sheet1'), 'blank Sheet1 removed');
  eq(g.ss.getSheetByName('Cards').getRange(1, 1, 1, 27).getValues()[0], g.val('HEADERS')['Cards'], 'Cards headings');
  eq(g.fn('occasions_')().length, 8, 'eight seeded occasions');
  eq(g.state.triggers.filter(t => t.fn === 'dailyCardsJob').length, 1, 'one daily trigger');
  check(g.fn('adminEmails_')().indexOf(ADMIN) >= 0, 'setup user is an administrator');
});

test('Setup & updates', 'Running Setup again changes nothing and never duplicates', () => {
  const g = fresh();
  schoolSetup(g);
  const before = ['Cards', 'Messages', 'Classes', 'Occasions', 'Settings'].map(t => JSON.stringify(g.sheetRows(t)));
  g.as(ADMIN, true); g.fn('setupCards')(); g.fn('setupCards')(); g.as(ADMIN);
  const after = ['Cards', 'Messages', 'Classes', 'Occasions', 'Settings'].map(t => JSON.stringify(g.sheetRows(t)));
  eq(after, before, 'all data identical after two more Setup runs');
  eq(g.state.triggers.filter(t => t.fn === 'dailyCardsJob').length, 1, 'still one daily trigger');
});

test('Setup & updates', 'Code update with a new column and setting keeps existing data and values (non-destructive upgrade)', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  submit(g, cards[0].ctoken, msg());
  // Pretend this is an older version: no "Year level" column on Cards, no "Card footer" setting, and a changed value.
  const cardsSheet = g.ss.sheets.find(s => s.name === 'Cards');
  const yl = cardsSheet.data[0].indexOf('Year level');
  cardsSheet.data.forEach(r => r.splice(yl, 1));
  const set = g.ss.sheets.find(s => s.name === 'Settings');
  set.data = set.data.filter(r => r[0] !== 'Card footer');
  g.fn('setSetting_')('Max message length', '450');
  const ids = g.fn('allCards_')().map(c => c.id + c.ctoken);
  g.as(ADMIN, true); g.fn('setupCards')(); g.as(ADMIN);
  eq(cardsSheet.data[0][cardsSheet.data[0].length - 1], 'Year level', 'missing column added at the end');
  eq(g.fn('allCards_')().map(c => c.id + c.ctoken), ids, 'every card and token kept');
  eq(g.fn('settings_')()['Max message length'], '450', 'edited setting kept');
  check(set.data.some(r => r[0] === 'Card footer'), 'missing setting added');
  eq(msgs(g, cards[0].id).length, 1, 'messages kept');
});

test('Setup & updates', 'Configuration checks spot missing addresses, outside admins, public sharing and wrong time zone', () => {
  const g = loadProject(); g.as(ADMIN, true); g.fn('setupCards')(); g.as(ADMIN);
  g.fn('setSetting_')('Administrators', ADMIN + ', someone@gmail.com');
  g.fn('setSetting_')('Max message length', 'lots');
  g.state.sharing = 'ANYONE_WITH_LINK'; g.state.sheetTz = 'Australia/Sydney';
  const w = g.fn('configWarnings_')().join('\n');
  [/Family & teacher page address/, /Admin dashboard address/, /someone@gmail.com/, /shared by link/, /time zone/, /should be a number/].forEach(re => check(re.test(w), 'warning ' + re));
});

/* ============================== Classes & bulk creation ============================== */

test('Bulk creation', 'Importing a 32-class register (with heading row) and importing it again updates, never duplicates', () => {
  const g = fresh();
  const r1 = g.fn('importClasses_')('2026', classText(), ADMIN);
  eq(r1, { added: 32, updated: 0 }, 'first import');
  const r2 = g.fn('importClasses_')('2026', classText().replace('Mrs Anna Adams', 'Ms Anna Adams-Smith'), ADMIN);
  eq(r2, { added: 0, updated: 32 }, 'second import updates');
  const all = g.fn('allClasses_')();
  eq(all.length, 32, 'still 32 classes');
  eq(all.filter(c => c.name === 'Room 1')[0].teacher, 'Ms Anna Adams-Smith', 'teacher updated');
  eq(new Set(all.map(c => c.id)).size, 32, 'unique class IDs');
  const r3 = g.fn('importClasses_')('2026', 'Room 40, Year 6, Mr New Teacher\n"Room 41, Annexe", Year 6, "Ms O\'Neil, Jr"', ADMIN);
  eq(r3.added, 2, 'comma format with quoted commas');
  eq(g.fn('allClasses_')().filter(c => c.name === 'Room 41, Annexe')[0].teacher, "Ms O'Neil, Jr", 'quoted CSV parsed');
});

test('Bulk creation', 'Bulk-creating a card for every class (32) is idempotent and tokens are strong and distinct', () => {
  const g = fresh();
  const { r, cards } = schoolSetup(g);
  eq(r.created, 32, '32 cards created');
  eq(cards.length, 32, '32 rows');
  const tokens = cards.flatMap(c => [c.ctoken, c.rtoken]);
  eq(new Set(tokens).size, 64, '64 distinct tokens');
  check(tokens.every(t => /^[A-Za-z0-9_-]{43}$/.test(t)), 'tokens are 43-char URL-safe (256-bit)');
  check(cards.every(c => c.status === 'Open' && c.design === 'grow' && c.deadline), 'common status, design and deadline');
  eq(new Set(cards.map(c => c.id)).size, 32, 'unique card IDs');
  const again = g.fn('bulkCreate_')({ year: '2026', occasion: 'End of year teacher thank you', design: 'grow', classIds: g.fn('allClasses_')().map(c => c.id), openNow: true }, ADMIN);
  eq([again.created, again.skipped.length], [0, 32], 'second run creates nothing');
  eq(g.fn('allCards_')().length, 32, 'still 32 cards');
  const extra = g.fn('allCards_')().filter(c => c.className === 'Room 1')[0];
  eq(extra.recipient, 'Mrs Anna Adams', 'additional recipient not added unless asked');
});

test('Bulk creation', 'Classes without a teacher name are reported, not given a blank card; additional recipients can be included', () => {
  const g = fresh();
  g.fn('importClasses_')('2026', 'Room 1, Year 1, Mrs A Teacher, Ms B Helper\nRoom 2, Year 1,', ADMIN);
  const ids = g.fn('allClasses_')().map(c => c.id);
  const r = g.fn('bulkCreate_')({ year: '2026', occasion: 'End of year teacher thank you', classIds: ids, includeExtra: true }, ADMIN);
  eq([r.created, r.noTeacher], [1, ['Room 2']], 'one created, one reported');
  eq(g.fn('allCards_')()[0].recipient, 'Mrs A Teacher & Ms B Helper', 'joined recipients');
  eq(g.fn('allCards_')()[0].status, 'Draft', 'not opened unless asked');
});

/* ============================== Contributions ============================== */

test('Contributions', 'A single card takes 35 messages, short and long (600 characters), in order', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const card = cards[5];
  const long = 'We are so grateful. '.repeat(30).slice(0, 599) + '!';
  for (let i = 0; i < 35; i++) {
    const r = submit(g, card.ctoken, msg({ name: 'Family ' + i, text: i % 7 === 0 ? long : i % 3 ? 'Thanks! ' + i : 'Thank you for everything this year, number ' + i, style: ['sun', 'sky', 'rose', 'mint', 'lilac', 'paper'][i % 6] }));
    check(r.ok && !r.duplicate, 'message ' + i + ' saved: ' + JSON.stringify(r));
  }
  const list = msgs(g, card.id);
  eq(list.length, 35, '35 stored');
  check(list.every(m => m.status === 'Visible'), 'all visible');
  eq(list.filter(m => m.text.length === 600).length, 5, 'five 600-character messages kept whole');
  eq(g.fn('publicMessages_')(card.id).length, 35, 'all on the card');
});

test('Contributions', 'Over-long, empty and nameless messages are refused on the server', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  eq(submit(g, cards[0].ctoken, msg({ text: 'x'.repeat(601) })).code, 'INVALID', 'too long');
  eq(submit(g, cards[0].ctoken, msg({ text: '   ' })).code, 'INVALID', 'empty');
  eq(submit(g, cards[0].ctoken, msg({ name: '  ' })).code, 'INVALID', 'no name');
  eq(submit(g, cards[0].ctoken, msg({ submissionId: 'short' })).code, 'BAD_REQUEST', 'bad submission ID');
  const r = submit(g, cards[0].ctoken, msg({ name: 'N'.repeat(80) }));
  check(r.ok, 'long name accepted but trimmed');
  eq(msgs(g, cards[0].id)[0].name.length, 40, 'name cut to 40');
  eq(msgs(g, cards.slice(1)[0].id).length, 0, 'nothing on other cards');
});

test('Duplicates', 'Repeated taps, refreshes and retries with the same submission ID save exactly one message', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const p = msg();
  const r = [1, 2, 3, 4].map(() => submit(g, cards[0].ctoken, p));
  eq(r.map(x => [x.ok, x.duplicate]), [[true, false], [true, true], [true, true], [true, true]], 'first saved, rest recognised');
  eq(msgs(g, cards[0].id).length, 1, 'one stored');
  // A retry after a lost response, with a new ID (e.g. a reloaded page) but the same words, is also caught.
  const r2 = submit(g, cards[0].ctoken, Object.assign({}, p, { submissionId: sid(), text: '  ' + p.text.toUpperCase() + ' ' }));
  check(r2.ok && r2.duplicate, 'same words recognised');
  eq(msgs(g, cards[0].id).length, 1, 'still one');
  // The same words on a different card are a different message.
  check(!submit(g, cards[1].ctoken, p).duplicate, 'other card is separate');
});

test('Duplicates', 'When the server is busy the page is told to retry, and the retry still saves only one', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const p = msg();
  g.state.lockBusy = true;
  const busy = submit(g, cards[0].ctoken, p);
  eq([busy.ok, busy.code, busy.retry], [false, 'BUSY', true], 'busy, retry');
  g.state.lockBusy = false;
  check(submit(g, cards[0].ctoken, p).ok, 'retry ok');
  check(submit(g, cards[0].ctoken, p).duplicate, 'second retry is duplicate');
  eq(msgs(g, cards[0].id).length, 1, 'one stored');
  eq(g.state.lockHeld, 0, 'lock always released');
});

test('Concurrency', 'Many cards taking messages at once: 640 messages across 32 cards land on the right cards', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const expect = {};
  // Interleave submissions across cards, as families in every class write at the same time.
  g.fn('setSetting_')('Submissions per card per 10 minutes', '100');
  for (let round = 0; round < 20; round++) {
    cards.forEach((c, i) => {
      const r = submit(g, c.ctoken, msg({ name: `Child ${round}`, text: `Message ${round} for ${c.className}` }));
      check(r.ok && !r.duplicate, 'saved ' + c.className + ' ' + round);
      expect[c.id] = (expect[c.id] || 0) + 1;
    });
  }
  const counts = g.fn('messageCounts_')();
  cards.forEach(c => eq(counts[c.id].total, expect[c.id], 'count for ' + c.className));
  cards.forEach(c => check(msgs(g, c.id).every(m => m.text.endsWith('for ' + c.className)), 'no cross-card leakage ' + c.className));
  eq(new Set(g.fn('readColumns_')('Messages', ['Message ID']).map(r => r['Message ID'])).size, 640, 'unique message IDs');
});

/* ============================== Abuse protection & injection ============================== */

test('Security', 'Script, HTML and formula injection are stored as plain text and flagged; nothing becomes a formula', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const nasty = [
    ['=HYPERLINK("http://e.vil","go")', 'hi'],
    ['+cmd|\'/C calc\'!A0', '-2+3'],
    ['@SUM(1)', '<script>alert(1)</script><img src=x onerror=alert(2)>'],
    ['Ella', '=IMPORTXML("http://x","//a")'],
  ];
  nasty.forEach(([name, text]) => check(submit(g, cards[0].ctoken, msg({ name, text })).ok, 'accepted ' + name));
  eq(g.state.formulas, [], 'no cell was ever written as a formula');
  const stored = msgs(g, cards[0].id);
  eq(stored.map(m => [m.name, m.text]), nasty, 'text reads back exactly as typed');
  check(stored.filter(m => /<script>/.test(m.text))[0].status === 'Needs review', 'HTML held for review');
  check(stored.filter(m => /<script>/.test(m.text))[0].flags.indexOf('code') >= 0, 'flagged as code');
  // Pages never insert it as HTML: the boot data escapes < and >, and GC.esc escapes on render.
  const json = g.fn('safeJson_')({ t: '</script><script>alert(1)</script>' });
  check(!/<|>/.test(json), 'boot JSON has no raw < or >');
});

test('Security', 'Invisible and control characters are removed; line breaks are kept', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  submit(g, cards[0].ctoken, msg({ name: 'Ol​i‮via\u0007', text: 'Line one\r\n\r\n\r\n\r\nLine two\u0000‮' }));
  const m = msgs(g, cards[0].id)[0];
  eq(m.name, 'Olivia', 'name cleaned');
  eq(m.text, 'Line one\n\nLine two', 'text cleaned, at most one blank line');
});

test('Security', 'Links, emails, phone numbers and watch words are held for review; "Hold for review" holds everything', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const cases = [['Visit www.example.com', 'link'], ['email me a@b.com', 'email'], ['call 0412 345 678', 'phone'], ['you are stupid', 'watch word'], ['THANK YOU SO MUCH FOR EVERYTHING THIS YEAR WE LOVED IT', 'all capitals']];
  cases.forEach(([text]) => submit(g, cards[0].ctoken, msg({ text })));
  submit(g, cards[0].ctoken, msg({ text: 'A perfectly lovely note.' }));
  const st = msgs(g, cards[0].id);
  cases.forEach(([text, flag], i) => { eq(st[i].status, 'Needs review', 'held: ' + text); check(st[i].flags.indexOf(flag) >= 0, 'flag ' + flag); });
  eq(st[5].status, 'Visible', 'normal message shown');
  eq(g.fn('publicMessages_')(cards[0].id).length, 1, 'held messages not on card');
  g.fn('setSetting_')('New messages', 'Hold for review');
  submit(g, cards[0].ctoken, msg({ text: 'Another lovely note.' }));
  eq(msgs(g, cards[0].id)[6].status, 'Needs review', 'held when holding all');
});

test('Security', 'Bots: the hidden field silently discards, too-fast typing is asked again, rate limits stop floods', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const hp = submit(g, cards[0].ctoken, msg({ website: 'http://spam' }));
  check(hp.ok, 'honeypot looks like success');
  eq(msgs(g, cards[0].id).length, 0, 'but nothing stored');
  eq(submit(g, cards[0].ctoken, msg({ composeMs: 400 })).code, 'TOO_FAST', 'too fast');
  // Same device, same card: seventh in ten minutes is refused.
  const dev = 'device-abc';
  const r = [];
  for (let i = 0; i < 7; i++) r.push(submit(g, cards[0].ctoken, msg({ device: dev, text: 'Note ' + i })).code || 'ok');
  eq(r, ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'RATE_LIMIT'], 'per-device limit');
  // Per card: limit from Settings (set to 10 for the test).
  g.fn('setSetting_')('Submissions per card per 10 minutes', '10');
  const r2 = [];
  for (let i = 0; i < 6; i++) r2.push(submit(g, cards[0].ctoken, msg({ text: 'Card note ' + i })).code || 'ok');
  eq(r2.slice(-2), ['RATE_LIMIT', 'RATE_LIMIT'], 'per-card limit');
  check(submit(g, cards[1].ctoken, msg()).ok, 'other cards unaffected');
});

test('Security', 'A card is full at "Max messages per card"', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.fn('setSetting_')('Max messages per card', '3');
  const codes = [0, 1, 2, 3].map(i => submit(g, cards[0].ctoken, msg({ text: 'n' + i })).code || 'ok');
  eq(codes, ['ok', 'ok', 'ok', 'FULL'], 'fourth refused');
});

/* ============================== Links & lifecycle ============================== */

test('Links', 'Invalid, malformed and swapped tokens are not found, and say nothing about any card', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const bad = ['', 'abc', 'x'.repeat(43), cards[0].rtoken, cards[0].ctoken.slice(0, -1) + (cards[0].ctoken.slice(-1) === 'A' ? 'B' : 'A'), '../../etc', cards[0].ctoken + '<script>'];
  bad.forEach(t => eq(submit(g, t, msg()).code, 'NOT_FOUND', 'refused ' + t.slice(0, 12)));
  g.as('');
  const page = g.fn('doGet')({ parameter: { m: 'x'.repeat(43) } }).getContent();
  check(/Link not found/.test(page), 'not-found page');
  check(page.indexOf(cards[0].recipient) < 0, 'no card details');
  check(/Link not found/.test(g.fn('doGet')({ parameter: {} }).getContent()), 'no directory at the bare address');
  check(/Link not found/.test(g.fn('doGet')({ parameter: { r: cards[0].ctoken } }).getContent()), 'contribution token is not a recipient token');
});

test('Links', 'Draft, closed, past-deadline and finalised cards refuse messages (server-side)', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const [a, b, c, d] = cards;
  g.as(ADMIN);
  const draftId = g.fn('createCard_')({ recipient: 'Ms Draft', occasion: 'Staff farewell', year: '2026' }, ADMIN);
  const draft = g.fn('findCard_')(draftId);
  eq(submit(g, draft.ctoken, msg()).code, 'NOT_OPEN', 'draft');
  g.as(ADMIN); g.fn('changeStatus_')([a.id], 'close', {}, ADMIN);
  eq(submit(g, a.ctoken, msg()).code, 'CLOSED', 'closed');
  g.as(ADMIN); g.fn('updateRow_')('Cards', b._row, { 'Deadline': new Date(Date.now() - 86400000 * 2) });
  eq(submit(g, b.ctoken, msg()).code, 'CLOSED', 'past deadline (end of the deadline day, Perth time)');
  submit(g, c.ctoken, msg());
  g.as(ADMIN); g.fn('changeStatus_')([c.id], 'finalise', {}, ADMIN);
  eq(submit(g, c.ctoken, msg({ text: 'late' })).code, 'CLOSED', 'finalised');
  g.as(ADMIN); g.fn('updateRow_')('Cards', d._row, { 'Deadline': g.fn('toDate_')(g.fn('todayKey_')()) });
  check(submit(g, d.ctoken, msg()).ok, 'deadline today still open');
  g.as('');
  check(/closed/i.test(g.fn('doGet')({ parameter: { m: a.ctoken } }).getContent()), 'page shows closed state');
});

test('Lifecycle', 'Only allowed transitions happen; finalise needs reviewed messages; finalised content is locked until reopened', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.as(ADMIN);
  const id = g.fn('createCard_')({ recipient: 'Mr Lifecycle', occasion: 'Staff farewell', year: '2026', deadline: dateIn(5) }, ADMIN);
  const cs = (ids, a, o) => g.fn('changeStatus_')(ids, a, o || {}, ADMIN)[0];
  check(!cs([id], 'close').ok, 'draft cannot close');
  check(!cs([id], 'restore').ok, 'draft cannot restore');
  check(!cs([id], 'revise').ok, 'draft cannot revise');
  check(!cs([id], 'finalise').ok, 'draft cannot finalise');
  check(cs([id], 'open').ok, 'draft → open');
  const card = g.fn('findCard_')(id);
  submit(g, card.ctoken, msg({ text: 'see www.example.com' }));
  g.as(ADMIN);
  const f1 = cs([id], 'finalise');
  check(!f1.ok && /review/.test(f1.message), 'blocked by review: ' + f1.message);
  const m = msgs(g, id)[0];
  g.fn('moderate_')(id, m.id, 'approve', {}, ADMIN);
  check(cs([id], 'finalise').ok, 'open → finalised');
  throws(() => g.fn('updateCard_')(id, { recipient: 'Changed' }, '', ADMIN), /Reopen/, 'finalised card locked');
  throws(() => g.fn('moderate_')(id, m.id, 'hide', {}, ADMIN), /Reopen/, 'finalised messages locked');
  check(cs([id], 'revise').ok, 'finalised → closed (explicit reopen)');
  g.fn('updateCard_')(id, { recipient: 'Mr Changed' }, '', ADMIN);
  eq(g.fn('findCard_')(id).recipient, 'Mr Changed', 'edit allowed after reopening');
  check(cs([id], 'archive').ok, 'closed → archived');
  const r = cs([id], 'restore');
  check(r.ok && r.status === 'Closed', 'restore → closed (was unfinalised)');
  const empty = g.fn('createCard_')({ recipient: 'Nobody', occasion: 'Staff farewell', year: '2026' }, ADMIN);
  cs([empty], 'open');
  check(!cs([empty], 'finalise').ok, 'empty card not finalised by default');
  check(cs([empty], 'finalise', { allowEmpty: true }).ok, 'allowed when asked');
  g.fn('updateRow_')('Cards', g.fn('findCard_')(cards[2].id)._row, { 'Status': 'Closed', 'Deadline': new Date(Date.now() - 86400000 * 3) });
  check(!cs([cards[2].id], 'open').ok, 'cannot reopen with a past deadline');
});

test('Lifecycle', 'Bulk finalise reports which cards were skipped and why', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  submit(g, cards[0].ctoken, msg());
  submit(g, cards[1].ctoken, msg({ text: 'call 0400 000 000' }));
  g.as(ADMIN);
  const r = g.fn('changeStatus_')(cards.slice(0, 3).map(c => c.id), 'finalise', {}, ADMIN);
  eq(r.map(x => x.ok), [true, false, false], 'one finalised');
  check(/review/.test(r[1].message) && /no messages/.test(r[2].message), 'reasons given');
});

test('Lifecycle', 'Daily job closes past-deadline cards; it cannot be started from a web page', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.as(ADMIN); g.fn('updateRow_')('Cards', cards[0]._row, { 'Deadline': new Date(Date.now() - 86400000 * 2) });
  g.as('');
  throws(() => g.fn('dailyCardsJob')(), /schedule/, 'no event');
  throws(() => g.fn('dailyCardsJob')({ triggerUid: 'made-up' }), /schedule/, 'fake trigger id');
  eq(g.fn('findCard_')(cards[0].id).status, 'Open', 'nothing changed');
  g.fn('dailyCardsJob')({ triggerUid: g.state.triggers[0].id });
  eq(g.fn('findCard_')(cards[0].id).status, 'Closed', 'closed by the real trigger');
  eq(g.fn('findCard_')(cards[1].id).status, 'Open', 'others untouched');
});

/* ============================== Admin access ============================== */

test('Admin access', 'Every admin function refuses anonymous, outside and unlisted users; listed admins get in', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const adminFns = Object.keys(g.ctx).length ? g.code.match(/^function (adm[A-Z]\w*)\(/gm).map(s => s.slice(9, -1)) : [];
  check(adminFns.length >= 17, 'found ' + adminFns.length + ' admin functions');
  ['', 'parent@gmail.com', 'classrep@wembleypc.org.au'].forEach(u => {
    g.as(u);
    adminFns.forEach(fn => throws(() => g.fn(fn)(cards[0].id, 'open', {}), /administrator/, `${fn} as "${u || 'anonymous'}"`));
  });
  g.as(ADMIN2);
  check(Array.isArray(g.fn('admListCards')()), 'second admin allowed');
  g.as(g.state.owner);
  check(g.fn('admBootstrap')().user === g.state.owner, 'owner allowed');
  check(g.sheetRows('Activity log').some(r => r[2] === 'Access denied'), 'refusals are logged');
});

test('Admin access', 'Every function a page could call is guarded (inventory of public entry points)', () => {
  const g = fresh();
  schoolSetup(g);
  const names = g.code.match(/^function ([A-Za-z]\w*[^_\W])\(/gm).map(s => s.slice(9, -1));
  const known = { doGet: 'page router', submitMessage: 'family page (token-checked)', onOpen: 'menu (needs Sheet UI)', dailyCardsJob: 'trigger only' };
  const unguarded = [];
  g.as('');
  names.forEach(n => {
    if (known[n]) return;
    if (/^adm[A-Z]/.test(n)) return; // covered by the previous test
    try { g.fn(n)(); unguarded.push(n); } catch (e) { if (!/administrator|spreadsheet menu|only available/.test(e.message)) unguarded.push(n + ' (' + e.message + ')'); }
  });
  eq(unguarded, [], 'no other function runs from a web page');
  g.as('');
  throws(() => g.fn('onOpen')(), /getUi/, 'onOpen needs the Sheet');
});

test('Admin access', 'Admin pages: dashboard and previews need a signed-in administrator', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.as('');
  check(/sign-in needed/i.test(g.fn('doGet')({ parameter: { view: 'admin' } }).getContent()), 'anonymous sees sign-in message');
  check(/sign-in needed/i.test(g.fn('doGet')({ parameter: { preview: cards[0].id } }).getContent()), 'anonymous cannot preview');
  g.as('classrep@wembleypc.org.au');
  check(!/Group cards/.test(g.fn('doGet')({ parameter: {} }).getContent()), 'unlisted domain user gets no dashboard');
  g.as(ADMIN);
  check(/Group cards/.test(g.fn('doGet')({ parameter: {} }).getContent()), 'admin gets dashboard');
  check(/Admin preview/.test(g.fn('doGet')({ parameter: { preview: cards[0].id } }).getContent()), 'admin can preview');
});

test('Admin access', 'Two admins editing the same card: the second save is refused, not silently overwritten', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.as(ADMIN);
  const seen = g.fn('admGetCard')(cards[0].id).modified;
  g.fn('admSaveCard')(cards[0].id, { recipient: 'First edit' }, seen);
  throws(() => g.fn('admSaveCard')(cards[0].id, { recipient: 'Second edit' }, seen), /Someone else/, 'stale save refused');
  eq(g.fn('findCard_')(cards[0].id).recipient, 'First edit', 'first edit kept');
});

/* ============================== Privacy between cards ============================== */

test('Privacy', 'The family page shows no messages; the recipient page shows only its own visible messages', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const [a, b] = cards;
  submit(g, a.ctoken, msg({ name: 'SecretA', text: 'Alpha message' }));
  submit(g, a.ctoken, msg({ name: 'HiddenA', text: 'Hidden one' }));
  submit(g, b.ctoken, msg({ name: 'SecretB', text: 'Bravo message' }));
  g.as(ADMIN);
  g.fn('moderate_')(a.id, msgs(g, a.id)[1].id, 'hide', {}, ADMIN);
  g.fn('changeStatus_')([a.id], 'finalise', {}, ADMIN);
  g.as('');
  const fam = g.fn('doGet')({ parameter: { m: b.ctoken } }).getContent();
  ['SecretA', 'SecretB', 'Alpha', 'Bravo', a.rtoken, b.rtoken, a.ctoken, a.id].forEach(s => check(fam.indexOf(s) < 0, 'family page leaks ' + s.slice(0, 10)));
  const rec = g.fn('doGet')({ parameter: { r: a.rtoken } }).getContent();
  check(rec.indexOf('Alpha message') >= 0, 'own message shown');
  ['Hidden one', 'Bravo', 'SecretB', a.ctoken, b.ctoken, b.rtoken].forEach(s => check(rec.indexOf(s) < 0, 'recipient page leaks ' + s.slice(0, 10)));
  const notReady = g.fn('doGet')({ parameter: { r: b.rtoken } }).getContent();
  check(/nearly ready/.test(notReady) && notReady.indexOf('Bravo') < 0, 'unfinalised card not viewable');
});

test('Privacy', 'Recipient links can be replaced (old one dies), survive archiving if allowed, and end at retention', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const a = cards[0];
  submit(g, a.ctoken, msg());
  g.as(ADMIN); g.fn('changeStatus_')([a.id], 'finalise', {}, ADMIN);
  g.as('');
  check(/gc-card|Card.html|BOOT/.test(g.fn('doGet')({ parameter: { r: a.rtoken } }).getContent()), 'link works');
  g.as(ADMIN); g.fn('regenerateToken_')(a.id, 'recipient', ADMIN);
  const nt = g.fn('findCard_')(a.id).rtoken;
  g.as('');
  check(/Link not found/.test(g.fn('doGet')({ parameter: { r: a.rtoken } }).getContent()), 'old link dead');
  check(!/Link not found/.test(g.fn('doGet')({ parameter: { r: nt } }).getContent()), 'new link works');
  g.as(ADMIN); g.fn('changeStatus_')([a.id], 'archive', {}, ADMIN);
  g.as('');
  check(!/nearly ready|not found/i.test(g.fn('doGet')({ parameter: { r: nt } }).getContent()), 'works after archive');
  g.fn('setSetting_')('Recipient links work after archiving', 'No');
  check(/nearly ready/.test(g.fn('doGet')({ parameter: { r: nt } }).getContent()), 'switched off by setting');
  g.fn('setSetting_')('Recipient links work after archiving', 'Yes');
  // Retention: archived 25 months ago → messages deleted and links switched off.
  const old = new Date(); old.setMonth(old.getMonth() - 25);
  g.as(ADMIN); g.fn('updateRow_')('Cards', g.fn('findCard_')(a.id)._row, { 'Archived': old });
  const r = g.fn('applyRetention_')();
  eq([r.cards, r.messages], [1, 1], 'one card purged');
  eq(msgs(g, a.id).length, 0, 'messages deleted');
  g.as('');
  check(/Link not found/.test(g.fn('doGet')({ parameter: { r: nt } }).getContent()), 'link dead after retention');
  g.as(ADMIN);
  check(!g.fn('changeStatus_')([a.id], 'restore', {}, ADMIN)[0].ok, 'purged card cannot be restored');
  eq(msgs(g, cards[1].id).length, 0, 'other cards untouched'); // (had none)
});

test('Privacy', 'Contribution links can be replaced; the old link stops accepting messages immediately', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const old = cards[0].ctoken;
  g.as(ADMIN); g.fn('admRegenerate')(cards[0].id, 'contribute');
  eq(submit(g, old, msg()).code, 'NOT_FOUND', 'old refused');
  check(submit(g, g.fn('findCard_')(cards[0].id).ctoken, msg()).ok, 'new accepted');
  check(g.sheetRows('Activity log').some(r => r[2] === 'Link replaced'), 'logged');
});

/* ============================== Moderation ============================== */

test('Moderation', 'Approve, hide, edit (original kept), remove, restore and delete permanently', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  const c = cards[0];
  ['One', 'Two', 'Three www.x.com'].forEach(t => submit(g, c.ctoken, msg({ text: t })));
  g.as(ADMIN);
  const [m1, m2, m3] = msgs(g, c.id);
  g.fn('admModerate')(c.id, m3.id, 'approve');
  g.fn('admModerate')(c.id, m2.id, 'hide');
  g.fn('admModerate')(c.id, m1.id, 'edit', { name: 'Olivia B', text: 'One (edited)', style: 'mint' });
  let list = msgs(g, c.id);
  eq(list.map(m => m.status), ['Visible', 'Hidden', 'Visible'], 'statuses');
  eq([list[0].text, list[0].style, list[0].original], ['One (edited)', 'mint', 'Olivia: One'], 'edit and original');
  eq(g.fn('publicMessages_')(c.id).map(m => m.text), ['One (edited)', 'Three www.x.com'], 'card shows visible only');
  throws(() => g.fn('admModerate')(c.id, m2.id, 'delete'), /Remove the message first/, 'delete needs remove first');
  g.fn('admModerate')(c.id, m2.id, 'remove');
  g.fn('admModerate')(c.id, m2.id, 'restore');
  eq(msgs(g, c.id)[1].status, 'Visible', 'restored');
  g.fn('admModerate')(c.id, m2.id, 'remove');
  g.fn('admModerate')(c.id, m2.id, 'delete');
  eq(msgs(g, c.id).length, 2, 'deleted');
  throws(() => g.fn('admModerate')(cards[1].id, m1.id, 'hide'), /no longer exists/, 'cannot moderate a message through another card');
  const n = g.fn('admApproveAll')(c.id);
  eq(n, 0, 'nothing left to approve');
});

test('Moderation', 'Removed messages are deleted for good after the retention period', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  submit(g, cards[0].ctoken, msg({ text: 'a' + 1 })); submit(g, cards[0].ctoken, msg({ text: 'b' + 2 }));
  g.as(ADMIN);
  const [m1] = msgs(g, cards[0].id);
  g.fn('moderate_')(cards[0].id, m1.id, 'remove', {}, ADMIN);
  eq(g.fn('applyRetention_')().removed, 0, 'not yet');
  const old = new Date(Date.now() - 31 * 86400000);
  g.fn('updateRow_')('Messages', msgs(g, cards[0].id)[0]._row, { 'Modified': old });
  eq(g.fn('applyRetention_')().removed, 1, 'deleted after 30 days');
  eq(msgs(g, cards[0].id).length, 1, 'other message kept');
});

/* ============================== Distribution ============================== */

test('Distribution', 'Distribution-ready family and teacher link registers', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  g.as(ADMIN);
  const ids = cards.map(c => c.id);
  const fam = g.fn('admLinks')(ids, 'contribute');
  eq(fam.rows.length, 32, '32 family links');
  check(fam.rows.every(r => r.link.startsWith('https://script.google.com/macros/s/PUBLIC_ID/exec?m=')), 'built from public address');
  check(/^Room 1 – /.test(fam.list) && /Please add a message by/.test(fam.share), 'list and share text');
  eq(fam.csv.split('\r\n').length, 33, 'CSV with header');
  check(fam.rows[1].label.startsWith('Room 2'), 'natural order (Room 2 before Room 10)');
  const t0 = g.fn('admLinks')(ids, 'recipient');
  eq([t0.rows.length, t0.skipped.length], [0, 32], 'no teacher links before finalising');
  cards.slice(0, 4).forEach(c => submit(g, c.ctoken, msg()));
  g.as(ADMIN);
  g.fn('changeStatus_')(ids, 'finalise', {}, ADMIN);
  const t1 = g.fn('admLinks')(ids, 'recipient');
  eq(t1.rows.length, 4, 'teacher links for the four finalised cards');
  check(t1.rows.every(r => /\?r=/.test(r.link)), 'recipient links');
});

/* ============================== Annual rollover ============================== */

test('Rollover', 'Next year: copy classes, change a teacher, bulk-create, archive last year — no code changes, old cards untouched', () => {
  const g = fresh();
  const { cards } = schoolSetup(g, '2026');
  cards.slice(0, 10).forEach(c => submit(g, c.ctoken, msg()));
  g.as(ADMIN);
  g.fn('changeStatus_')(cards.map(c => c.id), 'finalise', {}, ADMIN);
  const before = JSON.stringify(g.fn('allCards_')().map(c => [c.id, c.recipient, c.status]));
  eq(g.fn('admCopyClasses')('2026', '2027'), 32, '32 classes copied');
  eq(g.fn('admCopyClasses')('2026', '2027'), 0, 'copying again adds none');
  const c27 = g.fn('allClasses_')().filter(c => c.year === '2027');
  g.fn('admSaveClass')({ id: c27[0].id, year: '2027', name: c27[0].name, yearLevel: c27[0].yearLevel, teacher: 'Ms Brand New' });
  g.fn('admImportClasses')('2027', 'Room 33, Year 6, Mr Extra Class');
  const all27 = g.fn('allClasses_')().filter(c => c.year === '2027');
  const r = g.fn('admBulkCreate')({ year: '2027', occasion: 'End of year teacher thank you', design: 'celebrate', deadline: dateIn(20), classIds: all27.map(c => c.id), openNow: false });
  eq(r.created, 33, '33 cards for 2027');
  check(g.fn('allCards_')().filter(c => c.year === '2027').some(c => c.recipient === 'Ms Brand New'), 'new teacher on card');
  check(r.ids.every(id => /^C2027-\d{3}$/.test(id)), 'new year IDs');
  const arch = g.fn('admCardStatus')(cards.map(c => c.id), 'archive', {});
  eq(arch.filter(x => x.ok).length, 32, 'last year archived');
  const after = g.fn('allCards_')().filter(c => c.year === '2026');
  eq(after.map(c => c.recipient), JSON.parse(before).map(x => x[1]), 'last year\'s cards unchanged apart from status');
  check(after.filter(c => c.finalised).length === 10, 'finalised dates kept');
});

/* ============================== Demo data ============================== */

test('Demo data', 'Demonstration data is marked, kept apart and removed completely', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  submit(g, cards[0].ctoken, msg());
  g.as(ADMIN);
  const prodBefore = JSON.stringify([g.sheetRows('Cards').length, msgs(g, cards[0].id).length, g.fn('allClasses_')().length]);
  const r = g.fn('loadDemo_')();
  eq(r.cards, 6, 'six demo cards');
  check(r.messages >= 60, 'demo messages');
  const demo = g.fn('allCards_')().filter(c => c.demo);
  eq(demo.length, 6, 'marked Demo');
  check(demo.every(c => c.year === 'DEMO' && /^CDEMO-/.test(c.id)), 'school year DEMO');
  eq(demo.map(c => c.status).sort(), ['Archived', 'Closed', 'Draft', 'Finalised', 'Open', 'Open'], 'every status');
  check(msgs(g, demo[0].id).length === 32, 'a 32-message demo card');
  g.fn('loadDemo_')();
  eq(g.fn('allCards_')().filter(c => c.demo).length, 6, 'loading twice does not double');
  const rm = g.fn('removeDemo_')();
  eq(rm.cards, 6, 'removed');
  eq(JSON.stringify([g.sheetRows('Cards').length, msgs(g, cards[0].id).length, g.fn('allClasses_')().length]), prodBefore, 'real data untouched');
});

/* ============================== Dashboard data ============================== */

test('Dashboard', 'Card list gives counts, review badges, low-contribution flags and links', () => {
  const g = fresh();
  const { cards } = schoolSetup(g);
  for (let i = 0; i < 6; i++) submit(g, cards[0].ctoken, msg({ text: 'note ' + i }));
  submit(g, cards[1].ctoken, msg({ text: 'see www.example.com' }));
  g.as(ADMIN);
  const list = g.fn('admListCards')();
  const a = list.filter(c => c.id === cards[0].id)[0], b = list.filter(c => c.id === cards[1].id)[0];
  eq([a.counts.total, a.counts.visible, b.counts.review], [6, 6, 1], 'counts');
  check(a.contributeLink && !a.recipientLink, 'family link only while open');
  const boot = g.fn('admBootstrap')();
  eq(boot.lowThreshold, 5, 'low threshold');
  check(list.filter(c => c.counts.total < 5).length === 31, '31 cards below threshold');
  const detail = g.fn('admGetCard')(cards[1].id);
  eq(detail.messages[0].flags, 'link', 'flags shown');
  check(detail.defaults.intro.indexOf(cards[1].className) >= 0, 'default wording filled in');
  const csv = g.fn('admExportMessages')(cards[0].id);
  eq(csv.csv.split('\r\n').length, 7, 'CSV export');
});

/* ---------- report ---------- */

const passed = results.filter(r => r.ok).length;
const checks = results.reduce((n, r) => n + r.checks, 0);
fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'results', 'server-results.json'), JSON.stringify({ when: new Date().toISOString(), passed, total: results.length, checks, results }, null, 2));
let group = '';
results.forEach(r => {
  if (r.group !== group) { group = r.group; console.log('\n' + group); }
  console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name} (${r.checks} checks)`);
  if (!r.ok) console.log('        ' + r.error.split('\n').slice(0, 6).join('\n        '));
});
console.log(`\n${passed}/${results.length} tests passed, ${checks} checks.`);
process.exit(passed === results.length ? 0 : 1);
