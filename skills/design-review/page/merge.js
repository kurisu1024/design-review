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
