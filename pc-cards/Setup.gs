/**
 * The Sheet menu, Setup / repair (safe to run any number of times), configuration checks,
 * the daily job, backups and demonstration data.
 */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('P&C Cards')
    .addItem('Open admin dashboard', 'menuDashboard')
    .addSeparator()
    .addItem('Check setup', 'menuCheck')
    .addItem('Run daily tidy-up now', 'menuRunDaily')
    .addItem('Make a backup copy', 'menuBackup')
    .addSeparator()
    .addItem('Load demonstration data', 'menuLoadDemo')
    .addItem('Remove demonstration data', 'menuRemoveDemo')
    .addSeparator()
    .addItem('Setup / repair', 'setupCards')
    .addItem('Stop automatic jobs (handover)', 'menuStopJobs')
    .addToUi();
}

function menuDashboard() {
  requireUi_();
  if (!isAdmin_()) {
    alert_('Your address isn\'t on the Administrators list yet.\n\nAdd it on the Settings tab (Administrators), then try again.');
    return;
  }
  const html = bootPage_('Admin', { user: currentUserEmail_(), version: APP_VERSION, dialog: true }, 'P&C group cards').setWidth(1280).setHeight(860);
  SpreadsheetApp.getUi().showModalDialog(html, 'P&C group cards');
}

function menuCheck() {
  requireUi_();
  const w = configWarnings_();
  alert_(w.length ? 'Things to check:\n\n• ' + w.join('\n\n• ') : 'Everything looks right. Version ' + APP_VERSION + '.');
}

function menuRunDaily() {
  requireUi_();
  const r = runDaily_();
  alert_(`Daily tidy-up done.\n\n${r.closed} card(s) closed because their deadline passed.\n` +
    `${r.retention.messages} message(s) deleted from ${r.retention.cards} old archived card(s).\n` +
    `${r.retention.removed} removed message(s) and ${r.retention.log} old log row(s) deleted.`);
}

function menuBackup() {
  requireUi_();
  const ss = ss_();
  const name = ss.getName() + ' – backup ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm');
  const copy = ss.copy(name);
  log_('Backup made', '', name);
  alert_(`Backup saved in your Google Drive as:\n\n${name}\n\n${copy.getUrl()}\n\nIt is a snapshot only: don't deploy it or share it. Keep it private, like this Sheet.`);
}

/* ============================== Setup / repair ============================== */

const TAB_ORDER = [SH.CARDS, SH.MESSAGES, SH.CLASSES, SH.OCCASIONS, SH.SETTINGS, SH.LOG];
const TAB_COLOURS = {
  [SH.CARDS]: BRAND.deepNavy, [SH.MESSAGES]: BRAND.navy, [SH.CLASSES]: BRAND.cyan,
  [SH.OCCASIONS]: BRAND.lightCyan, [SH.SETTINGS]: BRAND.midGrey, [SH.LOG]: BRAND.paleBlue,
};

/**
 * Creates any missing tab, heading or setting, applies formatting and installs the daily job.
 * Never deletes or overwrites data, so it is safe after every code update.
 */
function setupCards() {
  requireUi_();
  ensureSchema_();
  const props = PropertiesService.getScriptProperties();
  const me = currentUserEmail_() || ownerEmail_();

  // Administrators: start with the person running Setup.
  const st = settings_();
  if (!adminEmails_().length && me) setSetting_('Administrators', me);

  const jobs = installTriggers_(me);
  props.setProperty('SCHEMA_VERSION', String(SCHEMA_VERSION));
  props.setProperty('APP_VERSION', APP_VERSION);
  log_('Setup / repair', '', 'Version ' + APP_VERSION + ' · schema ' + SCHEMA_VERSION);

  const warnings = configWarnings_();
  alert_('Setup / repair finished. Version ' + APP_VERSION + '.\n\n' +
    (jobs ? jobs + '\n\n' : '') +
    (warnings.length ? 'Still to do:\n\n• ' + warnings.join('\n\n• ') : 'Everything looks right. Open P&C Cards › Open admin dashboard.'));
  return st;
}

