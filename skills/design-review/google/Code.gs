/**
 * @OnlyCurrentDoc
 *
 * Design review answers.
 *
 * This script belongs to one Google Sheet (open the Sheet, then Extensions > Apps Script). The line above limits it
 * to that one Sheet: it cannot read or change any other file in your Drive.
 *
 * A design review page sends one reviewer's answers here when they press Submit. This script appends them as one
 * row, under the Google account of whoever sent them. Each review has its own tab, named after the review and made
 * on its first Submit. A tab holds one row per Google account. A second Submit from the same account under the same
 * name is joined into its row, card by card, the later edit winning, so a second browser adds to the first. Under
 * another name, or from a page built before 0.4.0, it replaces the row. The script never deletes a row or a tab.
 * When a review is finished, delete its tab.
 *
 * Run setup() once from the editor first: it asks for permission and prints a watch key.
 *
 * Deploy it twice, both as a web app with Execute as "Me":
 *   1. Who has access "Anyone within <your organization>". This is the address review pages submit to.
 *   2. Who has access "Anyone". This is the watch address. It answers only to a caller who has the watch key. With
 *      the key it says how many rows each review's tab has and when the last was saved, and for one named review it
 *      returns each row's reviewer name, picks and notes. It never returns an email, and it cannot save: saving
 *      needs a signed-in work account.
 */
const VERSION = '0.4.0';
const HEADERS = ['Saved at', 'Email', 'Review', 'Name', 'Cards answered', 'Answers (JSON)'];
const MAX_CHARS = 45000; // one Sheet cell holds 50,000 characters
const MAX_TABS = 40; // review tabs in progress at once; finished ones are deleted by hand
const REVIEW_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;

/** Run once from the editor. Makes the watch key and prints it in the log. */
function setup() {
  Logger.log('Answers are saved to: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  Logger.log('Watch key: ' + watchKey_());
}

function watchKey_() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('WATCH_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('WATCH_KEY', key);
  }
  return key;
}

/** The watch address: counts and times, and one review's rows without emails. A wrong or missing key gets the same empty answer. */
function watch_(p) {
  const out = { rows: null, last: null, reviews: null };
  if (p.key && p.key === PropertiesService.getScriptProperties().getProperty('WATCH_KEY')) {
    if (p.review) return json_(people_(String(p.review)));
    out.rows = 0;
    out.reviews = {};
    SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (sheet) {
      const name = sheet.getName();
      if (!REVIEW_ID.test(name)) return;
      const rows = Math.max(0, sheet.getLastRow() - 1);
      let last = null;
      if (rows) {
        sheet.getRange(2, 1, rows, 1).getValues().forEach(function (r) {
          const at = new Date(r[0]);
          if (isNaN(at)) return;
          if (!last || at.toISOString() > last) last = at.toISOString();
        });
      }
      out.reviews[name] = { rows: rows, last: last };
      out.rows += rows;
      if (last && (!out.last || last > out.last)) out.last = last;
    });
  }
  return json_(out);
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

/** One review's rows for the sync: the name each reviewer chose, when they saved, and their answers. Never the email. */
function people_(review) {
  const out = { review: review, people: [] };
  const sheet = REVIEW_ID.test(review) ? SpreadsheetApp.getActiveSpreadsheet().getSheetByName(review) : null;
  const rows = sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
  if (!rows) return out;
  sheet.getRange(2, 1, rows, HEADERS.length).getValues().forEach(function (r) {
    const at = new Date(r[0]);
    let answers = null;
    try { answers = JSON.parse(String(r[5])); } catch (err) { answers = null; }
    out.people.push({ name: String(r[3]), savedAt: isNaN(at) ? null : at.toISOString(), answers: answers });
  });
  return out;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.watch) return watch_(p);
  if (!p.d) {
    return page_('Design review answers', '<p>This address saves answers sent from a design review page. Nothing was sent just now.</p>' +
      '<p>Script version ' + VERSION + '.</p>');
  }
  try {
    const email = Session.getActiveUser().getEmail();
    if (!email) {
      return page_('Not saved', '<p>Google did not say who you are. Sign in with your work account, then press Submit on the review page again.</p>');
    }
    const data = decode_(p.d, p.z);
    const answers = check_(data);
    if (readTimes(answers) === false) throw new Error('The save times in the link could not be read.');
    // Too long on their own: refused before the lock, so no tab is made for answers that can't be saved.
    if (JSON.stringify(answers).length > MAX_CHARS) throw new Error('The answers are too long to save. Shorten the notes and submit again.');
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let result;
    try {
      result = save_(tab_(data.review), email, data.review, data.name, answers);
    } finally {
      lock.releaseLock();
    }

    const kept = result.answers;
    const ids = Object.keys(kept).filter(function (id) { return id !== 'SYS1'; });
    const picked = ids.filter(function (id) { return kept[id].pick; });
    const rows = ids.map(function (id) {
      const a = kept[id];
      return '<tr><td>' + esc_(id) + '</td><td>' + esc_(a.pick || '(no pick)') + '</td><td>' + esc_(a.note || '') + '</td></tr>';
    }).join('');
    return page_('Saved', '<p><b>Saved ' + picked.length + ' answers</b> for ' + esc_(data.review) + ', as ' + esc_(email) + '.' +
      (result.joined ? ' Joined with the answers you sent before.' : result.replaced ? ' This replaced the answers you sent before.' : '') + '</p>' +
      '<p>You can close this tab. To change an answer, change it on the review page and press Submit again.</p>' +
      '<table><tr><th>Card</th><th>Your pick</th><th>Your note</th></tr>' + rows + '</table>');
  } catch (err) {
    return page_('Not saved', '<p>' + esc_(String((err && err.message) || err)) + '</p><p>Nothing was saved. Go back to the review page and press Submit again, or use Copy answers.</p>');
  }
}

