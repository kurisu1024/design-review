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
 * on its first Submit. A tab holds one row per Google account: a second Submit from the same account replaces its
 * row. The script never deletes a row or a tab. When a review is finished, delete its tab.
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
    return page_('Design review answers', '<p>This address saves answers sent from a design review page. Nothing was sent just now.</p>');
  }
  try {
    const email = Session.getActiveUser().getEmail();
    if (!email) {
      return page_('Not saved', '<p>Google did not say who you are. Sign in with your work account, then press Submit on the review page again.</p>');
    }
    const data = decode_(p.d, p.z);
    const answers = check_(data);
    const json = JSON.stringify(answers);
    if (json.length > MAX_CHARS) throw new Error('The answers are too long to save. Shorten the notes and submit again.');
    const picked = Object.keys(answers).filter(function (id) { return answers[id].pick; });
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let replaced = false;
    try {
      replaced = save_(tab_(data.review), email, [new Date(), email, data.review, safe_(data.name), picked.length, json]);
    } finally {
      lock.releaseLock();
    }

    const rows = Object.keys(answers).map(function (id) {
      const a = answers[id];
      return '<tr><td>' + esc_(id) + '</td><td>' + esc_(a.pick || '(no pick)') + '</td><td>' + esc_(a.note || '') + '</td></tr>';
    }).join('');
    return page_('Saved', '<p><b>Saved ' + picked.length + ' answers</b> for ' + esc_(data.review) + ', as ' + esc_(email) + '.' +
      (replaced ? ' This replaced the answers you sent before.' : '') + '</p>' +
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

/** One row per Google account in a review's tab. Returns true when it replaced that account's earlier row. */
function save_(sheet, email, row) {
  const n = sheet.getLastRow();
  if (n > 1) {
    const emails = sheet.getRange(2, 2, n - 1, 1).getValues();
    for (let i = 0; i < emails.length; i++) {
      if (String(emails[i][0]).toLowerCase() === email.toLowerCase()) {
        sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return true;
      }
    }
  }
  sheet.appendRow(row);
  return false;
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
