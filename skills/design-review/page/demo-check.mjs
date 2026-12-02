// The guided mock-up's files, checked at build: demo.json, each step's HTML and demo.css. No dependencies. A step is
// read by the strict reader below, which takes plain, well-formed HTML with quoted attributes and refuses the rest with
// its line, so what it checked is what a browser reads. A step runs no scripts (its frame is sandboxed). These checks
// also keep it from loading anything from outside the demo folder, and make sure every job can be finished.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';

// Where a browser would move or close an element, so that what is inside a mark here is not inside it there: a block in a
// paragraph, a link in a link, something in a table that is not part of one. Each is refused. '' when tag is fine there.
const CLOSES_P = new Set(('address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li dd dt main menu nav ol p pre search section summary table ul').split(' '));
const P_SCOPE = new Set('button table td th caption html object svg'.split(' '));
const ITEM_STOPS = new Set('ul ol menu dl table td th caption section article main nav aside header footer fieldset form button blockquote details summary figure figcaption select body html pre center dir h1 h2 h3 h4 h5 h6 svg'.split(' '));
const PARTS_OF = { table: 'caption colgroup thead tbody tfoot tr style script', thead: 'tr style script', tbody: 'tr style script', tfoot: 'tr style script', tr: 'td th style script', colgroup: 'col', select: 'option optgroup hr script', optgroup: 'option script', option: 'script' };
const ONLY_IN = { td: 'tr', th: 'tr', tr: 'table thead tbody tfoot', thead: 'table', tbody: 'table', tfoot: 'table', caption: 'table', colgroup: 'table', col: 'colgroup', option: 'select optgroup datalist', optgroup: 'select' };
const isPart = (list, tag) => list.split(' ').includes(tag);
function misplaced(tag, stack) {
  const parent = stack[stack.length - 1].tag, up = stack.slice(1).reverse().map((n) => n.tag);
  if (up.includes('svg')) return '';
  const until = (stops, of) => { for (const t of up) { if (of.includes(t)) return t; if (stops.has(t)) return ''; } return ''; };
  if (Object.hasOwn(PARTS_OF, parent) && !isPart(PARTS_OF[parent], tag)) return `<${tag}> in a <${parent}>`;
  if (Object.hasOwn(ONLY_IN, tag) && !isPart(ONLY_IN[tag], parent) && parent !== '#root') return `<${tag}> that is not in a <${ONLY_IN[tag].split(' ')[0]}>`;
  if (CLOSES_P.has(tag) && until(P_SCOPE, ['p'])) return `<${tag}> in a <p>`;
  if (tag === 'a' && until(new Set(['td', 'th', 'caption']), ['a'])) return '<a> in an <a>';
  if (tag === 'button' && until(new Set(['td', 'th', 'caption', 'table']), ['button'])) return '<button> in a <button>';
  if (tag === 'form' && up.includes('form')) return '<form> in a <form>';
  if (tag === 'li' && until(ITEM_STOPS, ['li'])) return '<li> straight in an <li>';
  if ((tag === 'dd' || tag === 'dt') && until(ITEM_STOPS, ['dd', 'dt'])) return `<${tag}> straight in another`;
  if (/^h[1-6]$/.test(tag) && /^h[1-6]$/.test(parent)) return `<${tag}> in a <${parent}>`;
  return '';
}

const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'base']);
// Elements whose content is text and not tags. A tag in one is refused, except in the ones that are never allowed.
const TEXT_ONLY = new Set(['style', 'title', 'textarea']);
const NEVER_READ = new Set(['script', 'iframe', 'xmp', 'noembed', 'noframes', 'plaintext']);
// Decoded by name. Any other name is refused, so an address can't be spelled in a way only a browser reads.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', deg: '°', middot: '·', bull: '•', hellip: '…',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', minus: '−', plusmn: '±', frac12: '½', larr: '←', rarr: '→', uarr: '↑', darr: '↓', check: '✓', cent: '¢', pound: '£', euro: '€' };

/**
 * The elements in text: {nodes, error}. A node is {tag, attrs, children, text, line}, with text as {tag: '#text', text}.
 * Names are lower case and entities are decoded. error is null, or "line N: …" for the first thing it can't read.
 */