/** Tabs, headings, settings, occasions and formatting. Idempotent. */
function ensureSchema_() {
  const ss = ss_();
  TAB_ORDER.forEach((name, i) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name, Math.min(i, ss.getSheets().length));
    const headers = HEADERS[name];
    const existing = headersOf_(sh);
    const used = existing.filter(String);
    if (!used.length) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else {
      const missing = headers.filter(h => existing.indexOf(h) < 0);
      if (missing.length) sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
    }
    formatTab_(sh, name);
  });
  const blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);

  // Settings: add missing rows; keep every value someone has set; App version always current.
  const set = sheet_(SH.SETTINGS);
  const have = set.getLastRow() > 1 ? set.getRange(2, 1, set.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim()) : [];
  const add = DEFAULT_SETTINGS.filter(r => have.indexOf(r[0]) < 0).map(r => r.slice());
  if (add.length) {
    set.getRange(set.getLastRow() + 1, 1, add.length, 3).setNumberFormat('@');
    set.getRange(set.getLastRow() + 1, 1, add.length, 3).setValues(add);
  }
  SETTINGS_CACHE_ = null;
  setSetting_('App version', APP_VERSION);
  set.getRange('B:B').setWrap(true);
  set.getRange('C:C').setWrap(true).setFontColor(BRAND.midGrey);
  set.setColumnWidth(1, 260); set.setColumnWidth(2, 420); set.setColumnWidth(3, 460);

  // Occasions: seed once. After that the committee owns the wording.
  const occ = sheet_(SH.OCCASIONS);
  if (occ.getLastRow() <= 1) {
    const hdr = headersOf_(occ);
    occ.getRange(2, 1, DEFAULT_OCCASIONS.length, hdr.length).setNumberFormat('@');
    occ.getRange(2, 1, DEFAULT_OCCASIONS.length, hdr.length).setValues(DEFAULT_OCCASIONS.map(o => hdr.map(h => {
      const i = HEADERS[SH.OCCASIONS].indexOf(h); return i >= 0 ? o[i] : '';
    })));
  }
  SETTINGS_CACHE_ = null;
}

function setSetting_(name, value) {
  const set = sheet_(SH.SETTINGS);
  const n = set.getLastRow() - 1;
  const keys = n > 0 ? set.getRange(2, 1, n, 1).getValues().map(r => String(r[0]).trim()) : [];
  const i = keys.indexOf(name);
  if (i >= 0) set.getRange(i + 2, 2).setValue(value);
  else set.getRange(set.getLastRow() + 1, 1, 1, 2).setValues([[name, value]]);
  SETTINGS_CACHE_ = null;
}

function formatTab_(sh, name) {
  const headers = headersOf_(sh);
  const lastCol = Math.max(headers.length, 1);
  sh.getRange(1, 1, 1, lastCol).setFontFamily(BRAND.headingFont).setFontWeight('bold').setFontColor('#FFFFFF')
    .setBackground(BRAND.navy).setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setTabColor(TAB_COLOURS[name] || BRAND.navy);
  const rows = Math.max(sh.getMaxRows() - 1, 1);
  const col = h => headers.indexOf(h) + 1;
  (TEXT_COLUMNS[name] || []).forEach(h => { if (col(h)) sh.getRange(2, col(h), rows, 1).setNumberFormat('@'); });
  ['Created', 'Modified', 'Opened', 'Closed', 'Finalised', 'Archived', 'Messages deleted', 'Submitted', 'Timestamp'].forEach(h => {
    if (col(h)) sh.getRange(2, col(h), rows, 1).setNumberFormat('d mmm yyyy h:mm am/pm');
  });
  if (col('Deadline')) sh.getRange(2, col('Deadline'), rows, 1).setNumberFormat('ddd d mmm yyyy');
  const list = (h, values) => {
    if (!col(h)) return;
    sh.getRange(2, col(h), rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build());
  };
  if (name === SH.CARDS) { list('Status', CARD_STATUSES); list('Design', DESIGN_KEYS); list('Demo', ['Yes', '']); }
  if (name === SH.MESSAGES) { list('Status', MSG_STATUSES); list('Style', STYLE_KEYS); }
  if (name === SH.CLASSES) list('Active', ['Yes', 'No']);
  if (name === SH.OCCASIONS) { list('Active', ['Yes', 'No']); list('Default design', DESIGN_KEYS); }
  if (name === SH.MESSAGES && col('Message')) { sh.setColumnWidth(col('Message'), 420); sh.getRange(2, col('Message'), rows, 1).setWrap(true); }
  if (name === SH.OCCASIONS) headers.forEach((h, i) => { if (/Invitation|Introduction|Closing/.test(h)) sh.setColumnWidth(i + 1, 320); });
  // Tokens are bearer links: keep them out of sight in the Sheet.
  ['Contribute token', 'Recipient token', 'Submission ID', 'Device'].forEach(h => { if (col(h)) sh.hideColumns(col(h)); });
}

