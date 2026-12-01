// Pins: a spot or an area a reviewer marked on a step of the mock-up or on a picture, with their words. build.mjs
// inlines this into a page that takes pins, after merge.js and draft.js, whose functions it uses. build.mjs and the
// tests load it with new Function. google/pins.py reads the same text. Plain declarations on purpose: no import or
// export, and no page elements.
//
// A pin is one entry in the reviewer's answers: {pick: '', note, rev: 1} under an id such as PQX3. Its note is the
// words, then one last line that says where: [~<step or picture> <mark> <box> r<version> h<hash> ><who>:<id>].

var PIN_ID = /^P[A-Z]{2}[1-9][0-9]{0,2}$/;
var PIN_WORDS_MAX = 1000;
var PIN_LINE = /^\[~([a-z0-9]{1,12}-[1-9][0-9]{0,3}|[A-Z]{1,3}[0-9]{1,3}) ([a-z0-9-]{1,30}|\*)(?: ([0-9.,]+))? r([1-9][0-9]{0,8}) h([0-9a-f]{8})(?: >([a-z0-9-]{1,60}:[A-Z]{1,3}[0-9]{1,3}))?\]$/;
var PIN_PERCENT = /^(0|[1-9][0-9]{0,2})(?:\.([0-9]))?$/;

function isPin(id) {
  return typeof id === 'string' && PIN_ID.test(id) && id.indexOf('\n') < 0;
}

/** A percent in tenths, 0 to 1000: whole, and inside the thing it is a percent of. */
function pinTenths(v) {
  return Math.min(1000, Math.max(0, Math.round(v * 10)));
}

/** A box as it is saved: one decimal, inside 0 to 100, and an area at least a tenth each way. */
function pinBox(box) {
  var x = pinTenths(box[0]), y = pinTenths(box[1]);
  if (box.length < 4) return [x / 10, y / 10];
  x = Math.min(x, 999); y = Math.min(y, 999);
  return [x / 10, y / 10, Math.min(1000 - x, Math.max(1, pinTenths(box[2]))) / 10, Math.min(1000 - y, Math.max(1, pinTenths(box[3]))) / 10];
}

/**
 * A pin as its note. p is {words, on, mark, box, rev, hash, to}: on is a step's or a picture's id, mark a name, '-' for
 * a spot on no mark or '*' for the whole step, box null, [x, y] or [x, y, w, h] in percent of the mark or of the step or
 * picture, and to '' or the note it replies to, such as sam:PZB2.
 */
function pinPack(p) {
  return p.words + '\n[~' + p.on + ' ' + p.mark + (p.box ? ' ' + pinBox(p.box).join(',') : '') + ' r' + p.rev + ' h' + p.hash + (p.to ? ' >' + p.to : '') + ']';
}

/** The pin a note holds, or null. Only the last line says where: words that look like one stay words. */
function pinRead(note) {
  if (typeof note !== 'string') return null;
  var at = note.lastIndexOf('\n'), m = at < 1 || at > PIN_WORDS_MAX ? null : PIN_LINE.exec(note.slice(at + 1));
  if (!m) return null;
  var box = null, t = [], i;
  if ((m[2] === '*') !== (m[3] === undefined)) return null;
  if (m[3] !== undefined) {
    var parts = m[3].split(',');
    if (parts.length !== 2 && parts.length !== 4) return null;
    for (i = 0; i < parts.length; i++) {
      var n = PIN_PERCENT.exec(parts[i]);
      if (!n) return null;
      t.push(parseInt(n[1], 10) * 10 + (n[2] ? parseInt(n[2], 10) : 0));
      if (t[i] > 1000) return null;
    }
    if (t.length === 4 && (t[2] < 1 || t[3] < 1 || t[0] + t[2] > 1000 || t[1] + t[3] > 1000)) return null;
    box = t.map(function (v) { return v / 10; });
  }
  return { words: note.slice(0, at), on: m[1], mark: m[2], box: box, rev: parseInt(m[4], 10), hash: m[5], to: m[6] || '' };
}

// ---- ids, numbers and what is sent ----
var PIN_LIMIT = 60, PIN_ENTRIES = 199, PIN_TIMES_MAX = 4000;