/** The page sends JSON, gzipped when the browser can (z=1), as URL-safe base64. */
function decode_(d, z) {
  const padded = d + '==='.slice((d.length + 3) % 4);
  const bytes = Utilities.base64DecodeWebSafe(padded);
  const text = z === '1'
    ? Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip')).getDataAsString('UTF-8')
    : Utilities.newBlob(bytes).getDataAsString('UTF-8');
  return JSON.parse(text);
}

/** Keeps only what a review page sends: a review id, a name, and per card a pick, a note and a card version. */
function check_(data) {
  if (!data || typeof data.review !== 'string' || !REVIEW_ID.test(data.review)) throw new Error('The link does not name a review.');
  if (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 80) throw new Error('The link does not carry a reviewer name.');
  if (!data.answers || typeof data.answers !== 'object') throw new Error('The link carries no answers.');
  const out = {};
  Object.keys(data.answers).slice(0, 200).forEach(function (id) {
    const a = data.answers[id] || {};
    if (!/^[A-Z]{1,3}[0-9]{1,3}$/.test(id)) return;
    out[id] = {
      pick: typeof a.pick === 'string' ? a.pick.slice(0, 300) : '',
      note: typeof a.note === 'string' ? a.note.slice(0, 4000) : '',
      rev: Number.isInteger(a.rev) && a.rev > 0 ? a.rev : 1
    };
  });
  if (!Object.keys(out).length) throw new Error('The link carries no answers.');
  return out;
}

/** One tab per review, named after the review and made on its first Submit. */
function tab_(review) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(review);
  if (!sheet) {
    const count = book.getSheets().length;
    if (count >= MAX_TABS) throw new Error('The answers file has too many review tabs. Ask the review owner to delete the finished ones.');
    sheet = book.insertSheet(review, count);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * One row per Google account in a review's tab. Call it holding the lock. When that account's row has the same name
 * (as the page keys names) and answers it can read, the incoming answers are joined into it by the merge rule below.
 * Otherwise they replace the row, or start one. Answers over MAX_CHARS once joined are refused and nothing is written.
 * Returns the answers now saved, and whether they were joined into the row or replaced it.
 */
function save_(sheet, email, review, name, answers) {
  const now = new Date();
  const incoming = { name: name, submittedAt: now.toISOString(), answers: answers };
  const n = sheet.getLastRow();
  let at = 0;
  let saved = null;
  if (n > 1) {
    const rows = sheet.getRange(2, 1, n - 1, HEADERS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][1]).toLowerCase() === email.toLowerCase()) {
        at = i + 2;
        saved = savedRecord_(rows[i], name);
        break;
      }
    }
  }
  const joined = !!saved && readTimes(answers) !== null;
  const kept = mergeRecord(saved, incoming).answers;
  const json = JSON.stringify(kept);
  if (json.length > MAX_CHARS) throw new Error('The answers are too long to save. Shorten the notes and submit again.');
  const picked = Object.keys(kept).filter(function (id) { return id !== 'SYS1' && kept[id].pick; }).length;
  const row = [now, email, review, safe_(name), picked, json];
  if (at) sheet.getRange(at, 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
  return { answers: kept, joined: joined, replaced: !!at && !joined };
}