/**
 * One daily job, owned by one account. If another account already runs it, nothing changes:
 * two sets of jobs would do the same work twice.
 */
function installTriggers_(me) {
  const props = PropertiesService.getScriptProperties();
  const owner = props.getProperty('JOBS_OWNER');
  const mine = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'dailyCardsJob');
  if (owner && owner !== me && !mine.length) return `The daily job already runs under ${owner}, so it was left alone.`;
  mine.slice(1).forEach(t => ScriptApp.deleteTrigger(t));
  if (!mine.length) ScriptApp.newTrigger('dailyCardsJob').timeBased().everyDays(1).atHour(6).create();
  props.setProperty('JOBS_OWNER', me || 'unknown');
  return '';
}

function menuStopJobs() {
  requireUi_();
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Stop automatic jobs?', 'This stops the daily tidy-up for your account so a new Secretary can run Setup / repair from theirs. Cards and messages are not touched.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'dailyCardsJob').forEach(t => ScriptApp.deleteTrigger(t));
  PropertiesService.getScriptProperties().deleteProperty('JOBS_OWNER');
  log_('Automatic jobs stopped', '', 'Handover');
  alert_('Stopped. The new Secretary should now run P&C Cards › Setup / repair from their account.');
}

/* ============================== Configuration checks ============================== */

function configWarnings_() {
  const w = [];
  const st = settings_();
  if (!publicUrl_()) w.push('Settings › Family & teacher page address is empty or isn\'t a web app address ending in /exec. Deploy the PUBLIC web app (README step 6) and paste its URL there. Until then no links can be shared.');
  if (!adminUrl_()) w.push('Settings › Admin dashboard address is empty. Deploy the ADMIN web app (README step 7) so admins can use the dashboard in a browser tab. The Sheet menu dashboard works meanwhile.');
  const admins = adminEmails_();
  if (!admins.length) w.push('Settings › Administrators is empty. Add the committee members who manage cards.');
  const domain = (ownerEmail_().split('@')[1] || '').toLowerCase();
  const outside = admins.filter(a => domain && a.split('@')[1] !== domain);
  if (outside.length) w.push(`These administrators aren't @${domain} accounts, so Google won't confirm who they are and the web dashboard won't let them in: ${outside.join(', ')}.`);
  if (publicUrl_() && adminUrl_() && publicUrl_() === adminUrl_()) w.push('The family page and admin dashboard addresses are the same. They should be two separate deployments.');
  try {
    if (ss_().getSpreadsheetTimeZone() !== 'Australia/Perth') w.push('The Sheet\'s time zone isn\'t Perth. Set File › Settings › Time zone to (GMT+08:00) Perth so deadlines close at the right time.');
  } catch (e) { /* ignore */ }
  try {
    const access = DriveApp.getFileById(ss_().getId()).getSharingAccess();
    if (access !== DriveApp.Access.PRIVATE) w.push('This Sheet is shared by link. It holds every family\'s message: in Share, set General access to Restricted.');
  } catch (e) { /* no Drive access yet */ }
  if (!PropertiesService.getScriptProperties().getProperty('JOBS_OWNER')) w.push('The daily tidy-up (closing cards at their deadline, retention) isn\'t switched on. Run P&C Cards › Setup / repair.');
  ['Max message length', 'Max name length', 'Max messages per card', 'Low contribution threshold', 'Default deadline (days)',
    'Delete archived card messages after (months)', 'Delete removed messages after (days)', 'Keep activity log for (months)'].forEach(k => {
    if (st[k] !== '' && isNaN(Number(st[k]))) w.push(`Settings › ${k} should be a number.`);
  });
  if (!/^(show automatically|hold for review)$/i.test(String(st['New messages']))) w.push('Settings › New messages should be "Show automatically" or "Hold for review".');
  if (!occasions_().filter(o => o.active).length) w.push('The Occasions tab has no active occasions.');
  return w;
}

