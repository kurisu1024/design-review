#!/usr/bin/env node
// Design review page tools. No dependencies. Every command reads the same review.json:
//   node build.mjs build    <review.json> -o <page.html> [--addendum "Title=file.md"]... [--previous <folder of the last publish>] [--answers <answers dir>] [--aside <folder>]...
//   node build.mjs markdown <review.json> -o <comment.md> [--mention @login] [--page-url <url>] [--addendum "Title=file.md"]...
//   node build.mjs round    <review.json> <answers dir or .json> [-o <round.md>] [--round <n>] [--show]
//   node build.mjs enter    <review.json> <pasted.txt> --name <First name> -o <reviewer.json> [--page <answers dir>]
//   node build.mjs github   <review.json> <comments.json> -o <dir> [--page <answers dir>]
//   node build.mjs invite   <review.json> --name <First name> --login <GitHub login>
//   node build.mjs revoke   <review.json> --login <GitHub login>
// `build` and `markdown` refuse a review.json that breaks the contract (see check()). `round` tallies the reviewers'
// answers read from the page's database and says where each card stands, by cardState() in state.js, the rule the page
// applies too (build inlines it). `enter` turns a reviewer's pasted Copy answers text into the
// document the page would have saved, for a reviewer whose view could not save. `github` does the same for answers
// posted as comments on the design issue, counting only listed reviewers' own comments.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDemo, sincePublish, DEMO_PATH } from './demo-check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const die = (msg) => { console.error(msg); process.exit(1); };
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const optValue = (o) => o.value || o.label;
// The merge rule (merge.js), shared with the page and the Google script. SYS ids are kept for the page's own entries.
const { readTimes, mergeRecord, mergeTimeOf } = new Function(readFileSync(join(here, 'merge.js'), 'utf8') + '\nreturn { readTimes: readTimes, mergeRecord: mergeRecord, mergeTimeOf: mergeTimeOf };')();
// Each person's part and where a card stands (state.js), shared with the page.
export const { partOf, cardState, hasSubmitted, picksHidden, waitsFor } = new Function(readFileSync(join(here, 'state.js'), 'utf8') + '\nreturn { partOf: partOf, cardState: cardState, hasSubmitted: hasSubmitted, picksHidden: picksHidden, waitsFor: waitsFor };')();
// What a pin is (pins.js), shared with the page.
const { isPin, pinRead, pinPlace } = new Function(readFileSync(join(here, 'merge.js'), 'utf8') + readFileSync(join(here, 'pins.js'), 'utf8') + '\nreturn { isPin: isPin, pinRead: pinRead, pinPlace: pinPlace };')();
const PINS_ANSWERS_MAX = 159; // so two full browsers of one person, at least 20 pins each, fit in ANSWERS_MAX
const GENERAL = 'GEN1'; // a person's general comment, in a review with comments
const ASIDE = 'aside.json'; // beside the records: the pins that could not be read, by person
const screensOnly = (d, name) => partOf(d, name).asks === 'screens';
const PART_LINE_MAX = 200;
const SYS_ID = /^SYS[0-9]+$/;
const ANSWERS_MAX = 199; // the Google script keeps 200 answers, and SYS1 is one of them
const ISSUE_URL = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/[0-9]+$/;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
// The word a review uses for a job of its mock-up, such as "use case": lowercase, as it reads inside a sentence.
const NOUN = /^[a-z](?:[a-z0-9-]| (?=[a-z0-9-])){0,29}$/;
// Each place the page shows the word job, as the template and guide.js write it, and the same with a review's noun.
// Code names (the view 'job', the classes) aren't here: they stay. Every pair must be found, or the build stops.
const nounText = (one, many) => {
  const cap = (w) => w[0].toUpperCase() + w.slice(1);
  return [["'About this job'", `'About this ${one}'`], ["'All jobs'", `'All ${many}'`], ["'Jobs'", `'${cap(many)}'`],
    ["'Open this job'", `'Open this ${one}'`], ["'Open this job: '", `'Open this ${one}: '`], ["'Go on with the job'", `'Go on with the ${one}'`],
    ["'Start the job'", `'Start the ${one}'`], ["'Job '+(M.job+1)", `'${cap(one)} '+(M.job+1)`], ["'Job done.'", `'${cap(one)} done.'`],
    ["'The job is done. '", `'The ${one} is done. '`], ["'Next job: '", `'Next ${one}: '`], ["'Start the job again'", `'Start the ${one} again'`],
    ["'The job is done. Use Back to look again.'", `'The ${one} is done. Use Back to look again.'`],
    ['"That isn\'t part of this job. Next: "', `"That isn't part of this ${one}. Next: "`]];
};
// A reviewer's GitHub login, and the reviewer a login belongs to. Logins compare without regard to case.
export const loginOf = (d, name) => (d.github && Object.hasOwn(d.github, name) ? d.github[name] : null);
export const nameOfLogin = (d, login) => Object.entries(d.github || {}).find(([, l]) => String(l).toLowerCase() === String(login || '').toLowerCase())?.[0] ?? null;

function args(argv) {
  const out = { _: [], addendum: [], aside: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o') out.o = argv[++i];
    else if (a === '--addendum') out.addendum.push(argv[++i]);
    else if (a === '--mention') out.mention = argv[++i];
    else if (a === '--page-url') out.pageUrl = argv[++i];
    else if (a === '--previous') out.previous = argv[++i];
    else if (a === '--show') out.show = true;
    else if (a === '--aside') out.aside.push(argv[++i]);
    else if (a === '--answers') out.answers = argv[++i];
    else if (a === '--round') out.round = argv[++i];
    else if (a === '--name') out.name = argv[++i];
    else if (a === '--page') out.page = argv[++i];
    else if (a === '--login') out.login = argv[++i];
    else out._.push(a);
  }
  return out;
}

