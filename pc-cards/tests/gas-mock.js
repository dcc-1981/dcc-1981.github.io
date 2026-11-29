/**
 * A small in-memory stand-in for the Google Apps Script services this project uses, so the real
 * .gs files can be run and tested in Node. It behaves like Sheets where it matters for the tests:
 * values are kept by row and column, a leading apostrophe marks text, and anything that Sheets
 * would turn into a formula is recorded so tests can prove that never happens.
 *
 *   const { loadProject } = require('./gas-mock');
 *   const gas = loadProject();            // fresh spreadsheet, fresh caches
 *   gas.as('admin@wembleypc.org.au');     // who is signed in (blank = anonymous)
 *   gas.fn('createCard_')({...});         // call any function in the project
 */
process.env.TZ = 'Australia/Perth';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const GS_FILES = ['Config.gs', 'Data.gs', 'Cards.gs', 'Web.gs', 'Setup.gs'];

// Anything else (formatting) is accepted and ignored.
const chain = target => new Proxy(target, { get: (t, k) => (k in t ? t[k] : () => chain(target)) });

function makeSpreadsheet(state) {
  class Range {
    constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
    getValues() {
      const out = [];
      for (let i = 0; i < this.nr; i++) {
        const row = this.sheet.data[this.r - 1 + i] || [];
        const o = [];
        for (let j = 0; j < this.nc; j++) { const v = row[this.c - 1 + j]; o.push(v === undefined ? '' : v instanceof Date ? new Date(v) : v); }
        out.push(o);
      }
      return out;
    }
    getDisplayValues() { return this.getValues().map(r => r.map(v => (v instanceof Date ? v.toISOString() : String(v)))); }
    getValue() { return this.getValues()[0][0]; }
    setValues(vals) {
      if (vals.length !== this.nr || vals.some(r => r.length !== this.nc)) throw new Error(`setValues: data is ${vals.length}x${vals[0] && vals[0].length}, range is ${this.nr}x${this.nc}`);
      if (this.r - 1 + this.nr > this.sheet.maxRows) throw new Error('Range is out of bounds (row ' + (this.r + this.nr - 1) + ' > ' + this.sheet.maxRows + ')');
      vals.forEach((row, i) => row.forEach((v, j) => this.sheet.put(this.r + i, this.c + j, v)));
      return this;
    }
    setValue(v) { return this.setValues([[v]]); }
    setDataValidation() { return this; }
  }
  const proxyRange = r => chain(r);

  class Sheet {
    constructor(name) { this.name = name; this.data = []; this.maxRows = 1000; this.maxCols = 26; this.hidden = []; }
    put(r, c, v) {
      while (this.data.length < r) this.data.push([]);
      const row = this.data[r - 1];
      while (row.length < c) row.push('');
      if (typeof v === 'string' && v.startsWith("'")) v = v.slice(1); // Sheets hides a leading apostrophe and stores text
      else if (typeof v === 'string' && /^[=+\-@]/.test(v) && v.length > 1 && !/^-?\d/.test(v)) {
        state.formulas.push({ sheet: this.name, r, c, v }); // Sheets would have made this a formula
      }
      row[c - 1] = v;
      if (c > this.maxCols) this.maxCols = c;
    }
    getName() { return this.name; }
    getLastRow() { for (let i = this.data.length; i > 0; i--) if ((this.data[i - 1] || []).some(v => v !== '' && v != null)) return i; return 0; }
    getLastColumn() { let m = 0; this.data.forEach(r => { for (let j = r.length; j > m; j--) if (r[j - 1] !== '' && r[j - 1] != null) { m = j; break; } }); return m; }
    getMaxRows() { return this.maxRows; }
    getMaxColumns() { return this.maxCols; }
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') return proxyRange(new Range(this, 1, 1, 1, 1));
      return proxyRange(new Range(this, r, c, nr || 1, nc || 1));
    }
    insertRowsAfter(after, n) { this.maxRows += n; }
    deleteRow(r) { this.data.splice(r - 1, 1); this.maxRows--; }
    deleteRows(r, n) { this.data.splice(r - 1, n); this.maxRows -= n; }
    hideColumns(c) { this.hidden.push(c); }
  }
  const sheetApi = s => chain(s);

  const ss = {
    sheets: [], id: 'SPREADSHEET_ID', name: 'WPS-PC Group Cards',
    getSheetByName(n) { const s = this.sheets.find(x => x.name === n); return s ? sheetApi(s) : null; },
    insertSheet(n, i) { const s = new Sheet(n); this.sheets.splice(i == null ? this.sheets.length : i, 0, s); return sheetApi(s); },
    deleteSheet(sh) { this.sheets = this.sheets.filter(s => s.name !== sh.getName()); },
    getSheets() { return this.sheets.map(sheetApi); },
    getSpreadsheetTimeZone() { return state.sheetTz; },
    getUrl() { return 'https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit'; },
    getId() { return this.id; }, getName() { return this.name; },
    copy(name) { state.copies.push(name); return { getUrl: () => 'https://docs.google.com/spreadsheets/d/COPY/edit' }; },
    toast() {},
  };
  ss.insertSheet('Sheet1');
  return ss;
}