/** Every pin id that the draft or the saved answers mention, as an entry or as a time in SYS1, in order. */
function pinIds(draft, saved) {
  var found = {}, t = readTimes(saved);
  [draft, saved, t && t.times].forEach(function (o) {
    if (o && typeof o === 'object') Object.keys(o).forEach(function (id) { if (isPin(id)) found[id] = true; });
  });
  return Object.keys(found).sort();
}

/**
 * The two letters of this browser's pins, from its id. When the saved answers hold pins with these letters that this
 * browser didn't make (mine maps the ids it made to true), the next letters that don't.
 */
function pinLetters(browser, saved, mine) {
  var h = 0, i, k, letters, ids = pinIds(null, saved);
  for (i = 0; i < browser.length; i++) h = (h * 37 + browser.charCodeAt(i)) % 676;
  function taken(two) { return ids.some(function (id) { return id.slice(1, 3) === two && !mergeHas(mine, id); }); }
  for (k = 0; k < 676; k++) {
    var at = (h + k * 101) % 676;
    letters = String.fromCharCode(65 + Math.floor(at / 26), 65 + at % 26);
    if (!taken(letters)) break;
  }
  return letters;
}

function pinCount(v) {
  return typeof v === 'number' && v > 0 && Math.floor(v) === v ? v : 0;
}

/** The next number, used once: {n, counter}. null when all 999 are used. */
function pinNext(counter) {
  var n = pinCount(counter) + 1;
  return n > 999 ? null : { n: n, counter: n };
}

/** The counter of two tabs: the higher. */
function joinCounter(a, b) {
  return Math.max(pinCount(a), pinCount(b));
}

/**
 * How many more pins this browser may make: the lower of 60 and half of what is left of 199 after the cards and
 * screens (fixed), less the ones it made, deleted ones counted (used). So two browsers fit what Google reads.
 */
function pinRoom(fixed, used) {
  return Math.max(0, Math.min(PIN_LIMIT, Math.floor((PIN_ENTRIES - fixed) / 2)) - used);
}

/**
 * The answers to send. all as it is while it has at most limit entries and its save times fit. Otherwise only the
 * changed ids, in their order, and only their times: the Google script reads 200 answers, and takes one it dropped but
 * has a time for as a clear. What doesn't fit has neither an entry nor a time, and waits for the next send.
 */
function pinsToSend(all, changed, limit) {
  var t = readTimes(all);
  if (!t) return all;
  if (Object.keys(all).length - 1 <= limit && all.SYS1.note.length <= PIN_TIMES_MAX) return all;
  var out = { SYS1: { pick: '', note: '', rev: 1 } }, times = {}, entries = 0, length = packTimes(t.browser, {}).length, any = false;
  changed.forEach(function (id) {
    var timed = mergeHas(t.times, id), held = mergeHas(all, id), more = timed ? packTimes('', one(id, t.times[id])).length - packTimes('', {}).length : 0;
    if (id === 'SYS1' || !(timed || held) || (held && entries >= limit) || length + more > PIN_TIMES_MAX) return;
    if (timed) times[id] = t.times[id];
    if (held) { out[id] = mergeCopy(all[id]); entries++; }
    length += more;
    any = true;
  });
  function one(id, v) { var o = {}; o[id] = v; return o; }
  if (!any) return {};
  out.SYS1.note = packTimes(t.browser, times);
  return out;
}

/** How many characters the Google script would save: what is saved with these answers merged in, as JSON. */
function savedSize(saved, sending) {
  var none = !sending || !Object.keys(sending).length;
  return JSON.stringify(none ? saved || {} : mergeAnswers(saved, sending, 0)).length;
}

// ---- where a pin is drawn ----

/**
 * Where a pin may be drawn on what its step or picture is now: {draw, why}. now is {there, rev, hash, marks}, marks
 * being the names of the step's marks. What the reviewer saw (the same hash) gives its exact spot. When it changed, a
 * pin on a mark that is still there at the same version, or on the whole step, gives the mark. Otherwise it's drawn
 * nowhere, and why says so.
 */
