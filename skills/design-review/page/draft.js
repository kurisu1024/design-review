// The page's draft: this browser's answers for one reviewer name, with when each one was last edited. build.mjs
// inlines this into the page after merge.js, whose functions it uses; tests load both with new Function. Plain
// declarations on purpose: no import or export.
//
// An entry is {pick, note, rev, t?, u?, s?, stale?}. t is when it was last edited. u means it has not been seen saved
// yet. s is the t it had when it was last sent (markSent); an edit makes a new entry with no s. stale means its pick was hidden because the card changed. An entry with content and neither t nor u was made by a
// 0.3.0 page and counts as not yet sent. An entry taken from saved answers that had no time for it gets t: 0.

var DRAFT_NOTE_MAX = 4000; // Google keeps this many characters of a note

function draftCopy(v) {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

/** Two entries say the same thing: the same pick and note, and the same version when there is a pick. */
function draftSame(a, b) {
  var ap = (a && a.pick) || '', bp = (b && b.pick) || '';
  if (ap !== bp || ((a && a.note) || '') !== ((b && b.note) || '')) return false;
  return !ap || (a.rev || 1) === (b.rev || 1);
}

/** Not yet seen saved: marked u, or made by a 0.3.0 page (content, and neither t nor u). */
function draftUnsent(a) {
  return !!a && typeof a === 'object' && (a.u === true || (!mergeHas(a, 't') && !mergeHas(a, 'u') && mergeHasContent(a)));
}

/** The edit time: now, or just past the previous time when that is later, so an edit always beats what it changed. */
function stamp(prev, now) {
  return Math.min(MERGE_TIME_MAX, Math.max(now, (prev > 0 ? prev : 0) + 1));
}

/** The entry after the controls were read. Only a real change gets a new time and u; otherwise the old entry stays. */
function editEntry(old, next, now) {
  if (draftSame(old, next)) return old || { pick: next.pick || '', note: next.note || '', rev: next.rev || 1 };
  var e = { pick: next.pick || '', note: next.note || '', rev: next.rev || 1, t: stamp(old && old.t, now), u: true };
  if (next.stale) e.stale = true;
  return e;
}

/**
 * A pick made for an older version of its card, or for an option that is gone, is hidden: the reviewer has to choose
 * again. It keeps its time and gets no new one, so it is not sent as a clear of the saved pick.
 */
function draftHideOldPick(a, rev, values) {
  if (!a || !a.pick || ((a.rev || 1) === rev && values.indexOf(a.pick) >= 0)) return;
  a.pick = '';
  a.rev = rev;
  a.stale = true;
}

/** The answers to send: SYS1 with every edit time first, then each entry with content. {} when there is nothing. */
function draftAnswers(draft, ids, browser) {
  var times = {}, out = {}, any = false;
  for (var i = 0; i < ids.length; i++) {
    var a = mergeHas(draft, ids[i]) ? draft[ids[i]] : null;
    if (!a || typeof a !== 'object') continue;
    if (a.t > 0) { times[ids[i]] = a.t; any = true; }
    if (mergeHasContent(a)) { out[ids[i]] = { pick: a.pick || '', note: a.note || '', rev: a.rev || 1 }; any = true; }
  }
  if (!any) return {};
  var answers = { SYS1: { pick: '', note: packTimes(browser, times), rev: 1 } };
  for (var id in out) if (mergeHas(out, id)) answers[id] = out[id];
  return answers;
}

/** The draft after a send: each entry not yet seen saved remembers the time it was sent with, in s. A new copy. */
function markSent(draft) {
  var out = draftCopy(draft) || {};
  for (var id in out) if (mergeHas(out, id) && draftUnsent(out[id])) out[id].s = out[id].t > 0 ? out[id].t : 0;
  return out;
}

/**
 * What Submit counts, for these ids: {changes, waiting}. Both are entries that would be sent (they have content or a
 * time) and are not yet seen saved. A change was never sent, or was edited since (no s, or s is not t). One sent as it
 * stands is waiting to appear. saved is the saved answers when this view can read them, else null. An entry that says
 * the same as the saved copy (draftSame: pick and note, and the card's version when there is a pick) came back the same, so it is neither, whatever its time (an equal entry keeps its
 * later time and stays unsent, so it is left out here, not by changing it).
 */
function sendCounts(draft, ids, saved) {
  var changes = 0, waiting = 0, readable = !!saved && typeof saved === 'object';
  for (var i = 0; i < ids.length; i++) {
    var k = sendKind(draft, ids[i], saved, readable);
    if (k === 'change') changes++;
    else if (k === 'waiting') waiting++;
  }
  return { changes: changes, waiting: waiting };
}

/** One entry for sendCounts: 'change', 'waiting', or '' when it is neither. */
function sendKind(draft, id, saved, readable) {
  var a = mergeHas(draft, id) ? draft[id] : null;
  if (!a || typeof a !== 'object' || !draftUnsent(a) || !(a.t > 0 || mergeHasContent(a))) return '';
  if (readable && draftSame(mergeHas(saved, id) ? saved[id] : null, a)) return '';
  return mergeHas(a, 's') && (a.s > 0 ? a.s : 0) === (a.t > 0 ? a.t : 0) ? 'waiting' : 'change';
}

/**
 * Submit's numbers: {changes, waiting, different, via}. saved is the saved answers when this view can read them, else
 * null. path is where Submit sends ('store', 'google', 'github' or 'copy'), sentHere whether this page sent for this
 * name in this visit. On the store path, an entry sent to the store (via 'store') that the saved copy does not hold is
 * different, not waiting: the store has had it. different is null when nothing was compared, and 0 only once this page
 * sent and nothing is left. via is the way the waiting entries went: 'google', 'github', 'both' or '' (another way, or
 * none).
 */
function sendTally(draft, ids, saved, path, sentHere) {
  var readable = !!saved && typeof saved === 'object', changes = 0, waiting = 0, gone = 0, ways = {};
  for (var i = 0; i < ids.length; i++) {
    var k = sendKind(draft, ids[i], saved, readable), a = k ? draft[ids[i]] : null;
    if (k === 'change') changes++;
    else if (k === 'waiting' && readable && path === 'store' && a.via === 'store') gone++;
    else if (k === 'waiting') { waiting++; ways[typeof a.via === 'string' ? a.via : ''] = true; }
  }
  var different = gone || null;
  if (!gone && readable && sentHere && !waiting && !changes) different = 0;
  var via = ways.google && ways.github ? 'both' : ways.github ? 'github' : ways.google ? 'google' : '';
  return { changes: changes, waiting: waiting, different: different, via: via };
}

/** The entries of the draft a send carried, as they stood: those the answers sent hold, or hold a time for (a clear). */
function sentEntries(draft, ids, answers) {
  var t = readTimes(answers), out = {};
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i];
    if (mergeHas(draft, id) && (mergeHas(answers, id) || (t && mergeHas(t.times, id)))) out[id] = draftCopy(draft[id]);
  }
  return out;
}

