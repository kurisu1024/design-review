# Guided Mock-up, PR 3 (0.6.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A review page with a guided mock-up in its own tab, and a What's new switch on both the mock-up and the pictures.

**Architecture:** `build.mjs` checks `demo.json` and its step files with a strict HTML reader of its own (`page/demo-check.mjs`), and embeds the jobs in the page's data. The page shows each step in a sandboxed frame from its own published file. The rules a test can reach are plain functions in a new `page/guide.js`, inlined like `state.js`: what a press or a typed value does, where a tag or pointer goes, and what a tab counts. The template draws the Mock-up tab inside a marked part, `demo`, so a review without a demo builds as before.

**Tech Stack:** Node with no dependencies, plain browser JavaScript and CSS, bash tests with `jq`.

**Spec:** `docs/superpowers/specs/2026-12-01-guided-mockup-design.md`. Its sections on pins, notes, agents and republishing are PR 4 and PR 5, not this plan.

**Approved:** by the user on December 1, 2026, to be built by one session with one fresh review of the whole branch at the end. Use superpowers:executing-plans.

**Base:** 0.5.0 must be merged first. Then, in this worktree: `git fetch origin && git rebase origin/main`. The working example the user approved is a private page. The driver session has its files and gives you the path. Read it for the behavior and the look. Copy any of its logic you keep into the functions below, and don't copy its data.

## Global Constraints

- A review with no `demo` and no `new` or `changed` on any picture builds and behaves as before. Byte-identical to 0.5.0: `markdown` and `round` output, and the page's `<title>` line and data block. The page's script and CSS may change. A test proves the page without a demo carries none of `demo{`, `}demo`, `Mock-up`, `mockup-`, `guide`.
- The deployed Google script isn't changed.
- 17 px text, 44 px controls, 7:1 contrast in both themes, no meaning by color alone.
- Every text from `demo.json`, a step's `data-label`, `data-new` or `data-changed`, or a picture's box is set as text, never as markup.
- Finished jobs, What's new choices and anything typed in a mock field are never in a store record, a Google link, a GitHub comment or Copy answers. Typed text and ticked actions are never put in browser storage.
- Limits from the spec, exactly: job `id` lowercase letters and digits, unique, at most 12. Step `id` `<job>-<number>`. `who`, `what`, `goal`, `done`, `situation`, `ask`: required, at most 300 characters. `facts`: at most 8 on a job. `judge`: 1 to 5. `width` 320 to 1600, `height` 300 to 4000. `data-mark` names: lowercase letters, digits and hyphens, at most 30, unique in a step.
- The user runs every push and pull request. No attribution lines. Don't touch `~/.design-review`, a live page or the watcher.
- `scripts/check` runs every test file. A new test file is added to it.

## Review Focus

1. **A step whose content is taller than its `height`.** It's cut off with no sign. Expect the tab to say "This step is taller than its frame, so part of it is hidden." (Task 5)
2. **A republish while someone is halfway through a job.** Expect the step, what was typed and what was ticked to come back. (Task 5)
3. **An address to a step that a later publish removed.** Expect the list of jobs, with "That step isn't in this mock-up any more." (Task 5)
4. **Arrow keys inside a mock field.** Expect the cursor to move in the field, not the step to change. (Task 2)
5. **A person asked for the screens only, on a review with a mock-up and pictures.** Expect Start on the first visit, then the Mock-up tab, and **Go to the mock-up** on Start. (Task 6)

---

### Task 1: `demo.json` and its steps are checked at build

**Files:**
- Create: `skills/design-review/page/demo-check.mjs`
- Create: `tests/design-review-demo-test`, and `tests/fixtures/demo/` (a review with two jobs, three steps each, `demo.css`, one font file, and two pictures)
- Modify: `skills/design-review/page/build.mjs` (`check`, `checkScreens`, `build`), `scripts/check`

