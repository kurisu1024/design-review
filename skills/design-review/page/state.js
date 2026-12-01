// Each person's part, and where a card stands. build.mjs inlines this into the page and loads it for round, and tests
// load it with new Function, so the page and round apply one rule. Plain declarations on purpose: no import or
// export, and no page elements.

/**
 * What a reviewer is asked for: {asks: 'all' | 'screens', line}. A person with no part, or not on the review, is
 * asked for all of it. line is the review's one sentence for them, '' when there is none.
 */
function partOf(d, name) {
  var parts = d && d.parts && typeof d.parts === 'object' ? d.parts : null;
  var p = parts && Object.prototype.hasOwnProperty.call(parts, name) ? parts[name] : null;
  return { asks: p && p.asks === 'screens' ? 'screens' : 'all', line: p && typeof p.line === 'string' ? p.line : '' };
}

/**
 * Where a card stands. people is [{slug, name, counts}], docs each person's saved record by slug. Only a person who
 * counts blocks or tips a card: one asked for the screens only (counts false) is never waited on and their pick is
 * left out. A card is agreed when everyone who counts picks the same option and it is not an open one. Not agreed
 * when two of them differ, or all pick an open option. Waiting while anyone who counts has no current pick: none, a
 * pick for an older version of the card (stale), or a pick that is no longer an option.
 */
function cardState(card, people, docs) {
  var waiting = [], stale = [], picks = {}, rev = card.rev || 1;
  var option = function (v) {
    for (var i = 0; i < card.options.length; i++) if ((card.options[i].value || card.options[i].label) === v) return card.options[i];
    return null;
  };
  for (var i = 0; i < people.length; i++) {
    var p = people[i];
    if (p.counts === false) continue;
    var doc = docs && Object.prototype.hasOwnProperty.call(docs, p.slug) ? docs[p.slug] : null;
    var a = doc && doc.answers && typeof doc.answers === 'object' ? doc.answers[card.id] : null;
    if (!a || !a.pick) { waiting.push(p.name); continue; }
    if ((a.rev || 1) !== rev || !option(a.pick)) { stale.push(p.name); waiting.push(p.name); continue; }
    (picks[a.pick] = picks[a.pick] || []).push(p.name);
  }
  var vals = Object.keys(picks), s;
  if (vals.length > 1) s = 'open';
  else if (waiting.length) s = 'waiting';
  else if (vals.length === 1) s = option(vals[0]).open ? 'open' : 'agreed';
  else s = 'waiting';
  return { s: s, waiting: waiting, stale: stale, picks: picks };
}

