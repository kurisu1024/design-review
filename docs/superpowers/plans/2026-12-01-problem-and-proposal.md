# Problem and Proposal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reviewer reads the problem and the proposal before the questions, and each card says which part of the proposal it's about.

**Architecture:** Three new `review.json` fields, checked by `build.mjs` as all or none. The template draws them on Start and on each card in a marked part, `context`, which a review without them is built without. A per-name mark in the browser's storage decides whether a visit opens on Start. `state.js` holds the rules as plain functions, and the page calls them.

**Tech Stack:** Node (no dependencies), plain browser JavaScript and CSS, bash tests with `jq`.

**Spec:** `docs/superpowers/specs/2026-12-01-problem-and-proposal-design.md`

**Approved:** by the user on December 1, 2026, to be built by one session with one fresh review of the whole branch at the end. Use superpowers:executing-plans.

**Base:** branch `review-context`. Before Task 1, the notes filter (0.4.1) must be merged. Then run `git fetch origin && git rebase origin/main`. Line numbers here are from `aa21185` and will move.

## Global Constraints

- `start.problem`: text, at most 600 characters. `start.proposal`: one to eight of `{name, text}`, unique names, at most 40 and 300 characters. `about` on a card: a list of one or more proposal names. `start.what` stays required.
- All or none. The builder refuses a review with any of the three unless it has all of them, on every card.
- A review with none of the three builds and opens as it does now. Byte-identical to 0.3.0: `markdown` and `round` output, the page's `<title>` line and data block. `build` and `markdown` print one `NO CONTEXT` line on stdout.
- Text is set as text, never as markup. 17 px text, 44 px controls, 7:1 contrast, no meaning by color alone.
- The mark never leaves the browser.
- An address given when the page loads wins.
- No attribution lines. No push, no pull request. Don't touch `~/.design-review`, the live page, or the running watcher.
- Run everything with `scripts/check`. All seven test files pass before each commit.

## Review Focus

1. **Two tabs of one browser.** Tab B saves after tab A left Start. A's mark must survive. (Task 4)
2. **A browser that keeps nothing.** The button still leads to the work, and Start doesn't come back within the visit. (Task 4)
3. **A reviewer halfway through when the page is republished with the new fields.** They see Start once. Their draft, unsent note and Submit count don't change. (Task 4)
4. **A name such as "constructor".** Its first visit opens on Start, so the mark is read as an own property only. (Task 4)
5. **A second person in the same browser, through Not you?, on Decisions.** They see Start, and the first person's mark doesn't count for them. (Task 4)

---

### Task 1: The fields and the builder's checks

**Files:**
- Modify: `skills/design-review/page/build.mjs` (`check`, `build`, `markdown`), `page/review.example.json`
- Modify: all six tests that set `ex`: `design-review-test`, `-github-test`, `-screens-test`, `-merge-test`, `-page-test`, `-page-script-test`
- Test: `tests/design-review-test`

**Interfaces:**
- Produces, in `build.mjs`: `hasContext(d): boolean`, true when `d.start?.problem` is set. `noContext(d): void`, prints `NO CONTEXT: this review has no start.problem, start.proposal and about. A new review is not published without them.` when `hasContext` is false.
- Produces: an example review with `start` and an `about` on both cards. Its proposal names are `Posting stock` and `Rollout`.

- [ ] **Step 1: Keep the old tests on an example without the fields.** In each of the six files, right after `tmp` is made, set `ex` to a stripped copy. The fixtures stay as they are.

```bash
jq 'del(.start) | del(.groups[].cards[].about)' skills/design-review/page/review.example.json >"$tmp/ex.json"; full="$PWD/skills/design-review/page/review.example.json"; ex="$tmp/ex.json"
```

- [ ] **Step 2: Write the failing tests** in `tests/design-review-test`. `$full` is the example with the fields.