/**
 * Marks the entries still as they were sent: log holds, per id, {e: the entry as sent, via: how}. An unsent entry
 * that says the same as e and has its time is marked sent (markSent) with that via, unless it already is. One edited
 * since, or seen saved, is left. Returns {draft, changed}: a new draft when changed, else the one passed in.
 */
function remarkSent(draft, log) {
  if (!draft || !log) return { draft: draft, changed: false };
  var out = null;
  for (var id in log) {
    if (!mergeHas(log, id) || !mergeHas(draft, id)) continue;
    var a = draft[id], e = log[id].e;
    if (!(draftUnsent(a) && draftSame(a, e) && (a.t || 0) === (e.t || 0))) continue;
    if (a.s === (a.t > 0 ? a.t : 0) && a.via === log[id].via) continue;
    out = out || draftCopy(draft);
    out[id] = markSent({ x: a }).x;
    out[id].via = log[id].via;
  }
  return out ? { draft: out, changed: true } : { draft: draft, changed: false };
}

/** A saved answer as a draft entry, with its saved time, or 0. */
function draftFromSaved(a, times, id) {
  var ok = !!a && typeof a === 'object';
  return {
    pick: ok && typeof a.pick === 'string' ? a.pick : '',
    note: ok && typeof a.note === 'string' ? a.note : '',
    rev: ok && typeof a.rev === 'number' && a.rev > 0 ? a.rev : 1,
    t: mergeHas(times, id) ? times[id] : 0
  };
}

/**
 * The saved answers (or null when there are none) taken into the draft, for these ids. Entries not yet sent merge
 * with the saved ones by the merge rule: one equal to the saved one and not later takes its time and is no longer
 * unsent, a newer one stays unsent, and an older one is replaced, its note listed in replaced so the page can show
 * it. An entry seen saved takes the saved one, or is marked unsent when the saved answers no longer mention it or hold
 * an older time for it. With no saved answers, every entry with content is marked unsent.
 */