const FORMATS = {
  'yyyy-MM-dd': { year: 'numeric', month: '2-digit', day: '2-digit' },
};
function formatDate(d, tz, pattern) {
  const parts = {};
  new Intl.DateTimeFormat('en-AU', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: false, weekday: 'long' })
    .formatToParts(d).forEach(p => { parts[p.type] = p.value; });
  const monthLong = new Intl.DateTimeFormat('en-AU', { timeZone: tz, month: 'long' }).format(d);
  const H = Number(parts.hour) % 24, h12 = H % 12 || 12;
  const map = {
    yyyy: parts.year, MMMM: monthLong, MMM: monthLong.slice(0, 3), MM: String(parts.month).padStart(2, '0'), dd: String(parts.day).padStart(2, '0'), d: String(Number(parts.day)),
    EEEE: parts.weekday, EEE: parts.weekday.slice(0, 3), HH: String(H).padStart(2, '0'), H: String(H), hh: String(h12).padStart(2, '0'), h: String(h12),
    mm: String(parts.minute).padStart(2, '0'), a: H < 12 ? 'am' : 'pm',
  };
  return pattern.replace(/yyyy|MMMM|MMM|MM|dd|EEEE|EEE|HH|hh|mm|d|H|h|a/g, t => map[t]);
}