function pinPlace(p, now) {
  if (!now.there) return { draw: 'none', why: "This screen isn't in the review any more." };
  if (p.hash === now.hash) return { draw: 'spot', why: p.rev === now.rev ? '' : 'This was written on an earlier version.' };
  if (p.rev === now.rev && (p.mark === '*' || mergeHas(now.marks, p.mark))) return { draw: 'mark', why: 'This screen has changed since.' };
  return { draw: 'none', why: 'This spot changed. Open the current ' + (/^[A-Z]/.test(p.on) ? 'picture.' : 'step.') };
}

/**
 * What a spot or a drag is on: {mark, box}. point is {x, y, w, h}, w and h 0 for a spot, and marks [{name, x, y, w, h,
 * depth}], in the screen's own pixels. It's on the smallest mark that holds all of it, the deepest on a tie, and
 * otherwise on none ('-'). box is in percent of the mark, or of the screen.
 */
function pinFrom(point, marks, screen) {
  var x1 = pinClamp(point.x, screen.w), y1 = pinClamp(point.y, screen.h), x2 = pinClamp(point.x + point.w, screen.w), y2 = pinClamp(point.y + point.h, screen.h);
  var best = null;
  marks.forEach(function (m) {
    if (!(m.w > 0 && m.h > 0) || m.name === '-' || x1 < m.x || y1 < m.y || x2 > m.x + m.w || y2 > m.y + m.h) return;
    var d = best ? m.w * m.h - best.w * best.h : -1;
    if (d < 0 || (d === 0 && m.depth > best.depth)) best = m;
  });
  var of = best || { x: 0, y: 0, w: screen.w, h: screen.h }, box = [(x1 - of.x) / of.w * 100, (y1 - of.y) / of.h * 100];
  if (point.w > 0 || point.h > 0) box.push((x2 - x1) / of.w * 100, (y2 - y1) / of.h * 100);
  return { mark: best ? best.name : '-', box: pinBox(box) };
}

function pinClamp(v, max) {
  return Math.max(0, Math.min(v, max));
}

/** Where a pin's box is in the screen's own pixels: {x, y, w, h}. null when its mark isn't there, or it has no box. */
function pinRect(p, marks, screen) {
  var of = p.mark === '-' ? { x: 0, y: 0, w: screen.w, h: screen.h } : marks.filter(function (m) { return m.name === p.mark; })[0], b = p.box;
  if (!of || !b) return null;
  return { x: of.x + of.w * b[0] / 100, y: of.y + of.h * b[1] / 100, w: b.length > 2 ? of.w * b[2] / 100 : 0, h: b.length > 2 ? of.h * b[3] / 100 : 0 };
}

/** An area with one corner moved by dx and dy percent: at least 2 percent each way, and inside 0 to 100. */
function pinResize(box, handle, dx, dy) {
  function side(from, size, moved, low) {
    var a = pinTenths(from), z = Math.min(1000, a + pinTenths(size)), d = Math.round(moved * 10);
    if (low) { a = Math.max(0, Math.min(a + d, z - 20)); z = Math.max(z, a + 20); }
    else { z = Math.min(1000, Math.max(z + d, a + 20)); a = Math.min(a, z - 20); }
    return [a / 10, (z - a) / 10];
  }
  var x = side(box[0], box[2], dx, handle.charAt(1) === 'w'), y = side(box[1], box[3], dy, handle.charAt(0) === 'n');
  return [x[0], y[0], x[1], y[1]];
}

/**
 * How far to scroll (down is positive) so that a note that was opened is in view between top and bottom: its row with its
 * spot when both fit, else its row, else its text box, and the box's top when not even that fits. Each is {top, bottom},
 * spot may be null.
 */
function pinScroll(row, spot, box, top, bottom) {
  var both = spot ? { top: Math.min(row.top, spot.top), bottom: Math.max(row.bottom, spot.bottom) } : row, list = [both, row, box];
  for (var i = 0; i < list.length; i++) {
    var r = list[i];
    if (r.bottom - r.top > bottom - top) continue;
    return r.top < top ? r.top - top : r.bottom > bottom ? r.bottom - bottom : 0;
  }
  return box.top - top;
}
