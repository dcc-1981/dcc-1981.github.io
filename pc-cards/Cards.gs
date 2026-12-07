/**
 * Business rules: cards, the lifecycle, messages and moderation, tokens,
 * classes and the annual rollover. Every rule is enforced here, on the server,
 * whatever the pages show.
 */

/* ============================== Card objects ============================== */

function cardFromRow_(r) {
  return {
    _row: r._row,
    id: String(r['Card ID'] || ''),
    year: String(r['School year'] || ''),
    occasion: String(r['Occasion'] || ''),
    classId: String(r['Class ID'] || ''),
    className: String(r['Class name'] || ''),
    yearLevel: String(r['Year level'] || ''),
    recipient: String(r['Recipient name'] || ''),
    title: String(r['Card title'] || ''),
    invitation: String(r['Invitation'] || ''),
    intro: String(r['Introduction'] || ''),
    closing: String(r['Closing message'] || ''),
    signedBy: String(r['Signed by'] || ''),
    design: DESIGN_KEYS.indexOf(String(r['Design'])) >= 0 ? String(r['Design']) : DESIGN_KEYS[0],
    deadline: toDate_(r['Deadline']),
    status: CARD_STATUSES.indexOf(String(r['Status'])) >= 0 ? String(r['Status']) : STATUS.DRAFT,
    ctoken: String(r['Contribute token'] || ''),
    rtoken: String(r['Recipient token'] || ''),
    demo: /^yes$/i.test(String(r['Demo'] || '')),
    created: r['Created'] instanceof Date ? r['Created'] : null,
    modified: r['Modified'] instanceof Date ? r['Modified'] : null,
    modifiedBy: String(r['Modified by'] || ''),
    opened: r['Opened'] instanceof Date ? r['Opened'] : null,
    closed: r['Closed'] instanceof Date ? r['Closed'] : null,
    finalised: r['Finalised'] instanceof Date ? r['Finalised'] : null,
    archived: r['Archived'] instanceof Date ? r['Archived'] : null,
    purged: r['Messages deleted'] instanceof Date ? r['Messages deleted'] : null,
    notes: String(r['Notes'] || ''),
  };
}

function allCards_() { return readTable_(SH.CARDS).rows.map(cardFromRow_).filter(c => c.id); }

function findCard_(id) {
  id = String(id || '');
  return id ? allCards_().filter(c => c.id === id)[0] || null : null;
}

/** Looks a card up by one of its bearer tokens. which = 'contribute' | 'recipient'. */
function cardByToken_(which, token) {
  if (!validToken_(token)) return null;
  const col = which === 'recipient' ? 'Recipient token' : 'Contribute token';
  const rows = readColumns_(SH.CARDS, ['Card ID', col]);
  const hit = rows.filter(r => r[col] && r[col] === token)[0];
  return hit ? findCard_(hit['Card ID']) : null;
}

/* ============================== Wording ============================== */

function occasions_() {
  const sh = ss_().getSheetByName(SH.OCCASIONS);
  const rows = sh ? readTable_(SH.OCCASIONS).rows : [];
  const list = rows.filter(r => String(r['Occasion']).trim()).map(r => ({
    name: String(r['Occasion']).trim(),
    title: String(r['Card title'] || ''), invitation: String(r['Invitation'] || ''),
    intro: String(r['Introduction'] || ''), closing: String(r['Closing message'] || ''),
    signedBy: String(r['Signed by'] || ''),
    design: DESIGN_KEYS.indexOf(String(r['Default design'])) >= 0 ? String(r['Default design']) : DESIGN_KEYS[0],
    active: !/^no$/i.test(String(r['Active'] || '').trim()),
  }));
  return list.length ? list : DEFAULT_OCCASIONS.map(o => ({ name: o[0], title: o[1], invitation: o[2], intro: o[3], closing: o[4], signedBy: o[5], design: o[6], active: true }));
}

function occasion_(name) {
  return occasions_().filter(o => o.name === name)[0] || { name, title: '', invitation: '', intro: '', closing: '', signedBy: '', design: DESIGN_KEYS[0] };
}

function design_(key) { return DESIGNS.filter(d => d.key === key)[0] || DESIGNS[0]; }

function fill_(tpl, vars) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

function cardVars_(card) {
  const st = settings_();
  return {
    Recipient: card.recipient || 'you', Class: card.className || st['School name'] || 'our school',
    Year: card.year, PCName: st['P&C name'], School: st['School name'],
  };
}

/** A card's text: its own wording if an admin wrote some, otherwise the occasion's, with placeholders filled. */
function cardText_(card) {
  const o = occasion_(card.occasion);
  const v = cardVars_(card);
  const d = design_(card.design);
  return {
    title: fill_(card.title || o.title || d.tagline, v),
    invitation: fill_(card.invitation || o.invitation || 'Add a message for {Recipient}.', v),
    intro: fill_(card.intro || o.intro, v),
    closing: fill_(card.closing || o.closing, v),
    signedBy: fill_(card.signedBy || o.signedBy || 'From the families of {Class}', v),
  };
}