```bash
node "$b" build "$full" -o "$tmp/ctx.html" >"$tmp/out" 2>&1
ok "a review with context builds and prints no notice" '[ $? -eq 0 ] && ! grep -q "NO CONTEXT" "$tmp/out"'
node "$b" build "$ex" -o "$tmp/none.html" >"$tmp/out" 2>&1
ok "a review without context builds, with one notice" '[ $? -eq 0 ] && [ "$(grep -c "^NO CONTEXT" "$tmp/out")" = 1 ]'
refuses(){ # what, jq edit of the full example, the message
  jq "$2" "$full" >"$tmp/rf.json"; rm -f "$tmp/rf.html"; node "$b" build "$tmp/rf.json" -o "$tmp/rf.html" >"$tmp/err" 2>&1
  ok "refused: $1" '[ $? -eq 1 ] && [ ! -e "$tmp/rf.html" ] && grep -qF -- "$3" "$tmp/err"'; }
refuses "no problem" 'del(.start.problem)' 'start.problem: text, at most 600 characters'
refuses "a blank problem" '.start.problem="  "' 'start.problem: text, at most 600 characters'
refuses "a long problem" '.start.problem=("x"*601)' 'start.problem: text, at most 600 characters'
refuses "no proposal" 'del(.start.proposal)' 'start.proposal: one to eight parts'
refuses "an empty proposal" '.start.proposal=[]' 'start.proposal: one to eight parts'
refuses "nine parts" '.start.proposal=[range(9)|{name:"P\(.)",text:"t"}]' 'start.proposal: one to eight parts'
refuses "two parts with one name, in other letters" '.start.proposal[1].name="posting STOCK"' 'start.proposal: two parts share the name'
refuses "a long name" '.start.proposal[0].name=("n"*41)' 'name, at most 40 characters'
refuses "a long text" '.start.proposal[0].text=("t"*301)' 'text, at most 300 characters'
refuses "a card with no about" 'del(.groups[0].cards[0].about)' 'card C1: about'
refuses "an empty about" '.groups[0].cards[0].about=[]' 'card C1: about'
refuses "a name not in the proposal" '.groups[0].cards[0].about=["Elsewhere"]' 'card C1: about names "Elsewhere", which is not in start.proposal'
refuses "a name twice" '.groups[0].cards[0].about=["Rollout","Rollout"]' 'card C1: about names "Rollout" twice'
refuses "about with no start" 'del(.start)' 'start.problem: text, at most 600 characters'
refuses "markup in the problem" '.start.problem="<b>x</b>"' 'found an HTML tag'
jq '.start.problem=("x"*600) | .start.proposal[0].text=("t"*300)' "$full" >"$tmp/mx.json"
ok "the exact limits pass" 'node "$b" build "$tmp/mx.json" -o "$tmp/mx.html" >/dev/null 2>&1'
jq '.start={what:"What this is."}' "$ex" >"$tmp/w.json"
ok "start with only what still builds" 'node "$b" build "$tmp/w.json" -o "$tmp/w.html" >/dev/null 2>&1'
```

- [ ] **Step 3: Run `bash tests/design-review-test`.** Expected: FAIL on the context lines.
- [ ] **Step 4: Implement.** Add `checkContext(d, need)`, called from `check`. It runs when any of `start.problem`, `start.proposal` or a card's `about` is present. Names are compared trimmed and in lowercase for uniqueness, and exactly for `about`. Call `noContext(d)` last in `build` and in `markdown`.
- [ ] **Step 5: Run `scripts/check`.** Expected: every file prints its `ok` line.
- [ ] **Step 6: Commit:** `Review fields: the problem, the proposal and what each card is about`

### Task 2: The issue comment

**Files:** Modify: `page/build.mjs` (`markdown`). Test: `tests/design-review-test`.

**Interfaces:** Consumes `hasContext(d)`.

- [ ] **Step 1: Write the failing test.** The comment for `$full`, with `--mention @someone`, opens with these lines, in this order, with one blank line between blocks:

```
@someone

## The problem
<start.problem>
## What we propose
- **Posting stock.** <text>
- **Rollout.** <text>
## What the review found
<lede>
```

Without `--mention` it opens with `## The problem`. Each card's first bullet is `- **Part of the proposal:** Posting stock`, with names joined by `, `. A name holding `|` or `*` appears as typed. The comment for `$ex` equals `tests/fixtures/0.3.0/example.md` (the existing check).

