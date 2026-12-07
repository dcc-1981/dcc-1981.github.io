/**
 * Data access: the only code that touches the Sheet directly.
 * Tabs are read into plain objects keyed by column heading, so columns can move
 * and new columns can be added without breaking anything.
 */

let SETTINGS_CACHE_ = null;

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function tz_() {
  try { return ss_().getSpreadsheetTimeZone() || 'Australia/Perth'; } catch (e) { return 'Australia/Perth'; }
}

function sheet_(name) {
  const s = ss_().getSheetByName(name);
  if (!s) throw new Error(`The "${name}" tab is missing. Open the Sheet and run P&C Cards › Setup / repair.`);
  return s;
}

function headersOf_(sh) {
  const lastCol = sh.getLastColumn();
  return lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
}

/**
 * Reads a whole tab. rows[i] is { heading: value, ... , _row: sheet row number }.
 */
function readTable_(name) {
  const sh = sheet_(name);
  const headers = headersOf_(sh);
  const lastRow = sh.getLastRow();
  const n = Math.max(lastRow - 1, 0);
  const raw = n && headers.length ? sh.getRange(2, 1, n, headers.length).getValues() : [];
  const text = TEXT_COLUMNS[name] || [];
  const rows = [];
  raw.forEach((arr, k) => {
    if (arr.every(v => v === '' || v === null)) return;
    const o = { _row: k + 2 };
    headers.forEach((h, i) => {
      if (!h || h in o) return;
      let v = arr[i];
      if (text.indexOf(h) >= 0) v = fromCell_(v);
      o[h] = v;
    });
    rows.push(o);
  });
  return { sh, headers, rows };
}

/** Reads only some columns of a tab (fast path for big tabs such as Messages). */
function readColumns_(name, wanted) {
  const sh = sheet_(name);
  const headers = headersOf_(sh);
  const lastRow = sh.getLastRow();
  const n = Math.max(lastRow - 1, 0);
  const out = [];
  for (let k = 0; k < n; k++) out.push({ _row: k + 2 });
  if (!n) return out;
  const text = TEXT_COLUMNS[name] || [];
  wanted.forEach(h => {
    const c = headers.indexOf(h);
    const vals = c >= 0 ? sh.getRange(2, c + 1, n, 1).getValues() : null;
    for (let k = 0; k < n; k++) {
      let v = vals ? vals[k][0] : '';
      if (text.indexOf(h) >= 0) v = fromCell_(v);
      out[k][h] = v;
    }
  });
  return out;
}

/** Appends row objects in one write. Text columns are set to plain text first. */
function appendRows_(name, objs) {
  if (!objs.length) return;
  const sh = sheet_(name);
  const headers = headersOf_(sh);
  const data = objs.map(o => headers.map(h => toCell_(h in o && o[h] != null ? o[h] : '')));
  const start = sh.getLastRow() + 1;
  const needed = start + data.length - 1 - sh.getMaxRows();
  if (needed > 0) sh.insertRowsAfter(sh.getMaxRows(), needed + 200);
  (TEXT_COLUMNS[name] || []).forEach(h => {
    const c = headers.indexOf(h);
    if (c >= 0) sh.getRange(start, c + 1, data.length, 1).setNumberFormat('@');
  });
  sh.getRange(start, 1, data.length, headers.length).setValues(data);
}

/** Writes some fields of one row (found by its _row). */
function updateRow_(name, row, patch, headers) {
  const sh = sheet_(name);
  headers = headers || headersOf_(sh);
  Object.keys(patch).forEach(h => {
    const c = headers.indexOf(h);
    if (c < 0) return;
    const cell = sh.getRange(row, c + 1);
    if ((TEXT_COLUMNS[name] || []).indexOf(h) >= 0) cell.setNumberFormat('@');
    cell.setValue(toCell_(patch[h]));
  });
}

/** Deletes rows by sheet row number (bottom-up so numbers stay valid). */
function deleteRows_(name, rowNumbers) {
  const sh = sheet_(name);
  const rows = uniq_(rowNumbers.map(Number)).sort((a, b) => b - a);
  // Group into runs of consecutive rows so each run is one deleteRows call.
  let i = 0;
  while (i < rows.length) {
    let j = i;
    while (j + 1 < rows.length && rows[j + 1] === rows[j] - 1) j++;
    sh.deleteRows(rows[j], i === j ? 1 : j - i + 1);
    i = j + 1;
  }
}

/**
 * Text that starts with = + - @ (or a tab/return) could be read as a formula, so it gets a
 * leading apostrophe, which Sheets hides. fromCell_ strips it again if it ever comes back.
 */
function toCell_(v) {
  if (v instanceof Date) return v;
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return "'" + v;
  return v;
}