/** Everything a family or recipient page may show about a card. No tokens, IDs or counts of hidden messages. */
function publicCard_(card) {
  const st = settings_();
  const t = cardText_(card);
  return {
    recipient: card.recipient, className: card.className, yearLevel: card.yearLevel,
    occasion: card.occasion, year: card.year, design: card.design,
    title: t.title, invitation: t.invitation, intro: t.intro, closing: t.closing, signedBy: t.signedBy,
    deadlineText: card.deadline ? fmtDate_(card.deadline, 'EEEE d MMMM') : '',
    footer: st['Card footer'] || '', pcName: st['P&C name'], school: st['School name'],
  };
}

/* ============================== Messages ============================== */

function messageFromRow_(r) {
  return {
    _row: r._row,
    id: String(r['Message ID'] || ''), cardId: String(r['Card ID'] || ''),
    name: String(r['Display name'] || ''), text: String(r['Message'] || ''),
    style: STYLE_KEYS.indexOf(String(r['Style'])) >= 0 ? String(r['Style']) : STYLE_KEYS[0],
    status: MSG_STATUSES.indexOf(String(r['Status'])) >= 0 ? String(r['Status']) : MSG.REVIEW,
    flags: String(r['Flags'] || ''),
    submitted: r['Submitted'] instanceof Date ? r['Submitted'] : null,
    modified: r['Modified'] instanceof Date ? r['Modified'] : null,
    modifiedBy: String(r['Modified by'] || ''),
    original: String(r['Original message'] || ''),
    submissionId: String(r['Submission ID'] || ''),
  };
}

function messagesFor_(cardId, statuses) {
  return readTable_(SH.MESSAGES).rows.map(messageFromRow_)
    .filter(m => m.cardId === cardId && (!statuses || statuses.indexOf(m.status) >= 0))
    .sort((a, b) => (a.submitted ? a.submitted.getTime() : 0) - (b.submitted ? b.submitted.getTime() : 0));
}

/** { cardId: { visible, review, hidden, removed, total } } where total = visible + review. */
function messageCounts_() {
  const out = {};
  readColumns_(SH.MESSAGES, ['Card ID', 'Status']).forEach(r => {
    const id = String(r['Card ID']);
    if (!id) return;
    const c = out[id] || (out[id] = { visible: 0, review: 0, hidden: 0, removed: 0, total: 0 });
    const s = String(r['Status']);
    if (s === MSG.VISIBLE) c.visible++;
    else if (s === MSG.HIDDEN) c.hidden++;
    else if (s === MSG.REMOVED) c.removed++;
    else c.review++;
    c.total = c.visible + c.review;
  });
  return out;
}

const NO_COUNTS = { visible: 0, review: 0, hidden: 0, removed: 0, total: 0 };

/** Visible messages in the shape the card pages draw. */
function publicMessages_(cardId) {
  return messagesFor_(cardId, [MSG.VISIBLE]).map(m => ({ name: m.name, text: m.text, style: m.style }));
}

/* ============================== Input cleaning ============================== */

/**
 * Plain text only: control and invisible direction-changing characters removed, line breaks kept
 * (at most one blank line in a row), trimmed and cut to max characters. HTML is not stripped here;
 * pages always display text as text, so tags can never run.
 */
function cleanText_(v, max, multiline) {
  let s = String(v == null ? '' : v);
  try { s = s.normalize('NFC'); } catch (e) { /* older runtime */ }
  s = s.replace(/\r\n?/g, '\n')
    .replace(/[​-‏‪-‮⁠-⁩﻿]/g, '')
    .replace(/\t/g, ' ')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '');
  if (multiline) {
    s = s.split('\n').map(l => l.replace(/\s+$/g, '')).join('\n').replace(/\n{3,}/g, '\n\n');
  } else {
    s = s.replace(/\s+/g, ' ');
  }
  s = s.trim();
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join('').trim() : s;
}

function charLength_(s) { return Array.from(String(s || '')).length; }

/** Reasons a message should be looked at by a person before it appears on a card. */
function messageFlags_(name, text) {
  const all = name + '\n' + text;
  const flags = [];
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|au|io|ly|me|co)\b)/i.test(all)) flags.push('link');
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(all)) flags.push('email');
  if (/(\d[\s-]?){8,}/.test(all)) flags.push('phone number');
  if (/<\/?[a-z][^>]*>/i.test(all)) flags.push('code');
  const words = splitList_(settings_()['Watch words']).map(w => w.toLowerCase());
  const lower = all.toLowerCase();
  const hit = words.filter(w => w && new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(lower));
  if (hit.length) flags.push('watch word: ' + hit.slice(0, 3).join(', '));
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length > 40 && letters === letters.toUpperCase()) flags.push('all capitals');
  return flags;
}

function holdAll_() { return /hold/i.test(String(settings_()['New messages'] || '')); }

/* ============================== Contribution (public) ============================== */

/**
 * The state a contribution link is in, for the family page.
 * open | notyet (Draft) | closed (Closed, past deadline, Finalised, Archived) | full
 */
function contributeState_(card, counts) {
  if (card.status === STATUS.DRAFT) return 'notyet';
  if (card.status !== STATUS.OPEN) return 'closed';
  if (card.deadline && todayKey_() > dateKey_(card.deadline)) return 'closed';
  if ((counts || NO_COUNTS).total >= settingNumber_('Max messages per card', 1, 2000)) return 'full';
  return 'open';
}

/**
 * Saves one family message. Safe to call more than once with the same submission ID
 * (double taps, refreshes, retries on a poor connection): only one message is ever kept.
 * Returns { ok, code, message, duplicate, held }.
 */