- [ ] **Step 2: Run `bash tests/design-review-test`.** Expected: FAIL on the new lines only.
- [ ] **Step 3: Implement.** Escape `\ * _ [ ] |` and the backtick in part names with a backslash.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Issue comment: the problem and the proposal come first`

### Task 3: Start and the cards

**Files:**
- Modify: `page/template.html` (`build`, `buildCard`, CSS), `page/build.mjs` (the `context` part, kept when `hasContext(d)`), `page/state.js`
- Test: `tests/design-review-page-test`, `tests/design-review-page-script-test`

**Interfaces:**
- Produces, in `state.js`: `startGo(own, counts, named): string`. `own` is `'decisions'` or `'screens'`, `counts` is what `tabCounts` returns, `named` is whether a name is chosen.
- Produces, in the page: a button of class `go` on Start, and `ui.go`. On Start, in order: `section#problem`, `section#proposal`, the button, then the start box as it is today. On a card, right after its header: `p.about`.

- [ ] **Step 1: Write the failing tests.**

```js
check('startGo says what is left', () => {
  assert.strictEqual(S.startGo('decisions', { decisions: 20, screens: 47 }, true), 'Go to the 20 decisions');
  assert.strictEqual(S.startGo('decisions', { decisions: 1, screens: 0 }, true), 'Go to the 1 decision');
  assert.strictEqual(S.startGo('screens', { decisions: 0, screens: 47 }, true), 'Go to the 47 screens');
  assert.strictEqual(S.startGo('screens', { decisions: 0, screens: 1 }, true), 'Go to the 1 screen');
  assert.strictEqual(S.startGo('decisions', { decisions: 0, screens: 3 }, true), 'Go to Decisions');
  assert.strictEqual(S.startGo('screens', { decisions: 0, screens: 0 }, true), 'Go to Screens');
  assert.strictEqual(S.startGo('decisions', { decisions: 20, screens: 47 }, false), 'Go to Decisions');
});
```

In the page script test, with a fourth kind of page, `CTX`: the `PARTS` review plus the three fields.
  - Start's children are, in order, the problem, the proposal, the button and the start box. The headings read `The problem` and `What we propose`.
  - Each part shows its name and text. A problem that reads `a & "b" **c**` shows the same letters, with `c` bold, and adds no element but `b`.
  - Card C1 shows `Part of the proposal: Posting stock`. Robin, asked for the screens only, sees it too.
  - The button moves Sam to Decisions and Robin to Screens, and sets the address. A pick lowers its count without a reload.
  - On a page without the fields there is no `go` button, no `problem` or `proposal` element, and the built file has no `context{`, `startGo` call or `.go` rule.
  - CSS: `.go` is at least 44 px tall, `p.about` is at least 17 px, and both color pairs reach 7:1 in both themes (the existing contrast helper).

- [ ] **Step 2: Run both test files.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.** The button calls `showTab(ownTab(), true)` and scrolls the tab list into view, as `stepNav` does from Start. Its label is set in `refresh`, only when it changed.
- [ ] **Step 4: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 5: Commit:** `Page: the problem and the proposal on Start, and a line on each card`

### Task 4: A first visit opens on Start

**Files:** Modify: `page/template.html` (`defaultTab`, `showTab`, `chooseName`, `save`), `page/state.js`. Test: `tests/design-review-page-test`, `tests/design-review-page-script-test`.

**Interfaces:**
- Consumes `CTX` and the `go` button from Task 3.
- Produces, in `state.js`: `begunBy(begun, key): boolean`, own property and exactly `true`, false for an empty key. `joinBegun(a, b): object`, every key that is `true` in either, as own properties. Anything that isn't an object counts as empty.
- The mark: `local.begun`, `{<slug of the name>: true}`.

- [ ] **Step 1: Write the failing tests.** State: `begunBy({}, 'constructor')` is false, `begunBy({ sam: 1 }, 'sam')` is false, `begunBy(null, 'sam')` is false, and `joinBegun({ sam: true }, { alex: true, x: 1 })` equals `{ sam: true, alex: true }`.