function submitPlural(n, word) {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

/**
 * What Submit reads and whether it is on. path is where answers go: 'store', 'google', 'github' or 'copy'. changes are
 * entries never sent or edited since, waiting are ones sent and not yet seen saved, different is the number the saved
 * copy holds differently after a store save (null when nothing was compared, 0 when it was and nothing differs). link
 * is the Google link: 'ok', 'preparing', 'toolong', 'longnote' or null. 'preparing' says nothing: the link is made
 * again after each keystroke, and a press that comes too early is told by the press. canSee is false where the page cannot read
 * the saved copy. via is the way the waiting answers went ('google', 'github', 'both'), named where the view can't
 * see them saved; without it, the way Submit sends. altHint is the page's other way to send, said when the link is too long, so a plain page need not
 * hold that way's name here. named, storageOk and canSee are only false when they are false. Returns {label, on, line}.
 * A blocked browser store is always said, after the other line. It is never off while something might be unsaved, and
 * Copy answers, the way to send where there is no other, is never off.
 */
function submitState(o) {
  var changes = o.changes > 0 ? o.changes : 0, waiting = o.waiting > 0 ? o.waiting : 0;
  var different = o.different > 0 ? o.different : 0, copy = o.path === 'copy', gh = o.path === 'github';
  var alt = typeof o.altHint === 'string' ? o.altHint : '';
  // With no way to send, nothing sent elsewhere is known to be saved: it is one more to copy.
  if (copy) { changes += waiting; waiting = 0; different = 0; }
  if (o.busy) return { label: 'Saving', on: true, line: '' };
  var label, line = '', on;
  var keep = o.storageOk === false ? 'This browser is not keeping your answers.' : '';
  // The page tells a reader to press Copy answers, so that is its name, and copying is always safe: it is never off.
  // How many answers are not sent anywhere is said in the line.
  if (copy) {
    label = 'Copy answers'; on = true;
    if (o.named === false && changes) line = 'Choose your name first.';
    else if (changes) line = submitPlural(changes, 'change') + ' to copy.';
    if (keep) line = line ? line + ' ' + keep : keep;
    return { label: label, on: on, line: line };
  }
  if (changes) label = 'Submit ' + submitPlural(changes, 'change') + (gh ? ' on GitHub' : '');
  else if (waiting || different) label = 'Send again' + (gh ? ' on GitHub' : '');
  else label = 'Nothing to send yet';
  on = !!(changes || waiting || different);
  // Where the view can't show the saved copy, the line names the way the waiting answers went: via is 'google',
  // 'github' or 'both', and otherwise the way Submit sends.
  var via = o.via === 'google' || o.via === 'github' || o.via === 'both' ? o.via : gh ? 'github' : 'google';
  var check = via === 'both' ? "Google's tab said Saved and that your comment is on the issue." : via === 'github' ? 'your comment is on the issue.' : "Google's tab said Saved.";
  if (o.named === false && on) line = 'Choose your name first.';
  else if (o.path === 'google' && (changes || waiting) && o.link === 'toolong') line = 'Too long to send this way.' + (alt ? ' ' + alt : '');
  else if (o.path === 'google' && (changes || waiting) && o.link === 'longnote') line = 'A note is too long to send this way. Shorten it.' + (alt ? ' ' + alt : '');
  else if (different) line = 'The saved copy is different from yours.' + (changes ? '' : ' Press Send again.');
  else if (waiting) {
    var first = changes ? 'Earlier changes were sent. ' : 'Sent. ';
    if (o.canSee === false) line = first + "This view can't show saved answers, so check that " + check;
    else line = first + 'Waiting to appear';
  }
  else if (o.different === 0 && !on) line = 'Saved';
  if (keep) line = line ? line + (/[.!?]$/.test(line) ? ' ' : '. ') + keep : keep;
  return { label: label, on: on, line: line };
}

/**
 * How many items the reviewer still has to do on each tab: cards with no pick yet (none at all when asks is
 * 'screens', since those decisions are for the others) and screens with no note yet. cards and screens are lists of
 * {id}, screens may be null, draft holds the reviewer's entries by id.
 */
function tabCounts(cards, screens, draft, asks, jobs, done) {
  var mine = function (id) {
    return draft && typeof draft === 'object' && Object.prototype.hasOwnProperty.call(draft, id) && draft[id] && typeof draft[id] === 'object' ? draft[id] : null;
  };
  var decisions = 0, shots = 0, i, a;
  if (asks !== 'screens') {
    for (i = 0; cards && i < cards.length; i++) { a = mine(cards[i].id); if (!a || !a.pick) decisions++; }
  }
  for (i = 0; screens && i < screens.length; i++) { a = mine(screens[i].id); if (!a || !a.note) shots++; }
  var out = { decisions: decisions, screens: shots };
  // jobs are a demo's, and done the ones finished in this browser (jobsLeft in the demo's own rules).
  if (jobs) out.mockup = jobsLeft(jobs, done);
  return out;
}

/**
 * What the button on Start reads. own is the tab it leads to, 'decisions', 'screens' or 'mockup', counts is what tabCounts
 * returns, and named is whether a name is chosen: with none, or with nothing left to do there, it gives no number.
 */
function startGo(own, counts, named) {
  if (own === 'mockup') return 'Go to the mock-up';
  var n = named ? counts[own] : 0;
  if (!n) return own === 'screens' ? 'Go to Screens' : 'Go to Decisions';
  return 'Go to the ' + submitPlural(n, own === 'screens' ? 'screen' : 'decision');
}

/** Whether this name has left Start on this review, in this browser: its own mark in begun, exactly true. */
function begunBy(begun, key) {
  return !!key && !!begun && typeof begun === 'object' && Object.prototype.hasOwnProperty.call(begun, key) && begun[key] === true;
}

/** Every mark that is true in either, as a new object. Two tabs of one browser keep each other's marks with it. */
function joinBegun(a, b) {
  var out = {};
  [a, b].forEach(function (m) {
    if (m && typeof m === 'object') Object.keys(m).forEach(function (k) { if (begunBy(m, k)) out[k] = true; });
  });
  return out;
}

/**
 * The names of the people who left a pick or a note on this id, in the order of people. SYS1 holds only times and is
 * never an answer, and a record with only a time for the id has nothing there. An entry with picked has a pick that was
 * left out of the page. docs is each person's saved record by slug.
 */
function whoLeft(id, people, docs) {
  var names = [], has = Object.prototype.hasOwnProperty;
  if (id === 'SYS1') return names;
  for (var i = 0; i < people.length; i++) {
    var doc = docs && has.call(docs, people[i].slug) ? docs[people[i].slug] : null;
    var ans = doc && doc.answers && typeof doc.answers === 'object' && has.call(doc.answers, id) ? doc.answers[id] : null;
    if (ans && ((typeof ans.pick === 'string' && ans.pick) || (typeof ans.note === 'string' && ans.note) || ans.picked === true)) names.push(people[i].name);
  }
  return names;
}

/**
 * Which tab an address opens, and the element on it to go to. hash is the address's #part ('' when there is none),
 * known maps each element id on the page to the tab it is on, and defaultTab is the tab to open otherwise. #start,
 * #decisions and #screens name their tab and win over an element with that id, with nothing to go to. A tab name
 * counts only where the page has that tab: it is the default, or some element is on it. Returns {tab, target}, target
 * '' when there is none.
 */
function route(hash, known, defaultTab) {
  var has = Object.prototype.hasOwnProperty, id = String(hash == null ? '' : hash).replace(/^#/, ''), tabs = {};
  try { id = decodeURIComponent(id); } catch (e) {}
  tabs[defaultTab] = true;
  for (var k in known) if (has.call(known, k)) tabs[known[k]] = true;
  if ((id === 'start' || id === 'decisions' || id === 'screens' || id === 'mockup' || id === 'comments') && tabs[id] === true) return { tab: id, target: '' };
  if (id && known && has.call(known, id)) return { tab: known[id], target: id };
  // A step of the mock-up. Whether it is still there is the page's to say.
  var step = /^mockup(-(.+))$/.exec(id);
  if (step && tabs.mockup === true) return { tab: 'mockup', target: step[2] };
  return { tab: defaultTab, target: '' };
}

/**
 * Whether the bar at the bottom of the window steps aside: while a field that takes typing has the focus on a touch
 * screen (coarse is the pointer: coarse media query), where the phone's keyboard is likely open. tag and type are the
 * focused element's tagName and type. A field that takes no typing (an option, a checkbox, a button) leaves it be.
 */
function barAway(coarse, tag, type) {
  if (!coarse) return false;
  var t = String(tag || '').toUpperCase();
  if (t === 'TEXTAREA') return true;
  return t === 'INPUT' && /^(|text|search|email|url|tel|password|number)$/.test(String(type || '').toLowerCase());
}

/** Whether this saved record is a submission: a pick, of any version, on at least one of these cards. */
function hasSubmitted(cards, doc) {
  var ans = doc && doc.answers && typeof doc.answers === 'object' ? doc.answers : null, has = Object.prototype.hasOwnProperty;
  for (var i = 0; ans && i < cards.length; i++) {
    var a = has.call(ans, cards[i].id) ? ans[cards[i].id] : null;
    if (a && typeof a.pick === 'string' && a.pick) return true;
  }
  return false;
}

/**
 * Whether other people's picks are hidden: on a blind review, until everyone who counts and is on the review has
 * submitted, or its owner shows them (reveal). people is [{slug, name, counts}], docs each person's saved record by slug.
 */
function picksHidden(d, people, docs) {
  if (d.blind !== true || d.reveal === true) return false;
  var cards = [];
  d.groups.forEach(function (g) { cards = cards.concat(g.cards); });
  return people.some(function (p) {
    var doc = docs && Object.prototype.hasOwnProperty.call(docs, p.slug) ? docs[p.slug] : null;
    return p.counts !== false && d.reviewers.indexOf(p.name) >= 0 && !hasSubmitted(cards, doc);
  });
}

/** Names in a sentence: Sam, Sam and Alex, or Sam, Alex and Kim. */
function nameList(names) {
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/** What hidden picks wait for: Sam has submitted, Sam and Alex have both submitted, or Sam, Alex and Kim have all submitted. */
function waitsFor(names) {
  return nameList(names) + (names.length === 1 ? ' has' : names.length === 2 ? ' have both' : ' have all') + ' submitted';
}