/* ============================== Daily job ============================== */

/** Runs from its time trigger only. Pages can't start it (they can't supply a real trigger ID). */
function dailyCardsJob(e) {
  const uid = e && e.triggerUid ? String(e.triggerUid) : '';
  if (!uid || !ScriptApp.getProjectTriggers().some(t => t.getUniqueId() === uid)) throw new Error('This job runs on its own schedule.');
  runDaily_();
}

function runDaily_() {
  const out = { closed: 0, retention: { cards: 0, messages: 0, removed: 0, log: 0 } };
  try { out.closed = autoClose_(); } catch (err) { log_('Daily job error', '', 'Closing cards: ' + err, 'Error'); }
  try { out.retention = applyRetention_(); } catch (err) { log_('Daily job error', '', 'Retention: ' + err, 'Error'); }
  if (out.closed || out.retention.messages || out.retention.removed) {
    log_('Daily tidy-up', '', `${out.closed} closed; ${out.retention.messages} messages deleted from ${out.retention.cards} archived cards; ${out.retention.removed} removed messages deleted`);
  }
  return out;
}

/* ============================== Demonstration data ============================== */

// Fictional names and words. Demo rows are marked Demo = Yes (cards) and School year DEMO (classes),
// are hidden on the dashboard unless "Show demo" is ticked, and are removed by "Remove demonstration data".
const DEMO_CLASSES = [
  ['Room 1', 'Pre-primary', 'Mrs Ana Kowalski', 'Ms Priya Nair'],
  ['Room 4', 'Year 1', 'Mr Tom Brennan', ''],
  ['Room 7', 'Year 2', 'Ms Grace Liu', 'Mrs Jo Peters'],
  ['Room 12', 'Year 3', 'Mrs Helen Marsh', ''],
  ['Room 15', 'Year 5', 'Mr Sam Okafor', ''],
  ['Room 21', 'Year 6', 'Ms Bella Russo', ''],
];