function adopt(draft, saved, ids) {
  var out = draftCopy(draft) || {}, replaced = [], id, i;
  if (!saved || typeof saved !== 'object') {
    for (id in out) if (mergeHas(out, id) && mergeHasContent(out[id])) out[id].u = true;
    return { draft: out, replaced: replaced };
  }
  var st = readTimes(saved), savedTimes = st ? st.times : {}, unsentTimes = {}, incoming = { SYS1: null };
  for (i = 0; i < ids.length; i++) {
    var e = mergeHas(out, ids[i]) ? out[ids[i]] : undefined;
    if (!draftUnsent(e)) continue;
    if (e.t > 0) unsentTimes[ids[i]] = e.t;
    if (mergeHasContent(e)) incoming[ids[i]] = { pick: e.pick || '', note: e.note || '', rev: e.rev || 1 };
  }
  incoming.SYS1 = { pick: '', note: packTimes('0000000', unsentTimes), rev: 1 };
  var merged = mergeAnswers(saved, incoming, 0);
  for (i = 0; i < ids.length; i++) {
    id = ids[i];
    var a = mergeHas(out, id) ? out[id] : undefined, sa = mergeHas(saved, id) ? saved[id] : undefined;
    var mentioned = mergeHas(saved, id) || mergeHas(savedTimes, id);
    if (!draftUnsent(a)) {
      // A seen entry later than the saved time was undone by a write that raced it (the store has no transactions):
      // it is kept and sent again. Saved answers without SYS1 replace everything, so they win whatever the times.
      if (mentioned && st && a && a.t > (mergeHas(savedTimes, id) ? savedTimes[id] : 0)) a.u = true;
      else if (mentioned) out[id] = draftFromSaved(sa, savedTimes, id);
      else if (mergeHasContent(a)) a.u = true;
      continue;
    }
    if (!mentioned) continue;
    // Equal to the saved one: it takes the saved time, unless its own is later. A later edit that lands on the saved
    // answer stays unsent with its time, so it still beats an older edit another browser has not sent yet.
    if (draftSame(sa, a) && !(a.t > (mergeHas(savedTimes, id) ? savedTimes[id] : 0))) { out[id] = draftFromSaved(sa, savedTimes, id); continue; }
    if (draftSame(mergeHas(merged, id) ? merged[id] : undefined, a)) continue; // the unsent entry is the newer one
    if (a.note && a.note !== ((sa && sa.note) || '')) replaced.push({ id: id, note: a.note });
    out[id] = draftFromSaved(sa, savedTimes, id);
  }
  return { draft: out, replaced: replaced };
}

/**
 * Two copies of one draft, as two tabs of this browser keep them, joined. Per entry the later time wins; on a tie the
 * side with content, then other. A losing note that was not yet sent is listed in replaced.
 */
function joinDrafts(base, other) {
  var out = {}, replaced = [], b = base || {}, o = other || {}, id;
  for (id in b) if (mergeHas(b, id) && !mergeHas(o, id)) out[id] = draftCopy(b[id]);
  for (id in o) {
    if (!mergeHas(o, id)) continue;
    if (!mergeHas(b, id)) { out[id] = draftCopy(o[id]); continue; }
    var x = b[id] || {}, y = o[id] || {}, xt = x.t > 0 ? x.t : 0, yt = y.t > 0 ? y.t : 0;
    var takeBase = xt > yt || (xt === yt && mergeHasContent(x) && !mergeHasContent(y));
    var win = takeBase ? x : y, lose = takeBase ? y : x;
    out[id] = draftCopy(win);
    if (draftUnsent(lose) && lose.note && lose.note !== (win.note || '')) replaced.push({ id: id, note: lose.note });
  }
  return { draft: out, replaced: replaced };
}

/** A snapshot of the saved answers is taken in only when the store confirmed it and no write of this page is pending. */
function shouldAdopt(metadata) {
  return !!metadata && !metadata.fromCache && !metadata.hasPendingWrites;
}

/** The ids whose note is longer than Google keeps. */
function longNotes(answers) {
  var ids = [];
  for (var id in answers) {
    if (!mergeHas(answers, id) || id === 'SYS1') continue;
    var a = answers[id];
    if (a && typeof a.note === 'string' && a.note.length > DRAFT_NOTE_MAX) ids.push(id);
  }
  return ids;
}

