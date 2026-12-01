// The page's draft: this browser's answers for one reviewer name, with when each one was last edited. build.mjs
// inlines this into the page after merge.js, whose functions it uses; tests load both with new Function. Plain
// declarations on purpose: no import or export.
//
// An entry is {pick, note, rev, t?, u?, stale?}. t is when it was last edited. u means it has not been seen saved yet.
// stale means its pick was hidden because the card changed. An entry with content and neither t nor u was made by a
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
 * with the saved ones by the merge rule: one equal to the saved one takes its time and is no longer unsent, a newer
 * one stays unsent, and an older one is replaced, its note listed in replaced so the page can show it. An entry seen
 * saved takes the saved one, or is marked unsent when the saved answers no longer mention it or hold an older time
 * for it. With no saved answers, every entry with content is marked unsent.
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
    if (draftSame(sa, a)) { out[id] = draftFromSaved(sa, savedTimes, id); continue; }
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