function load(path) {
  if (!path || !existsSync(path)) die(`No review file at ${path}`);
  let d;
  try { d = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { die(`${path} is not valid JSON: ${e.message}`); }
  return d;
}

// The contract. Every miss is listed, then the command stops. With `base`, the folder review.json is in, each screen's
// image file must also be there, and the demo's files are read; only `build` needs them, so the other commands check the
// fields alone. `found` gets the demo, for the page.
function check(d, base, found = {}) {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  const text = (v, where) => { if (typeof v === 'string' && /<\/?[a-z][^>]*>/i.test(v)) bad.push(`${where}: plain text only (use **bold** and \`code\`), found an HTML tag`); };
  const walk = (v, where) => {
    if (typeof v === 'string') text(v, where);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (k !== 'markdown') walk(x, `${where}.${k}`); });
  };
  need(/^[a-z0-9][a-z0-9-]*$/.test(d.id || ''), 'id: lowercase letters, digits and hyphens, e.g. "issue-4202"');
  const words = String(d.title || '').trim().split(/\s+/).filter(Boolean).length;
  need(words >= 2 && words <= 4, 'title: two to four words (it is the browser tab name); put the long form in "heading"');
  need(d.meta, 'meta: one line saying project, issue, whose design, date');
  need(d.lede, 'lede: the outcome in two or three sentences');
  need(Array.isArray(d.reviewers) && d.reviewers.length >= 1, 'reviewers: the first names of the people who must agree');
  need(new Set((d.reviewers || []).map(slug)).size === (d.reviewers || []).length, 'reviewers: two names collapse to the same key');
  need(Array.isArray(d.plan) && d.plan.length >= 2, 'plan: the steps from here to building, at least two');
  need(d.rollout && Array.isArray(d.rollout.columns) && Array.isArray(d.rollout.rows) && d.rollout.rows.length >= 1, 'rollout: the pull request split table (columns, rows)');
  need(d.runbook && Array.isArray(d.runbook.steps) && d.runbook.steps.length >= 1, 'runbook: steps to switch it on and check it');
  need(d.how && d.how.intro, 'how.intro: who reviewed and in how many rounds');
  need(d.how && Array.isArray(d.how.unverified), 'how.unverified: what could not be verified (an empty list must be a deliberate [])');
  need(Array.isArray(d.groups) && d.groups.length >= 1, 'groups: at least one group of cards');
  need(d.submitUrl == null || httpsAddress(d.submitUrl), 'submitUrl: an https address (the Google submit address), or leave the field out');
  need(d.designUrl == null || httpsAddress(d.designUrl), 'designUrl: an https address (the current design page), or leave the field out');
  need(d.issueUrl == null || (typeof d.issueUrl === 'string' && ISSUE_URL.test(d.issueUrl)), "issueUrl: the design issue's address, https://github.com/<owner>/<repo>/issues/<n>, or leave the field out");
  if (d.github != null) {
    if (!d.github || typeof d.github !== 'object' || Array.isArray(d.github)) bad.push("github: maps a reviewer's first name to their GitHub login");
    else {
      const seen = new Set();
      for (const [name, login] of Object.entries(d.github)) {
        need((d.reviewers || []).includes(name), `github: ${name} is not on reviewers`);
        need(typeof login === 'string' && LOGIN.test(login), `github: ${login} is not a GitHub login`);
        const k = String(login).toLowerCase();
        need(!seen.has(k), `github: two reviewers share the login ${login}`); seen.add(k);
      }
    }
  }
  need(d.pins === undefined || d.pins === true, 'pins: true or left out');
  for (const k of ['comments', 'blind', 'reveal']) need(d[k] === undefined || d[k] === true, `${k}: true or left out`);
  need(d.pins !== true || d.screens != null || d.demo != null, 'pins need screens or a demo');
  if (d.pins === true) for (const r of d.reviewers || []) need(slug(r) !== 'aside', `reviewers: "${r}" is the name of a file this keeps, in a review that takes pins`);
  if (d.parts != null) checkParts(d, need);
  if (d.start != null) {
    if (!d.start || typeof d.start !== 'object' || Array.isArray(d.start)) bad.push('start: an object with "what", and optional "settled" and "changed" lists');
    else {
      need(typeof d.start.what === 'string' && d.start.what.trim(), 'start.what: one paragraph, what this is and whether it exists today');
      for (const k of ['settled', 'changed']) need(d.start[k] == null || (Array.isArray(d.start[k]) && d.start[k].every((x) => typeof x === 'string')), `start.${k}: a list of plain text, or leave the field out`);
    }
  }
  const ids = new Set();
  for (const g of d.groups || []) {
    need(g.id && g.title, 'a group needs id and title');
    need(g.kind === 'change' || g.kind === 'decide', `group ${g.id}: kind is "change" or "decide"`);
    need(Array.isArray(g.cards) && g.cards.length >= 1, `group ${g.id}: at least one card`);
    for (const c of g.cards || []) {
      const w = `card ${c.id || '(no id)'}`;
      need(/^[A-Z]{1,3}[0-9]{1,3}$/.test(c.id || ''), `${w}: id like C1 or D10`);
      need(!SYS_ID.test(c.id || ''), `${w}: SYS ids are kept for the page`);
      need(!(d.pins === true && isPin(c.id)), `${w}: "${c.id}" is a pin's id`);
      need(!(d.comments === true && c.id === GENERAL), `${w}: "${GENERAL}" is the general comment's id`);
      need(!ids.has(c.id), `${w}: id used twice`); ids.add(c.id);
      need(c.title, `${w}: title (a short statement; "heading" may hold the question form)`);
      need(c.design || c.found, `${w}: at least one of design, found`);
      need(Array.isArray(c.options) && c.options.length >= 2, `${w}: at least two options`);
      const vals = (c.options || []).map(optValue);
      need(new Set(vals).size === vals.length, `${w}: two options share a value`);
      need((c.options || []).filter((o) => o.recommended).length <= 1, `${w}: more than one option marked recommended`);
      need((c.options || []).every((o) => o.label), `${w}: every option needs a label`);
      if (g.kind === 'change') need((c.options || []).some((o) => o.open), `${w}: a change card needs a "Discuss" option with "open": true`);
      need(c.rev == null || (Number.isInteger(c.rev) && c.rev >= 1), `${w}: rev is a whole number from 1`);
    }
  }
  checkContext(d, need);
  if (d.screens != null) checkScreens(d.screens, ids, base, need, d);
  if (d.demo != null) {
    if (base) { Object.assign(found, checkDemo(d, base)); bad.push(...found.faults); }
    else need(d.demo === 'demo/demo.json', DEMO_PATH);
  }
  if (d.noun !== undefined) {
    const n = d.noun;
    if (!n || typeof n !== 'object' || Array.isArray(n) || Object.keys(n).some((k) => k !== 'one' && k !== 'many')) bad.push('noun: {"one": "use case", "many": "use cases"}, or left out');
    else for (const k of ['one', 'many']) need(typeof n[k] === 'string' && NOUN.test(n[k]), `noun.${k}: lowercase letters, digits, spaces and hyphens, starting with a letter, at most 30 characters`);
    need(d.demo != null, "noun: the word for a mock-up's jobs needs a demo");
  }
  const answerable = (d.groups || []).reduce((n, g) => n + (Array.isArray(g?.cards) ? g.cards.length : 0), 0) + (Array.isArray(d.screens?.items) ? d.screens.items.length : 0) + (d.comments === true ? 1 : 0);
  need(answerable <= ANSWERS_MAX, `cards and screens: at most ${ANSWERS_MAX}, because the Google path keeps 200 answers`);
  need(d.pins !== true || answerable <= PINS_ANSWERS_MAX, `at most ${PINS_ANSWERS_MAX} cards and screens in a review that takes pins`);
  walk(d, 'review');
  if (bad.length) die(`review.json breaks the page contract:\n- ${bad.join('\n- ')}`);
  return [...ids];
}

// What each reviewer is asked for: {"<reviewer>": {"asks": "all" | "screens", "line"?}}. A person asked for the
// screens only never counts toward a card, so a review needs screens for that part, and someone who counts.
function checkParts(d, need) {
  const p = d.parts;
  if (!p || typeof p !== 'object' || Array.isArray(p)) return need(false, 'parts: maps a reviewer\'s first name to {"asks": "all" or "screens", "line": "..."}');
  for (const [name, x] of Object.entries(p)) {
    need((d.reviewers || []).includes(name), `parts: ${name} is not on reviewers`);
    const asks = x && typeof x === 'object' ? x.asks : undefined;
    need(asks === 'all' || asks === 'screens', `parts.${name}.asks: "all" or "screens"`);
    if (asks === 'screens') need(d.screens != null || (d.demo != null && d.pins === true), `parts.${name}.asks is "screens", but the review has no screens`);
    const line = x && typeof x === 'object' ? x.line : undefined;
    need(line == null || (typeof line === 'string' && line.length <= PART_LINE_MAX), `parts.${name}.line: plain text, at most ${PART_LINE_MAX} characters`);
  }
  need(!(d.reviewers || []).length || !(d.reviewers || []).every((r) => screensOnly(d, r)), 'parts: nobody counts; at least one reviewer must be asked for "all"');
}

// What a reviewer reads before the questions: the problem, the proposal in named parts, and on each card the parts it
// is about. All or none: a review with any of them has all of them, on every card. One with none is from before them.
const PROBLEM_MAX = 600, PARTS_MAX = 8, NAME_MAX = 40, TEXT_MAX = 300;
const hasContext = (d) => !!d.start?.problem;
function checkContext(d, need) {
  const start = d.start && typeof d.start === 'object' ? d.start : {};
  const cards = (Array.isArray(d.groups) ? d.groups : []).flatMap((g) => (Array.isArray(g?.cards) ? g.cards : []));
  if (start.problem == null && start.proposal == null && cards.every((c) => c?.about == null)) return;
  const filled = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
  need(filled(start.problem, PROBLEM_MAX), `start.problem: text, at most ${PROBLEM_MAX} characters: who has the problem, and what they can't do today`);
  const parts = Array.isArray(start.proposal) ? start.proposal : [];
  need(parts.length >= 1 && parts.length <= PARTS_MAX, 'start.proposal: one to eight parts, each {"name", "text"}');
  const keys = new Set(), names = new Set();
  parts.forEach((x, i) => {
    const w = `start.proposal[${i}]`;
    need(filled(x?.text, TEXT_MAX), `${w}: text, at most ${TEXT_MAX} characters`);
    if (!filled(x?.name, NAME_MAX)) return need(false, `${w}: name, at most ${NAME_MAX} characters`);
    const key = x.name.trim().toLowerCase();
    need(!keys.has(key), `start.proposal: two parts share the name "${x.name.trim()}"`);
    keys.add(key); names.add(x.name);
  });
  for (const c of cards) {
    const w = `card ${c?.id || '(no id)'}: about`;
    if (!Array.isArray(c?.about) || !c.about.length) { need(false, `${w}: the proposal parts this card is about, one or more names from start.proposal`); continue; }
    const used = new Set();
    for (const n of c.about) {
      need(names.has(n), `${w} names ${JSON.stringify(n)}, which is not in start.proposal`);
      need(!used.has(n), `${w} names ${JSON.stringify(n)} twice`); used.add(n);
    }
  }
}
function noContext(d) {
  if (!hasContext(d)) console.log('NO CONTEXT: this review has no start.problem, start.proposal and about. A new review is not published without them.');
}