function loadProject(opts) {
  opts = opts || {};
  const state = {
    user: '', owner: 'secretary@wembleypc.org.au', ui: false, lockBusy: false, lockHeld: 0, sheetTz: 'Australia/Perth',
    cache: new Map(), props: new Map(), triggers: [], formulas: [], copies: [], alerts: [], logs: [], sharing: 'PRIVATE',
  };
  const ss = makeSpreadsheet(state);
  const ui = {
    alert(a, b, c) { state.alerts.push([a, b].filter(x => typeof x === 'string').join(' | ')); return 'YES'; },
    ButtonSet: { YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' }, Button: { YES: 'YES', NO: 'NO', OK: 'OK' },
    createMenu() { return chain({}); }, showModalDialog(h) { state.dialog = h; },
  };
  const html = name => fs.readFileSync(path.join(ROOT, name + '.html'), 'utf8');
  const output = content => chain({
    content, title: '', getContent() { return this.content; }, setTitle(t) { this.title = t; return this; }, getTitle() { return this.title; },
  });
  let ctx;
  const globals = {
    Date, // share the host's Date so instanceof Date works across the sandbox boundary
    console: { log: m => state.logs.push(String(m)), error: m => state.logs.push('ERROR ' + m) },
    Logger: { log: m => state.logs.push(String(m)) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, flush() {},
      getUi() { if (!state.ui) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); return ui; },
      newDataValidation: () => chain({ build: () => ({}) }),
    },
    Session: {
      getActiveUser: () => ({ getEmail: () => state.user }),
      getEffectiveUser: () => ({ getEmail: () => state.owner }),
      getScriptTimeZone: () => 'Australia/Perth',
    },
    LockService: {
      getScriptLock: () => ({
        tryLock() { if (state.lockBusy) return false; state.lockHeld++; return true; },
        waitLock() { if (state.lockBusy) throw new Error('Lock timeout'); state.lockHeld++; },
        releaseLock() { state.lockHeld = Math.max(0, state.lockHeld - 1); },
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: k => (state.cache.has(k) ? state.cache.get(k) : null),
        put: (k, v) => { if (String(v).length > 100000) throw new Error('Argument too large'); state.cache.set(k, String(v)); },
        remove: k => state.cache.delete(k),
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (state.props.has(k) ? state.props.get(k) : null),
        setProperty: (k, v) => state.props.set(k, String(v)), deleteProperty: k => state.props.delete(k),
      }),
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash(alg).update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: bytes => Buffer.from(bytes.map(b => (b + 256) % 256)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Encode: bytes => Buffer.from(bytes.map(b => (b + 256) % 256)).toString('base64'),
      formatDate,
    },
    ScriptApp: {
      getProjectTriggers: () => state.triggers.map(t => ({ getHandlerFunction: () => t.fn, getUniqueId: () => t.id })),
      newTrigger: fn => {
        const b = chain({ create: () => { state.triggers.push({ fn, id: 'trig-' + crypto.randomUUID() }); } });
        return b;
      },
      deleteTrigger: t => { state.triggers = state.triggers.filter(x => x.id !== t.getUniqueId()); },
      getService: () => ({ getUrl: () => '' }),
    },
    DriveApp: {
      Access: { PRIVATE: 'PRIVATE', ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      getFileById: () => ({
        getSharingAccess: () => state.sharing,
        getBlob: () => {
          const f = path.join(__dirname, 'fixtures', 'pc-logo.png'); // the P&C logo, as in the Logo file setting
          if (!fs.existsSync(f)) throw new Error('no logo in tests');
          const bytes = Array.from(fs.readFileSync(f)).map(b => (b > 127 ? b - 256 : b));
          return { getBytes: () => bytes, getContentType: () => 'image/png' };
        },
      }),
    },
    HtmlService: {
      createHtmlOutputFromFile: name => output(html(name)),
      createHtmlOutput: s => output(s),
      createTemplateFromFile: name => {
        const t = { _src: html(name) };
        t.evaluate = () => {
          const src = t._src.replace(/<\?!?=([\s\S]*?)\?>/g, (m, expr) => {
            const vars = Object.keys(t).filter(k => !k.startsWith('_') && k !== 'evaluate');
            const fn = vm.runInContext(`(function(${vars.join(',')}){ return (${expr.trim()}); })`, ctx);
            const v = fn(...vars.map(k => t[k]));
            return m.startsWith('<?!=') ? String(v) : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          });
          return output(src);
        };
        return t;
      },
    },
  };
  ctx = vm.createContext(globals);
  const code = GS_FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  vm.runInContext(code + '\n;this.__get = n => eval(n);', ctx, { filename: 'project.gs' });
  const get = n => ctx.__get(n);
  return {
    state, ss, ctx,
    fn: n => { const f = get(n); if (typeof f !== 'function') throw new Error('No function ' + n); return (...a) => { get('SETTINGS_CACHE_'); ctx.__get('SETTINGS_CACHE_ = null'); return f(...a); }; },
    val: n => get(n),
    as(user, withUi) { state.user = user || ''; state.ui = !!withUi; return this; },
    code,
    sheetRows(name) { const s = ss.sheets.find(x => x.name === name); return s ? s.data.map(r => r.slice()) : []; },
  };
}

module.exports = { loadProject, formatDate };