function fromCell_(v) {
  if (v instanceof Date || v === null || v === undefined) return v === undefined || v === null ? '' : v;
  const s = String(v);
  return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s;
}

/* ============================== Settings ============================== */

function settings_() {
  if (SETTINGS_CACHE_) return SETTINGS_CACHE_;
  const out = {};
  DEFAULT_SETTINGS.forEach(r => { out[r[0]] = r[1]; });
  const sh = ss_().getSheetByName(SH.SETTINGS);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
      const k = String(r[0]).trim();
      if (k) out[k] = r[1] instanceof Date ? r[1] : String(r[1] == null ? '' : r[1]).trim();
    });
  }
  SETTINGS_CACHE_ = out;
  return out;
}

function settingNumber_(name, min, max) {
  const def = Number((DEFAULT_SETTINGS.filter(r => r[0] === name)[0] || [])[1]) || 0;
  let n = Number(settings_()[name]);
  if (isNaN(n) || settings_()[name] === '') n = def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function settingYes_(name) { return /^(y|yes|true|1|on)$/i.test(String(settings_()[name] || '').trim()); }

/* ============================== Activity log ============================== */

/** Never throws: a logging problem must not break the action being logged. */
function log_(action, cardId, details, level) {
  try {
    appendRows_(SH.LOG, [{
      'Timestamp': new Date(), 'User': currentUserEmail_() || 'Family / teacher link',
      'Action': action, 'Card ID': cardId || '', 'Details': String(details || '').slice(0, 2000), 'Level': level || 'Info',
    }]);
  } catch (e) {
    try { console.error('Could not write to the activity log: ' + e); } catch (x) { /* ignore */ }
  }
}

/* ============================== Locking ============================== */

/**
 * Runs fn while holding the script lock, so two people saving at once can't collide.
 * Throws a friendly error if the lock can't be had in time.
 */
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LIMITS.lockWaitMs)) {
    const err = new Error('The P&C cards are very busy right now. Please try again in a moment.');
    err.code = 'BUSY';
    throw err;
  }
  try {
    SETTINGS_CACHE_ = null;
    const out = fn();
    SpreadsheetApp.flush();
    return out;
  } finally {
    lock.releaseLock();
  }
}

/* ============================== Identity ============================== */

/**
 * The signed-in person, as verified by Google. Blank for anyone not signed in to a
 * wembleypc.org.au account (families and teachers using their links).
 * Never use Session.getEffectiveUser() for this: in the web app that is always the owner.
 */
function currentUserEmail_() {
  try { return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { return ''; }
}

/* ============================== IDs and tokens ============================== */

/** 256-bit random bearer token, URL-safe, 43 characters. */
function newToken_() {
  const seed = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random();
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function randomCode_(n) { return Utilities.getUuid().replace(/-/g, '').toUpperCase().slice(0, n); }

function newMessageId_() { return 'M' + Date.now().toString(36).toUpperCase() + randomCode_(5); }

function validToken_(t) { return typeof t === 'string' && t.length >= LIMITS.tokenMinLength && t.length <= 64 && /^[A-Za-z0-9_-]+$/.test(t); }

/* ============================== Dates ============================== */

function dateKey_(d) { return d instanceof Date && !isNaN(d) ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : ''; }

function todayKey_() { return dateKey_(new Date()); }

function fmtDate_(d, pattern) { return d instanceof Date && !isNaN(d) ? Utilities.formatDate(d, tz_(), pattern) : ''; }

function isoOrBlank_(d) { return d instanceof Date && !isNaN(d) ? d.toISOString() : ''; }

/** Accepts a Date, "yyyy-mm-dd" or "d/m/yyyy". Returns a Date at midnight, or null. */
function toDate_(v) {
  if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  const s = String(v || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return validYmd_(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return validYmd_(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}

function validYmd_(y, mo, d) {
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? dt : null;
}

function addDays_(d, n) { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

function monthsAgo_(n) { const d = new Date(); d.setMonth(d.getMonth() - n); return d; }

/* ============================== Small helpers ============================== */

function splitList_(s) { return String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean); }

function uniq_(a) { return a.filter((x, i) => a.indexOf(x) === i); }

function esc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function driveId_(v) { const m = String(v || '').match(/[-\w]{25,}/); return m ? m[0] : ''; }

function ui_() { try { return SpreadsheetApp.getUi(); } catch (e) { return null; } }

function requireUi_() { if (!ui_()) throw new Error('This action is only available from the spreadsheet menu.'); }

function alert_(msg) { const ui = ui_(); if (ui) ui.alert(msg); else console.log(msg); }

function toast_(msg) { try { ss_().toast(msg, 'P&C Cards', 6); } catch (e) { console.log(msg); } }