// A screen takes a note, never a pick. Its note is stored in the reviewer's answers under the screen's id, so screen ids
// and card ids share one namespace and follow the card id pattern (the Google script keeps only ids of that shape).
// An image is a relative path from the folder review.json is in, and the page is published with each image as a file
// at that same path.
const SCREEN_ID = /^[A-Z]{1,3}[0-9]{1,3}$/;
const SCREEN_NOTE_MAX = 4000;
const IMAGE_PATH = /^[A-Za-z0-9_][A-Za-z0-9._/-]*$/;
function checkScreens(s, cardIds, base, need, d) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return need(false, 'screens: an object with "items", one per frame of the design');
  if (!Array.isArray(s.items) || !s.items.length) return need(false, 'screens.items: at least one screen');
  const ids = new Set();
  for (const x of s.items) {
    const w = `screen ${x?.id || '(no id)'}`;
    need(SCREEN_ID.test(x?.id || ''), `${w}: an id like F1 or SC12 (one to three capital letters, then one to three digits)`);
    need(!SYS_ID.test(x?.id || ''), `${w}: SYS ids are kept for the page`);
    need(!(d.comments === true && x?.id === GENERAL), `${w}: "${GENERAL}" is the general comment's id`);
    need(!(d.pins === true && isPin(x?.id)), `${w}: "${x?.id}" is a pin's id`);
    need(!ids.has(x?.id), `${w}: id used twice`); ids.add(x?.id);
    need(!cardIds.has(x?.id), `${w}: ${x?.id} is also a card id; a screen's note is stored under its id, so the two must differ`);
    need(typeof x?.title === 'string' && x.title.trim(), `${w}: title`);
    need(x?.caption == null || typeof x.caption === 'string', `${w}: caption is text`);
    for (const kind of ['new', 'changed']) checkBoxes(x?.[kind], kind, w, need);
    const img = x?.image;
    const shape = typeof img === 'string' && IMAGE_PATH.test(img) && !img.includes('..') && !img.includes('//');
    need(shape, `${w}: image is a relative path from the folder review.json is in, such as screens/F1.png (letters, digits, - _ . /; no leading /, no .., not a web address)`);
    if (!shape) continue;
    need(/\.(png|jpe?g|webp)$/i.test(img), `${w}: image is a .png, .jpg, .jpeg or .webp file`);
    if (base) { const f = join(base, img); need(existsSync(f) && statSync(f).isFile(), `${w}: ${img}: no such file beside review.json`); }
  }
}
// The new, or changed, areas of a picture: each a box in percent of the picture, what it is called and why it is there.
function checkBoxes(list, kind, w, need) {
  if (list == null) return;
  if (!Array.isArray(list)) return need(false, `${w}: ${kind}: a list of {"box": [x, y, w, h], "label", "reason"}`);
  list.forEach((a, i) => {
    const at = `${w}: ${kind} box ${i + 1}`, b = a?.box;
    for (const k of ['label', 'reason']) need(typeof a?.[k] === 'string' && a[k].trim() && a[k].length <= 300, `${at}: ${k}: text, at most 300 characters`);
    if (!Array.isArray(b) || b.length !== 4 || !b.every((n) => typeof n === 'number' && Number.isFinite(n))) return need(false, `${at}: box: four numbers, [x, y, w, h], in percent of the picture`);
    if (!(b[2] > 0 && b[3] > 0)) return need(false, `${at} has no size`);
    need(b[0] >= 0 && b[1] >= 0 && b[0] + b[2] <= 100 + 1e-9 && b[1] + b[3] <= 100 + 1e-9, `${at} is outside the picture`);
  });
}
const screensOf = (d) => d.screens?.items || [];
const hasBoxes = (d) => screensOf(d).some((x) => x.new?.length || x.changed?.length);
const screenImages = (d) => screensOf(d).map((x) => x.image);

// The template marks each optional part with /*<name>{*/ ... /*}<name>*/. A review without that part's field is built
// without it, so its page is the same as before the part existed.
function part(tpl, name, keep) {
  const open = `/*${name}{*/`, close = `/*}${name}*/`;
  let out = '', at = 0;
  for (;;) {
    const i = tpl.indexOf(open, at);
    if (i < 0) return out + tpl.slice(at);
    const j = tpl.indexOf(close, i);
    if (j < 0) die(`template.html: ${open} has no ${close}`);
    out += tpl.slice(at, i) + (keep ? tpl.slice(i + open.length, j) : '');
    at = j + close.length;
  }
}