**Interfaces:**
- Produces, in `demo-check.mjs`, exported:
  - `readHtml(text: string) -> {nodes: Node[], error: string|null}`. `Node` is `{tag, attrs: {name: value}, children: Node[], text: string, line}`, with text nodes as `{tag: '#text', text}`. It reads elements, void elements, comments and a doctype, with attribute values in double or single quotes. Anything else, such as an unquoted value or a tag left open, is an `error` naming its line.
  - `checkDemo(d, base) -> {faults: string[], demo: DemoData, files: string[]}`. `DemoData` is what the page gets as `D.demo`: the jobs as written, with each step's `file` made `demo/<file>`. `files` is every file to publish, relative to `review.json`'s folder.
  - `visibleText(nodes) -> string`, the text a person sees, with runs of spaces made one.
- `build` calls `checkDemo` when `d.demo` is set, joins its faults into the contract's list, sets `d.demo` to `DemoData` in the page's data, and prints `demo` files with the images in the `files` map line.
- `checkScreens` takes `items[].new` and `items[].changed`: lists of `{box: [x, y, w, h], label, reason}`.

- [ ] **Step 1: Write the failing tests** in `tests/design-review-demo-test`. Each refusal is one fixture copy changed with `jq` or `sed`, built, and checked for exit 1, no output file, and its line:

