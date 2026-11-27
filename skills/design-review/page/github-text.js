// The GitHub comment a reviewer pastes: a heading, then the page's Copy answers text folded away and indented four
// spaces, so GitHub shows it as written and keeps the DATA line exact. build.mjs inlines this into the page; tests
// load it with new Function. Plain function declaration on purpose: no import or export.
function githubComment(reviewId, name, copyText) {
  var lines = String(copyText).split(/\r?\n/);
  var cards = lines.filter(function (l) { return /^[A-Z]{1,3}[0-9]{1,3}\. /.test(l); }).length;
  return ['**Design review answers from ' + name + '** (review ' + reviewId + ')', '',
    '<details><summary>' + name + "'s answers, " + cards + (cards === 1 ? ' card' : ' cards') + '</summary>', '']
    .concat(lines.map(function (l) { return l ? '    ' + l : ''; }), ['', '</details>']).join('\n');
}