const DEMO_MESSAGES = [
  ['Olivia', 'Thank you for making Year 3 so much fun! Olivia talks about the class garden every single day.'],
  ['Harry & family', 'Thank you for your patience and kindness this year. Harry has grown so much in confidence, and a lot of that is down to you.'],
  ['Mia', 'Best teacher ever!!! ❤️'],
  ['The Nguyen family', 'We can\'t thank you enough for the care you showed Lily when she was nervous at the start of the year. You noticed the little things, you made time for her, and by Term 2 she was skipping into class. That kind of warmth is rare and we will always be grateful. Have a wonderful, restful break, you have more than earned it.'],
  ['Noah', 'Thank you for teaching me about volcanoes. I want to be a volcanologist now.'],
  ['Ava\'s mum and dad', 'Thank you for a brilliant year. Ava\'s reading has taken off and she now reads to her little brother at bedtime.'],
  ['Jack', 'Thanks for the class pet days and for always laughing at my jokes.'],
  ['Isla', 'You are kind and funny and you help everyone. Thank you!'],
  ['The Patel family', 'Thank you for all the extra effort with the science fair. Arjun was so proud of his project, and we loved seeing the whole class so excited about learning.'],
  ['Leo', 'Thank you for helping me with my times tables. I know my 7s now!'],
  ['Chloe & Max', 'From both of us (and the dog): thank you for an amazing year!'],
  ['Zara', 'I will miss you next year. Please come and say hi in the playground.'],
  ['The O\'Brien family', 'Ellie has loved every day in your class. Thank you for being so encouraging and for always making her feel seen.'],
  ['Henry', 'Thank you for the fun maths games and for reading Roald Dahl to us after lunch.'],
  ['Sophie', 'You made me love writing stories. Thank you!'],
  ['Lucas\'s family', 'A huge thank you for your calm, steady support this year. Lucas found some things hard and you were always there with a plan and a smile. We noticed, and we are so grateful.'],
  ['Ruby', 'Thank you for the best year. I loved the excursion to the zoo!'],
  ['Oscar', 'Thank you for teaching us how to be good friends.'],
  ['Grace (and Grandma)', 'Grandma says thank you too! Grace has learnt so much and has so many happy memories of this year.'],
  ['Ethan', 'Thanks for everything. You are awesome.'],
  ['The Williams family', 'Thank you for the newsletter photos every week. It meant so much to see what the kids were up to. You made us feel part of the classroom.'],
  ['Amelia', 'Thank you for helping me when I was sad. You always know what to say.'],
  ['Hugo', 'Thank you for the science experiments, especially the one with the bubbles that exploded!'],
  ['Matilda\'s family', 'Thank you for nurturing Matilda\'s love of art. The class mural is still her favourite thing she has ever made.'],
  ['Archie', 'Thank you! I hope you have a fun holiday at the beach.'],
  ['Evie', 'You are my favourite teacher. Thank you for the stickers and the hugs.'],
  ['The Rossi family', 'Grazie mille! Thank you for welcoming our family so warmly when we arrived mid-year. Sofia felt at home from the first day, and that is all thanks to you and the wonderful class you have built. We wish you a beautiful Christmas and a happy new year.'],
  ['Louis', 'Thank you for sports carnival practice. Our team won the tug of war!'],
  ['Willow', 'Thank you for being kind to everyone, every day.'],
  ['The Chen family', 'Thank you for your dedication and for the thoughtful feedback in every report. We really appreciated how well you know each child.'],
  ['Jasper', 'Thanks for the best year ever. See you next year!'],
  ['Frankie', 'Thank you for teaching me to be brave and try new things, even when they feel hard. I did my first speech in front of the whole class because you said I could do it, and I did!'],
];

function menuLoadDemo() {
  requireUi_();
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Load demonstration data?', 'Adds six demo classes and cards (school year DEMO) with sample messages, so you can try every screen. Real cards are not touched, and "Remove demonstration data" deletes it all again.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = loadDemo_();
  alert_(`Demo data loaded: ${r.cards} cards and ${r.messages} messages.\n\nOn the dashboard, tick "Show demo cards" to see them.`);
}

function menuRemoveDemo() {
  requireUi_();
  const r = removeDemo_();
  alert_(`Removed ${r.cards} demo card(s), ${r.messages} message(s) and ${r.classes} demo class(es).`);
}

