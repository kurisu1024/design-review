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