export function readHtml(text) {
  const root = { tag: '#root', attrs: {}, children: [], text: '', line: 1 };
  const stack = [root];
  let i = 0;
  const lineAt = (at) => { let n = 1; for (let k = 0; k < at; k++) if (text.charCodeAt(k) === 10) n++; return n; };
  const fail = (at, why) => { throw new Error(`line ${lineAt(at)}: ${why}`); };
  const decode = (s, at) => s.replace(/&(#[xX][0-9a-fA-F]+;|#[0-9]+;|[a-zA-Z][a-zA-Z0-9]*;?|#)/g, (all, e) => {
    if (!e.endsWith(';')) return fail(at, `"${all}" has no end`);
    const name = e.slice(0, -1);
    if (name[0] === '#') {
      const n = /^#[xX]/.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      // A browser reads 0x80 to 0x9F as other characters, and the rest of these as none.
      if (!(n > 0 && n <= 0x10ffff) || (n >= 0x80 && n <= 0x9f) || (n >= 0xd800 && n <= 0xdfff)) return fail(at, `"${all}" is not a character`);
      return String.fromCodePoint(n);
    }
    return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : fail(at, `"${all}" is not an entity this reader knows`);
  });
  const add = (node) => { stack[stack.length - 1].children.push(node); return node; };
  const addText = (s, at) => { const p = stack[stack.length - 1].tag; if (s.trim() && Object.hasOwn(PARTS_OF, p) && p !== 'option' && !stack.some((n) => n.tag === 'svg')) fail(at + s.search(/\S/), `text straight in a <${p}>`); if (s) add({ tag: '#text', attrs: {}, children: [], text: decode(s, at), line: lineAt(at) }); };
  try {
    const nul = text.indexOf('\0');
    if (nul >= 0) fail(nul, 'a NUL character');
    if (text.charCodeAt(0) === 0xfeff) i = 1;
    while (i < text.length) {
      const lt = text.indexOf('<', i);
      if (lt < 0) { addText(text.slice(i), i); break; }
      addText(text.slice(i, lt), i);
      i = lt;
      if (text.startsWith('<!--', i)) {
        const end = text.indexOf('-->', i + 4), body = end < 0 ? '' : text.slice(i + 4, end);
        if (end < 0) fail(i, 'a comment with no end');
        if (/^-?>/.test(text.slice(i + 4)) || body.includes('--!>') || body.includes('<!--') || body.endsWith('-') || body.endsWith('<!-')) fail(i, 'a comment a browser could end elsewhere');
        i = end + 3; continue;
      }
      if (/^<!doctype html>/i.test(text.slice(i, i + 15))) {
        if (root.children.some((n) => n.tag !== '#text' || n.text.trim()) || stack.length > 1) fail(i, 'a doctype that is not first');
        i += 15; continue;
      }
      const close = /^<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(text.slice(i, i + 200));
      if (close) {
        const tag = close[1].toLowerCase(), top = stack[stack.length - 1];
        if (stack.length < 2) fail(i, `</${tag}> closes nothing`);
        if (top.tag !== tag) fail(i, `</${tag}> closes <${top.tag}>, opened on line ${top.line}`);
        stack.pop(); i += close[0].length; continue;
      }
      const open = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(text.slice(i, i + 200));
      if (!open) fail(i, 'a < that does not start a tag');
      const at = i, node = { tag: open[1].toLowerCase(), attrs: Object.create(null), children: [], text: '', line: lineAt(i) };
      i += open[0].length;
      let selfClosed = false;
      for (;;) {
        const space = /^[ \t\r\n\f]*/.exec(text.slice(i))[0].length;
        i += space;
        if (i >= text.length) fail(at, `<${node.tag}> has no end`);
        if (text[i] === '>') { i++; break; }
        if (text.startsWith('/>', i)) { selfClosed = true; i += 2; break; }
        if (!space) fail(i, `<${node.tag}> can't be read here`);
        const name = /^[^\s"'<>/=]+/.exec(text.slice(i));
        if (!name) fail(i, `<${node.tag}> has an attribute that can't be read`);
        const key = name[0].toLowerCase();
        if (Object.hasOwn(node.attrs, key)) fail(i, `${key} is given twice`);
        i += name[0].length;
        let value = '';
        const eq = /^[ \t\r\n\f]*=[ \t\r\n\f]*/.exec(text.slice(i));
        if (eq) {
          i += eq[0].length;
          const q = text[i];
          if (q !== '"' && q !== "'") fail(i, `${key} has a value with no quotes`);
          const end = text.indexOf(q, i + 1);
          if (end < 0) fail(i, `${key} has a value with no end`);
          value = decode(text.slice(i + 1, end), i); i = end + 1;
        }
        node.attrs[key] = value;
      }
      const wrong = misplaced(node.tag, stack);
      if (wrong) fail(at, wrong);
      add(node);
      const inSvg = node.tag === 'svg' || stack.some((n) => n.tag === 'svg');
      if (VOID.has(node.tag)) { if (inSvg) fail(at, `<${node.tag}> in an svg`); continue; }
      if (selfClosed) { if (!inSvg) fail(at, `<${node.tag} /> is not an element that closes itself`); continue; }
      if (NEVER_READ.has(node.tag) || (TEXT_ONLY.has(node.tag) && !(inSvg && node.tag === 'title'))) {
        const m = new RegExp(`</${node.tag}\\s*>`, 'i').exec(text.slice(i));
        if (!m) fail(at, `<${node.tag}> has no end`);
        const body = text.slice(i, i + m.index);
        if (!NEVER_READ.has(node.tag) && body.includes('<')) fail(i + body.indexOf('<'), `a tag in <${node.tag}>`);
        if (body) node.children.push({ tag: '#text', attrs: {}, children: [], text: node.tag === 'style' || NEVER_READ.has(node.tag) ? body : decode(body, i), line: lineAt(i) });
        i += m.index + m[0].length; continue;
      }
      stack.push(node);
    }
    if (stack.length > 1) { const n = stack[stack.length - 1]; throw new Error(`line ${n.line}: <${n.tag}> is left open`); }
  } catch (e) { return { nodes: [], error: e.message }; }
  return { nodes: root.children, error: null };
}

const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var']);
const UNSEEN = new Set(['head', 'title', 'style', 'script', 'template']);

/** The text a person sees, with runs of spaces made one. Blocks are parted by a space, and inline words are not. */
export function visibleText(nodes) {
  let out = '';
  const walk = (list) => list.forEach((n) => {
    if (n.tag === '#text') { out += n.text; return; }
    if (UNSEEN.has(n.tag) || Object.hasOwn(n.attrs, 'hidden')) return;
    const block = !INLINE.has(n.tag);
    if (block) out += ' ';
    walk(n.children);
    if (block) out += ' ';
  });
  walk(nodes);
  return out.replace(/\s+/g, ' ').trim();
}

/** Every element, in order, each with the elements it is in. */
export function elements(nodes, inside = [], out = []) {
  for (const n of nodes) if (n.tag !== '#text') { out.push({ n, inside }); elements(n.children, [...inside, n], out); }
  return out;
}

const NOT_ALLOWED = new Set(['script', 'iframe', 'object', 'embed', 'base', 'frame', 'frameset', 'applet', 'noscript', 'noembed', 'noframes', 'xmp', 'plaintext', 'template', 'math', 'portal', 'foreignobject', 'animate', 'animatemotion', 'animatetransform', 'set']);
const SVG_ONLY = new Set(['svg', 'g', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'defs', 'clippath', 'lineargradient', 'radialgradient', 'stop', 'title', 'desc']);
// What an attribute may hold without being an address, whatever it reads like.
const WORDS = /^(xmlns(:.*)?|data-.*|aria-.*|alt|title|placeholder|value|content|label|id|class|name|d|for|lang|summary)$/;
const ADDRESS = new Set(['src', 'href', 'xlink:href', 'poster', 'background', 'cite', 'longdesc', 'ping', 'data', 'codebase', 'manifest']);
const ROOT = 'http://demo.invalid/demo/';

// Where an address written in the file at `from` (its path in the demo folder) leads: {inside, path}. A browser's own
// rules resolve it, so escapes, backslashes and dots in the path mean here what they mean there.
function leads(value, from) {
  const v = value.trim();
  if (v === '' || v[0] === '#') return { inside: true, path: null };
  let u;
  try { u = new URL(v, ROOT + from); } catch { return { inside: false }; }
  if (u.origin !== 'http://demo.invalid' || !u.pathname.startsWith('/demo/') || u.username || u.password) return { inside: false };
  let path;
  try { path = decodeURIComponent(u.pathname.slice('/demo/'.length)); } catch { return { inside: false }; }
  if (posix.normalize(path) !== path || path.startsWith('..') || path.includes('\\')) return { inside: false };
  return { inside: true, path };
}

// A picture or a font written into the address itself. Allowed only in url() in CSS, and in an <img>'s src.
const isData = (v) => /^\s*data:(image|font)\/[a-z0-9.+-]+[;,]/i.test(v);

// The addresses in a stylesheet: every url(), @import and image-set() text, after comments are dropped and escapes are
// read, each as {value, data}: data is whether a data: picture may be there. Text elsewhere, such as content, is not one.
const LOADS = (f) => /^(url|src|(-webkit-)?image-set|image|cross-fade)$/.test(f);
// What an address with a backslash in it is read as: one that leads nowhere, so it is refused.
const UNREADABLE = 'https://unreadable.invalid/';
function cssAddresses(css) {
  const t = css.replace(/\r\n?|\f/g, '\n'), out = [];
  const found = (value, data) => out.push({ value: value.includes('\\') && !(data && isData(value)) ? UNREADABLE : value, data, sheet: importing });
  let i = 0, fn = [], importing = false, word = '';
  while (i < t.length) {
    const c = t[i];
    // A comment ends a word: red, then a comment, then url( is a url.
    if (t.startsWith('/*', i)) { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; word = ''; continue; }
    if (c === '"' || c === "'") {
      let e = i + 1;
      while (e < t.length && t[e] !== c && t[e] !== '\n') e += t[e] === '\\' ? 2 : 1;
      if (importing || (fn.some(LOADS) && !/^(type|format|tech)$/.test(fn[fn.length - 1]))) found(t.slice(i + 1, e), !importing && fn[fn.length - 1] === 'url');
      i = e + 1; word = ''; importing = false; continue;
    }
    if (c === '(') {
      // What a variable holds can't be known here, so none is allowed where a text is an address.
      if (word === 'var' && fn.some(LOADS)) found(UNREADABLE, false);
      const name = word;
      fn.push(word); word = '';
      if (name === 'url' || name === 'src') {
        const at = i + 1 + /^\s*/.exec(t.slice(i + 1))[0].length;
        if (t[at] !== '"' && t[at] !== "'" && !(t.startsWith('/*', at) && name === 'src')) {
          // An unquoted address runs to its ), and a comment's signs in it are part of it.
          let e = at;
          while (e < t.length && t[e] !== ')') e += t[e] === '\\' ? 2 : 1;
          found(t.slice(at, e).trim(), !importing && name === 'url');
          i = e; continue;
        }
      }
      i++; continue;
    }
    if (c === ')') { fn.pop(); word = ''; i++; continue; }
    // A name, its escapes read: a quote, a slash or a star that is escaped is only part of the name.
    const esc = c === '\\' ? /^\\([0-9a-fA-F]{1,6})[ \t\n]?|^\\([^\n])/.exec(t.slice(i, i + 9)) : null;
    if (esc) { const n = esc[1] ? parseInt(esc[1], 16) : 0; word += esc[1] ? (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '_') : esc[2]; word = word.toLowerCase(); i += esc[0].length; if (word === '@import') importing = true; continue; }
    if (/[a-zA-Z0-9_@-]/.test(c) || c >= '\u0080') { word = (c === '@' ? '' : word) + c.toLowerCase(); i++; if (word === '@import') importing = true; continue; }
    if (c === ';' || c === '{' || c === '}') { importing = false; if (c !== ';') fn = []; }
    word = ''; i++;
  }
  return out;
}

const text = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const TEXT_MAX = 300, FACTS_MAX = 8, JUDGE_MAX = 5, MARK = /^[a-z0-9-]{1,30}$/;
const FIELD_TYPES = new Set(['', 'text', 'number', 'search', 'email', 'tel', 'url', 'password']);
const isField = (n) => n.tag === 'textarea' || (n.tag === 'input' && FIELD_TYPES.has((n.attrs.type || '').toLowerCase()));
const isSelect = (n) => n.tag === 'select';
// Whatever can be typed in or chosen from. The page counts the same ones (readStep in template.html).
const isAnyField = (n) => n.tag === 'textarea' || n.tag === 'select' || (n.tag === 'input' && !/^(checkbox|radio|button|submit|reset|image|hidden|file|color|range)$/.test((n.attrs.type || '').toLowerCase()));
// The field a type or choose action is for: the mark itself, or the only field of any kind that it holds.
const fieldOf = (mark, is) => { const f = isAnyField(mark) ? [mark] : elements(mark.children).map((x) => x.n).filter(isAnyField); return f.length === 1 && is(f[0]) ? f[0] : null; };
// The option a browser shows chosen at first: the last one selected, or else the first that isn't disabled.
const chosenAtFirst = (select) => { const o = elements(select.children).map((x) => x.n).filter((n) => n.tag === 'option'), on = o.filter((n) => Object.hasOwn(n.attrs, 'selected')); return Object.hasOwn(select.attrs, 'multiple') ? null : on[on.length - 1] || o.find((n) => !Object.hasOwn(n.attrs, 'disabled')) || null; };

export const DEMO_PATH = 'demo: "demo/demo.json" is the one value allowed, or leave the field out';

/**
 * The demo of a review, read from base/demo. faults lists everything wrong, and is empty when a build may go on. demo
 * is what the page gets: the jobs as written, with each step's file under demo/. files is what to publish with the page,
 * each a path from base.
 */
export function checkDemo(d, base) {
  const faults = [], need = (ok, msg) => { if (!ok) faults.push(msg); return !!ok; };
  const folder = join(base, 'demo'), files = new Set();
  // A file a browser and this check read the same: UTF-8, with no byte order mark of another kind and no control character.
  const readText = (path, where) => {
    const bytes = readFileSync(join(folder, path));
    let s = null;
    try { s = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { s = null; }
    if (s === null || /[\u0000-\u0008\u000b\u000e-\u001f\u007f]/.test(s)) { need(false, `${where}: is not UTF-8 text, or holds a control character`); return null; }
    return s;
  };
  const there = (path) => { const f = join(folder, path); return existsSync(f) && statSync(f).isFile(); };
  // What each file names, and each step's marks with their labels: for pins.
  const uses = new Map(), marksOf = {};
  const done = (jobs) => ({ faults, demo: { jobs }, files: [...files].sort().map((f) => 'demo/' + f), uses, marks: marksOf });
  if (!need(d.demo === 'demo/demo.json', DEMO_PATH)) return done([]);
  if (!need(there('demo.json'), 'demo/demo.json: no such file')) return done([]);
  let json;
  try { json = JSON.parse(readFileSync(join(folder, 'demo.json'), 'utf8')); } catch (e) { need(false, `demo/demo.json is not valid JSON: ${e.message}`); return done([]); }
  const jobs = json && Array.isArray(json.jobs) ? json.jobs.filter((j) => j && typeof j === 'object') : [];
  if (!need(jobs.length >= 1 && jobs.length === json.jobs.length, 'demo.json: jobs: at least one, each an object')) return done([]);

  // A file the demo names: kept for publishing, and a stylesheet is read too.
  const seen = new Set();
  const address = (value, from, where, what, sheet) => {
    if (/^[\s\u0000- ]*(javascript|vbscript):/i.test(value.replace(/[\u0000-\u001f]/g, ''))) return need(false, `${where}: a javascript: address is not allowed`);
    const to = leads(value, from);
    if (!need(to.inside, `${where}: leaves the demo folder: ${what}`)) return;
    if (to.path === null) return;
    if (!need(to.path && there(to.path), `${where}: ${to.path || value}: no such file`)) return;
    if (sheet && !need(/\.css$/i.test(to.path), `${where}: ${to.path}: a stylesheet is a .css file`)) return;
    files.add(to.path);
    if (!uses.has(from)) uses.set(from, new Set());
    uses.get(from).add(to.path);
    if (/\.css$/i.test(to.path)) style(to.path);
  };
  const css = (body, from, where) => cssAddresses(body).forEach((v) => { if (!(v.data && isData(v.value))) address(v.value, from, where, `"${v.value}"`, v.sheet); });
  const style = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const body = readText(path, path);
    if (body === null) return;
    const set = /@charset\s*(["'])(.*?)\1/i.exec(body);
    need(!/@charset/i.test(body) || (set && /^utf-8$/i.test(set[2])), `${path}: @charset: UTF-8, or none`);
    css(body, path, path);
  };
  if (need(there('demo.css'), 'demo.css: no such file')) { files.add('demo.css'); style('demo.css'); }

  const facts = (list, where, max) => need(list == null || (Array.isArray(list) && list.length <= max && list.every((f) => f && text(f.name, TEXT_MAX) && text(f.text, TEXT_MAX))), `${where}: facts: ${max === FACTS_MAX ? 'up to eight, ' : ''}each {"name", "text"}`);
  const stepIds = new Set(jobs.flatMap((j) => (Array.isArray(j.steps) ? j.steps : []).map((s) => s?.id)).filter((x) => typeof x === 'string'));
  const usedJobs = new Set(), usedSteps = new Set(), screenIds = new Set((Array.isArray(d.screens?.items) ? d.screens.items : []).map((x) => x?.id));
  const out = [];
  for (const job of jobs) {
    const w = `job ${typeof job.id === 'string' ? job.id : '(no id)'}`;
    need(/^[a-z0-9]{1,12}$/.test(typeof job.id === 'string' ? job.id : ''), `${w}: id: lowercase letters and digits, at most 12`);
    need(!usedJobs.has(job.id), `${w}: id used twice`); usedJobs.add(job.id);
    for (const k of ['title', 'who', 'what', 'goal', 'done']) need(text(job[k], TEXT_MAX), `${w}: ${k}: text, at most ${TEXT_MAX} characters`);
    facts(job.facts, w, FACTS_MAX);
    need(Array.isArray(job.judge) && job.judge.length >= 1 && job.judge.length <= JUDGE_MAX && job.judge.every((q) => text(q, TEXT_MAX)), `${w}: judge: one to five questions`);
    const steps = Array.isArray(job.steps) ? job.steps.filter((s) => s && typeof s === 'object') : [];
    if (!need(steps.length >= 1 && steps.length === job.steps.length, `${w}: steps: at least one, each an object`)) { out.push({ ...job, steps: [] }); continue; }
    steps.forEach((s, k) => step(s, job, k === steps.length - 1));
    // Reached: from the job's first step, by next.
    const mine = new Map(steps.map((s) => [s.id, s])), reached = new Set();
    for (let at = steps[0]; at && !reached.has(at.id); at = mine.get(at.next)) reached.add(at.id);
    for (const s of steps) need(reached.has(s.id), `step ${s.id} can't be reached from the first step of its job`);
    out.push({ ...job, steps: steps.map((s) => ({ ...s, file: 'demo/' + s.file })) });
  }

  function step(s, job, last) {
    const w = `step ${typeof s.id === 'string' ? s.id : '(no id)'}`;
    need(typeof s.id === 'string' && new RegExp(`^${typeof job.id === 'string' && /^[a-z0-9]+$/.test(job.id) ? job.id : '[a-z0-9]+'}-[1-9][0-9]{0,3}$`).test(s.id), `${w}: id: <job>-<number>`);
    need(!usedSteps.has(s.id), `${w}: id used twice`); usedSteps.add(s.id);
    for (const k of ['title', 'situation', 'ask']) need(text(s[k], TEXT_MAX), `${w}: ${k}: text, at most ${TEXT_MAX} characters`);
    need(Number.isInteger(s.width) && s.width >= 320 && s.width <= 1600, `${w}: width: a whole number from 320 to 1600`);
    need(Number.isInteger(s.height) && s.height >= 300 && s.height <= 4000, `${w}: height: a whole number from 300 to 4000`);
    need(s.rev == null || (Number.isInteger(s.rev) && s.rev >= 1), `${w}: rev: a whole number from 1`);
    need(s.screen == null || screenIds.has(s.screen), `${w}: screen: ${s.screen} is not a picture of this review`);
    facts(s.facts, w, 99);
    const actions = Array.isArray(s.actions) ? s.actions.filter((a) => a && typeof a === 'object') : [];
    if (last) {
      need(s.actions == null || (Array.isArray(s.actions) && !s.actions.length), `${w}: actions: the job's last step has none`);
      need(s.next == null, `${w}: next: the job's last step has none`);
    } else {
      need(actions.length >= 1 && actions.length === s.actions.length, `${w}: actions: one or more, each an object`);
      if (need(typeof s.next === 'string' && s.next, `${w}: next: the step its last action leads to`)) {
        if (need(stepIds.has(s.next), `${w}: leads to "${s.next}", which isn't a step`)) need((job.steps || []).some((x) => x && x.id === s.next), `${w}: leads to "${s.next}", which isn't a step of this job`);
      }
    }
    if (!need(typeof s.file === 'string' && /^steps\/[A-Za-z0-9_-]+\.html$/.test(s.file), `${w}: file: steps/<id>.html`)) return;
    if (!need(there(s.file), `${w}: ${s.file}: no such file`)) return;
    files.add(s.file);
    const body = readText(s.file, `${w}: ${s.file}`);
    if (body === null) return;
    const { nodes, error } = readHtml(body);
    if (!need(!error, `${w}: ${s.file} can't be read: ${error}`)) return;
    // With no doctype a browser reads a page by older rules, such as a stylesheet in a file of any kind.
    if (!need(/^\ufeff?\s*<!doctype html>/i.test(body), `${w}: ${s.file} can't be read: line 1: it does not start with <!doctype html>`)) return;
    const all = elements(nodes), marks = new Map();
    const charsets = all.filter(({ n }) => n.tag === 'meta' && Object.hasOwn(n.attrs, 'charset'));
    need(charsets.length === 1 && /^utf-8$/i.test(charsets[0].n.attrs.charset.trim()), `${w}: <meta charset>: one, and "utf-8"`);
    const places = new Map(all.map((x) => [x.n, x.inside]));
    const off = (n) => Object.hasOwn(n.attrs, 'hidden') || (Object.hasOwn(n.attrs, 'disabled') && /^(input|select|textarea|button|fieldset|option|optgroup)$/.test(n.tag));
    const usable = (n) => ![n, ...(places.get(n) || [])].some(off) && !Object.hasOwn(n.attrs, 'readonly');
    for (const { n, inside } of all) element(n, inside, s.file, w);
    for (const { n } of all) {
      const has = (k) => Object.hasOwn(n.attrs, k);
      if (has('data-go')) need(stepIds.has(n.attrs['data-go']), `${w}: data-go leads to "${n.attrs['data-go']}", which isn't a step`);
      if (has('data-mark')) {
        const name = n.attrs['data-mark'];
        need(MARK.test(name), `${w}: data-mark "${name}": lowercase letters, digits and hyphens, at most 30`);
        need(text(n.attrs['data-label'], TEXT_MAX), `${w}: data-mark "${name}" has no data-label`);
        need(!marks.has(name), `${w}: data-mark "${name}" is used twice`); marks.set(name, n);
      }
      for (const k of ['data-new', 'data-changed']) if (has(k)) {
        need(text(n.attrs[k], TEXT_MAX), `${w}: ${k} on line ${n.line}: the reason, at most ${TEXT_MAX} characters`);
        need(text(n.attrs['data-label'], TEXT_MAX), `${w}: ${k} on line ${n.line} has no data-label`);
      }
    }
    marksOf[s.id] = Object.fromEntries([...marks].map(([name, n]) => [name, n.attrs['data-label']]));
    need(all.filter(({ n }) => Object.hasOwn(n.attrs, 'data-front')).length <= 1, `${w}: data-front on more than one element`);
    // A step is finished by doing its actions in order.
    actions.forEach((a, k) => {
      const at = `${w}: action ${k + 1}`;
      need(text(a.say, TEXT_MAX), `${at}: say: what to do, in words, at most ${TEXT_MAX} characters`);
      if (!need(['press', 'type', 'choose'].includes(a.do), `${at}: do: "press", "type" or "choose"`)) return;
      if (a.do !== 'press') need(text(a.text, TEXT_MAX) && a.text === a.text.trim(), `${at}: text: what to ${a.do}, at most ${TEXT_MAX} characters, with no space at either end`);
      const mark = typeof a.mark === 'string' ? marks.get(a.mark) : undefined;
      if (!need(mark, `${at} names "${a.mark}", which isn't in the step`)) return;
      if (a.do === 'press') {
        need(!isAnyField(mark), `${at}: "${a.mark}" is a field, not something to press`);
        need(usable(mark), `${at}: "${a.mark}" can't be used: it is disabled, or hidden`);
      }
      if (a.do === 'type') {
        const f = fieldOf(mark, isField);
        if (need(f, `${at}: "${a.mark}" is not a field, and does not hold exactly one`)) {
          need(usable(f), `${at}: "${a.mark}" can't be used: it is disabled, read-only or hidden`);
          const has = f.tag === 'textarea' ? f.children.map((c) => c.text).join('') : f.attrs.value || '';
          need(has.trim() !== a.text, `${at}: "${a.text}" is already in "${a.mark}", so nobody would type it`);
          need((f.attrs.type || '').toLowerCase() !== 'number' || /^-?[0-9]+(\.[0-9]+)?$/.test(a.text || ''), `${at}: "${a.mark}" is a number field, and can't hold "${a.text}"`);
        }
      }
      if (a.do === 'choose') {
        const f = fieldOf(mark, isSelect);
        if (need(f, `${at}: "${a.mark}" is not a <select>, and does not hold exactly one`)) {
          const o = elements(f.children).map((x) => x.n).find((n) => n.tag === 'option' && visibleText(n.children) === a.text);
          need(usable(f) && (!o || usable(o)), `${at}: "${a.mark}" can't be used: it, or the option, is disabled or hidden`);
          if (need(o, `${at}: "${a.text}" is not an option of "${a.mark}"`)) need(o !== chosenAtFirst(f), `${at}: "${a.text}" is already chosen in "${a.mark}", so nobody would choose it`);
        }
      }
    });
    if (!last && actions.length) {
      const a = actions[actions.length - 1], mark = marks.get(a.mark);
      need(a.do === 'press' && mark && mark.attrs['data-go'] === s.next, `${w}: its last action must lead to "${s.next}": a press on an element whose data-go is that step`);
    }
  }

  // One element of a step: what is never allowed, and every address it holds.
  function element(n, inside, file, w) {
    if (!need(!NOT_ALLOWED.has(n.tag), `${w}: <${n.tag}> is not allowed`)) return;
    if (inside.some((x) => x.tag === 'svg')) need(SVG_ONLY.has(n.tag), `${w}: <${n.tag}> is not allowed in an svg`);
    if (inside.some((x) => x.tag === 'svg') && inside.some((x) => x.tag === 'title' || x.tag === 'desc')) need(false, `${w}: <${n.tag}> is not allowed in <title> or <desc>`);
    if (n.tag === 'meta') need(!Object.hasOwn(n.attrs, 'http-equiv'), `${w}: <meta http-equiv> is not allowed`);
    if (n.tag === 'form') need(!Object.hasOwn(n.attrs, 'action'), `${w}: <form action> is not allowed`);
    if (n.tag === 'style') css(n.children.map((c) => c.text).join(''), file, w);
    for (const [k, v] of Object.entries(n.attrs)) {
      if (/^on/.test(k)) { need(false, `${w}: ${k} is not allowed`); continue; }
      if (k === 'formaction' || k === 'srcdoc') { need(false, `${w}: ${k} is not allowed`); continue; }
      if (k === 'style') { css(v, file, w); continue; }
      if ((k === 'href' || k === 'xlink:href') && (n.tag === 'svg' || inside.some((x) => x.tag === 'svg'))) { need(false, `${w}: ${k} is not allowed in an svg`); continue; }
      if (n.tag === 'img' && k === 'src' && isData(v)) continue;
      if (k === 'srcset' || k === 'imagesrcset') { v.split(',').forEach((x) => { const u = x.trim().split(/\s+/)[0]; if (u) address(u, file, w, `${k}="${u}"`); }); continue; }
      if (ADDRESS.has(k)) {
        // A link's own address goes nowhere (the page stops it), so it need not be a file.
        if (k === 'href' && n.tag === 'a' && leads(v, file).inside && !/^\s*data:/i.test(v)) continue;
        address(v, file, w, `${k}="${v}"`, n.tag === 'link' && /stylesheet/i.test(n.attrs.rel || '')); continue;
      }
      if (WORDS.test(k)) continue;
      css(v, file, w);
      if (/^\s*(https?:|\/\/)/i.test(v)) need(false, `${w}: leaves the demo folder: ${k}="${v}"`);
    }
  }
  return done(out);
}

/**
 * What changed in a demo since the last publish, whose review.json and demo/ are in `folder`: {faults, untagged, gone},
 * gone being the marks each step had and has no more, with their labels. A step
 * is untagged when the text a person sees changed and nothing in it says so (data-changed). A mark that kept its name
 * and changed its label in a step that kept its rev is a fault: the name is the thing, so a new label is a new meaning.
 * jobs are the demo's own, with each step's file under demo/ as the page gets it.
 */
export function sincePublish(jobs, base, folder) {
  const faults = [], untagged = [], gone = {}, read = (path) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
  const parse = (text) => { try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  const review = parse(read(join(folder, 'review.json')));
  if (!review) return { faults: [`--previous: no review.json that can be read in ${folder}`], untagged, gone };
  if (review.demo == null) return { faults, untagged, gone };
  const demo = parse(read(join(folder, 'demo', 'demo.json')));
  if (!demo || !Array.isArray(demo.jobs)) return { faults: [`--previous: no demo/demo.json that can be read in ${folder}`], untagged, gone };
  const before = new Map(demo.jobs.flatMap((j) => (Array.isArray(j?.steps) ? j.steps : [])).filter((s) => s && typeof s.id === 'string').map((s) => [s.id, s]));
  const parts = (text) => { const { nodes, error } = readHtml(text ?? ''); return text == null ? { error: 'no such file' } : { error, words: visibleText(nodes), all: elements(nodes).map((x) => x.n) }; };
  for (const s of jobs.flatMap((j) => j.steps)) {
    const old = before.get(s.id);
    if (!old) continue;
    const was = parts(read(join(folder, 'demo', String(old.file)))), is = parts(read(join(base, s.file)));
    if (was.error) { faults.push(`--previous: step ${s.id} can't be read there: ${was.error}`); continue; }
    if (is.error) continue;
    const mine = new Set(is.all.map((n) => n.attrs['data-mark']));
    for (const n of was.all) { const name = n.attrs['data-mark']; if (name !== undefined && !mine.has(name)) (gone[s.id] ||= {})[name] = n.attrs['data-label']; }
    if (was.words !== is.words && !is.all.some((n) => Object.hasOwn(n.attrs, 'data-changed'))) untagged.push(s.id);
    if ((old.rev ?? 1) !== (s.rev ?? 1)) continue;
    const labels = new Map(was.all.filter((n) => Object.hasOwn(n.attrs, 'data-mark')).map((n) => [n.attrs['data-mark'], n.attrs['data-label']]));
    for (const n of is.all) {
      const name = n.attrs['data-mark'];
      if (name !== undefined && labels.has(name) && labels.get(name) !== n.attrs['data-label']) faults.push(`${s.id}: "${name}" changed its label from "${labels.get(name)}" to "${n.attrs['data-label']}"; raise rev`);
    }
  }
  return { faults, untagged, gone };
}