/** A reviewer name as the key of its draft and of its saved answers: lowercase words joined by '-', '' for no name. */
function slug(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

/**
 * The name field changed. While a name is being typed ('input') nothing changes, so typing "Samantha" never passes
 * through Sam's draft. When the field is left ('change') the name is set, and the answers made before any name was
 * chosen, the no-name draft, are joined into that name's draft and deleted, the later edit of each card winning. A
 * change from one name to another moves nothing. A losing unsent note is added to replaced, when it is given, as
 * {id, note}, so the page can show it.
 */
function nameEvent(local, type, name, replaced) {
  if (type !== 'change') return local;
  var key = slug(name), none = local.drafts[''], had = slug(local.who);
  local.who = name;
  // Only the first name chosen takes them: from one name to another nothing moves, even when another tab of this
  // browser wrote answers under no name meanwhile.
  if (!key || had || !none || !draftHasContent(none)) return local;
  var j = joinDrafts(local.drafts[key], none);
  local.drafts[key] = j.draft;
  delete local.drafts[''];
  if (replaced) for (var i = 0; i < j.replaced.length; i++) replaced.push(j.replaced[i]);
  return local;
}

/**
 * Whether the page asks who the reviewer is: on the first visit, and not once a name is chosen or Just reading was
 * pressed (local.reading). Both are kept in browser storage, so a reload does not ask again.
 */
function needsName(local) {
  return !(local && (slug(local.who) || local.reading === true));
}

function draftHasContent(d) {
  for (var id in d) if (mergeHas(d, id) && mergeHasContent(d[id])) return true;
  return false;
}

function draftJson(v) {
  return JSON.stringify(v === undefined ? null : v);
}

/**
 * This tab's drafts after taking in the copy in browser storage, as another tab of this browser may have written it.
 * seen is the drafts as this tab last wrote or read them there. Per entry, three ways: one the other tab did not change
 * keeps this tab's; one it changed is joined with this tab's by joinDrafts, or taken when this tab has none; and one it
 * took away (a draft moved to a name) is dropped, unless this tab changed it since. So a moved draft never comes back.
 * Returns {drafts, changed: names whose draft changed, replaced: [{name, id, note}]}. A losing note is listed only when
 * both tabs changed it: otherwise one was made from the other.
 */
function joinStoredDrafts(drafts, seen, stored) {
  var out = draftCopy(drafts) || {}, s = stored || {}, w0 = seen || {}, names = {}, changed = [], replaced = [], n;
  for (n in s) if (mergeHas(s, n)) names[n] = 1;
  for (n in w0) if (mergeHas(w0, n)) names[n] = 1;
  for (n in names) {
    if (!mergeHas(names, n)) continue;
    var was = mergeHas(w0, n) ? w0[n] : undefined, theirs = mergeHas(s, n) ? s[n] : undefined;
    var ours = mergeHas(out, n) ? out[n] : undefined;
    if (draftJson(theirs) === draftJson(was)) continue;
    var w = was || {}, t = theirs || {}, o = ours || {}, next = {}, ids = [], seenId = {}, k, i;
    [o, t, w].forEach(function (d) { for (var id in d) if (mergeHas(d, id) && !seenId[id]) { seenId[id] = 1; ids.push(id); } });
    for (i = 0; i < ids.length; i++) {
      k = ids[i];
      var wi = mergeHas(w, k) ? w[k] : undefined, ti = mergeHas(t, k) ? t[k] : undefined, oi = mergeHas(o, k) ? o[k] : undefined;
      if (draftJson(ti) === draftJson(wi)) { if (oi !== undefined) next[k] = oi; continue; }
      if (ti === undefined) { if (oi !== undefined && draftJson(oi) !== draftJson(wi)) next[k] = oi; continue; }
      if (oi === undefined) { next[k] = draftCopy(ti); continue; }
      var j = joinDrafts({ x: oi }, { x: ti });
      next[k] = j.draft.x;
      if (j.replaced.length && draftJson(oi) !== draftJson(wi)) replaced.push({ name: n, id: k, note: j.replaced[0].note });
    }
    // Nothing left, and one side has no draft for this name: there is none.
    if (!Object.keys(next).length && (ours === undefined || theirs === undefined)) {
      if (ours !== undefined) { delete out[n]; changed.push(n); }
      continue;
    }
    if (draftJson(next) !== draftJson(ours)) { out[n] = next; changed.push(n); }
  }
  return { drafts: out, changed: changed, replaced: replaced };
}
