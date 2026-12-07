/**
 * Web pages and the functions they call.
 *
 * Deployed twice from the same project (see README):
 *   PUBLIC  Execute as: Me · Who has access: Anyone
 *           ?m=<contribution token>  family page      ?r=<recipient token>  the finished card
 *   ADMIN   Execute as: Me · Who has access: Anyone within wembleypc.org.au
 *           (no parameters)  dashboard                ?preview=<card ID>    admin preview
 *
 * Any function here without a trailing underscore can be called by any page, so every admin
 * function checks the signed-in person on the server (requireAdmin_) before doing anything.
 */

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.m) return contributePage_(String(p.m));
    if (p.r) return recipientPage_(String(p.r));
    if (p.preview) return previewPage_(String(p.preview));
    if (isAdmin_()) return adminPage_();
    if (p.view === 'admin') {
      return messagePage_('Committee sign-in needed', 'This page is for P&C administrators. Open the admin dashboard link while signed in to your wembleypc.org.au account. If you are signed in and still see this, ask the Secretary to add your address to the Administrators setting.');
    }
    return notFoundPage_();
  } catch (err) {
    log_('Page error', '', (err && err.stack) || err, 'Error');
    return messagePage_('Something went wrong', 'Sorry, this page couldn\'t load. Please try again in a minute. If it keeps happening, email ' + settings_()['Contact email'] + '.');
  }
}

/* ============================== Pages ============================== */

function contributePage_(token) {
  const card = cardByToken_('contribute', token);
  if (!card) return notFoundPage_();
  const counts = messageCounts_()[card.id] || NO_COUNTS;
  const st = settings_();
  const boot = {
    token, state: contributeState_(card, counts), card: publicCard_(card),
    count: settingYes_('Show message count to families') ? counts.total : null,
    held: holdAll_(),
    maxText: settingNumber_('Max message length', 50, LIMITS.messageMax),
    maxName: settingNumber_('Max name length', 10, LIMITS.nameMax),
    styles: MESSAGE_STYLES, logo: logoDataUri_(), contact: st['Contact email'],
  };
  return bootPage_('Contribute', boot, 'A card for ' + card.recipient);
}

function recipientPage_(token) {
  const card = cardByToken_('recipient', token);
  if (!card) return notFoundPage_();
  if (!recipientCanView_(card)) {
    return messagePage_('Your card is nearly ready', 'The families are still finishing your card. The P&C will send you this link again when it\'s ready. Thank you!');
  }
  const boot = { card: publicCard_(card), messages: publicMessages_(card.id), logo: logoDataUri_(), preview: false };
  return bootPage_('Card', boot, card.recipient + ' · ' + (card.className || publicCard_(card).school));
}

function previewPage_(cardId) {
  if (!isAdmin_()) return messagePage_('Committee sign-in needed', 'Previews are only for P&C administrators signed in to their wembleypc.org.au account.');
  const card = findCard_(cardId);
  if (!card) return notFoundPage_();
  const counts = messageCounts_()[card.id] || NO_COUNTS;
  const boot = { card: publicCard_(card), messages: publicMessages_(card.id), logo: logoDataUri_(), preview: true, status: card.status, review: counts.review };
  return bootPage_('Card', boot, 'Preview · ' + card.recipient);
}

function adminPage_() {
  return bootPage_('Admin', { user: currentUserEmail_(), version: APP_VERSION }, 'P&C group cards');
}