function httpsAddress(v) {
  if (typeof v !== 'string' || /[\s"'<>]/.test(v)) return false;
  try { return new URL(v).protocol === 'https:'; } catch { return false; }
}

function addenda(d, list, base) {
  const out = [...(d.addenda || [])];
  for (const spec of list) {
    const eq = spec.indexOf('=');
    if (eq < 1) die(`--addendum wants "Title=path.md", got: ${spec}`);
    const title = spec.slice(0, eq), path = spec.slice(eq + 1);
    if (!existsSync(path)) die(`Addendum file not found: ${path}`);
    out.push({ title, markdown: readFileSync(path, 'utf8') });
  }
  return out;
}

// The limits of a published page. They are the viewer's, as its publish tool gives them, and not this plugin's. A page
// counts as one of its files. Checked only on a review with a demo, which adds files that a review never had.
const MB = 1024 * 1024, PUBLISH_FILES = 255, PUBLISH_TEXT = 16 * MB, PUBLISH_OTHER = 15 * MB, PUBLISH_ALL = 64 * MB;
const isText = (p) => /\.(html|css|svg|js|json|txt|md|csv|xml)$/i.test(p);
function overLimits(html, files, base) {
  const bad = [], page = Buffer.byteLength(html);
  if (1 + files.length > PUBLISH_FILES) bad.push(`over the limits of a published page: ${1 + files.length} files, and the most is ${PUBLISH_FILES}`);
  if (page > PUBLISH_TEXT) bad.push('the page: over 16 MB');
  let all = page;
  for (const f of files) { const n = statSync(join(base, f)).size; all += n; if (n > (isText(f) ? PUBLISH_TEXT : PUBLISH_OTHER)) bad.push(`${f}: over ${isText(f) ? 16 : 15} MB`); }
  if (all > PUBLISH_ALL) bad.push(`over the limits of a published page: ${Math.ceil(all / MB)} MB in all, and the most is 64 MB`);
  if (bad.length) die(`review.json breaks the page contract:\n- ${bad.join('\n- ')}`);
}

// ---- build ----
// Everyone's answers, for reading on the page (--answers): {built, submitted}. A card's entry keeps its pick only where
// picks aren't hidden: where they are, picked says that there is one. SYS1, a pin that can't be read and an id the review
// doesn't have are left out. submitted is the people with a pick on a card.
function builtIn(d, path) {
  const docs = pageRecords(path, '--answers'), cards = d.groups.flatMap((g) => g.cards), rev = Object.fromEntries(cards.map((c) => [c.id, true]));
  const people = d.reviewers.map((n) => ({ slug: slug(n), name: n, counts: !screensOnly(d, n) })), hide = picksHidden(d, people, docs);
  const notes = new Set([...screensOf(d).map((x) => x.id), ...(d.comments === true ? [GENERAL] : [])]), built = {};
  for (const who of Object.keys(docs).sort()) {
    const answers = {}, times = (readTimes(docs[who].answers) || { times: {} }).times;
    for (const id of Object.keys(docs[who].answers).sort()) { // in one order, so it says nothing of a pick
      const x = docs[who].answers[id];
      const card = Object.hasOwn(rev, id), pick = card && typeof x?.pick === 'string' ? x.pick : '', note = typeof x?.note === 'string' ? x.note : '';
      if (!(card || notes.has(id) || (d.pins === true && isPin(id) && pinRead(note)))) continue;
      if (pick || note) answers[id] = { pick: hide ? '' : pick, note, rev: Number.isInteger(x.rev) && x.rev > 0 ? x.rev : 1, ...(hide && pick ? { picked: true } : {}), ...(times[id] > 0 ? { t: times[id] } : {}) };
    }
    built[who] = { name: docs[who].name, answers };
  }
  return { built, submitted: Object.keys(docs).filter((w) => hasSubmitted(cards, docs[w])).sort() };
}

// What a reviewer sees on each step and picture, as a short hash, so a pin is drawn only on what it was put on. For a step:
// its file, demo.css, every file either names, its width and its height. For a picture: its file.
function seenOf(d, base, found) {
  const hash = (parts) => { const h = createHash('sha256'); for (const x of parts) { h.update(`${Buffer.byteLength(x)}:`); h.update(x); } return h.digest('hex').slice(0, 8); };
  const out = {};
  for (const s of (found.demo?.jobs || []).flatMap((j) => j.steps)) {
    const own = s.file.replace(/^demo\//, ''), all = new Set([own, 'demo.css']);
    for (const f of all) for (const to of found.uses.get(f) || []) all.add(to);
    const rest = [...all].filter((f) => f !== own && f !== 'demo.css').sort();
    out[s.id] = hash([...[own, 'demo.css', ...rest].map((f) => readFileSync(join(base, 'demo', f))), String(s.width), String(s.height)]);
  }
  for (const x of screensOf(d)) out[x.id] = hash([readFileSync(join(base, x.image))]);
  return out;
}

// The pins that were set aside, by person, as sync.py, enter and github kept them in each folder's aside.json.
function setAside(folders) {
  const out = {};
  for (const dir of folders) {
    if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) die(`The --aside folder ${dir} does not exist. Nothing was written.`);
    if (!existsSync(join(dir, ASIDE))) continue;
    if (!isAside(dir, ASIDE)) die(`${join(dir, ASIDE)} cannot be read. Nothing was written.`);
    for (const [who, ids] of Object.entries(JSON.parse(readFileSync(join(dir, ASIDE), 'utf8')))) if (ids.length) out[who] = [...new Set([...(Object.hasOwn(out, who) ? out[who] : []), ...ids])].sort();
  }
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
}

function build(a) {
  const base = dirname(resolve(a._[1] || '.'));
  const d = load(a._[1]), found = {}; const ids = check(d, base, found);
  if (!a.o) die('build needs -o <page.html>');
  if (found.demo) d.demo = found.demo;
  const since = d.demo && a.previous ? sincePublish(d.demo.jobs, base, a.previous) : { faults: [], untagged: [], gone: {} };
  if (since.faults.length) die(`review.json breaks the page contract:\n- ${since.faults.join('\n- ')}`);
  d.addenda = addenda(d, a.addendum);
  if (d.pins === true) {
    d.seen = seenOf(d, base, found);
    if (d.demo) d.marks = found.marks;
    if (Object.keys(since.gone).length) d.wasMarks = since.gone;
  }
  const aside = setAside(a.aside);
  if (d.pins === true && Object.keys(aside).length) d.aside = aside;
  if (a.answers !== undefined) Object.assign(d, builtIn(d, a.answers));
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
  const json = JSON.stringify(d).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');
  // Marked parts (see part()): google, the Google save path, kept with a submitUrl. github, the GitHub save path, kept
  // with an issueUrl. owner, words for a save path that counts only the listed reviewers, kept with either. designurl, the link to the full design. screens, the Screens section.
  // context, the problem and the proposal on Start and the line on each card. guide, the rules a demo, pins, and new or
  // changed areas on a picture need. demo, the Mock-up tab. pins, spots and notes on steps and pictures. comments,
  // the Comments tab. remarks, the list of every comment, in that tab or in All notes. built, other people's answers.
  // blind, hidden picks.
  let tpl2 = readFileSync(join(here, 'template.html'), 'utf8');
  for (const [name, keep] of [['google', d.submitUrl], ['github', d.issueUrl], ['owner', d.submitUrl || d.issueUrl], ['designurl', d.designUrl], ['screens', d.screens], ['context', hasContext(d)], ['guide', d.demo || hasBoxes(d) || d.pins], ['demo', d.demo], ['pins', d.pins], ['comments', d.comments], ['remarks', d.pins || d.comments], ['built', d.built], ['blind', d.blind]]) tpl2 = part(tpl2, name, !!keep);
  tpl2 = tpl2.replace('/*__GITHUB_TEXT__*/', () => readFileSync(join(here, 'github-text.js'), 'utf8'));
  // Every page gets the merge rule, the draft (edit times, taking in the saved answers, joining tabs) and the tally.
  tpl2 = tpl2.replace('/*__MERGE_JS__*/', () => readFileSync(join(here, 'merge.js'), 'utf8'));
  tpl2 = tpl2.replace('/*__DRAFT_JS__*/', () => readFileSync(join(here, 'draft.js'), 'utf8'));
  tpl2 = tpl2.replace('/*__STATE_JS__*/', () => readFileSync(join(here, 'state.js'), 'utf8'));
  tpl2 = tpl2.replace('/*__PINS_JS__*/', () => readFileSync(join(here, 'pins.js'), 'utf8'));
  tpl2 = tpl2.replace('/*__GUIDE_JS__*/', () => readFileSync(join(here, 'guide.js'), 'utf8'));
  if (d.noun) for (const [from, to] of nounText(d.noun.one, d.noun.many)) {
    if (!tpl2.includes(from)) die(`build: the page no longer says ${from}; nounText in build.mjs needs the page's words`);
    tpl2 = tpl2.split(from).join(to);
  }
  const html = tpl2.replace('__TITLE__', () => esc(d.title)).replace('__DATA__', () => json);
  if (d.demo) overLimits(html, [...screenImages(d), ...found.files], base);
  writeFileSync(a.o, html);
  console.log(`Built ${a.o}: ${ids.length} cards, ${d.reviewers.length} reviewers (${d.reviewers.join(', ')}), ${d.addenda.length} addenda, ${(html.length / 1024).toFixed(0)} KB.`);
  if (!d.addenda.length) console.log('Note: no addendum. The research report belongs here: --addendum "Research report=<path>".');
  if (d.submitUrl) console.log('Submit saves to Google: the page opens submitUrl with the answers in the link.');
  if (d.issueUrl) console.log(`Submit on GitHub: reviewers paste their answers as a comment on ${d.issueUrl}. Read them with build.mjs github.`);
  // The images and the demo's files are not copied or inlined: each is published as a file of the page, at the path the
  // page asks for.
  const imgs = screenImages(d), demoFiles = found.files || [], all = [...imgs, ...demoFiles];
  if (d.screens && !demoFiles.length) console.log(`Screens: ${imgs.length}. Publish the page with these ${imgs.length} image files, each at its path (the Artifact files map):`);
  else if (demoFiles.length) console.log(`Screens: ${imgs.length}. Mock-up files: ${demoFiles.length}. Publish the page with these ${all.length} files, each at its path (the Artifact files map):`);
  if (all.length) console.log(JSON.stringify(Object.fromEntries(all.map((p) => [p, join(base, p)]))));
  for (const id of since.untagged) console.log(`UNTAGGED ${id}`);
  // The same on every publish: leaving capabilities out of a republish keeps the ones the page had, comments included.
  console.log('Publish with capabilities {"db": {}, "user": {}}.');
  noContext(d);
}

// ---- markdown (the issue comment) ----
function mdTable(t) {
  const cell = (c) => String(c).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  return [`| ${t.columns.map(cell).join(' | ')} |`, `| ${t.columns.map(() => '---').join(' | ')} |`, ...t.rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
}
// A part's name as typed: Markdown's own signs in it are escaped.
const mdName = (n) => n.replace(/[\\*_[\]|`]/g, '\\$&');
function markdown(a) {
  const d = load(a._[1]); check(d);
  if (!a.o) die('markdown needs -o <comment.md>');
  const L = [];
  if (hasContext(d)) {
    if (a.mention) L.push(a.mention, '');
    L.push('## The problem', '', d.start.problem, '', '## What we propose', '', ...d.start.proposal.map((p) => `- **${mdName(p.name)}.** ${p.text}`), '');
    L.push('## What the review found', '', d.lede, '');
  } else L.push(`${a.mention ? `${a.mention} ` : ''}${d.lede}`, '');
  if (a.pageUrl) L.push(`**Easiest way to answer:** open the [review page](${a.pageUrl}), pick an option on each card, choose your name and press **Submit answers**. Your picks show on the cards for everyone. The same content is below.`, '');
  L.push('## Plan', '', ...d.plan.map((p, i) => `${i + 1}. ${p}`), '');
  if (d.planNote) L.push(d.planNote, '');
  const nScreens = screensOf(d).length;
  if (nScreens) L.push(`${nScreens} ${nScreens === 1 ? 'screen' : 'screens'} to comment on, on the review page.`, '');
  if (d.designUrl) L.push(`The full design: ${d.designUrl}`, '');
  if (d.keep) L.push(`## ${d.keep.title || 'What we would keep as designed'}`, '', ...(d.keep.intro ? [d.keep.intro, ''] : []), ...d.keep.items.map((i) => `- ${i}`), '');
  if (d.facts) L.push(`## ${d.facts.title || 'What the code check changed'}`, '', ...(d.facts.intro ? [d.facts.intro, ''] : []), mdTable(d.facts), '');
  for (const g of d.groups) {
    L.push(`## ${g.title}`, '', ...(g.intro ? [g.intro, ''] : []));
    for (const c of g.cards) {
      L.push(`### ${c.id}. ${c.heading || c.title}`, '');
      if (c.about) L.push(`- **Part of the proposal:** ${c.about.map(mdName).join(', ')}`);
      if (c.design) L.push(`- **The design:** ${c.design}`);
      if (c.found) L.push(`- **What we found:** ${c.found}`);
      if (c.example) L.push(`- **Example:** ${c.example}`);
      if (c.proposed) L.push(`- **Proposed:** ${c.proposed}`);
      L.push('- **Options:**');
      for (const o of c.options) L.push(`  - **${o.label}**${o.detail ? ` ${o.detail}` : ''}${o.recommended ? ' **(Recommended)**' : ''}`);
      if (c.council) L.push(`- **Review vote:** ${c.council}`);
      L.push('');
    }
  }
  L.push(`## ${d.rollout.title || 'Proposed releases and pull requests'}`, '', ...(d.rollout.intro ? [d.rollout.intro, ''] : []), mdTable(d.rollout), '', ...(d.rollout.outro ? [d.rollout.outro, ''] : []));
  L.push('## Runbook', '', ...(d.runbook.intro ? [d.runbook.intro, ''] : []), ...d.runbook.steps.map((s, i) => `${i + 1}. ${s}`), '');
  L.push('## How this was reviewed', '', d.how.intro, '', ...(d.how.outro ? [d.how.outro, ''] : []));
  L.push('<details><summary>What we could not verify</summary>', '', ...(d.how.unverified.length ? d.how.unverified.map((u) => `- ${u}`) : ['- Nothing was left unverified.']), '', '</details>', '');
  const ad = addenda(d, a.addendum);
  const files = [];
  ad.forEach((x, i) => {
    const letter = String.fromCharCode(65 + i), f = a.o.replace(/\.md$/, '') + `.addendum-${letter}.md`;
    writeFileSync(f, `## Addendum ${letter}: ${x.title}\n\n<details><summary>Open the full report</summary>\n\n${x.markdown.trim()}\n\n</details>\n`);
    files.push(f);
  });
  if (ad.length) L.push(`Addenda follow as the next ${ad.length === 1 ? 'comment' : `${ad.length} comments`}: ${ad.map((x, i) => `${String.fromCharCode(65 + i)}, ${x.title}`).join('; ')}.`, '');
  const body = L.join('\n');
  writeFileSync(a.o, body);
  console.log(`Wrote ${a.o} (${body.length} characters).`);
  for (const f of files) console.log(`Wrote ${f} (${statSync(f).size} bytes): post it as its own comment, after the main one.`);
  for (const f of [a.o, ...files]) if (statSync(f).size > 64000) console.log(`WARNING: ${basename(f)} is over GitHub's 65,536 character comment limit. Split it or link the page instead.`);
  noContext(d);
}

// ---- round ----
function readAnswers(path) {
  if (!path || !existsSync(path)) die(`No answers at ${path}. Read the "reviewers" collection with ArtifactData (action list, out_dir) first.`);
  const docs = {};
  const take = (id, raw) => { const v = raw && (raw.data || raw.fields || raw); if (v && typeof v === 'object' && v.answers) docs[id] = v; };
  if (statSync(path).isDirectory()) {
    const dir = existsSync(join(path, 'reviewers')) ? join(path, 'reviewers') : path;
    for (const f of readdirSync(dir)) if (f.endsWith('.json') && !isAside(dir, f)) take(f.replace(/\.json$/, ''), JSON.parse(readFileSync(join(dir, f), 'utf8')));
  } else {
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    const rows = Array.isArray(raw) ? raw : raw.documents || raw.docs || Object.entries(raw).map(([id, v]) => ({ id, ...v }));
    for (const r of rows) take(r.id || r.doc_id || slug((r.data || r).name), r);
  }
  return docs;
}
// The pins set aside, by person, and not a person's record: every value is a list of pin ids.
function isAside(dir, f) {
  if (f !== ASIDE) return false;
  try { const v = JSON.parse(readFileSync(join(dir, f), 'utf8')); return !!v && typeof v === 'object' && Object.values(v).every((x) => Array.isArray(x) && x.every(isPin)); } catch { return false; }
}
// Keeps which pins were set aside for these people, in the folder their records go to. build --aside reads it. found
// maps a person's key to ids: none takes them out. With told, the ids a text mentions, only those are taken out. A folder
// where nothing was ever set aside gets no file.
function keepAside(dir, found, told) {
  const file = join(dir, ASIDE), had = existsSync(file);
  let all = {};
  if (had) try { const v = JSON.parse(readFileSync(file, 'utf8')); if (v && typeof v === 'object' && !Array.isArray(v)) all = v; } catch { all = {}; }
  for (const [who, now] of Object.entries(found)) { const ids = [...new Set([...(told && Object.hasOwn(all, who) ? all[who].filter((id) => !told.includes(id)) : []), ...now])].sort(); if (ids.length) all[who] = ids; else delete all[who]; }
  if (had || Object.keys(all).length) writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
}
const asideLine = (d, who, x) => `CHECK PIN ${d.id} ${who} ${x.id}: ${x.why}`;
// A person's words on one line of a list, on GitHub: they name nobody, hold no markup, and break no line.
const oneLine = (s) => s.replace(/</g, '&lt;').replace(/@/g, '@<!-- -->').replace(/\s*\r?\n\s*/g, '<br>');
// The pins, by job and step, then by picture, with what each is on. A demo whose files can't be read here is listed by
// its steps' ids.
function markedSpots(d, base, people, docs) {
  const found = {}, seen = {}, out = [], listed = new Set();
  if (d.demo) { try { Object.assign(found, checkDemo(d, base)); } catch { /* listed by id */ } if (found.faults?.length) found.demo = null; }
  try { Object.assign(seen, seenOf(d, base, found.demo ? found : {})); } catch { /* nothing to compare with */ }
  const all = people.flatMap((p) => Object.entries(docs[p.slug]?.answers || {}).filter(([id]) => isPin(id)).sort(([x], [y]) => x.slice(0, 3).localeCompare(y.slice(0, 3)) || x.slice(3) - y.slice(3))
    .map(([, x]) => ({ who: p.name, p: pinRead(x?.note) })).filter((x) => x.p));
  const group = (title, on, rev, marks, where) => {
    const here = all.filter((x) => x.p.on === on && !listed.has(x));
    if (!here.length) return;
    out.push(`- **${title}**`);
    for (const x of here) {
      listed.add(x);
      const { p } = x, label = p.mark === '*' ? 'the whole screen' : p.mark === '-' ? (p.box.length > 2 ? `an area of ${where}` : where) : marks && Object.hasOwn(marks, p.mark) ? marks[p.mark] : 'something that is not there any more';
      const at = pinPlace(p, { there: true, rev, hash: seen[on] ?? p.hash, marks: marks || {} });
      const why = p.hash !== (seen[on] ?? p.hash) && p.rev === rev ? ' (this spot changed)' : at.why ? ' (an older version)' : '';
      out.push(`  - **${oneLine(x.who)}, on ${oneLine(label)}:** ${oneLine(p.words)}${why}`);
    }
  };
  for (const j of found.demo?.jobs || []) j.steps.forEach((s, k) => group(`${j.title}, step ${k + 1}: ${s.title}`, s.id, s.rev || 1, found.marks[s.id], 'the screen'));
  for (const x of screensOf(d)) group(`${x.id}. ${x.title}`, x.id, 1, null, 'the picture');
  if (d.demo && !found.demo) for (const on of [...new Set(all.map((x) => x.p.on))].filter((v) => /-/.test(v)).sort()) group(on, on, all.find((x) => x.p.on === on).p.rev, null, 'the screen');
  const gone = all.filter((x) => !listed.has(x));
  if (gone.length) out.push('- **Not in the review any more**', ...gone.map((x) => `  - **${oneLine(x.who)}:** ${oneLine(x.p.words)}`));
  return out;
}
function round(a) {
  const d = load(a._[1]); check(d);
  if (a.show && a.o) die('--show prints picks that are hidden, so it writes no file. Leave -o out.');
  const docs = readAnswers(a._[2]);
  // A person asked for the screens only does not count: no column, never waited on, their picks listed apart.
  const people = d.reviewers.map((n) => ({ slug: slug(n), name: n, counts: !screensOnly(d, n) }));
  for (const [id, v] of Object.entries(docs)) if (!people.some((p) => p.slug === id)) people.push({ slug: id, name: v.name || id, extra: true, counts: true });
  const counting = people.filter((p) => p.counts);
  const cards = d.groups.flatMap((g) => g.cards);
  const n = { agreed: 0, open: 0, waiting: 0 }, rows = [], notes = [], open = [], waitingOn = new Set();
  for (const c of cards) {
    const st = cardState(c, people, docs); n[st.s]++;
    st.waiting.forEach((w) => waitingOn.add(w));
    rows.push([c.id, c.title, ...counting.map((p) => { const x = docs[p.slug]?.answers?.[c.id]; return x?.pick ? (st.stale.includes(p.name) ? `${x.pick} (answered an older version)` : x.pick) : ''; }),
      st.s === 'agreed' ? 'Agreed' : st.s === 'open' ? '**Not agreed**' : `Waiting on ${st.waiting.join(', ')}`]);
    for (const p of people) { const x = docs[p.slug]?.answers?.[c.id]; if (x?.note) notes.push(`- **${c.id}, ${p.name}:** ${x.note}`); }
    if (st.s === 'open') open.push(`- **${c.id}. ${c.title}:** ${Object.entries(st.picks).map(([v, who]) => `${who.join(' and ')} picked "${v}"`).join('; ')}.`);
  }
  const extra = people.filter((p) => p.extra).map((p) => p.name);
  const missing = d.reviewers.filter((r) => !docs[slug(r)]).map((r) => (screensOnly(d, r) ? `${r} (screens only)` : r));
  // Picks that are hidden (picksHidden in state.js) are in nothing this prints or writes, until --show.
  const hidden = !a.show && picksHidden(d, people, docs);
  const done = !hidden && n.agreed === cards.length;
  const out = [];
  if (hidden) {
    const decide = counting.filter((p) => d.reviewers.includes(p.name)), has = (p) => hasSubmitted(cards, docs[p.slug]);
    out.push(`**Picks are hidden until ${waitsFor(decide.map((p) => p.name))}, or the review's owner shows them.**`, '');
    out.push(`Submitted: ${people.filter(has).map((p) => `${oneLine(p.name)} (${docs[p.slug].submittedAt || 'no time recorded'}${docs[p.slug].enteredBy ? `, entered by ${docs[p.slug].enteredBy}` : ''})`).join(', ') || 'nobody yet'}.`);
    if (decide.some((p) => !has(p))) out.push(`Not submitted yet: ${decide.filter((p) => !has(p)).map((p) => p.name).join(', ')}.`);
    out.push('', mdTable({ columns: ['Card', 'Title', 'Status'], rows: cards.map((c) => { const left = counting.filter((p) => !docs[p.slug]?.answers?.[c.id]?.pick).map((p) => p.name); return [c.id, c.title, left.length ? `Waiting on ${left.map(oneLine).join(', ')}` : 'Answered']; }) }), '');
    open.length = 0;
  } else {
  out.push(done ? `**All ${cards.length} cards are agreed.**` : `**${n.agreed} of ${cards.length} agreed, ${n.open} not agreed, ${n.waiting} waiting${waitingOn.size ? ` on ${[...waitingOn].join(', ')}` : ''}.**`, '');
  out.push(`Submitted: ${people.filter((p) => docs[p.slug]).map((p) => `${p.name} (${docs[p.slug].submittedAt || 'no time recorded'}${docs[p.slug].enteredBy ? `, entered by ${docs[p.slug].enteredBy}` : ''})`).join(', ') || 'nobody yet'}.`);
  if (missing.length) out.push(`Not submitted yet: ${missing.join(', ')}.`);
  const skipped = counting.filter((p) => docs[p.slug]).map((p) => [p.name, cards.filter((c) => !docs[p.slug].answers?.[c.id]?.pick).map((c) => c.id)]).filter(([, ids]) => ids.length);
  for (const [name, ids] of skipped) out.push(`${name} submitted but left ${ids.join(', ')} unanswered.`);
  if (extra.length) out.push(`Also answered, not on the reviewer list: ${extra.join(', ')}. Their picks count: a card is agreed only when everyone who answered picks the same option.`);
  for (const p of people.filter((x) => !x.counts && docs[x.slug])) {
    const picked = cards.filter((c) => docs[p.slug].answers?.[c.id]?.pick).map((c) => `${c.id} "${docs[p.slug].answers[c.id].pick}"`);
    if (picked.length) out.push(`Not counted, asked for screens only: ${p.name} picked ${picked.join('; ')}.`);
  }
  out.push('', mdTable({ columns: ['Card', 'Title', ...counting.map((p) => p.name), 'Status'], rows }), '');
  }
  if (d.comments === true) {
    const general = people.map((p) => [p.name, docs[p.slug]?.answers?.[GENERAL]?.note]).filter(([, n]) => typeof n === 'string' && n);
    if (general.length) out.push('### General comments', '', ...general.map(([name, n]) => `- **${oneLine(name)}:** ${oneLine(n)}`), '');
  }
  if (open.length) out.push('### Not agreed', '', ...open, '');
  if (notes.length) out.push('### Notes', '', ...notes, '');
  // Screens are not tallied. Their notes are listed per screen, in screen order.
  const screenNotes = screensOf(d).map((x) => [x, people.map((p) => [p.name, docs[p.slug]?.answers?.[x.id]?.note]).filter(([, n]) => typeof n === 'string' && n)]).filter(([, ns]) => ns.length);
  if (screenNotes.length) out.push('### Screen notes', '', ...screenNotes.flatMap(([x, ns]) => [`- **${x.id}. ${x.title}**`, ...ns.map(([name, n]) => `  - **${name}:** ${n}`)]), '');
  if (d.pins === true) {
    const spots = markedSpots(d, dirname(resolve(a._[1])), people, docs);
    if (spots.length) out.push('### Marked spots', '', ...spots, '');
  }
  console.log(out.join('\n'));
  // The file is the comment for the issue: a heading, the tally, no RESULT line. Add your own checks under a note before posting.
  if (a.o) { writeFileSync(a.o, [`## Design review answers${a.round ? `, round ${a.round}` : ''}`, '', ...out].join('\n')); console.log(`Wrote ${a.o}`); }
  console.log(hidden ? `RESULT: OPEN hidden=1 cards=${cards.length}` : `RESULT: ${done ? 'CONSENSUS' : 'OPEN'} agreed=${n.agreed} open=${n.open} waiting=${n.waiting} cards=${cards.length}`);
}

// The checks a reviewer's answers pass before they are entered, from pasted text or a GitHub comment. `data` is the
// parsed DATA line. Returns the answers to keep, every reason to refuse, and the pins set aside, each with why: in a
// review that takes pins, one that can't be read is left out with its time, so a good copy of it already saved stays,
// and the rest is kept. A pin on a step, mark or picture the review no longer has is kept.
// SYS1, the save times, is kept first with the times of this review's cards and screens only: a time for a card the
// review no longer has refuses nothing. A SYS1 that cannot be read is refused. A time with no answer is a clear, so
// answers hold something when they have an answer or a time.
export function checkAnswers(d, data, name) {
  const cards = Object.fromEntries(d.groups.flatMap((g) => g.cards).map((c) => [c.id, c]));
  const screens = Object.fromEntries(screensOf(d).map((x) => [x.id, x]));
  if (d.comments === true) screens[GENERAL] = { id: GENERAL }; // the general comment is kept as a screen's note is
  const bad = [], aside = [], pin = (id) => d.pins === true && isPin(id), badPin = {};
  if (data.review !== d.id) bad.push(`the answers are for review "${data.review}", not "${d.id}"`);
  if (slug(data.name) !== slug(name)) bad.push(`the text says it is from "${data.name || '(no name)'}", not ${name}`);
  const given = data.answers && typeof data.answers === 'object' ? data.answers : {};
  const answers = {};
  let times = 0;
  for (const [id, x] of Object.entries(given)) {
    const why = !pin(id) || (x && !x.pick && (x.note ?? '') === '' && x.rev === 1) ? '' : x?.pick ? 'it has a pick' : x?.rev !== 1 ? 'its version is not 1' : !pinRead(x?.note) ? "its last line can't be read" : '';
    if (why) { badPin[id] = true; aside.push({ id, why }); }
  }
  if (Object.hasOwn(given, 'SYS1')) {
    if (readTimes(given) === false) bad.push('SYS1: the save times could not be read');
    else {
      const ours = (part) => { const id = part.slice(0, part.indexOf(':')); return Object.hasOwn(cards, id) || Object.hasOwn(screens, id) || (pin(id) && !badPin[id]); };
      const parts = given.SYS1.note.split(' ').filter((p, i) => i < 2 || ours(p));
      answers.SYS1 = { pick: '', note: parts.join(' '), rev: 1 };
      times = parts.length - 2;
    }
  }
  for (const [id, x] of Object.entries(given)) {
    if (id === 'SYS1') continue;
    if (pin(id)) { if (!badPin[id] && x.note) answers[id] = { pick: '', note: x.note, rev: 1 }; continue; }
    if (screens[id]) { // a screen: a note, no pick, no versions
      const note = typeof x?.note === 'string' ? x.note : '';
      if (x?.pick) { bad.push(id === GENERAL && d.comments === true ? `${id} takes a note, not a pick` : `${id} is a screen: it takes a note, not a pick`); continue; }
      if (note.length > SCREEN_NOTE_MAX) { bad.push(`${id}: the note is over 4,000 characters`); continue; }
      if (x?.rev !== 1) { bad.push(`${id}: a ${id === GENERAL && d.comments === true ? 'note here' : "screen's note"} is version 1, got ${JSON.stringify(x?.rev)}`); continue; }
      if (note) answers[id] = { pick: '', note, rev: 1 };
      continue;
    }
    const card = cards[id];
    if (!card) { bad.push(`${id}: no such card in this review`); continue; }
    const pick = typeof x?.pick === 'string' ? x.pick : '', note = typeof x?.note === 'string' ? x.note : '', rev = x?.rev, cur = card.rev || 1;
    if (!Number.isInteger(rev) || rev < 1 || rev > cur) { bad.push(`${id}: answers version ${JSON.stringify(rev)} of the card; this review has versions 1 to ${cur}`); continue; }
    const values = card.options.map(optValue);
    if (pick && rev === cur && !values.includes(pick)) { bad.push(`${id}: "${pick}" is not one of this card's options (${values.map((v) => `"${v}"`).join(', ')})`); continue; }
    if (!pick && !note) continue;
    answers[id] = { pick, note, rev };
  }
  if (!bad.length && !times && !Object.keys(answers).some((id) => id !== 'SYS1')) bad.push('the DATA line holds no answers');
  return { answers, bad, aside };
}

const DATA_LINE = /^\s*DATA \([^)]*\):\s*(.*?)\s*$/; // a cut-off line still matches, so it is reported as damaged

// The records saved on the page, by reviewer key, read from an ArtifactData out_dir (<dir>/reviewers/*.json or
// <dir>/*.json), each unwrapped from "data" or "fields" as round reads them. Empty without --page. A folder that does
// not exist, or a file that cannot be read as a record, stops the run before anything is written: read as no record,
// the next write would replace that person's answers.
function pageRecords(path, flag = '--page') {
  const page = {};
  if (!path && flag === '--page') return page;
  if (!path || !existsSync(path) || !statSync(path).isDirectory()) die(`The ${flag} folder ${path} does not exist. Nothing was written.`);
  const dir = existsSync(join(path, 'reviewers')) ? join(path, 'reviewers') : path;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || isAside(dir, f)) continue;
    let v = null;
    try { v = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { v = null; }
    const r = v && typeof v === 'object' ? v.data || v.fields || v : null;
    if (!r || typeof r.name !== 'string' || !r.answers || typeof r.answers !== 'object' || Array.isArray(r.answers)) die(`${join(dir, f)} cannot be read as a reviewer's record. Nothing was written.`);
    page[slug(r.name)] = r;
  }
  return page;
}

// The same answers: every answer and every save time equal, whichever browser saved them last.
function sameAnswers(x, y) {
  const flat = (a) => {
    const t = readTimes(a), rest = Object.keys(a || {}).filter((id) => id !== 'SYS1').sort();
    return JSON.stringify([t ? Object.entries(t.times) : [], rest.map((id) => [id, a[id]?.pick || '', a[id]?.note || '', a[id]?.rev ?? null])]);
  };
  return flat(x) === flat(y);
}

// ---- github ----
// The design issue's comments (gh api graphql --paginate --slurp with github-comments.graphql) become answer records.
// A comment counts only when a listed reviewer wrote it, nobody else last edited it, it names that reviewer, it is
// their newest comment for this review, and its answers pass checkAnswers. When that newest comment carries SYS1,
// the reviewer's older comments that carry SYS1 and pass the same checks fold in first, oldest first, each at its own
// time, and the fold merges into the page record: a second browser's comment cannot erase the first's. Each line
// printed names a login, a name and a link, never a note.
function github(a) {
  const d = load(a._[1]); check(d);
  if (!a._[2] || !existsSync(a._[2])) die('github needs the comments file: github <review.json> <comments.json> -o <dir> [--page <answers dir>]');
  if (!a.o) die('github needs -o <dir>');
  let pages;
  try { pages = JSON.parse(readFileSync(a._[2], 'utf8')); } catch (e) { die(`${a._[2]} is not valid JSON: ${e.message}`); }
  const issues = [].concat(pages).map((p) => p?.data?.repository?.issue?.comments).filter(Boolean);
  if (!issues.length) die(`${a._[2]} holds no issue comments: the fetch failed or named the wrong issue. Nothing was read.`);
  const nodes = issues.flatMap((x) => x.nodes || []);
  const lines = [], newest = {}, all = {}, n = { written: 0, skipped: 0, gone: 0, keptPage: 0 };
  const skip = (line) => { lines.push(line); n.skipped++; };
  // Reviewer-typed text in a report line loses its line breaks and is cut short, so it cannot start a line of its own.
  const clean = (s) => String(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').slice(0, 300);
  for (const c of nodes) {
    // The last DATA line is the real one: nothing follows it, while a note above it may quote one.
    const found = String(c.body || '').split(/\r?\n/).map((l) => l.match(DATA_LINE)).filter(Boolean).pop();
    if (!found) continue;
    let data = null;
    try { data = JSON.parse(found[1]); } catch { data = null; }
    if (data && data.review !== d.id) continue;
    const login = c.author?.login || 'ghost', name = nameOfLogin(d, login);
    if (!name) { if (data) skip(`NOT A REVIEWER @${login} ${c.url}`); continue; }
    // Each reviewer's newest comment decides. If it fails a check below, nothing from GitHub counts for them:
    // an older comment is never used in its place.
    // One object in both, so the newest is left out when the older ones are folded.
    const entry = { c, data, login };
    (all[name] ||= []).push(entry);
    if (!newest[name] || String(c.updatedAt) > String(newest[name].c.updatedAt)) newest[name] = entry;
  }
  const page = pageRecords(a.page);
  const fromGithub = (r) => String(r?.enteredBy || '').startsWith('GitHub comment ');
  // Every check a comment passes before its answers count: its answers, or the line saying why not.
  const checked = (name, entry) => (entry.checked ||= check1(name, entry));
  const check1 = (name, { c, data, login }) => {
    if (!data) return { line: `CHECK @${login} ${c.url}: the DATA line is damaged (edited or cut off). Ask them to comment again.` };
    if (c.editor?.login && c.editor.login.toLowerCase() !== login.toLowerCase()) return { line: `EDITED BY @${c.editor.login} ON @${login} ${c.url}` };
    if (slug(data.name) !== slug(name)) return { line: `WRONG NAME @${login} says ${JSON.stringify(String(data.name || '').slice(0, 40))} ${c.url}` };
    const { answers, bad, aside } = checkAnswers(d, data, name);
    if (bad.length) return { line: `CHECK @${login} ${c.url}: ${bad.map(clean).join('; ')}`, aside };
    return { answers, aside };
  };
  // Pins set aside in any of a person's comments that the newest doesn't replace with a good one, or clear.
  const setAside = {};
  const noteAside = (name) => {
    const at = {}, newestAnswers = checked(name, newest[name]).answers || {}, t = readTimes(newestAnswers) || { times: {} };
    for (const o of all[name]) for (const x of checked(name, o).aside || []) if (o === newest[name] || !(Object.hasOwn(newestAnswers, x.id) || Object.hasOwn(t.times, x.id))) at[x.id] = x;
    const list = Object.values(at).sort((x, y) => (x.id < y.id ? -1 : 1));
    setAside[slug(name)] = list.map((x) => x.id);
    for (const x of list) lines.push(asideLine(d, slug(name), x));
  };
  const recordOf = (name, c, answers) => ({ name, submittedAt: c.updatedAt, enteredBy: `GitHub comment ${c.url}`, answers });
  const handled = new Set();
  mkdirSync(a.o, { recursive: true });
  for (const [name, { c, login }] of Object.entries(newest)) {
    handled.add(slug(name));
    const got = checked(name, newest[name]);
    noteAside(name);
    if (got.line) { skip(got.line); continue; }
    const mine = page[slug(name)];
    if (mine && fromGithub(mine) && String(mine.submittedAt || '') > String(c.updatedAt)) {
      skip(`OLDER @${login} ${c.url}: the page holds answers from a newer comment ${String(mine.enteredBy).slice('GitHub comment '.length)}`); continue;
    }
    let record;
    if (readTimes(got.answers) === null) { // a page from before 0.4.0: the newest comment replaces the record, as it did
      if (mine && !fromGithub(mine) && String(mine.submittedAt || '') > String(c.updatedAt)) {
        lines.push(`KEEP PAGE ${name}: the answers saved on the page are newer than ${c.url}`); n.keptPage++; continue;
      }
      record = recordOf(name, c, got.answers);
    } else {
      const older = all[name].filter((o) => o !== newest[name]).sort((x, y) => (String(x.c.updatedAt) < String(y.c.updatedAt) ? -1 : String(x.c.updatedAt) > String(y.c.updatedAt) ? 1 : 0));
      let fold = null;
      for (const o of older) {
        const r = checked(name, o);
        if (r.answers && readTimes(r.answers)) fold = mergeRecord(fold, recordOf(name, o.c, r.answers));
      }
      fold = mergeRecord(fold, recordOf(name, c, got.answers));
      record = mine ? mergeRecord(mine, fold) : fold;
      // R14: a page record without SYS1 that is newer than the comments stays as it is.
      if (mine && readTimes(mine.answers) === null && mergeTimeOf(mine.submittedAt) > mergeTimeOf(fold.submittedAt)) {
        lines.push(`KEEP PAGE ${name}: the answers saved on the page are newer than ${c.url}`); n.keptPage++; continue;
      }
      if (mine && sameAnswers(record.answers, mine.answers)) {
        lines.push(`KEEP PAGE ${name}: the page already has the answers in ${c.url}`); n.keptPage++; continue;
      }
    }
    const file = join(a.o, `${slug(name)}.json`);
    writeFileSync(file, JSON.stringify(record, null, 2));
    lines.push(`WRITE ${name} ${file} ${c.url}`); n.written++;
  }
  for (const r of Object.values(page)) {
    if (!fromGithub(r) || handled.has(slug(r.name))) continue;
    const name = d.reviewers.find((x) => slug(x) === slug(r.name)) || r.name;
    lines.push(`GONE @${loginOf(d, name) || name} ${String(r.enteredBy).slice('GitHub comment '.length)}`); n.gone++;
  }
  if (d.pins === true) keepAside(a.o, setAside);
  lines.forEach((l) => console.log(l));
  console.log(`RESULT written=${n.written} skipped=${n.skipped} gone=${n.gone} kept-page=${n.keptPage}`);
}

// ---- invite, revoke ----
// Who counts on GitHub. Each rewrites review.json only when the result still passes check(); a refusal changes nothing.
function saveReview(path, d) { check(d); writeFileSync(path, JSON.stringify(d, null, 2) + '\n'); }
function invite(a) {
  const d = load(a._[1]); check(d);
  if (!a.name || !a.login) die('invite needs --name <First name> and --login <GitHub login>');
  const had = nameOfLogin(d, a.login);
  if (had) die(`Not invited: @${a.login} is already a reviewer (${had}).`);
  if (loginOf(d, a.name)) die(`Not invited: ${a.name} is already a reviewer as @${loginOf(d, a.name)}. Revoke them first, or choose another name.`);
  if (!d.reviewers.includes(a.name)) d.reviewers.push(a.name);
  d.github = { ...(d.github || {}), [a.name]: a.login };
  saveReview(a._[1], d);
  console.log(`Invited ${a.name} (@${a.login}).`);
}
function revoke(a) {
  const d = load(a._[1]); check(d);
  if (!a.login) die('revoke needs --login <GitHub login>');
  const name = nameOfLogin(d, a.login);
  if (!name) die(`Not revoked: @${a.login} is not a reviewer on this review.`);
  const login = d.github[name];
  d.reviewers = d.reviewers.filter((r) => r !== name);
  delete d.github[name];
  if (d.parts && typeof d.parts === 'object' && Object.hasOwn(d.parts, name)) { delete d.parts[name]; if (!Object.keys(d.parts).length) delete d.parts; }
  saveReview(a._[1], d);
  console.log(`Revoked ${name} (@${login}).`);
}

// ---- enter ----
// The page's Copy answers text is lines for people, then one line for this command:
//   DATA (for import, leave this line as it is): {"review":"<id>","name":"<name>","answers":{"C1":{"pick","note","rev"}}}
// Only that line is read. The lines above it are free text (a note may quote "Answer: Accept" on a line of its own),
// and they do not say which version of a card was answered. Each pick keeps the version it carries. With --page, the
// answers merge into the person's record saved on the page, by the merge rule, at this computer's time.
function enter(a) {
  const d = load(a._[1]); check(d);
  if (!a._[2] || !existsSync(a._[2])) die('enter needs the pasted text saved to a file: enter <review.json> <pasted.txt> --name <First name> -o <reviewer.json> [--page <answers dir>]');
  if (!a.name || !a.o) die('enter needs --name <First name> and -o <reviewer.json>');
  if (d.pins === true && basename(a.o) === ASIDE) die(`enter writes the pins it set aside to ${ASIDE}, so -o can't be that file. Nothing was written.`);
  const stop = (why) => die(`Not entered. Nothing was written:\n- ${[].concat(why).join('\n- ')}`);
  const cards = Object.fromEntries(d.groups.flatMap((g) => g.cards).map((c) => [c.id, c]));
  const found = readFileSync(a._[2], 'utf8').split(/\r?\n/).map((l) => l.match(DATA_LINE)).filter(Boolean);
  if (!found.length) stop('the text has no DATA line, so it cannot say which version of each card was answered. Ask them to press Copy answers again on the current page and paste all of it, last line included.');
  if (found.length > 1) stop(`the text has ${found.length} DATA lines. Paste one reviewer's answers at a time.`);
  let data;
  try { data = JSON.parse(found[0][1]); } catch { stop('the DATA line is damaged (edited or cut off). Ask them to copy again.'); }
  const { answers: given, bad, aside } = checkAnswers(d, data, a.name);
  for (const x of aside) console.log(asideLine(d, slug(a.name), x));
  if (bad.length) stop(bad);
  if (!d.reviewers.some((r) => slug(r) === slug(a.name))) console.log(`Note: ${a.name} is not on the reviewer list (${d.reviewers.join(', ')}). Their answers will still count.`);
  const listed = d.reviewers.find((r) => slug(r) === slug(a.name));
  if (listed && screensOnly(d, listed) && Object.keys(given).some((id) => id !== 'SYS1' && given[id]?.pick)) console.log(`Note: ${listed} is asked for the screens only. Their picks are kept and not counted.`);
  const mine = pageRecords(a.page)[slug(a.name)] || null;
  const record = mergeRecord(mine, { name: a.name, submittedAt: new Date().toISOString(), enteredBy: 'Claude, from pasted text', answers: given });
  const answers = record.answers;
  const blank = Object.keys(cards).filter((id) => !answers[id]?.pick);
  const stale = Object.keys(answers).filter((id) => Object.hasOwn(cards, id) && answers[id]?.pick && answers[id].rev !== (cards[id].rev || 1));
  writeFileSync(a.o, JSON.stringify(record, null, 2));
  if (d.pins === true) keepAside(dirname(resolve(a.o)), { [slug(a.name)]: aside.map((x) => x.id) }, Object.keys(data.answers).concat(Object.keys((readTimes(data.answers) || { times: {} }).times)));
  if (d.pins === true && !a.page) console.log('Note: no --page. The text may hold only what changed since the last send. Before you save it, run this again with --page, so it merges into the record that the page holds.');
  // The merge kept the page's record as it was: it is newer than this text, which is not used.
  if (mine && JSON.stringify(record) === JSON.stringify(mine)) {
    console.log(`The answers saved on the page for ${a.name} are newer than this text, so the text was not used. ${a.o} holds the page's answers unchanged.`);
    return;
  }
  const screenNotes = screensOf(d).filter((x) => answers[x.id]?.note).length;
  console.log(`Wrote ${a.o}: ${Object.keys(answers).filter((id) => Object.hasOwn(cards, id) && answers[id]?.pick).length} answers${screenNotes ? ` and ${screenNotes} screen ${screenNotes === 1 ? 'note' : 'notes'}` : ''} for ${a.name}.${blank.length ? ` Left blank: ${blank.join(', ')}.` : ''}`);
  if (stale.length) console.log(`Answered an older version of the card, so these still need a fresh answer: ${stale.join(', ')}.`);
  console.log(`Save it with ArtifactData: action "set", collection "reviewers", doc_id "${slug(a.name)}", file_path that file. If ${a.name} already has a document, read it first: set replaces the whole document.`);
}

const a = args(process.argv.slice(2));
if (a._[0] === 'build') build(a);
else if (a._[0] === 'markdown') markdown(a);
else if (a._[0] === 'round') round(a);
else if (a._[0] === 'enter') enter(a);
else if (a._[0] === 'github') github(a);
else if (a._[0] === 'invite') invite(a);
else if (a._[0] === 'revoke') revoke(a);
else if (import.meta.url === `file://${process.argv[1]}`) die('Usage: node build.mjs build|markdown|round|enter|github|invite|revoke <review.json> ... (see the header of this file)');
