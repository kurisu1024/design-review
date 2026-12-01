// The guided mock-up's rules: what a press or a typed value does in a job, where a tag or a pointer goes, and how many
// jobs are left. build.mjs inlines this into a page that has a demo, or a picture with new or changed areas, and tests
// load it with new Function. Plain declarations on purpose: no import or export, and no page elements.

function guideHas(o, key) {
  return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, key);
}

/**
 * How many of a step's actions are done: the leading ones that are. values maps a mark to what is typed or chosen
 * there, and pressed is the marks pressed, in order. type and choose are done when the value, trimmed, is the action's
 * text exactly, and a press when its mark was pressed after the presses before it.
 */
function actionsDone(actions, values, pressed) {
  var n = 0, from = 0, list = actions || [], p = pressed || [];
  for (; n < list.length; n++) {
    var a = list[n];
    if (a.do === 'press') {
      var at = p.indexOf(a.mark, from);
      if (at < 0) break;
      from = at + 1;
    } else if (!guideHas(values, a.mark) || String(values[a.mark]).trim() !== a.text) break;
  }
  return n;
}

/**
 * What a press on a step does: {go, say}. go is the step it leads to, or null to stay. say is what the page tells the
 * reviewer, '' when there is nothing to tell: then a press that stays was the current action, and it is ticked. mark is
 * the pressed element's data-mark and goTo its data-go, '' without one. stepIndex gives the order of this job's steps by
 * id, and pressed is the presses already done on this step.
 */
function onPress(step, values, mark, goTo, stepIndex, pressed) {
  var list = step.actions || [], n = actionsDone(list, values, pressed), now = list[n], last = list[list.length - 1], i;
  if (now && now.do === 'press' && now.mark === mark) return { go: now === last ? step.next : null, say: '' };
  if (goTo && guideHas(stepIndex, goTo) && guideHas(stepIndex, step.id) && stepIndex[goTo] < stepIndex[step.id]) return { go: goTo, say: '' };
  if (!now) return { go: null, say: 'The job is done. Use Back to look again.' };
  var next = String(now.say).replace(/[.\s]+$/, '') + '.';
  for (i = n + 1; i < list.length; i++) if (list[i].do === 'press' && list[i].mark === mark) return { go: null, say: 'Not yet. First: ' + next };
  return { go: null, say: "That isn't part of this job. Next: " + next };
}

var PLACE_GAP = 8;

function placeOver(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Where a tag or a pointer of this size goes beside its target: {x, y}. taken are the tags already placed, avoid the
 * areas it should not cover, and bounds where it may be, the margin around the screen included. order is the sides to
 * try: 'right', 'above', 'left', 'below' and 'margin-left', at the left end of the bounds. It is the first side inside
 * the bounds that covers none of them. When there is none, it is the side that covers fewest of them, and where no side
 * has room, a corner. It never covers the target: when there is no room for that inside the bounds, it goes outside, above.
 */
function place(target, size, taken, avoid, bounds, order) {
  var others = (taken || []).concat(avoid || []), best = null, spots = [], i;
  var right = bounds.x + bounds.w - size.w, bottom = bounds.y + bounds.h - size.h;
  function within(v, from, to) { return Math.max(from, Math.min(v, to)); }
  function hits(x, y) {
    var n = 0, r = { x: x, y: y, w: size.w, h: size.h };
    if (x < bounds.x || y < bounds.y || x > right || y > bottom || placeOver(r, target)) return -1;
    for (var k = 0; k < others.length; k++) if (placeOver(r, others[k])) n++;
    return n;
  }
  function beside(side, along) {
    if (side === 'above' || side === 'below') {
      return { x: within(target.x + (target.w - size.w) * along, bounds.x, right), y: side === 'above' ? target.y - size.h - PLACE_GAP : target.y + target.h + PLACE_GAP };
    }
    return { x: side === 'right' ? target.x + target.w + PLACE_GAP : side === 'left' ? target.x - size.w - PLACE_GAP : bounds.x,
      y: within(target.y + (target.h - size.h) * along, bounds.y, bottom) };
  }
  for (i = 0; i < order.length; i++) {
    var at = beside(order[i], 0.5);
    if (hits(at.x, at.y) === 0) return at;
    spots.push(at);
  }
  function fewest(list) {
    for (var k = 0; k < list.length; k++) {
      var n = hits(list[k].x, list[k].y);
      if (n >= 0 && (!best || n < best.n)) best = { n: n, x: list[k].x, y: list[k].y };
    }
    return best;
  }
  // The sides first, then a place along each of them, then the corners.
  if (!fewest(spots)) {
    spots = [];
    for (i = 0; i < order.length; i++) spots.push(beside(order[i], 0), beside(order[i], 1));
    if (!fewest(spots)) fewest([{ x: right, y: bounds.y }, { x: bounds.x, y: bounds.y }, { x: right, y: bottom }, { x: bounds.x, y: bottom }]);
  }
  return best ? { x: best.x, y: best.y } : { x: within(target.x, bounds.x, right), y: target.y - size.h - PLACE_GAP };
}

/** Whether the arrow keys move between steps with the focus on this element: not in a field, where they move the cursor. */
function arrowsMove(tagName, type) {
  var tag = String(tagName || '').toLowerCase(), t = String(type || '').toLowerCase();
  if (tag === 'textarea' || tag === 'select') return false;
  return tag !== 'input' || t === 'checkbox' || t === 'button' || t === 'submit' || t === 'reset';
}

/** How many jobs are not done yet. done maps a job's id to true once its last step was reached in this browser. */
function jobsLeft(jobs, done) {
  var n = 0, list = jobs || [];
  for (var i = 0; i < list.length; i++) if (!(guideHas(done, list[i].id) && done[list[i].id] === true)) n++;
  return n;
}

var PICTURE_MIN = 900, PICTURE_SIDE = 356;

/**
 * How a picture or a step is laid out in this much room: {beside, pad}. beside is whether what is written about it (panel:
 * there is some) goes beside it and not under it, and pad the room left at each side for its tags (tags: how wide the
 * widest is, 0 for none). Each only while it is still drawn at 900 px or more, or at its full size. full is a step's own
 * width, which it is never drawn over: what is left is room at its sides too. A picture has none.
 */
function pictureRoom(room, panel, tags, full) {
  var least = full > 0 ? Math.min(PICTURE_MIN, full) : PICTURE_MIN, beside = !!panel && room - PICTURE_SIDE >= least, left = beside ? room - PICTURE_SIDE : room;
  var pad = tags > 0 && left - 2 * tags >= least ? tags : 0;
  return { beside: beside, pad: full > 0 && left > full ? Math.max(pad, Math.floor((left - full) / 2)) : pad };
}
