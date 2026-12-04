/**
 * Calendar Journal — Google Sheets backend
 *
 * Setup (once):
 * 1. Create a new Google Sheet, then Extensions > Apps Script. Paste this file.
 * 2. Select the function "setup" and press Run. Allow the permissions.
 * 3. Open View > Logs (or Execution log) and copy your key.
 * 4. Deploy > New deployment > Web app
 *      Execute as: Me
 *      Who has access: Anyone
 *    Copy the Web app URL (ends with /exec).
 * 5. In the journal: menu > Sync and backup, paste the URL and the key.
 *
 * The script can only touch this one spreadsheet:
 * @OnlyCurrentDoc
 *
 * The sheet itself stays private. Every request must carry the key,
 * otherwise nothing is read or written.
 */

const TABS = {
  Journals: ['id', 'name', 'color', 'mood', 'fields', 'updated'],
  Entries: ['id', 'jid', 'date', 'highlight', 'mood', 'tasks', 'values', 'body', 'updated'],
  Goals: ['id', 'jid', 'year', 'month', 'kind', 'text', 'done', 'updated'],
  Deleted: ['id', 'at'],
};
const JSON_COLS = ['fields', 'tasks', 'values'];
const TEXT_COLS = ['id', 'jid', 'date', 'highlight', 'body', 'text', 'name', 'color', 'kind'];

function setup() {
  Object.keys(TABS).forEach(tab);
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('JOURNAL_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    props.setProperty('JOURNAL_KEY', key);
  }
  Logger.log('Your journal key: ' + key);
}

/** Run this if the key ever leaks. Then paste the new key on each device. */
function resetKey() {
  PropertiesService.getScriptProperties().deleteProperty('JOURNAL_KEY');
  setup();
}

function doGet() {
  return ContentService.createTextOutput('Calendar Journal sync is running.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad request' }); }
  const key = PropertiesService.getScriptProperties().getProperty('JOURNAL_KEY');
  if (!key || req.key !== key) return out({ ok: false, error: 'unauthorized' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (req.action === 'load') return out({ ok: true, data: readAll() });
    if (req.action === 'save') { writeAll(req.data || {}); return out({ ok: true }); }
    return out({ ok: false, error: 'unknown action' });
  } finally {
    lock.releaseLock();
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function tab(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    const cols = TABS[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    cols.forEach((c, i) => { if (TEXT_COLS.includes(c)) sh.getRange(1, i + 1, sh.getMaxRows()).setNumberFormat('@'); });
  }
  return sh;
}

function readRows(name) {
  const sh = tab(name), cols = TABS[name];
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, cols.length).getValues();
  return vals.filter(r => r[0] !== '').map(r => {
    const o = {};
    cols.forEach((c, i) => {
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      if (JSON_COLS.includes(c)) { try { v = v === '' ? (c === 'values' ? {} : []) : JSON.parse(v); } catch (err) { v = c === 'values' ? {} : []; } }
      else if (TEXT_COLS.includes(c)) v = String(v);
      else if (c === 'mood' && name === 'Journals') v = v === true || v === 'TRUE';
      else if (c === 'done') v = v === true || v === 'TRUE';
      else if (v === '') v = null;
      else v = Number(v);
      o[c] = v;
    });
    return o;
  });
}

function writeRows(name, list) {
  const sh = tab(name), cols = TABS[name];
  const last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, cols.length).clearContent();
  if (!list.length) return;
  const rows = list.map(o => cols.map(c => {
    const v = o[c];
    if (JSON_COLS.includes(c)) return JSON.stringify(v || (c === 'values' ? {} : []));
    if (v === null || v === undefined) return '';
    return v;
  }));
  sh.getRange(2, 1, rows.length, cols.length).setValues(rows);
}

function readAll() {
  const del = {};
  readRows('Deleted').forEach(r => { del[r.id] = r.at; });
  return {
    journals: readRows('Journals'),
    entries: readRows('Entries').sort((a, b) => a.date < b.date ? -1 : 1),
    goals: readRows('Goals'),
    del: del,
  };
}

function writeAll(d) {
  writeRows('Journals', d.journals || []);
  writeRows('Entries', (d.entries || []).slice().sort((a, b) => a.date < b.date ? -1 : 1));
  writeRows('Goals', d.goals || []);
  writeRows('Deleted', Object.keys(d.del || {}).map(id => ({ id: id, at: d.del[id] })));
}