function bootPage_(file, boot, title) {
  const t = HtmlService.createTemplateFromFile(file);
  t.boot = safeJson_(boot);
  return t.evaluate().setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** JSON that is safe to place inside a <script> tag. */
function safeJson_(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** Used inside page templates: <?!= include_('Common') ?> */
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

function notFoundPage_() {
  return messagePage_('Link not found', 'This link isn\'t working. Please check you have the whole link, or ask the person who sent it to you. Questions: ' + settings_()['Contact email']);
}

function messagePage_(title, text) {
  const B = BRAND;
  const st = settings_();
  const logo = logoDataUri_();
  const contact = String(st['Contact email'] || '');
  const head = logo
    ? `<img src="${logo}" alt="Wembley PS P&amp;C Association" style="height:72px;width:auto;display:block;">`
    : `<span style="width:64px;height:64px;border-radius:50%;background:${B.deepNavy};color:#fff;display:flex;align-items:center;justify-content:center;font-family:${B.headingStack};font-weight:900;font-size:20px;">P&amp;C</span>`;
  return HtmlService.createHtmlOutput(
    `<!DOCTYPE html><html><head><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><link href="https://fonts.googleapis.com/css2?family=Nunito:wght@800;900&family=Lato:wght@400&display=swap" rel="stylesheet"></head>` +
    `<body style="margin:0;background:#fff;position:relative;min-height:100vh;overflow:hidden;font-family:${B.bodyStack};color:${B.nearBlack};">` +
    `<div style="position:absolute;width:150px;height:150px;top:-80px;right:-60px;border:26px solid ${B.sun};border-radius:50%;"></div>` +
    `<div style="position:absolute;width:180px;height:180px;left:-100px;bottom:-100px;background:${B.sun};border-radius:50%;"></div>` +
    `<div style="position:relative;max-width:520px;margin:0 auto;padding:20px 20px 60px;">` +
    `<div style="display:flex;align-items:center;gap:14px;margin-bottom:34px;">${head}<div>` +
    `<div style="font-family:${B.headingStack};font-weight:900;font-size:24px;line-height:1.1;color:${B.deepNavy};">${esc_(st['School name'] || '')} P&amp;C</div>` +
    `<div style="color:${B.cyan};font-size:17px;margin-top:3px;">Supporting our children, school and community</div></div></div>` +
    `<div style="position:relative;background:${B.flyerPanel};border-radius:22px;padding:32px 22px 20px;">` +
    `<span style="position:absolute;top:-17px;left:22px;background:${B.pink};color:${B.deepNavy};font-family:${B.headingStack};font-weight:800;font-size:16px;border-radius:999px;padding:6px 18px;">${esc_(title)}</span>` +
    `<div style="font-size:16.5px;line-height:1.6;color:${B.deepNavy};">${esc_(text)}</div></div>` +
    (contact ? `<div style="margin-top:22px;background:${B.yellow};border-radius:22px;padding:16px 22px;color:${B.deepNavy};">` +
      `<div style="font-family:${B.headingStack};font-weight:900;font-size:21px;">Questions?</div>` +
      `<a href="mailto:${esc_(contact)}" style="color:${B.deepNavy};font-family:${B.headingStack};font-weight:800;">${esc_(contact)}</a></div>` : '') +
    `</div></body></html>`)
    .setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * The P&C logo as a data URI, or '' if there isn't one. Cached for six hours; a cache entry holds
 * at most 100 KB, so the image is stored in pieces.
 */
function logoDataUri_() {
  const id = driveId_(settings_()['Logo file']);
  if (!id) return '';
  const cache = CacheService.getScriptCache();
  const key = 'logo2:' + id;
  const n = cache.get(key + ':n');
  if (n !== null) {
    if (n === '0') return '';
    const parts = [];
    for (let i = 0; i < Number(n); i++) parts.push(cache.get(key + ':' + i));
    if (parts.every(p => p !== null)) return parts.join('');
  }
  let uri = '';
  try {
    const blob = DriveApp.getFileById(id).getBlob();
    if (blob.getBytes().length < 700000) uri = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) { console.log('Logo not found: ' + e); }
  try {
    const size = 90000, count = Math.ceil(uri.length / size);
    for (let i = 0; i < count; i++) cache.put(key + ':' + i, uri.slice(i * size, (i + 1) * size), 21600);
    cache.put(key + ':n', String(count), 21600);
  } catch (e) { /* caching is only a speed-up */ }
  return uri;
}

/* ============================== Family page ============================== */

/** Called by the family page. Always answers with { ok, ... }, never throws. */
function submitMessage(token, payload) {
  try {
    return submitMessage_(String(token || ''), payload);
  } catch (e) {
    if (e && e.code === 'BUSY') return { ok: false, code: 'BUSY', message: e.message, retry: true };
    log_('Submit error', '', (e && e.stack) || e, 'Error');
    return { ok: false, code: 'ERROR', message: 'Sorry, something went wrong saving your message. Please tap Send again. It won\'t be added twice.', retry: true };
  }
}

/* ============================== Admin dashboard ============================== */

/** Runs an admin action for a signed-in administrator and returns JSON-safe data. */
function adm_(fn) {
  const user = requireAdmin_();
  try {
    const out = fn(user);
    return out === undefined ? null : JSON.parse(JSON.stringify(out));
  } catch (e) {
    if (!e.code) log_('Admin error', '', (e && e.stack) || e, 'Error');
    throw new Error((e && e.message) || 'Something went wrong. Please try again.');
  }
}

function cardSummary_(card, counts) {
  const c = counts[card.id] || NO_COUNTS;
  return {
    id: card.id, year: card.year, occasion: card.occasion, classId: card.classId, className: card.className,
    yearLevel: card.yearLevel, recipient: card.recipient, design: card.design, status: card.status,
    deadline: dateKey_(card.deadline), deadlineText: card.deadline ? fmtDate_(card.deadline, 'EEE d MMM yyyy') : '',
    pastDeadline: !!card.deadline && dateKey_(card.deadline) < todayKey_(),
    counts: c, demo: card.demo, modified: isoOrBlank_(card.modified), modifiedBy: card.modifiedBy,
    finalised: isoOrBlank_(card.finalised), archived: isoOrBlank_(card.archived), purged: isoOrBlank_(card.purged),
    contributeLink: contributeLink_(card), recipientLink: recipientCanView_(card) ? recipientLink_(card) : '',
    canView: recipientCanView_(card), editable: EDITABLE.indexOf(card.status) >= 0,
  };
}

function admBootstrap() {
  return adm_(user => {
    const cards = allCards_();
    const classes = allClasses_();
    const thisYear = Utilities.formatDate(new Date(), tz_(), 'yyyy');
    const years = uniq_([thisYear].concat(cards.map(c => c.year), classes.map(c => c.year)).filter(y => y && y !== 'DEMO')).sort().reverse();
    return {
      user, version: APP_VERSION, designs: DESIGNS, styles: MESSAGE_STYLES, statuses: CARD_STATUSES,
      occasions: occasions_(), years, thisYear, today: todayKey_(),
      defaultDeadline: dateKey_(addDays_(toDate_(todayKey_()), settingNumber_('Default deadline (days)', 1, 365))),
      lowThreshold: settingNumber_('Low contribution threshold', 0, 1000),
      maxText: settingNumber_('Max message length', 50, LIMITS.messageMax),
      maxName: settingNumber_('Max name length', 10, LIMITS.nameMax),
      publicUrl: publicUrl_(), adminUrl: adminUrl_(), sheetUrl: ss_().getUrl(),
      warnings: configWarnings_(), logo: logoDataUri_(), pcName: settings_()['P&C name'],
    };
  });
}

function admListCards() {
  return adm_(() => {
    const counts = messageCounts_();
    return allCards_().map(c => cardSummary_(c, counts));
  });
}

function admGetCard(id) {
  return adm_(() => {
    const card = findCard_(id);
    if (!card) throw new Error('That card no longer exists.');
    const counts = messageCounts_();
    const occ = occasion_(card.occasion);
    const vars = cardVars_(card);
    const d = design_(card.design);
    return Object.assign(cardSummary_(card, counts), {
      fields: { title: card.title, invitation: card.invitation, intro: card.intro, closing: card.closing, signedBy: card.signedBy, notes: card.notes },
      defaults: {
        title: fill_(occ.title || d.tagline, vars), invitation: fill_(occ.invitation, vars), intro: fill_(occ.intro, vars),
        closing: fill_(occ.closing, vars), signedBy: fill_(occ.signedBy, vars),
      },
      publicCard: publicCard_(card),
      messages: messagesFor_(card.id).map(m => ({
        id: m.id, name: m.name, text: m.text, style: m.style, status: m.status, flags: m.flags,
        submitted: isoOrBlank_(m.submitted), submittedText: m.submitted ? fmtDate_(m.submitted, 'd MMM, h:mm a') : '',
        modifiedBy: m.modifiedBy, original: m.original,
      })),
    });
  });
}

function admSaveCard(id, data, expectedModified) {
  return adm_(user => {
    data = data || {};
    if (!id) return { id: createCard_(data, user) };
    updateCard_(String(id), data, expectedModified, user);
    return { id: String(id) };
  });
}

function admCardStatus(ids, action, opts) {
  return adm_(user => changeStatus_([].concat(ids || []), String(action), opts || {}, user));
}

function admRegenerate(id, which) {
  return adm_(user => regenerateToken_(String(id), which === 'recipient' ? 'recipient' : 'contribute', user));
}

function admModerate(cardId, messageId, action, data) {
  return adm_(user => moderate_(String(cardId), String(messageId), String(action), data || {}, user));
}

function admApproveAll(cardId) { return adm_(user => approveAll_(String(cardId), user)); }

function admListClasses() {
  return adm_(() => allClasses_().map(c => ({
    id: c.id, year: c.year, yearLevel: c.yearLevel, name: c.name, teacher: c.teacher, extra: c.extra,
    rep: c.rep, repContact: c.repContact, active: c.active, notes: c.notes,
  })));
}

function admSaveClass(data) { return adm_(user => saveClass_(data || {}, user)); }

function admImportClasses(year, text) { return adm_(user => importClasses_(year, text, user)); }

function admCopyClasses(fromYear, toYear) { return adm_(user => copyClasses_(fromYear, toYear, user)); }

function admBulkCreate(opts) { return adm_(user => bulkCreate_(opts || {}, user)); }

function admBulkUpdate(ids, patch) { return adm_(user => bulkUpdate_([].concat(ids || []), patch || {}, user)); }

/**
 * Distribution-ready links. which = 'contribute' | 'recipient'.
 * Returns rows plus ready-to-paste text (a list, or one share message per card) and CSV.
 */
function admLinks(ids, which) {
  return adm_(() => {
    if (!publicUrl_()) throw new Error('The family & teacher page address isn\'t set yet. See Settings on the Sheet.');
    const want = [].concat(ids || []).map(String);
    const counts = messageCounts_();
    const cards = allCards_().filter(c => want.indexOf(c.id) >= 0)
      .sort((a, b) => (a.year + a.yearLevel + a.className + a.recipient).localeCompare(b.year + b.yearLevel + b.className + b.recipient, 'en', { numeric: true }));
    const rows = [], skipped = [];
    cards.forEach(c => {
      const label = (c.className ? c.className + ' – ' : '') + c.recipient;
      if (which === 'recipient') {
        if (!recipientCanView_(c)) { skipped.push(label + ' (' + c.status.toLowerCase() + ')'); return; }
        rows.push({ id: c.id, label, recipient: c.recipient, className: c.className, link: recipientLink_(c), count: (counts[c.id] || NO_COUNTS).visible });
      } else {
        if (c.status !== STATUS.OPEN && c.status !== STATUS.DRAFT) { skipped.push(label + ' (' + c.status.toLowerCase() + ')'); return; }
        rows.push({ id: c.id, label, recipient: c.recipient, className: c.className, link: contributeLink_(c), status: c.status,
          deadlineText: c.deadline ? fmtDate_(c.deadline, 'EEEE d MMMM') : '', occasion: c.occasion });
      }
    });
    const list = rows.map(r => r.label + (r.status === STATUS.DRAFT ? ' (not open yet)' : '') + '\n' + r.link).join('\n\n');
    const share = rows.map(r => which === 'recipient'
      ? `${r.label}\nDear ${r.recipient}, the families have made you a card! Open it here: ${r.link}`
      : `${r.label}\nWe're making a card for ${r.recipient}${r.className ? ' from ' + r.className + ' families' : ''}. Please add a message${r.deadlineText ? ' by ' + r.deadlineText : ''}: ${r.link}`).join('\n\n');
    const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = [['Class', 'Recipient', 'Link'].map(csvCell).join(',')]
      .concat(rows.map(r => [r.className, r.recipient, r.link].map(v => csvCell(/^[=+\-@]/.test(String(v)) ? "'" + v : v)).join(','))).join('\r\n');
    return { rows, skipped, list, share, csv };
  });
}

/** Cards with their visible messages, for previewing and printing several at once. */
function admPrintData(ids) {
  return adm_(() => {
    const want = [].concat(ids || []).map(String).slice(0, 80);
    return allCards_().filter(c => want.indexOf(c.id) >= 0).map(c => ({ id: c.id, card: publicCard_(c), messages: publicMessages_(c.id) }));
  });
}

function admExportMessages(id) {
  return adm_(() => {
    const card = findCard_(id);
    if (!card) throw new Error('That card no longer exists.');
    const cell = v => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const rows = [['From', 'Message', 'Status', 'Submitted']].concat(messagesFor_(card.id).filter(m => m.status !== MSG.REMOVED)
      .map(m => [m.name, m.text, m.status, m.submitted ? fmtDate_(m.submitted, 'yyyy-MM-dd HH:mm') : '']));
    return { filename: (card.className || card.recipient).replace(/[^\w -]+/g, '') + ' messages.csv', csv: rows.map(r => r.map(cell).join(',')).join('\r\n') };
  });
}

function admActivity(limit) {
  return adm_(() => {
    const rows = readTable_(SH.LOG).rows;
    return rows.slice(-Math.min(Number(limit) || 100, 500)).reverse().map(r => ({
      when: r['Timestamp'] instanceof Date ? fmtDate_(r['Timestamp'], 'd MMM yyyy, h:mm a') : '', user: String(r['User'] || ''),
      action: String(r['Action'] || ''), cardId: String(r['Card ID'] || ''), details: String(r['Details'] || ''), level: String(r['Level'] || ''),
    }));
  });
}