function submitMessage_(token, payload) {
  payload = payload || {};
  const fail = (code, message) => ({ ok: false, code, message });
  if (!validToken_(token)) return fail('NOT_FOUND', 'This link isn\'t working. Please check you copied the whole link.');

  const submissionId = String(payload.submissionId || '');
  if (!/^[A-Za-z0-9-]{16,64}$/.test(submissionId)) return fail('BAD_REQUEST', 'Please reload the page and try again.');
  const device = String(payload.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);

  // Bots fill in the hidden field. Pretend it worked and keep nothing.
  if (payload.website) {
    if (rateLimitHit_('honeypot', 20)) log_('Message ignored', '', 'Looked automated (hidden field filled in).', 'Warning');
    return { ok: true, duplicate: false, held: false };
  }
  // Written in under 3 seconds (timed from the first keystroke, kept across reloads): ask again rather than save.
  if (payload.composeMs != null && Number(payload.composeMs) >= 0 && Number(payload.composeMs) < 3000) {
    return fail('TOO_FAST', 'Please check your message, then tap Send again.');
  }

  const maxName = settingNumber_('Max name length', 10, LIMITS.nameMax);
  const maxText = settingNumber_('Max message length', 50, LIMITS.messageMax);
  const rawName = String(payload.name == null ? '' : payload.name);
  const rawText = String(payload.text == null ? '' : payload.text);
  const name = cleanText_(rawName, maxName, false);
  const text = cleanText_(rawText, maxText + 1, true);
  if (!name) return fail('INVALID', 'Please add your name or your child\'s first name.');
  if (charLength_(text) < LIMITS.messageMin) return fail('INVALID', 'Please write a message.');
  if (charLength_(text) > maxText) return fail('INVALID', `Please keep your message under ${maxText} characters.`);
  const style = STYLE_KEYS.indexOf(String(payload.style)) >= 0 ? String(payload.style) : STYLE_KEYS[0];

  return withLock_(() => {
    const card = cardByToken_('contribute', token);
    if (!card) {
      if (!rateLimitHit_('badtoken', 300) && rateLimitHit_('badtoken-logged', 1)) log_('Many unknown links', '', 'Over 300 unknown contribution links in 10 minutes.', 'Warning');
      return fail('NOT_FOUND', 'This link isn\'t working. Please check you copied the whole link.');
    }

    // Already saved? (same submission ID, or the same words from the same name on this card)
    const existing = readColumns_(SH.MESSAGES, ['Card ID', 'Submission ID', 'Display name', 'Message', 'Status']);
    const same = existing.filter(r => r['Card ID'] === card.id && (
      r['Submission ID'] === submissionId ||
      (sameWords_(r['Message'], text) && sameWords_(r['Display name'], name) && r['Status'] !== MSG.REMOVED)));
    if (same.length) return { ok: true, duplicate: true, held: same[0]['Status'] !== MSG.VISIBLE };

    const counts = { total: existing.filter(r => r['Card ID'] === card.id && (r['Status'] === MSG.VISIBLE || r['Status'] === MSG.REVIEW)).length };
    const state = contributeState_(card, counts);
    if (state === 'notyet') return fail('NOT_OPEN', 'This card isn\'t open for messages yet.');
    if (state === 'closed') return fail('CLOSED', 'Messages for this card have closed. Thank you!');
    if (state === 'full') return fail('FULL', 'This card is full. Thank you for thinking of it!');

    const perCard = settingNumber_('Submissions per card per 10 minutes', 5, 1000);
    if (!rateLimitHit_('card:' + card.id, perCard) || (device && !rateLimitHit_('dev:' + device + ':' + card.id, 6)) || !rateLimitHit_('all', 1500)) {
      log_('Rate limit', card.id, 'Too many submissions in 10 minutes.', 'Warning');
      return fail('RATE_LIMIT', 'Lots of messages are arriving right now. Please wait a few minutes and try again.');
    }

    const flags = messageFlags_(name, text);
    const status = holdAll_() || flags.length ? MSG.REVIEW : MSG.VISIBLE;
    const now = new Date();
    appendRows_(SH.MESSAGES, [{
      'Message ID': newMessageId_(), 'Card ID': card.id, 'Display name': name, 'Message': text, 'Style': style,
      'Status': status, 'Flags': flags.join('; '), 'Submitted': now, 'Modified': now, 'Modified by': '',
      'Submission ID': submissionId, 'Device': device.slice(0, 12),
    }]);
    if (flags.length) log_('Message held for review', card.id, 'Flags: ' + flags.join('; '), 'Info');
    return { ok: true, duplicate: false, held: status !== MSG.VISIBLE };
  });
}

function sameWords_(a, b) {
  const n = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return n(a) === n(b);
}

/** Counts one hit in a 10-minute bucket. Returns false once the limit is passed. */
function rateLimitHit_(key, limit) {
  const cache = CacheService.getScriptCache();
  const k = 'rl:' + key + ':' + Math.floor(Date.now() / 600000);
  const n = Number(cache.get(k) || 0) + 1;
  cache.put(k, String(n), 660);
  return n <= limit;
}

/* ============================== Admin access ============================== */