/** Demo data: one card in each lifecycle state, including one with 32 messages. Safe to run twice. */
function loadDemo_() {
  ensureSchema_();
  removeDemo_();
  const user = currentUserEmail_() || 'demo';
  importClasses_('DEMO', DEMO_CLASSES.map(c => c.join('\t')).join('\n'), user);
  const classes = allClasses_().filter(c => c.year === 'DEMO');
  const byName = n => classes.filter(c => c.name === n)[0];
  const today = toDate_(todayKey_());
  const plan = [
    ['Room 12', 'pandc', STATUS.OPEN, 7, 32],
    ['Room 4', 'celebrate', STATUS.OPEN, 10, 3],
    ['Room 7', 'difference', STATUS.CLOSED, -1, 9],
    ['Room 15', 'classic', STATUS.FINAL, -5, 14],
    ['Room 1', 'grow', STATUS.DRAFT, 21, 0],
    ['Room 21', 'celebrate', STATUS.ARCHIVED, -40, 8],
  ];
  return withLock_(() => {
    const cards = allCards_();
    const nextId = nextCardId_('DEMO', cards);
    const now = new Date();
    const cardRows = [], msgRows = [];
    plan.forEach((p, i) => {
      const cl = byName(p[0]);
      const id = nextId(i + 1);
      const row = newCardRow_(id, {
        'School year': 'DEMO', 'Occasion': DEFAULT_OCCASIONS[0][0], 'Class ID': cl.id, 'Class name': cl.name, 'Year level': cl.yearLevel,
        'Recipient name': joinNames_([cl.teacher].concat(p[0] === 'Room 7' ? [cl.extra] : [])), 'Design': p[1], 'Deadline': addDays_(today, p[3]),
      }, user, true);
      row['Status'] = p[2];
      if (p[2] !== STATUS.DRAFT) row['Opened'] = addDays_(now, -14);
      if ([STATUS.CLOSED, STATUS.FINAL, STATUS.ARCHIVED].indexOf(p[2]) >= 0) row['Closed'] = addDays_(now, -2);
      if (p[2] === STATUS.FINAL || p[2] === STATUS.ARCHIVED) row['Finalised'] = addDays_(now, -1);
      if (p[2] === STATUS.ARCHIVED) row['Archived'] = now;
      cardRows.push(row);
      for (let k = 0; k < p[4]; k++) {
        const m = DEMO_MESSAGES[(k + i * 5) % DEMO_MESSAGES.length];
        const t = new Date(now.getTime() - (p[4] - k) * 3600 * 1000);
        let status = MSG.VISIBLE, flags = '';
        if (p[0] === 'Room 7' && k === 2) { status = MSG.REVIEW; flags = 'link'; }
        if (p[0] === 'Room 7' && k === 5) { status = MSG.REVIEW; flags = 'watch word: stupid'; }
        msgRows.push({
          'Message ID': newMessageId_() + k, 'Card ID': id, 'Display name': m[0],
          'Message': p[0] === 'Room 7' && k === 2 ? m[1] + ' Photos from the class party: www.example.com/photos' : p[0] === 'Room 7' && k === 5 ? 'Thanks for putting up with our stupid jokes all year!' : m[1],
          'Style': STYLE_KEYS[k % STYLE_KEYS.length], 'Status': status, 'Flags': flags, 'Submitted': t, 'Modified': t,
          'Submission ID': 'demo-' + id + '-' + k + '-' + randomCode_(8), 'Device': 'demo',
        });
      }
    });
    appendRows_(SH.CARDS, cardRows);
    appendRows_(SH.MESSAGES, msgRows);
    log_('Demo data loaded', '', `${cardRows.length} cards, ${msgRows.length} messages`);
    return { cards: cardRows.length, messages: msgRows.length };
  });
}

function removeDemo_() {
  return withLock_(() => {
    const demoCards = allCards_().filter(c => c.demo);
    const ids = demoCards.map(c => c.id);
    const msgRows = readColumns_(SH.MESSAGES, ['Card ID']).filter(r => ids.indexOf(r['Card ID']) >= 0).map(r => r._row);
    const classRows = readColumns_(SH.CLASSES, ['School year']).filter(r => String(r['School year']) === 'DEMO').map(r => r._row);
    if (msgRows.length) deleteRows_(SH.MESSAGES, msgRows);
    if (demoCards.length) deleteRows_(SH.CARDS, demoCards.map(c => c._row));
    if (classRows.length) deleteRows_(SH.CLASSES, classRows);
    if (ids.length || classRows.length) log_('Demo data removed', '', `${ids.length} cards, ${msgRows.length} messages, ${classRows.length} classes`);
    return { cards: ids.length, messages: msgRows.length, classes: classRows.length };
  });
}
