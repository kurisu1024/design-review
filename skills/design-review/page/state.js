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