function adminEmails_() {
  return splitList_(settings_()['Administrators']).map(e => e.toLowerCase()).filter(e => /@/.test(e));
}

function ownerEmail_() {
  try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

/**
 * True only for a person Google has signed in (getActiveUser) whose address is on the Administrators
 * list, or the account that owns the app. Anyone using a family or teacher link has no identity here.
 */
function isAdmin_() {
  const me = currentUserEmail_();
  if (!me) return false;
  return adminEmails_().indexOf(me) >= 0 || me === ownerEmail_();
}

function requireAdmin_() {
  if (isAdmin_()) return currentUserEmail_();
  if (rateLimitHit_('denied', 30)) log_('Access denied', '', 'Admin action refused for ' + (currentUserEmail_() || 'someone not signed in'), 'Warning');
  const err = new Error('You need to be signed in as a P&C administrator to do this.');
  err.code = 'ACCESS_DENIED';
  throw err;
}

/* ============================== Links ============================== */

function publicUrl_() {
  const v = String(settings_()['Family & teacher page address'] || '').trim();
  return /^https:\/\/script\.google\.com\/.+\/exec$/.test(v) ? v : '';
}

function adminUrl_() {
  const v = String(settings_()['Admin dashboard address'] || '').trim();
  return /^https:\/\/script\.google\.com\/.+\/exec$/.test(v) ? v : '';
}

function contributeLink_(card) { const u = publicUrl_(); return u && card.ctoken ? u + '?m=' + card.ctoken : ''; }
function recipientLink_(card) { const u = publicUrl_(); return u && card.rtoken ? u + '?r=' + card.rtoken : ''; }

/** Recipient links work for finalised cards, and archived ones that were finalised (if allowed). */
function recipientCanView_(card) {
  if (card.status === STATUS.FINAL) return true;
  return card.status === STATUS.ARCHIVED && !!card.finalised && !card.purged && settingYes_('Recipient links work after archiving');
}

/* ============================== Creating and editing cards ============================== */

function cleanYear_(v) {
  const s = cleanText_(v, 20, false);
  if (!s) throw new Error('Please choose a school year.');
  return s;
}

/** Validates and tidies admin input for a card. Returns the column values to write. */
function cardFields_(d, forCreate) {
  const out = {};
  const has = k => Object.prototype.hasOwnProperty.call(d, k);
  if (forCreate || has('recipient')) {
    out['Recipient name'] = cleanText_(d.recipient, LIMITS.shortFieldMax, false);
    if (!out['Recipient name']) throw new Error('Please enter who the card is for.');
  }
  if (forCreate || has('occasion')) {
    out['Occasion'] = cleanText_(d.occasion, LIMITS.shortFieldMax, false);
    if (!out['Occasion']) throw new Error('Please choose an occasion.');
  }
  if (forCreate || has('year')) out['School year'] = cleanYear_(d.year);
  if (has('className') || forCreate) out['Class name'] = cleanText_(d.className, LIMITS.shortFieldMax, false);
  if (has('yearLevel') || forCreate) out['Year level'] = cleanText_(d.yearLevel, 40, false);
  if (has('classId')) out['Class ID'] = cleanText_(d.classId, 40, false);
  [['title', 'Card title', LIMITS.shortFieldMax], ['invitation', 'Invitation', LIMITS.fieldMax],
    ['intro', 'Introduction', LIMITS.fieldMax], ['closing', 'Closing message', LIMITS.fieldMax],
    ['signedBy', 'Signed by', LIMITS.shortFieldMax], ['notes', 'Notes', LIMITS.fieldMax]].forEach(x => {
    if (has(x[0])) out[x[1]] = cleanText_(d[x[0]], x[2], x[1] !== 'Card title' && x[1] !== 'Signed by');
  });
  if (forCreate || has('design')) {
    const k = String(d.design || '');
    out['Design'] = DESIGN_KEYS.indexOf(k) >= 0 ? k : occasion_(out['Occasion'] || d.occasion).design;
  }
  if (forCreate || has('deadline')) {
    if (d.deadline === '' || d.deadline == null) {
      out['Deadline'] = forCreate ? addDays_(toDate_(todayKey_()), settingNumber_('Default deadline (days)', 1, 365)) : '';
    } else {
      const dt = toDate_(d.deadline);
      if (!dt) throw new Error('Please enter the deadline as a date, e.g. 2026-12-05.');
      out['Deadline'] = dt;
    }
  }
  return out;
}

function nextCardId_(year, cards) {
  const prefix = 'C' + (String(year).replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'X') + '-';
  let max = 0;
  cards.forEach(c => { if (c.id.indexOf(prefix) === 0) max = Math.max(max, Number(c.id.slice(prefix.length)) || 0); });
  return n => prefix + String(max + n).padStart(3, '0');
}

function newCardRow_(id, fields, user, demo) {
  const now = new Date();
  return Object.assign({
    'Card ID': id, 'Status': STATUS.DRAFT, 'Contribute token': newToken_(), 'Recipient token': newToken_(),
    'Demo': demo ? 'Yes' : '', 'Created': now, 'Modified': now, 'Modified by': user || '',
  }, fields);
}

function createCard_(d, user) {
  const fields = cardFields_(d, true);
  return withLock_(() => {
    const cards = allCards_();
    const id = nextCardId_(fields['School year'], cards)(1);
    appendRows_(SH.CARDS, [newCardRow_(id, fields, user, !!d.demo)]);
    log_('Card created', id, fields['Recipient name'] + ' · ' + fields['Occasion']);
    return id;
  });
}

/**
 * Saves edits to one card. expectedModified (ISO) guards against two admins overwriting each other.
 * Finalised and archived cards are locked: reopen them for changes first.
 */
function updateCard_(id, d, expectedModified, user) {
  const fields = cardFields_(d, false);
  return withLock_(() => {
    const card = findCard_(id);
    if (!card) throw new Error('That card no longer exists.');
    if (EDITABLE.indexOf(card.status) < 0) throw new Error(`This card is ${card.status.toLowerCase()}, so it can't be changed. Use "Reopen for changes" first.`);
    if (expectedModified && card.modified && card.modified.toISOString() !== expectedModified) {
      throw new Error('Someone else changed this card a moment ago. Please reload it and make your change again.');
    }
    if (card.status === STATUS.OPEN && fields['Deadline'] && dateKey_(fields['Deadline']) < todayKey_()) {
      throw new Error('That deadline has already passed. Choose a later date, or close the card.');
    }
    fields['Modified'] = new Date();
    fields['Modified by'] = user || '';
    updateRow_(SH.CARDS, card._row, fields);
    log_('Card edited', id, Object.keys(fields).filter(k => k !== 'Modified' && k !== 'Modified by').join(', '));
    return true;
  });
}

/* ============================== Lifecycle ============================== */

/**
 * Applies a lifecycle action to one or more cards. Each card is checked on its own;
 * returns [{ id, ok, status, message }].
 */
function changeStatus_(ids, action, opts, user) {
  opts = opts || {};
  const tr = TRANSITIONS[action];
  if (!tr) throw new Error('Unknown action.');
  ids = uniq_((ids || []).map(String)).slice(0, 500);
  return withLock_(() => {
    const cards = allCards_();
    const counts = messageCounts_();
    const today = todayKey_();
    return ids.map(id => {
      const card = cards.filter(c => c.id === id)[0];
      const res = (ok, message) => ({ id, ok, status: card ? card.status : '', message, name: card ? card.recipient + (card.className ? ' · ' + card.className : '') : id });
      if (!card) return res(false, 'Card not found.');
      if (tr.from.indexOf(card.status) < 0) return res(false, `Can't ${tr.label.toLowerCase()} a ${card.status.toLowerCase()} card.`);
      const c = counts[id] || NO_COUNTS;
      const now = new Date();
      const patch = { 'Modified': now, 'Modified by': user || '' };
      let to;
      if (action === 'open') {
        if (card.deadline && dateKey_(card.deadline) < today) return res(false, 'Its deadline has passed. Set a later deadline first.');
        to = STATUS.OPEN; patch['Opened'] = card.opened || now;
      } else if (action === 'close') {
        to = STATUS.CLOSED; patch['Closed'] = now;
      } else if (action === 'finalise') {
        if (c.review) return res(false, `${c.review} message${c.review === 1 ? '' : 's'} still need${c.review === 1 ? 's' : ''} review.`);
        if (!c.visible && !opts.allowEmpty) return res(false, 'It has no messages yet.');
        to = STATUS.FINAL; patch['Finalised'] = now; if (card.status === STATUS.OPEN) patch['Closed'] = now;
      } else if (action === 'revise') {
        to = STATUS.CLOSED; patch['Finalised'] = '';
      } else if (action === 'archive') {
        to = STATUS.ARCHIVED; patch['Archived'] = now;
      } else if (action === 'restore') {
        if (card.purged) return res(false, 'Its messages were deleted under the retention policy, so it can\'t be restored.');
        to = card.finalised ? STATUS.FINAL : STATUS.CLOSED; patch['Archived'] = '';
      }
      patch['Status'] = to;
      updateRow_(SH.CARDS, card._row, patch);
      log_('Status: ' + card.status + ' → ' + to, id, tr.label);
      card.status = to;
      return res(true, to);
    });
  });
}

/** Replaces a card's contribution or recipient token. The old link stops working at once. */
function regenerateToken_(id, which, user) {
  return withLock_(() => {
    const card = findCard_(id);
    if (!card) throw new Error('That card no longer exists.');
    const col = which === 'recipient' ? 'Recipient token' : 'Contribute token';
    const t = newToken_();
    updateRow_(SH.CARDS, card._row, { [col]: t, 'Modified': new Date(), 'Modified by': user || '' });
    log_('Link replaced', id, (which === 'recipient' ? 'Recipient' : 'Contribution') + ' link regenerated; the old link no longer works.');
    return true;
  });
}

/* ============================== Moderation ============================== */

const MOD_ACTIONS = {
  approve: MSG.VISIBLE, show: MSG.VISIBLE, hide: MSG.HIDDEN, review: MSG.REVIEW, remove: MSG.REMOVED, restore: MSG.VISIBLE,
};

/** action: approve | hide | remove | restore | review | edit | delete */
function moderate_(cardId, messageId, action, d, user) {
  d = d || {};
  return withLock_(() => {
    const card = findCard_(cardId);
    if (!card) throw new Error('That card no longer exists.');
    if (EDITABLE.indexOf(card.status) < 0) throw new Error(`This card is ${card.status.toLowerCase()}, so its messages can't be changed. Use "Reopen for changes" first.`);
    const msg = messagesFor_(cardId).filter(m => m.id === String(messageId))[0];
    if (!msg) throw new Error('That message no longer exists.');
    const now = new Date();
    if (action === 'delete') {
      if (msg.status !== MSG.REMOVED) throw new Error('Remove the message first, then delete it permanently.');
      deleteRows_(SH.MESSAGES, [msg._row]);
      log_('Message deleted permanently', cardId, msg.id);
      return true;
    }
    if (action === 'edit') {
      const maxName = settingNumber_('Max name length', 10, LIMITS.nameMax);
      const maxText = settingNumber_('Max message length', 50, LIMITS.messageMax);
      const name = cleanText_(d.name, maxName, false);
      const text = cleanText_(d.text, maxText, true);
      if (!name || charLength_(text) < LIMITS.messageMin) throw new Error('A message needs a name and some words.');
      const style = STYLE_KEYS.indexOf(String(d.style)) >= 0 ? String(d.style) : msg.style;
      const patch = { 'Display name': name, 'Message': text, 'Style': style, 'Modified': now, 'Modified by': user || '' };
      if (!msg.original && (text !== msg.text || name !== msg.name)) patch['Original message'] = msg.name + ': ' + msg.text;
      updateRow_(SH.MESSAGES, msg._row, patch);
      log_('Message edited', cardId, msg.id);
      return true;
    }
    const to = MOD_ACTIONS[action];
    if (!to) throw new Error('Unknown action.');
    updateRow_(SH.MESSAGES, msg._row, { 'Status': to, 'Modified': now, 'Modified by': user || '' });
    log_('Message ' + to.toLowerCase(), cardId, msg.id);
    return true;
  });
}

/** Approves every "Needs review" message on a card (after an admin has read them). */
function approveAll_(cardId, user) {
  return withLock_(() => {
    const card = findCard_(cardId);
    if (!card || EDITABLE.indexOf(card.status) < 0) throw new Error('This card can\'t be changed right now.');
    const list = messagesFor_(cardId, [MSG.REVIEW]);
    const now = new Date();
    list.forEach(m => updateRow_(SH.MESSAGES, m._row, { 'Status': MSG.VISIBLE, 'Modified': now, 'Modified by': user || '' }));
    if (list.length) log_('Messages approved', cardId, list.length + ' approved together');
    return list.length;
  });
}

/* ============================== Classes and rollover ============================== */

function classFromRow_(r) {
  return {
    _row: r._row, id: String(r['Class ID'] || ''), year: String(r['School year'] || ''),
    yearLevel: String(r['Year level'] || ''), name: String(r['Class name'] || ''),
    teacher: String(r['Teacher name'] || ''), extra: String(r['Additional recipients'] || ''),
    rep: String(r['Class rep'] || ''), repContact: String(r['Class rep contact'] || ''),
    active: !/^no$/i.test(String(r['Active'] || '').trim()), notes: String(r['Notes'] || ''),
  };
}

function allClasses_() { return readTable_(SH.CLASSES).rows.map(classFromRow_).filter(c => c.id); }

function classId_(year, name, taken) {
  const base = String(year).replace(/[^A-Za-z0-9]/g, '') + '-' + (String(name).toUpperCase().replace(/[^A-Z0-9]+/g, '') || 'CLASS').slice(0, 16);
  let id = base, n = 2;
  while (taken[id]) id = base + '-' + n++;
  taken[id] = true;
  return id;
}

function classFields_(d) {
  const name = cleanText_(d.name, 60, false);
  if (!name) throw new Error('Each class needs a class name, e.g. Room 12.');
  return {
    'Class name': name, 'Year level': cleanText_(d.yearLevel, 40, false),
    'Teacher name': cleanText_(d.teacher, LIMITS.shortFieldMax, false),
    'Additional recipients': cleanText_(d.extra, LIMITS.shortFieldMax, false),
    'Class rep': cleanText_(d.rep, 80, false), 'Class rep contact': cleanText_(d.repContact, 120, false),
    'Active': d.active === false || /^no$/i.test(String(d.active)) ? 'No' : 'Yes',
    'Notes': cleanText_(d.notes, 300, false),
  };
}

/** Adds or updates one class. Matching is by Class ID, or by year + class name. */
function saveClass_(d, user) {
  const year = cleanYear_(d.year);
  const fields = classFields_(d);
  return withLock_(() => {
    const list = allClasses_();
    const hit = list.filter(c => (d.id && c.id === d.id) || (!d.id && c.year === year && c.name.toLowerCase() === fields['Class name'].toLowerCase()))[0];
    const now = new Date();
    if (hit) {
      updateRow_(SH.CLASSES, hit._row, Object.assign(fields, { 'Modified': now }));
      return hit.id;
    }
    const taken = {}; list.forEach(c => { taken[c.id] = true; });
    const id = classId_(year, fields['Class name'], taken);
    appendRows_(SH.CLASSES, [Object.assign({ 'Class ID': id, 'School year': year, 'Created': now, 'Modified': now }, fields)]);
    log_('Class added', '', id + ' ' + fields['Class name']);
    return id;
  });
}

/**
 * Imports a class list pasted from a spreadsheet or typed one per line.
 * Columns (tab- or comma-separated): Class name, Year level, Teacher name, Additional recipients, Class rep, Class rep contact.
 * A heading row is recognised and used if present. Existing classes (same year + name) are updated, never duplicated.
 */
function importClasses_(year, text, user) {
  year = cleanYear_(year);
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 300);
  if (!lines.length) throw new Error('Paste at least one class.');
  const split = l => (l.indexOf('\t') >= 0 ? l.split('\t') : parseCsvLine_(l)).map(x => x.trim());
  let order = ['name', 'yearLevel', 'teacher', 'extra', 'rep', 'repContact'];
  const first = split(lines[0]).map(x => x.toLowerCase());
  // A heading row has a cell that is just "Class"/"Room"/"Class name" and one that is just "Teacher"/"Teacher name".
  if (first.some(x => /^(class|class name|room|classroom)$/.test(x)) && first.some(x => /^(teacher|teachers|teacher name|teacher's name)$/.test(x))) {
    const map = h => /teacher/.test(h) ? 'teacher' : /additional|other|assistant|ea\b/.test(h) ? 'extra' : /rep.*(contact|email|phone|mobile)/.test(h) ? 'repContact'
      : /rep/.test(h) ? 'rep' : /year/.test(h) ? 'yearLevel' : /class|room/.test(h) ? 'name' : '';
    const mapped = first.map(map);
    if (mapped.indexOf('name') >= 0 && mapped.indexOf('teacher') >= 0) { order = mapped; lines.shift(); }
  }
  const rows = lines.map(split).map(cells => { const o = {}; order.forEach((k, i) => { if (k && !(k in o)) o[k] = cells[i] || ''; }); return o; })
    .filter(o => o.name);
  return withLock_(() => {
    const list = allClasses_();
    const taken = {}; list.forEach(c => { taken[c.id] = true; });
    const now = new Date();
    let added = 0, updated = 0;
    const adds = [];
    rows.forEach(o => {
      const f = classFields_(o);
      const hit = list.filter(c => c.year === year && c.name.toLowerCase() === f['Class name'].toLowerCase())[0]
        || adds.filter(a => a['Class name'].toLowerCase() === f['Class name'].toLowerCase())[0];
      if (hit && hit._row) { updateRow_(SH.CLASSES, hit._row, Object.assign(f, { 'Modified': now })); updated++; }
      else if (hit) { Object.assign(hit, f); }
      else { adds.push(Object.assign({ 'Class ID': classId_(year, f['Class name'], taken), 'School year': year, 'Created': now, 'Modified': now }, f)); added++; }
    });
    appendRows_(SH.CLASSES, adds);
    log_('Classes imported', '', `${year}: ${added} added, ${updated} updated`);
    return { added, updated };
  });
}

function parseCsvLine_(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Copies last year's active classes into a new year (teacher names come too, ready to check). */
function copyClasses_(fromYear, toYear, user) {
  fromYear = cleanYear_(fromYear); toYear = cleanYear_(toYear);
  if (fromYear === toYear) throw new Error('Choose two different years.');
  return withLock_(() => {
    const list = allClasses_();
    const taken = {}; list.forEach(c => { taken[c.id] = true; });
    const have = list.filter(c => c.year === toYear).map(c => c.name.toLowerCase());
    const now = new Date();
    const adds = list.filter(c => c.year === fromYear && c.active && have.indexOf(c.name.toLowerCase()) < 0).map(c => ({
      'Class ID': classId_(toYear, c.name, taken), 'School year': toYear, 'Year level': c.yearLevel, 'Class name': c.name,
      'Teacher name': c.teacher, 'Additional recipients': c.extra, 'Class rep': '', 'Class rep contact': '',
      'Active': 'Yes', 'Notes': 'Copied from ' + fromYear + ': check teacher', 'Created': now, 'Modified': now,
    }));
    appendRows_(SH.CLASSES, adds);
    log_('Classes copied', '', `${adds.length} classes from ${fromYear} to ${toYear}`);
    return adds.length;
  });
}

function joinNames_(names) {
  names = names.filter(Boolean);
  return names.length <= 1 ? (names[0] || '') : names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
}

/**
 * Makes one card per selected class for a year and occasion. Safe to run again: a class that
 * already has a card for that year and occasion is skipped, never duplicated.
 * opts: { year, occasion, design, deadline, classIds[], includeExtra, openNow }
 */
function bulkCreate_(opts, user) {
  opts = opts || {};
  const year = cleanYear_(opts.year);
  const occasion = cleanText_(opts.occasion, LIMITS.shortFieldMax, false);
  if (!occasion) throw new Error('Please choose an occasion.');
  const base = cardFields_({ recipient: 'x', occasion, year, design: opts.design, deadline: opts.deadline || '' }, true);
  if (opts.openNow && base['Deadline'] && dateKey_(base['Deadline']) < todayKey_()) throw new Error('That deadline has already passed.');
  const wanted = uniq_((opts.classIds || []).map(String));
  if (!wanted.length) throw new Error('Choose at least one class.');
  return withLock_(() => {
    const classes = allClasses_().filter(c => wanted.indexOf(c.id) >= 0);
    const cards = allCards_();
    const nextId = nextCardId_(year, cards);
    const now = new Date();
    const rows = [], skipped = [], noTeacher = [];
    classes.forEach(cl => {
      if (cards.some(c => c.classId === cl.id && c.year === year && c.occasion === occasion)) { skipped.push(cl.name); return; }
      const recipient = joinNames_([cl.teacher].concat(opts.includeExtra ? splitList_(cl.extra) : []));
      if (!recipient) { noTeacher.push(cl.name); return; }
      const id = nextId(rows.length + 1);
      const row = newCardRow_(id, Object.assign({}, base, {
        'Recipient name': recipient, 'Class ID': cl.id, 'Class name': cl.name, 'Year level': cl.yearLevel,
      }), user, false);
      if (opts.openNow) { row['Status'] = STATUS.OPEN; row['Opened'] = now; }
      rows.push(row);
    });
    appendRows_(SH.CARDS, rows);
    log_('Cards created in bulk', '', `${year} · ${occasion}: ${rows.length} created, ${skipped.length} already existed, ${noTeacher.length} had no teacher name`);
    return { created: rows.length, skipped, noTeacher, ids: rows.map(r => r['Card ID']) };
  });
}

/** Applies a common design and/or deadline to several cards (only those that can still be edited). */
function bulkUpdate_(ids, patch, user) {
  const d = {};
  if (patch && patch.design) d.design = patch.design;
  if (patch && patch.deadline) d.deadline = patch.deadline;
  if (!Object.keys(d).length) throw new Error('Choose a design or a deadline to apply.');
  const fields = cardFields_(d, false);
  return withLock_(() => {
    const cards = allCards_();
    let changed = 0;
    const skipped = [];
    uniq_(ids.map(String)).forEach(id => {
      const card = cards.filter(c => c.id === id)[0];
      if (!card) return;
      if (EDITABLE.indexOf(card.status) < 0) { skipped.push(card.recipient); return; }
      if (card.status === STATUS.OPEN && fields['Deadline'] && dateKey_(fields['Deadline']) < todayKey_()) { skipped.push(card.recipient); return; }
      updateRow_(SH.CARDS, card._row, Object.assign({}, fields, { 'Modified': new Date(), 'Modified by': user || '' }));
      changed++;
    });
    log_('Cards updated in bulk', '', `${changed} changed (${Object.keys(fields).join(', ')})`);
    return { changed, skipped };
  });
}

/* ============================== Daily job: deadlines and retention ============================== */

/** Closes open cards whose deadline has passed. Returns how many. */
function autoClose_() {
  return withLock_(() => {
    const today = todayKey_();
    const due = allCards_().filter(c => c.status === STATUS.OPEN && c.deadline && dateKey_(c.deadline) < today);
    const now = new Date();
    due.forEach(c => {
      updateRow_(SH.CARDS, c._row, { 'Status': STATUS.CLOSED, 'Closed': now, 'Modified': now, 'Modified by': 'Daily job' });
      log_('Status: Open → Closed', c.id, 'Deadline passed (daily job)');
    });
    return due.length;
  });
}

/**
 * Applies the retention settings. Deletes at most maxRows message rows per run, so a big
 * clean-up spreads over several days rather than running out of time.
 */
function applyRetention_(maxRows) {
  maxRows = maxRows || 400;
  const months = settingNumber_('Delete archived card messages after (months)', 0, 600);
  const removedDays = settingNumber_('Delete removed messages after (days)', 0, 3650);
  const logMonths = settingNumber_('Keep activity log for (months)', 0, 600);
  return withLock_(() => {
    const out = { cards: 0, messages: 0, removed: 0, log: 0 };
    const msgs = readColumns_(SH.MESSAGES, ['Card ID', 'Status', 'Modified']);
    const toDelete = [];
    if (months > 0) {
      const cutoff = monthsAgo_(months);
      allCards_().filter(c => c.status === STATUS.ARCHIVED && c.archived && c.archived < cutoff && !c.purged).forEach(c => {
        const rows = msgs.filter(m => m['Card ID'] === c.id).map(m => m._row);
        if (toDelete.length + rows.length > maxRows && toDelete.length) return;
        rows.forEach(r => toDelete.push(r));
        out.messages += rows.length;
        out.cards++;
        updateRow_(SH.CARDS, c._row, { 'Messages deleted': new Date(), 'Recipient token': newToken_(), 'Contribute token': newToken_(), 'Modified by': 'Daily job' });
        log_('Retention: messages deleted', c.id, rows.length + ' messages; links switched off');
      });
    }
    if (removedDays > 0) {
      const cutoff = addDays_(new Date(), -removedDays);
      msgs.filter(m => m['Status'] === MSG.REMOVED && m['Modified'] instanceof Date && m['Modified'] < cutoff && toDelete.indexOf(m._row) < 0)
        .slice(0, Math.max(0, maxRows - toDelete.length)).forEach(m => { toDelete.push(m._row); out.removed++; });
    }
    if (toDelete.length) deleteRows_(SH.MESSAGES, toDelete);
    if (logMonths > 0) {
      const cutoff = monthsAgo_(logMonths);
      const ts = readColumns_(SH.LOG, ['Timestamp']).filter(r => r['Timestamp'] instanceof Date && r['Timestamp'] < cutoff).map(r => r._row);
      if (ts.length) { deleteRows_(SH.LOG, ts.slice(0, 2000)); out.log = Math.min(ts.length, 2000); }
    }
    return out;
  });
}