| Change to the fixture | The line contains |
| --- | --- |
| a step's action names a mark the step doesn't have | `step helpers-2: action 1 names "helpers-face", which isn't in the step` |
| a `type` action on a mark with no field | `is not a field` |
| a `choose` text that isn't one of the `<select>`'s options | `"North" is not an option` |
| the last action is a press whose element has no `data-go` | `last action must lead to "helpers-3"` |
| `next` names no step | `leads to "helpers-9", which isn't a step` |
| a step that no job's first step reaches | `step helpers-3 can't be reached` |
| a `data-mark` with no `data-label` | `has no data-label` |
| a mark name used twice in a step | `"review" is used twice` |
| `data-front` on two elements | `data-front on more than one element` |
| `<script>` in a step | `step helpers-1: <script> is not allowed` |
| `onclick=` in a step | `onclick is not allowed` |
| `href="https://example.test"` in a step | `leaves the demo folder` |
| `@import url(https://x)` in `demo.css` | `demo.css: leaves the demo folder` |
| `<iframe>`, `<object>`, `<embed>`, `<base>`, `<meta http-equiv>`, `<form action>`, `javascript:` | one line each |
| `<td class=x>` | `can't be read: line` |
| a file that isn't there | `no such file` |
| `width` 1601, `height` 299, `judge` empty, `who` of 301 characters, job `id` `Helpers_1` | one line each, naming the field |
| a picture's box `[90, 10, 20, 5]` | `F1: new box 1 is outside the picture` |
| a picture's box `[10, 10, 0, 5]` | `has no size` |

Then:

```bash
node "$b" build "$fx/review.json" -o "$tmp/d.html" >"$tmp/out" 2>&1
ok "the fixture builds" '[ $? -eq 0 ]'
ok "every demo file is in the files map" 'grep -F "\"demo/demo.css\"" "$tmp/out" && grep -F "\"demo/steps/helpers-1.html\"" "$tmp/out" && grep -F "\"demo/files/geist.woff2\"" "$tmp/out"'
ok "an xmlns is allowed" 'grep -q xmlns "$fx/demo/steps/helpers-1.html"'
ok "the page's data holds the jobs, with paths under demo/" 'grep -q "\"file\":\"demo/steps/helpers-1.html\"" "$tmp/d.html"'
```

And in node: `readHtml('<p a="1">x<br></p>')` gives one `p` with `attrs.a === '1'`, a text node and a `br`. `visibleText` of `<p>A  <b>b</b>\n c</p>` is `A b c`.

- [ ] **Step 2: Run `bash tests/design-review-demo-test`.** Expected: FAIL on every line.
- [ ] **Step 3: Implement** `demo-check.mjs` and the `build.mjs` changes. A step is finished by doing its actions in order: check each action against the step's own nodes, and walk `next` from each job's first step to find what's reached. Paths are resolved against the demo folder and must stay inside it.
- [ ] **Step 4: Run `scripts/check`.** Expected: every file prints its `ok` line.
- [ ] **Step 5: Commit:** `Mock-up: demo.json and its steps are checked at build`

### Task 2: The guide's rules

**Files:**
- Create: `skills/design-review/page/guide.js`
- Modify: `page/build.mjs` (inline it at `/*__GUIDE_JS__*/`, inside the `demo` part), `tests/design-review-page-test`

**Interfaces:**
- Produces, plain functions with no page elements, loaded in tests with `new Function`:
  - `actionsDone(actions, values, pressed) -> number`. `values` maps a mark to what's typed or chosen there. `pressed` is the marks pressed in order. Counts the leading actions that are done: `type` and `choose` when the value, trimmed, equals `text` exactly. `press` when pressed after the actions before it were done.
  - `onPress(step, values, mark, goTo, stepIndex) -> {go: string|null, say: string}`. `goTo` is the pressed element's `data-go` or `''`, and `stepIndex` maps step ids in this job to their order.
  - `place(target, size, taken, avoid, bounds, order) -> {x, y}`. Rects are `{x, y, w, h}`. `order` is the sides to try: `'right'`, `'above'`, `'left'`, `'below'`, `'margin-left'`. It returns the first side inside `bounds` that overlaps nothing in `taken` or `avoid`, and otherwise the one with fewest overlaps.
  - `arrowsMove(tagName, type) -> boolean`, false for a text, number, search or multi-line field and a `<select>`.
  - `jobsLeft(jobs, done) -> number`.

- [ ] **Step 1: Write the failing tests** in `tests/design-review-page-test`, in its `check` style. A step with actions `type helpers-face 12`, `type helpers-books 4`, `press review`, whose `review` goes to `helpers-3`:

```js
check('actionsDone: typed text must match after trimming', () => {
  assert.strictEqual(G.actionsDone(A, { 'helpers-face': ' 12 ' }, []), 1);
  assert.strictEqual(G.actionsDone(A, { 'helpers-face': '120' }, []), 0);
  assert.strictEqual(G.actionsDone(A, { 'helpers-face': '12', 'helpers-books': '4' }, []), 2);
});
check('onPress: the last button after the actions goes on', () =>
  assert.deepStrictEqual(G.onPress(S, { 'helpers-face': '12', 'helpers-books': '4' }, 'review', 'helpers-3', I), { go: 'helpers-3', say: '' }));
check('onPress: too early says what comes first', () =>
  assert.deepStrictEqual(G.onPress(S, {}, 'review', 'helpers-3', I), { go: null, say: 'Not yet. First: Type 12 for Face painting.' }));
check('onPress: a link back to an earlier step goes there', () =>
  assert.deepStrictEqual(G.onPress(S, {}, 'back', 'helpers-1', I), { go: 'helpers-1', say: '' }));
check('onPress: anything else says what to do next', () =>
  assert.deepStrictEqual(G.onPress(S, {}, 'cancel-x', '', I), { go: null, say: "That isn't part of this job. Next: Type 12 for Face painting." }));
check('onPress: on the last step', () =>
  assert.deepStrictEqual(G.onPress(LAST, {}, 'x', '', I), { go: null, say: 'The job is done. Use Back to look again.' }));
check('place: right when it fits, else the next side, never over the target', ...);
check('place: margin-left reaches past the left edge by the margin only', ...);
check('arrowsMove: not in a field or a select', () => {
  assert.strictEqual(G.arrowsMove('INPUT', 'number'), false); assert.strictEqual(G.arrowsMove('SELECT', ''), false);
  assert.strictEqual(G.arrowsMove('BUTTON', ''), true); assert.strictEqual(G.arrowsMove('INPUT', 'checkbox'), true); });
check('jobsLeft', () => assert.strictEqual(G.jobsLeft([{ id: 'a' }, { id: 'b' }], { a: true, constructor: true }), 1));
```

The two `place` cases: a 100×40 tag beside a target at the right edge goes above it, and a target with every side taken returns the side with fewest overlaps.

- [ ] **Step 2: Run `bash tests/design-review-page-test`.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement** `guide.js`. The words in `say` are exact as in the tests.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Mock-up: the guide's rules`

### Task 3: The Mock-up tab, its jobs and a step

**Files:**
- Modify: `page/template.html` (a `demo` part: the tab, jobs list, job page, step view), `page/build.mjs` (`part(tpl2, 'demo', !!d.demo)`), `page/state.js` (`tabCounts`, `startGo`, `route`), `tests/design-review-page-script-test`, `tests/design-review-screens-test`

**Interfaces:**
- Consumes: `D.demo` (Task 1), `guide.js` (Task 2).
- Produces: tab `mockup`, panel `panel-mockup`. `tabCounts(cards, screens, draft, asks, jobs, done)` adds `mockup`, the jobs left. `startGo(own, counts, named)` gives `Go to the mock-up` when `own` is `'mockup'`. `ownTab()` is `mockup` for a person asked for the screens only on a review with a demo. `route` takes `#mockup` and `#mockup-<step>` and returns `{tab: 'mockup', target: '<step id>' or ''}`. The browser keeps finished jobs in `local.jobsDone`, `{jobId: true}`.

- [ ] **Step 1: Write the failing tests.** In the page script test, with a page built from the fixture:
  - The tabs read `Start`, `Decisions, 2 to do`, `Mock-up, 2 to do`, `Screens, 2 to do`.
  - `#mockup` shows the list of two jobs, each with its title and goal. Its button opens that job's page: `who`, `what`, `goal`, the facts, `done`, the `judge` questions, and **Start the job**.
  - `#mockup-helpers-2` opens that step: the instruction says `Type 12 for Face painting`, the panel shows the step's title, `situation`, the three actions, the `ask`, and the facts as changed on that step.
  - **About this job** shows the job's page with **Go on with the job**, which returns to the same step.
  - Reaching a job's last step marks it done: the tab reads `Mock-up, 1 to do`, and a reload keeps it. A store record, the Google link's answers, Copy answers and the GitHub comment hold no `jobsDone`.
  - A page without a demo: no Mock-up tab, and the screens test's list of absent strings gains `demo{`, `}demo`, `Mock-up`, `mockup-`, `guide`.
  - State: `tabCounts` and `startGo` cases for `mockup`, and `route('#mockup-helpers-2', known, 'start')` is `{tab: 'mockup', target: 'helpers-2'}`.
- [ ] **Step 2: Run both test files.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.** The step view is the example's layout: the instruction bar over the frame, the panel beside it from 1000 px wide and under it below that. The frame is `<iframe sandbox="allow-same-origin">`, `width` × `height` at layout, scaled to fit. On load, read the document. If it can't be read, fetch the step's file and `demo/demo.css`, inline the stylesheet with its `url(` addresses made absolute, and set `srcdoc`. If that fails too, the panel says `This step couldn't be shown.` and, with a `screen`, shows that picture. The frame's `click`, `input` and `change` go through `onPress` and `actionsDone`. The bar's Previous and Next are **Back** and **Skip to next step** here.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Mock-up: the tab, its jobs and a step`

### Task 4: What's new, on steps and pictures

**Files:** Modify: `page/template.html` (a layer over the frame and over each picture in Screens, in the `demo` and `screens` parts), `tests/design-review-page-script-test`, `tests/design-review-page-test` (CSS).

**Interfaces:**
- Consumes: `place` (Task 2).
- Produces: a switch, **Show what's new**, with `role="switch"`, on the step view and on each picture. It becomes a `<select>` of `Off`, `New in the app`, `Changed since the last round` when that view has both kinds. The choice is kept in `local.whatsNew = {mockup: boolean|string, screens: boolean|string}`, starting off for the mock-up and on for pictures.

- [ ] **Step 1: Write the failing tests:**
  - On a picture with two new boxes, the switch is on, two outlines and tags **New A** and **New B** show, and the list beside the picture holds `New A: <label>. <reason>`. Off hides both and the list.
  - On a step, the switch starts off. The pointer and the instruction are unchanged when it's turned on.
  - The choice survives a reload, for each style on its own, and is in none of the places listed in Task 3.
  - With `data-front` on a dialog, only the dialog's new areas are tagged. (Fake frame document: the page reads it through one function, `readStep(doc)`, that this test calls with a small tree.)
  - CSS: tags and outlines meet 7:1 in both themes, and a tag is at least 44 px tall.
- [ ] **Step 2: Run both test files.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.** Tags go outside their outline, in the margin when there's room, and never over another new area, through `place`. Pressing a tag moves the focus to its entry in the list. The full-size view of a picture shows no tags.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Mock-up: What's new on steps and pictures`

### Task 5: The pointer, full window, phones, and what can go wrong

**Files:** Modify: `page/template.html`, `tests/design-review-page-script-test`.

**Interfaces:**
- Consumes: `place`, `onPress`, `arrowsMove` (Task 2).
- Produces: the pointer, an outline and a tag saying `Click here`, `Type <text>` or `Choose <text>` on the current action's mark. **Full window**. A snapshot for the viewer's update hook: `window.claude.hot.snapshot(() => ({step, values, pressed}))`, and on boot `window.claude.hot.data`.

- [ ] **Step 1: Write the failing tests:**
  - **Review Focus 2.** With a fake `window.claude.hot` whose `data` is `{step: 'helpers-2', values: {'helpers-face': '12'}, pressed: []}`, the page opens on `helpers-2` with action 2 current.
  - **Review Focus 3.** `#mockup-helpers-9` opens the list of jobs with `That step isn't in this mock-up any more.`
  - **Review Focus 1.** A step whose frame reports `scrollHeight` 1200 with `height` 900 shows `This step is taller than its frame, so part of it is hidden.`
  - The instruction is in a live region, and changes with each action.
  - What was typed on `helpers-2` is there again after Back from `helpers-3`, and gone after **Start the job again**.
  - Esc leaves full window. The arrow keys move between steps only when `arrowsMove` is true for the focused element.
- [ ] **Step 2: Run the test file.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.** The pointer's pulse stops under `prefers-reduced-motion`. Full window fills the window, and on a window under 700 px wide shows the step at actual size with scrolling.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Mock-up: the pointer, full window, and keeping a job through a republish`

### Task 6: Who lands where, saved publishes, the skill, and the version

**Files:** Modify: `page/build.mjs` (`build --previous`), `SKILL.md`, `page/review-json.md`, `README.md`, `.claude-plugin/plugin.json`, the tests.

**Interfaces:**
- Consumes: `readHtml`, `visibleText` (Task 1).
- Produces: `build --previous <folder>`, where the folder holds `review.json` and `demo/` from the last publish.

- [ ] **Step 1: Write the failing tests:**
  - **Review Focus 5.** Robin, asked for the screens only, on a review with a demo and pictures: the first visit opens Start with **Go to the mock-up**, and after it, Mock-up.
  - `--previous` with one step's visible text changed and no `data-changed`: prints `UNTAGGED helpers-2`, and builds. With a mark's `data-label` changed and the step's `rev` kept: refused with `helpers-2: "review" changed its label from "Check and share" to "Share"; raise rev`.
  - `parts` with `screens` on a review with a demo and no `screens` is still refused.
  - The version is `0.6.0`. `SKILL.md` holds `demo.json`, `published/` and `--previous`.
- [ ] **Step 2: Run the tests.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.**
  - `review-json.md`: `demo`, the files, every field and tag with its rule, `new` and `changed` on pictures, and what the reviewer sees.
  - `SKILL.md`, in Phase A step 6: a review with a demo. The skill does each job from start to end in a browser and looks at each picture with its boxes drawn before the first publish. After each publish it copies `review.json` and `demo/` to `<ws>/published/<n>/`, and passes the last one as `--previous`. Adding a mock-up to a page that's already shared needs its own yes. The intake question about styles is not added: it comes with PR 4.
- [ ] **Step 3b:** Write `.superpowers/pr/mockup-body.md`, with what wasn't checked and the hand runbook below.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `0.6.0: the guided mock-up`

## Hand runbook, before this merges

These are the design's runbook steps 1 to 6, on a private page built from the fixture.

1. Someone who has never seen the page says what the job is and finishes it, with no help.
2. Wrong press, early press, wrong number, Back: each time the page says what to do, and the typing is still there.
3. What's new on and off, on a step and a picture.
4. A step opened from a link in a fresh browser, then a reload.
5. A job on a real phone, and signed out. Read the page at 200% zoom. **This is the design's gate: if the frame can't be read either way on a phone or signed out, stop and tell the user before merging.**
6. The refusals in Task 1, by hand once on the real skill path.