/** The saved row as a record to join into, or null when it is another name's or its answers can't be read. */
function savedRecord_(r, name) {
  const key = slug_(name);
  if (!key || slug_(r[3]) !== key) return null;
  let answers = null;
  try { answers = JSON.parse(String(r[5])); } catch (err) { return null; }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return null;
  const at = new Date(r[0]);
  return { name: String(r[3]), submittedAt: isNaN(at) ? '' : at.toISOString(), answers: answers };
}

/** A reviewer name as the page keys it: lowercase words joined by '-'. */
function slug_(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

/** A value that starts like a formula is stored as text. */
function safe_(v) {
  const s = String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function esc_(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function page_(title, body) {
  const css = 'body{font:17px/1.5 system-ui,sans-serif;background:#161619;color:#FAFAF9;padding:32px;max-width:860px;margin:0 auto}' +
    'h1{font-size:30px}table{border-collapse:collapse;width:100%;margin-top:16px}th,td{text-align:left;vertical-align:top;padding:8px 12px;border-bottom:2px solid #3A3A40}th{color:#B1B1B7}';
  return HtmlService.createHtmlOutput('<style>' + css + '</style><h1>' + esc_(title) + '</h1>' + body).setTitle(title + ' · Design review');
}

// ---- merge.js, copied: do not edit here ----
// The one merge rule for a reviewer's answers, used wherever saved answers meet incoming ones. build.mjs inlines this
// into the page, Code.gs holds a byte-identical copy, and tests load it with new Function. google/merge.py is the same
// rule in Python and runs the same cases (tests/merge-cases.json). Plain declarations on purpose: no import or export.
//
// SYS1 is the first answer: {pick: '', note: 'times1 <browser> <id>:<time> ...', rev: 1}. The browser is seven
// random base-36 characters. A time is milliseconds since 1970 in eight base-36 characters, ids strictly ascending.
// A time with no answer is a clear. An answer with no time has time 0. An id in neither is not mentioned.

var MERGE_TIME_MIN = 78364164096; // 36^7, in 1972: the smallest eight-character time
var MERGE_TIME_MAX = 2821109907455; // 36^8 - 1, in 2059: the largest
var MERGE_SYS1_FORMAT = /^times1 [a-z0-9]{7}( [A-Z]{1,3}[0-9]{1,3}:[a-z0-9]{8})*$/;
var MERGE_ISO_FORMAT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?(Z|([+-])([01][0-9]|2[0-3]):([0-5][0-9]))$/;

function mergeHas(o, key) {
  return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, key);
}

/** An answer counts when it has a pick or a note. Its version alone is not an edit. */
function mergeHasContent(a) {
  return !!a && typeof a === 'object' && ((typeof a.pick === 'string' && a.pick !== '') || (typeof a.note === 'string' && a.note !== ''));
}

function mergeCopy(v) {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

/**
 * A record's submittedAt as epoch milliseconds. Anything but an ISO time with a zone counts as 0, and so does a day or
 * hour that doesn't exist (February 31, 24:00, year 0), which Date.parse would roll over and Python refuses.
 */
function mergeTimeOf(s) {
  var m = typeof s === 'string' ? MERGE_ISO_FORMAT.exec(s) : null, t = m ? Date.parse(s) : NaN;
  if (isNaN(t) || s.slice(0, 4) === '0000') return 0;
  var zone = m[2] === 'Z' ? 0 : (m[3] === '-' ? -1 : 1) * (parseInt(m[4], 10) * 60 + parseInt(m[5], 10));
  return new Date(t + zone * 60000).toISOString().slice(0, 19) === s.slice(0, 19) ? t : 0;
}

/** null when the answers have no SYS1, false when it is unreadable, else {browser, times}. */
function readTimes(answers) {
  if (!mergeHas(answers, 'SYS1')) return null;
  var sys = answers.SYS1, note = sys && typeof sys === 'object' ? sys.note : null;
  if (typeof note !== 'string' || !MERGE_SYS1_FORMAT.test(note)) return false;
  var parts = note.split(' '), times = {}, last = '';
  for (var i = 2; i < parts.length; i++) {
    var id = parts[i].slice(0, parts[i].indexOf(':'));
    if (id <= last) return false;
    times[id] = parseInt(parts[i].slice(id.length + 1), 36);
    last = id;
  }
  return { browser: parts[1], times: times };
}

/** SYS1's note: ids sorted, each time clamped to what eight base-36 characters hold. Times of 0 or less are left out. */
function packTimes(browser, times) {
  var ids = Object.keys(times || {}).sort(), out = 'times1 ' + browser;
  for (var i = 0; i < ids.length; i++) {
    var t = times[ids[i]];
    if (typeof t !== 'number' || !(t > 0)) continue;
    t = Math.min(MERGE_TIME_MAX, Math.max(MERGE_TIME_MIN, Math.floor(t)));
    out += ' ' + ids[i] + ':' + t.toString(36);
  }
  return out;
}

/**
 * Merges incoming answers into saved ones. at is when the incoming answers arrived, or 0: incoming times above it are
 * lowered to it. Per id, the side that doesn't mention it loses, else the later time wins, and on a tie the side with
 * content, else incoming. Incoming without SYS1 is returned as it is. Saved answers with an unreadable SYS1 count as
 * having no times. Incoming with an unreadable SYS1 throws: callers refuse it first.
 */
function mergeAnswers(saved, incoming, at) {
  var inc = readTimes(incoming);
  if (inc === null) return mergeCopy(incoming);
  if (inc === false) throw new Error('The incoming answers carry an unreadable SYS1.');
  var sv = readTimes(saved), savedTimes = sv ? sv.times : {}, incTimes = {}, seen = {}, ids = [], id, i;
  for (id in inc.times) if (mergeHas(inc.times, id)) incTimes[id] = at > 0 && inc.times[id] > at ? at : inc.times[id];
  var sources = [saved, savedTimes, incoming, incTimes];
  for (i = 0; i < sources.length; i++) {
    if (!sources[i] || typeof sources[i] !== 'object') continue;
    var keys = Object.keys(sources[i]);
    for (var k = 0; k < keys.length; k++) {
      if (keys[k] !== 'SYS1' && !mergeHas(seen, keys[k])) { seen[keys[k]] = true; ids.push(keys[k]); }
    }
  }
  ids.sort();
  var out = { SYS1: { pick: '', note: '', rev: 1 } }, times = {};
  for (i = 0; i < ids.length; i++) {
    id = ids[i];
    var sMentions = mergeHas(saved, id) || mergeHas(savedTimes, id), iMentions = mergeHas(incoming, id) || mergeHas(incTimes, id);
    var sa = mergeHas(saved, id) ? saved[id] : undefined, ia = mergeHas(incoming, id) ? incoming[id] : undefined;
    var st = mergeHas(savedTimes, id) ? savedTimes[id] : 0, it = mergeHas(incTimes, id) ? incTimes[id] : 0;
    var takeSaved = !iMentions || (sMentions && (st > it || (st === it && mergeHasContent(sa) && !mergeHasContent(ia))));
    var a = takeSaved ? sa : ia, t = takeSaved ? st : it;
    if (mergeHasContent(a)) out[id] = mergeCopy(a);
    if (t > 0) times[id] = t;
  }
  out.SYS1.note = packTimes(inc.browser, times);
  return out;
}

/**
 * Merges an incoming record ({name, submittedAt, enteredBy?, answers}) into the saved one, or null. An incoming record
 * older than the saved one leaves it unchanged when either has no SYS1: incoming without SYS1 is out of date, and a
 * saved record without SYS1 replaced every answer after incoming was sent, so incoming's older times must not undo it.
 * Else the answers merge at incoming's submittedAt, the name is incoming's, and submittedAt and enteredBy come from the
 * later record, incoming on a tie.
 */
function mergeRecord(saved, incoming) {
  var inAt = mergeTimeOf(incoming.submittedAt), out = mergeCopy(incoming);
  if (!saved || typeof saved !== 'object') {
    out.answers = mergeAnswers(null, incoming.answers, inAt);
    return out;
  }
  var savedAt = mergeTimeOf(saved.submittedAt), inTimes = readTimes(incoming.answers);
  if (inAt < savedAt && (inTimes === null || (inTimes && readTimes(saved.answers) === null))) return mergeCopy(saved);
  out.answers = mergeAnswers(saved.answers, incoming.answers, inAt);
  if (savedAt > inAt) {
    var fields = ['submittedAt', 'enteredBy'];
    for (var i = 0; i < fields.length; i++) {
      if (mergeHas(saved, fields[i])) out[fields[i]] = saved[fields[i]];
      else delete out[fields[i]];
    }
  }
  return out;
}
// ---- end of merge.js ----