Page, on `CTX` unless it says otherwise:
  - Sam's first load opens on Start. A reload before leaving opens on Start again.
  - After the button, after a tab click, after a tab arrow key, and after Next, in four fresh browsers, the next load opens on Decisions.
  - The same for Robin, on Screens, and for `Pat`, a name not on the review, on Decisions.
  - With no name, leaving Start marks nothing: choosing Sam then shows Start.
  - A load at `#c1` opens Decisions on a first visit, and the next load with no address opens Start. After Sam has left Start, `#c1` still opens Decisions.
  - Choosing a name on a page loaded at `#c1` stays on Decisions.
  - **Review Focus 1.** Two pages on one storage. A leaves Start, then B types a note and saves. A reload opens on Decisions, with the note there.
  - **Review Focus 2.** With `blockStorage`, the button opens Decisions, and choosing the same name again through the dialog stays on the work.
  - **Review Focus 3.** A draft with one pick and one unsent note, made on `PARTS`, then `CTX` loaded on the same storage: Start shows, and the pick, note and Submit label are the same as on `PARTS`.
  - **Review Focus 4.** The name `constructor`: first load after choosing it opens on Start, and after the button, on Decisions.
  - **Review Focus 5.** Sam is on Decisions, reached by the tab. Not you?, then Alex: Start shows and the address is `#start`. Back to Sam: the page stays where it is, as today. A load with no address opens Decisions for Sam and Start for Alex.
  - `PARTS` and `PLAIN` open as they do today, and write no `begun`.
  - The mark isn't in the store's record, the text Copy answers gives, the Google link's answers, or the GitHub comment. Search each for `begun`.

- [ ] **Step 2: Run both test files.** Expected: FAIL on the new checks only.
- [ ] **Step 3: Implement.**
  - `linked = !!location.hash`, read once when the page loads.
  - `defaultTab()`: Start when there's no name, or when the page has context and `begunBy(local.begun, current)` is false. Otherwise the person's own tab.
  - `showTab(name, …)`: when the tab was Start, the new one isn't, and there's a name, set the mark and save.
  - `chooseName`: on a page with context that wasn't `linked`, a name that hasn't begun shows Start, and an address that is set becomes `#start`. Anything else is as today.
  - `save`: `local.begun` and the stored copy are joined with `joinBegun` before the write.
- [ ] **Step 4: Run `scripts/check`.** Then take out the `joinBegun` line in `save`, see Review Focus 1 fail, and put it back.
- [ ] **Step 5: Commit:** `Page: a first visit opens on Start`

### Task 5: The skill, the guide and the version

**Files:** Modify: `SKILL.md`, `page/review-json.md`, `README.md` where it lists what a page holds, `.claude-plugin/plugin.json`. Test: `tests/design-review-test`.

- [ ] **Step 1: Write the failing test:** the version is `0.5.0`, and `SKILL.md` holds `NO CONTEXT`, `start.problem` and `about`.
- [ ] **Step 2: Implement.**
  - `review-json.md`: the three fields with their limits, the all-or-none rule, and what a first visit shows.
  - `SKILL.md` Phase A step 5: rows for the problem, the proposal and `about`. Their words come from the design, and hold what the design proposes, not what the council would change. If the design doesn't state the problem, ask the user. Never invent one.
  - `SKILL.md` Phase A step 6, before the first publish: show the user the problem, the proposal and each card's part, and wait for a yes. On `NO CONTEXT`, don't publish a new review. For one already shared, tell the user and ask.
  - `SKILL.md` Phase A step 7: what a reviewer sees first is Start, then their work on later visits.
  - `SKILL.md` Phase B step 6: a card added or reworked keeps an `about`.
  - A Mistakes row: "Write the problem from your own reading of the code" → "Take it from the design, or ask the user."
- [ ] **Step 3: Run `scripts/check`.** Expected: all pass.
- [ ] **Step 4: Commit:** `0.5.0: the skill asks for the problem and the proposal`
- [ ] **Step 5: Write the pull request description** to `.superpowers/pr/context-body.md`: what changes, what wasn't checked, and the hand runbook that follows.

## Hand runbook (a person, before any shared page uses 0.5.0)

1. Publish a private test page with context. Open it in a fresh browser and choose a name. Start shows the problem, the proposal and the button.
2. Press the button, then reload. The page opens on the work.
3. Open a link to a card in another fresh browser. The card shows.
4. On a phone, and at 200% zoom, read Start and press the button. Nothing is cut off, and the bar doesn't cover the button.
5. Give it to someone who hasn't seen the design. Before answering, they say the problem and the proposal in their own words.
