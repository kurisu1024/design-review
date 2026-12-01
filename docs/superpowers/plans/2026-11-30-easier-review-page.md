# Easier Review Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PR 1 makes saved answers impossible to lose between browsers and save paths. PR 2 makes the page easier: who you are, your part, tabs, one screen at a time, a bar always in view, and a Submit that says what it will do.

**Architecture:** One merge rule, in `page/merge.js` and `google/merge.py`. `build` inlines `merge.js`, `draft.js` (PR 1) and `state.js` (PR 2), plain functions with no module system, as it inlines `github-text.js`. `build.mjs` and node tests load the same files with `new Function(src + '\nreturn {…};')()`. `Code.gs` holds a byte-identical copy of `merge.js`, compared by a test.

**Tech Stack:** Node 18+ with no dependencies, browser JavaScript in the template's ES5 style, Python 3.9+, Apps Script V8, bash tests with `jq`.

**Spec:** `docs/superpowers/specs/2026-11-30-guided-mockups-design.md`

## Problems with the spec

1. **"A name that isn't on the review is told … its answers count only after the owner adds it."** False on a store page, where rule 3 counts anyone who submits. True for Google and GitHub. The plan words the message by save path (Task 13), so runbook 4 passes only on a Google or GitHub page. Making it true everywhere is one line in `cardState`, and lets an outsider be outvoted. The owner decides.
2. **"`sync.py` merges each row into the record it already holds"** fails runbook 3: a paste reaches the store through `enter`, unseen by `sync.py`. So `sync.py` gets `--page <answers dir>`, like `github` (Task 4).
3. **The page can't know when `Code.gs` was updated,** so the one-browser warning shows on every signed-out Google page.
4. **A signed-out Google or GitHub reviewer never sees the saved copy,** so Submit stays on as Send again for good. That is the spec's rule.
5. **Between PR 2 and PR 4 a screen has only its note box:** PR 2 drops `comments`, and marking comes in PR 4. Existing threads lose their anchor while their screen is hidden.
6. **"Not seen by you" means "nothing from you",** not "not opened". Runbook 8 needs it literally.

## Decisions this plan made

1. **"Now" is when the answers arrived, by a clock that isn't the reviewer's:** the Google row's save time, the comment's `updatedAt`, this computer's time for `enter`, none for the page's store. Later incoming times are lowered to it, so a fast clock loses to a later real edit and reruns stay stable.
2. **A slow clock is handled by stamping** `max(now, previous + 1)`: a browser that has seen a saved answer beats it.
3. **On a tie the side with content wins.** A pick hidden because its card changed is not a clear.
4. **No SYS1 replaces the whole record, unless the saved one is newer.** That keeps runbook 3 true during the upgrade.
5. **Answers to removed cards stay,** and their times refuse nothing. The merge is generic over ids and ties no slot to its content, so PR 4 can add a merge by pin key in front of it.
6. **Ids `SYS1` to `SYS999` are refused.** `PIN` is PR 4's.
7. **`build` refuses more than 199 cards and screens:** Google keeps 200 answers.
8. **An unsent note that loses a merge is shown** on its card, never dropped silently.
9. **Two tabs of one browser** join drafts before each write to browser storage.
10. **`github` folds a reviewer's older passing SYS1 comments** when the newest passes, so a second browser's comment can't erase the first's.
11. **Phone keyboard:** the bar steps aside while a text field has focus on a coarse pointer. `visualViewport` is unreliable in a frame.
12. **Find and print:** hidden tabs and screens use `hidden="until-found"` where supported. Elsewhere Find searches the open tab. Printing shows everything but the bar.
13. **7:1** covers text and control outlines, not panel borders.
14. **`markdown` keeps "press Submit answers",** so its bytes don't change.

## Global Constraints

- Deployed `Code.gs` keeps ids matching `^[A-Z]{1,3}[0-9]{1,3}$`, only `pick`, `note` (4,000) and `rev`, 200 answers, and 45,000 characters of JSON. A Google link is at most 7,000 characters.
- SYS1 is `{ "pick": "", "note": "times1 …", "rev": 1 }`, the first key of `answers`, since `check_` keeps the first 200 keys.
- A review with no new fields behaves as before. Byte-identical to 0.3.0: `markdown` and `round` output, the page's `<title>` line and data block, and `enter`, `github` and `sync.py` output for input without SYS1, times aside. Free to change: the page's CSS and inline script, and the `DATA` line, which gains SYS1.
- A plain page never holds `submitUrl`, `submitGoogle`, `CompressionStream`, `a.btn`, `google{`, `githubComment`, `Submit on GitHub`, `new_comment_field`, `shot-`, `openComposer` or `Comment on this screen`. Shared CSS and inlined files avoid them.
- Values from data or people are set as text. Page copy is plain words, with no paths or function names.
- From PR 2: text 17 px, controls 44 px, 7:1 contrast in both themes, color never the only sign.
- `scripts/check` runs every test file. One commit per task, short messages, no attribution lines.
- PR 1: branch `easier-page-1-saving` from `origin/main`, with the spec commits. PR 2: `easier-page-2-page` from it. The user pushes and runs `gh pr create`.
- Version 0.4.0 in `plugin.json` in PR 2. `Code.gs` reports 0.4.0 from PR 1.

## Review Focus

1. **Two tabs in one browser.** Neither draft is lost. Task 5.
2. **A card's `rev` raised, or a card removed, between saves.** The old pick stays as an older version's. A removed card's time refuses nothing. Tasks 2 and 3.
3. **A note over 4,000 characters through Google.** The page refuses and names the card, since Google would cut it. Task 5.
4. **One Google account under another name.** `Code.gs` replaces the row, never merges two people. Task 7.
5. **A group with id `decisions`, or revoking a person with a part.** The tab wins the address. Revoke removes the part. Tasks 8 and 11.

## SYS1

```text
times1 k7fq2xm C1:mx2i4g00 D1:mx2i9k1a F2:mx2j0b3c
```

- Pattern: `^times1 [a-z0-9]{7}( [A-Z]{1,3}[0-9]{1,3}:[a-z0-9]{8})*$`, ids strictly ascending. Anything else is unreadable.
- The browser part is seven random base-36 characters. A time is milliseconds since 1970, clamped to `36^7` (1972) through `36^8 − 1` (2059).
- A time with no answer is a clear. An answer with no time has time 0. An id in neither is not mentioned.
- Measured: 26 items take 343 characters, about 320 of a Google link. 150 take 2,006, about 1,600 of the link's 7,000. 199 six-character ids take 3,198, under 4,000. All passed 0.3.0's `check_` unchanged.

## The merge rule

`mergeAnswers(saved, incoming, at)`, where `at` is a time or 0:

1. Incoming without SYS1: return a copy of incoming. Unreadable SYS1 is refused by the callers first.
2. When `at` > 0, incoming times above it are lowered to it.
3. For each id, sorted: the side that doesn't mention it loses. Else the later time wins. On a tie the side with content wins, else incoming.
4. Keep the winner's answer when it has content, and its time when above 0. SYS1 goes first, with incoming's browser.

`mergeRecord(saved, incoming)`: incoming without SYS1 and older than `saved.submittedAt` leaves `saved` unchanged. No saved record gives incoming with step 2. Otherwise `answers` merge with `at = incoming.submittedAt`, `name` is incoming's, and `submittedAt` and `enteredBy` come from the later record, incoming on a tie. Times compare as epoch milliseconds. Python parses with `fromisoformat(s.replace('Z', '+00:00'))`. An unreadable time counts as 0.

### `tests/merge-cases.json`

A case is `{name, saved, incoming, result}`. A record is `{at, by?, browser, answers: {"C1": ["A", "", 1]}, times: {...} | null}`. Times and `at` are offsets from `1790000000000`. `times: null` means no SYS1. `A@100` means pick A at 100. `×@200` means a time and no answer.

| # | Case | Saved | Incoming | Result |
|---|---|---|---|---|
| 1 | two browsers | C1 A@100 | D1 B@200 | C1 A@100, D1 B@200 |
| 2 | newer wins | C1 A@100 | C1 B@200 | C1 B@200 |
| 3 | older loses | C1 A@300 | C1 B@200 | C1 A@300 |
| 4 | cleared pick | C1 A@100 | C1 ×@200 | C1 ×@200 |
| 5 | stays cleared | C1 ×@200 | C1 A@100 | C1 ×@200 |
| 6 | tie, both content | C1 A@100 | C1 B@100 | C1 B@100 |
| 7 | tie, pick hidden after a rev change | C1 A rev 1 @100 | C1 ×@100 | C1 A rev 1 @100 |
| 8 | saved has no SYS1 | C1 A, D1 Y, no SYS1 | C1 B@100, D1 X untimed | C1 B@100, D1 X |
| 9 | no SYS1, newer | at 400, no SYS1, C1 A, D1 B | at 500, no SYS1, C1 C | the incoming record |
| 10 | stale no-SYS1 row after a paste | at 600, C1 A@550 | at 500, no SYS1, C1 B | saved unchanged |
| 11 | stale timed row after a paste | at 600, C1 A@550 | at 500, C1 B@500 | at 600, C1 A@550 |
| 12 | clock an hour fast, later real edit | at 3000, C1 A@3000 | at 2000, C1 B@4600 | C1 A@3000 |
| 13 | clock an hour fast, alone | C1 A@1000 | at 2000, C1 B@4600 | C1 B@2000 |
| 14 | clock an hour slow, saved copy seen | C1 A@3600 | C1 B@3601 | C1 B@3601 |
| 15 | clock an hour slow, never seen | C1 A@3600 | C1 B@100 | C1 A@3600 (known limit) |
| 16 | no saved record | null | at 500, C1 A@900 | C1 A@500 |
| 17 | removed card kept | X9 A@100 | C1 B@200 | X9 A@100, C1 B@200 |
| 18 | all cleared | C1 A@100 | C1 ×@200 | SYS1 only |
| 19 | who and when | at 400, by "GitHub comment u" | at 500, no by | at 500, no by |
| 20 | who and when, older incoming | at 500, by "GitHub comment u", C1 A@100 | at 400, C1 B@300 | at 500, by kept, C1 B@300 |

Results carry the incoming browser. A `format` list beside the cases holds one valid SYS1 and six unreadable ones: `times2`, a 7-character time, an id twice, ids out of order, a lowercase id, a double space. The cached first snapshot is a page rule (Task 5). Pins are PR 4's.

---

# PR 1: answers can't be lost

### Task 1: Branch and the 0.3.0 baseline

**Files:**
- Create: `tests/fixtures/0.3.0/` with `Code.gs`, `sync.py`, `example.md`, `round.txt`, `example-data.json`, `round-answers/reviewers/{alex,sam}.json`
- Create: `tests/design-review-merge-test`. Modify: `scripts/check`

- [ ] **Step 1: Branch.** `git fetch origin && git switch -c easier-page-1-saving origin/main && git cherry-pick origin/main..guided-mockups`. Copy this plan in.
- [ ] **Step 2: Record 0.3.0** from `origin/main`: `Code.gs` and `sync.py`, the example's `markdown`, `round` over two reviewers who disagree on D1, and the built example's data block.
- [ ] **Step 3: Write the test** (harness of `tests/design-review-test`): `markdown`, `round` and the built page's data block each `cmp -s` equal to their fixture.

- [ ] **Step 4:** Add it to `scripts/check` and run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Tests: record the 0.3.0 outputs`, with the plan.

### Task 2: One merge rule, JavaScript and Python

**Files:**
- Create: `skills/design-review/page/merge.js`, `skills/design-review/google/merge.py`, `tests/merge-cases.json`
- Test: `tests/design-review-merge-test`

**Interfaces:**
- Produces (JS): `readTimes(answers) -> null | false | {browser, times}`, `packTimes(browser, times) -> string`, `mergeAnswers(saved, incoming, at) -> answers`, `mergeRecord(saved, incoming) -> record`, `MERGE_TIME_MIN = 78364164096`, `MERGE_TIME_MAX = 2821109907455`. Plain declarations, no `import` or `export`.
- Produces (Python): `read_times`, `pack_times`, `merge_answers`, `merge_record`, same shapes.

- [ ] **Step 1:** Write the cases file from the table above.
- [ ] **Step 2: Write the failing tests,** as heredocs in the test file, printing `FAIL <case>` per miss:
  - every merge and format case in node, and again in `python3 -I`;
  - every SYS1 in the cases passes the 0.3.0 fixture's `check_` unchanged (`deepEqual(check_(x), x)`);
  - 199 six-character ids pack under 4,000 characters.

- [ ] **Step 3:** Run `bash tests/design-review-merge-test`. Expected: FAIL, `merge.js` not found.
- [ ] **Step 4: Implement both** to the rule. `packTimes` sorts and clamps. Python's `sorted()` matches JavaScript's sort for these ASCII ids.
- [ ] **Step 5:** Run it. Expected: `design-review merge ok`.
- [ ] **Step 6: Commit** `Saving: one merge rule in JavaScript and Python`.

### Task 3: `enter`, `github` and `check` use it

**Files:**
- Modify: `skills/design-review/page/build.mjs` (`check`, `checkAnswers`, `enter`, `github`, `args`), `page/review-json.md`
- Test: `tests/design-review-merge-test`, `tests/design-review-github-test`

**Interfaces:**
- Consumes: `readTimes`, `mergeRecord` (Task 2).
- Produces: `checkAnswers` keeps a readable SYS1 with times of this review's ids only, and refuses an unreadable one: `SYS1: the save times could not be read`. "Holds no answers" now means no answers and no times.
- Produces: `enter … [--page <answers dir>]` merges into that person's page record.
- Produces: `check()` refuses `card SYS1: SYS ids are kept for the page` (and the screen form), and `cards and screens: at most 199, because the Google path keeps 200 answers`.

- [ ] **Step 1: Write the failing tests:**
  - `enter` with a SYS1 paste and a `--page` record from another browser writes both. A damaged SYS1 refuses and writes nothing.
  - `github`: two passing SYS1 comments from Sam, C1 in one and D1 in the other: the record holds both.
  - `github`: the page record is newer, the comment has a newer D1. `WRITE` with D1 from the comment. If the merge equals the page record, `KEEP PAGE`.
  - A time for a card not in the review refuses nothing (Review Focus 2).
  - `build` refuses a card `SYS1`, and 200 cards and screens.
- [ ] **Step 2:** Run both files. Expected: the new lines FAIL.
- [ ] **Step 3: Implement.** `github` folds older passing SYS1 comments of the same login, oldest first, each at its own `updatedAt`, then merges into the `--page` record. Its other lines keep their rules. `review-json.md` gets SYS1, the merge and the 199 limit.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`, the 0.3.0 comparisons included.
- [ ] **Step 5: Commit** `Saving: enter and github merge with the page's record`.

### Task 4: `sync.py` merges, old and new side by side

**Files:**
- Modify: `skills/design-review/google/sync.py`, `google/watch.py` (docstring), `skills/design-review/SKILL.md` (Phase B's watcher table, Phase C's Google step)
- Test: `tests/design-review-google-test`

**Interfaces:**
- Consumes: `merge.read_times`, `merge.merge_record`.
- Produces: `check()` treats SYS1 as `checkAnswers` does. `run(review_path, out=None, everything=False, people=None, page=None)`. A record folds the page record (`<page>/reviewers/<key>.json` or `<page>/<key>.json`), the held `<out>/<key>.json`, then the row at its `savedAt`.
- Produces: `KEEP <review> <key>: the page already has these answers`. Usage gains `[--page <answers dir>]`.

- [ ] **Step 1: Write the failing tests:**
  - Two rows in turn from two browsers: the held record keeps both.
  - Runbook 3: a newer pasted page record, then an older SYS1 row with `--all`. The paste stays.
  - The same with an older row without SYS1: the paste stays (Decision 4).
  - A newer row without SYS1 replaces the record. `KEEP` when the fold equals the page record.
  - Old watcher, new page: a SYS1 row through the 0.3.0 `sync.py` fixture gives `CHECK` and no crash. The row waits in the Sheet.
  - New watcher, old page: a no-SYS1 row gives the record 0.3.0 wrote.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Python 3.9: no `match`, no `X | None`.
- [ ] **Step 4: SKILL.md.** On a watcher `WRITE`: `get` the person's document into `<answers>/reviewers/`, run `sync.py <ws>/review.json --page <answers> --all`, then `set` the named file. `KEEP`: nothing to write. Add: **before a 0.4.0 page goes up, restart the watcher from 0.4.0.** An older one refuses SYS1 rows.
- [ ] **Step 5:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 6: Commit** `Saving: the sync merges rows into the record`.

### Task 5: The page keeps times and merges

**Files:**
- Create: `skills/design-review/page/draft.js`, `tests/design-review-page-test`
- Modify: `page/template.html`, `page/build.mjs` (inline `merge.js` and `draft.js`), `scripts/check`

**Interfaces:**
- Consumes: `packTimes`, `readTimes`, `mergeAnswers`.
- Produces (`draft.js`). An entry is `{pick, note, rev, t?, u?, stale?}`: `t` the edit time, `u` not yet seen saved.
  - `stamp(prev, now) -> number`: `max(now, prev + 1)`, clamped.
  - `editEntry(old, next, now) -> entry`: new `t` and `u: true` only when pick, note or rev differ.
  - `draftAnswers(draft, ids, browser) -> answers`: SYS1 first, then entries with content. `{}` when nothing has content or a time.
  - `adopt(draft, savedAnswers | null, ids) -> {draft, replaced: [{id, note}]}`: `mergeAnswers(saved, unsent entries, 0)`. An entry equal to the saved one takes its time and drops `u`. A losing unsent note goes to `replaced`. No saved document marks every entry with content `u`. A 0.3.0 entry with content counts as `u`.
  - `joinDrafts(base, other) -> {draft, replaced}`: per entry the later `t` wins, `other` on a tie.
  - `shouldAdopt(metadata) -> boolean`: `!fromCache && !hasPendingWrites`.
  - `longNotes(answers) -> ids` over 4,000 characters.

- [ ] **Step 1: Write the failing tests** in node:
  - `stamp(5000, 1000) === 5001`, `stamp(0, 1000) === 1000`, `shouldAdopt({fromCache: true, hasPendingWrites: false}) === false`.
  - **An untouched card gets no time.** `editEntry(undefined, {pick: '', note: '', rev: 1}, 1000)` returns an entry with no `t` and no `u`. Absent equals empty at the card's current rev. Then `draftAnswers` from a second browser that touched only D1 mentions only D1, and merging it never clears C1. This is the loss PR 1 exists to stop: `readControls` writes every card on any change today.
  - **A hidden pick is not a clear.** A pick hidden by `loadControls` because its card's `rev` rose gets no new `t`, until the person picks again.
  - `adopt` with a newer saved note and an unsent local one: saved wins, and `replaced` holds the local text.
  - `adopt` with no document keeps every entry and marks them `u`.
  - Two tabs (Review Focus 1): A edits C1 at 100, B edits D1 at 200, from one stored copy. `joinDrafts` keeps both.
  - `longNotes` names C3 at 4,001 characters (Review Focus 3).
  - `draftAnswers` puts SYS1 first.
  - The page script parses with and without each of `submitUrl`, `issueUrl` and `screens` (`script_of`, `node --check`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement in the template:**
  - `readControls` uses `editEntry`. A control is rewritten only when its value differs, the focused one only when its entry changed.
  - `adopt` replaces `hydrate`, on every snapshot passing `shouldAdopt`. Signed out, with no store, it never runs. A Google page's Submit never writes the store, but a signed-in Google view adopts.
  - `save()`, and a `storage` event, join each name's draft into the stored copy before writing.
  - Store Submit: `ref.get()`. On `fromCache`, stop: "Shared answers can't be reached yet. Your answers are kept here. Try again." Else `set` with `answers: mergeAnswers(saved, draftAnswers(…), 0)`.
  - `updateLink` sets `linkState = 'preparing'` before encoding: today the old link can send older answers meanwhile. `longNotes` refuses: "Your note on C3 is over 4,000 characters. Google would cut it. Shorten it, or use Copy answers."
  - A `replaced` note shows on its card: "Your note here was replaced by a newer one from another browser or tab. The older one: <text>".
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Saving: the page keeps edit times and merges`.

### Task 6: Names, browser storage, one browser

**Files:**
- Modify: `page/draft.js`, `page/template.html`
- Test: `tests/design-review-page-test`

**Interfaces:**
- Produces: `nameEvent(local, type: 'input' | 'change', name) -> local`. `input` changes nothing. `change` sets `who`. When the no-name draft has content, it joins into the new name's draft with `joinDrafts` and is deleted. A change from one name to another moves nothing.

- [ ] **Step 1: Write the failing tests:**
  - **Samantha:** drafts `{sam: {C1}, '': {D1}}`. Inputs `S` through `Samantha`, then one `change`. Sam's draft is untouched, and `samantha` holds D1.
  - The first name gets the no-name entries. The newer of two entries for one card wins.
  - Alex to Sam moves nothing.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `input` no longer calls `setWho`; `change` calls `nameEvent`.
  - Test a storage write on load. If it or any `save()` fails: "This browser is not keeping your answers. Submit or copy them before you close this page." Warn on `beforeunload` while anything is unsent.
  - Keystrokes are already saved, so a republish's reload restores the note being typed.
  - A Google page with no store adds "Use one browser for this review. A second one can replace these answers."
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Saving: a name moves nothing while typed; say when the browser keeps nothing`.

### Task 7: `Code.gs` 0.4.0 merges inside the script

**Files:**
- Modify: `skills/design-review/google/Code.gs`, `google/setup.md`
- Test: `tests/design-review-google-test`

**Interfaces:**
- Consumes: the whole of `page/merge.js`, between `// ---- merge.js, copied: do not edit here ----` and `// ---- end of merge.js ----`.
- Produces: `VERSION = '0.4.0'`. Under the lock, `save_` uses `mergeRecord` for the same email and name slug. Another name, or unreadable JSON, replaces the row. Over 45,000 characters is refused, as today.

- [ ] **Step 1: Write the failing tests.** Run `Code.gs` in node, with stubs for `SpreadsheetApp` (one in-memory sheet), `Session`, `LockService`, `Utilities` (`z=0`), `HtmlService` and `ContentService` passed as `new Function` parameters. This is new: today no test runs `Code.gs`.
  - The copied block equals `page/merge.js` byte for byte.
  - One email, two browsers: the row holds both. Another name: replaced (Review Focus 4). No SYS1: replaced, as in 0.3.0.
  - With no `d` the page says "Script version 0.4.0". The Saved page lists no SYS1 row.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** After a merge the Saved page says "Joined with the answers you sent before."
- [ ] **Step 4: setup.md, "Updating to 0.4.0":** paste `Code.gs`, then **Deploy > Manage deployments**, edit **each** deployment, **New version**, Deploy. Never **New deployment**: that makes a new address. The submit address then says "Script version 0.4.0". Restart the watcher.
- [ ] **Step 5:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 6: Commit** `Google: the script merges a second browser's answers`.

**PR 1 hand-off.** Walk runbook 1 to 3 on a private sample page with Google and GitHub. Steps needing the owner's deployment or two signed-in browsers go to the user as a list. The user pushes and opens the PR.

---

# PR 2: an easier page

Branch: `git switch -c easier-page-2-page easier-page-1-saving`.

### Task 8: `parts` and `start`, one tally

**Files:**
- Create: `skills/design-review/page/state.js`
- Modify: `page/build.mjs` (`check`, `round`, `enter`, `revoke`, inline `state.js`), `page/template.html`, `page/review-json.md`, `SKILL.md` (rule 3, intake, step 5)
- Test: `tests/design-review-test`, `tests/design-review-page-test`

**Interfaces:**
- Produces: `parts`: `{"<reviewer>": {"asks": "all" | "screens", "line"?: "<plain text, 200 at most>"}}`. `start`: `{"what", "settled"?: [], "changed"?: []}`. `check()` refuses a part for someone not on `reviewers`, another `asks`, `screens` without screens, nobody counting, and `start` without `what`.
- Produces (`state.js`): `partOf(d, name) -> {asks, line}`, default `all`. `cardState(card, people, docs)`, with `people` as `[{slug, name, counts}]`: only counting people block or tip a card. The page and `build.mjs` share it.
- Produces: `round` prints `Not counted, asked for screens only: Robin picked C1 "Accept"; D1 "B".`, has table columns for counting people only, and marks `(screens only)` under Not submitted yet. `revoke` deletes the part.

- [ ] **Step 1: Write the failing tests:**
  - Robin, screens only, picks B on C1 and everyone else Accept: `RESULT: CONSENSUS`, and Robin's pick is listed. Robin not submitting keeps nothing waiting.
  - Robin's GitHub comment and Google row are written with the pick, and `round` doesn't count it.
  - The page's `cardState` and `build.mjs`'s agree on these docs. Each `check()` refusal. Revoking Robin removes the part and the review still builds (Review Focus 5). Without `parts` or `start`, the 0.3.0 comparisons pass.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** SKILL.md rule 3 adds: "except a person asked for screens only, whose picks are listed and not counted". Intake asks what each reviewer reviews and writes `parts`, and `start` from the issue and the last round.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Parts: a screens-only reviewer never blocks or tips a card`.

### Task 9: Submit's states and the counts

**Files:**
- Modify: `page/state.js`, `page/draft.js` (entries gain `s`, the `t` last sent)
- Test: `tests/design-review-page-test`

**Interfaces:**
- Produces: `submitState({path: 'store'|'google'|'github'|'copy', named, changes, waiting, different, busy, link, storageOk, canSee, altHint}) -> {label, on, line}`. `changes` counts `u` entries with `t !== s`. `waiting` counts `u` entries with `t === s`. `different` counts entries the store holds differently after a store save. `link` is `'ok' | 'preparing' | 'toolong' | 'longnote' | null`.
- Produces: `markSent(draft) -> draft`, `tabCounts(cards, screens, draft, asks) -> {decisions, screens}`, `whoLeft(id, people, docs) -> names`.

- [ ] **Step 1: Write the failing tests:**

| Input | label | on | line |
|---|---|---|---|
| nothing | Nothing to send yet | false | |
| 3 changes | Submit 3 changes | true | |
| 1 change | Submit 1 change | true | |
| google, waiting 2 | Send again | true | Sent. Waiting to appear |
| google, waiting, `canSee` false | Send again | true | Sent. This view can't show saved answers, so check that Google's tab said Saved. |
| github, waiting 1 | Send again on GitHub | true | Sent. Waiting to appear |
| came back the same | Nothing to send yet | false | Saved |
| store, came back different | Send again | true | The saved copy is different from yours. Press Send again. |
| storage blocked, nothing | Nothing to send yet | false | This browser is not keeping your answers. |
| storage blocked, 2 changes | Submit 2 changes | true | the same line |
| busy | Saving | true | |
| google, toolong, `altHint` "Use Submit on GitHub, or Copy answers." | Submit 3 changes | true | Too long to send this way, then `altHint` |

  Also: `tabCounts` gives `decisions: 0` for screens only. `whoLeft` lists names in reviewer order and skips a record with only a time.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** No DOM in `state.js`. `altHint` comes from the template's GitHub block, so "Submit on GitHub" stays out of a plain page.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit** `Page: Submit says what it will do`.

### Task 10: Reading comfort

**Files:**
- Modify: `page/template.html` (CSS)
- Test: `tests/design-review-page-test`

- [ ] **Step 1: Write the failing tests** over the template's `<style>`:
  - Every px `font-size` is at least 17, and every em size at least 1, the phone rule too.
  - One rule gives `min-height:44px` to `button`, `select`, `input[type=text]`, `summary`, `[role=tab]`, `.opt` and the list links. `a.btn` and `a.gh` get it in their own blocks.
  - Contrast, computed from both token blocks, is at least 7 for `text`, `text-2`, `link`, `ok`, `warn` and `err` on `bg`, `surface`, `surface-2` and `info-subtle`. Also each status on its subtle background, `on-action` on `action`, and `border-strong` on `bg` and `surface`.
- [ ] **Step 2:** Run. Expected: FAIL. Light `text-2` is 5.2 today.
- [ ] **Step 3: Implement** with these values, which passed when measured. Dark: `--text-2:#CFCFD4 --link:#8CCBFA --brand:#8CCBFA --ok:#8FDB93 --warn:#FFC966 --err:#FFA8A8 --ok-subtle:#12351A --warn-subtle:#3D2801 --err-subtle:#42151A --action:#14507A --on-action:#FFFFFF --border-strong:#B5B5BC`. Light: `--text-2:#494950 --link:#0B4F84 --brand:#0B4F84 --ok:#175220 --warn:#663F00 --err:#8A1A1F --action:#0B4F84 --on-action:#FFFFFF --border-strong:#4F4F56`. An off control keeps 7:1 text with a dashed border, never opacity. `code` is `1em`.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Page: 17 px text, 44 px controls, 7:1 contrast`.

### Task 11: Tabs and the Start tab

**Files:**
- Modify: `page/state.js`, `page/template.html`
- Test: `tests/design-review-page-test`

**Interfaces:**
- Produces: `route(hash, known: {[elementId]: tab}, defaultTab) -> {tab, target}`. `#start`, `#decisions` and `#screens` name a tab and beat an element with that id. Any other known id (`#screen-F1`, `#c1`, `#plan`, a group id) opens its tab. Anything else gives `defaultTab`.

- [ ] **Step 1: Write the failing tests:** `#screen-F1` gives Screens with that target. `#decisions` on a review whose group id is `decisions` gives the tab with no target (Review Focus 5). `#c1` gives Decisions. `''` gives the default. A page without screens has no Screens tab.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Above the tabs: `meta`, the `h1`, the person's line.
  - `role="tablist"`: Left, Right, Home and End move, only the selected tab takes Tab focus, and each shows its count in words, "Decisions, 4 to do".
  - Start: the `start` box, lede, stats, plan, keep, facts, rollout, runbook, how, addenda, and Send your answers. Decisions: the round line and the groups. Screens: the screens.
  - The address follows through `history.replaceState`, as today.
  - Hidden panels get `hidden="until-found"` where `'onbeforematch' in document.body`, else `hidden`. `beforematch` opens the tab. CSS: `[hidden]:not([hidden="until-found"]){display:none!important}`.
  - `@media print` shows every panel and screen and hides the bar and dialogs. `beforeprint` sets every image to `loading="eager"`.
  - The default tab: Decisions for `all`, Screens for `screens`, Start with no name.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Page: Start, Decisions and Screens tabs`.

### Task 12: One screen at a time, and who has answered what

**Files:**
- Modify: `page/template.html`, `page/build.mjs` (printed capabilities), `page/review-json.md`, `SKILL.md`
- Test: `tests/design-review-screens-test`

**Interfaces:**
- Consumes: `whoLeft`, `tabCounts`, `route`.

- [ ] **Step 1: Change the tests first:** no `data-comment-target`, `openComposer`, `use('comments')` or "Comment on this screen" on a page with screens. `build` prints `Publish with capabilities {"db": {}, "user": {}}.` always. Each screen keeps its id `screen-<id>`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - One screen, large, with its list beside it from 1000 px, folded above it below that.
  - Left and Right move between screens while Screens is open, except in a text field or the tab list, and also in full size, where Shift with them scrolls sideways and the bar gets Previous and Next.
  - Decisions gets a card list like the screen list. Each entry shows a dot with each person's initial and the names from `whoLeft`. Each person's dot color comes from a fixed list of six, in reviewer order, each at 7:1 against its background. The name is always written beside it. With nothing from the reviewer it says "Not seen by you". A checkbox, "Only ones not seen by you", filters each list.
  - SKILL.md: pass `{"db": {}, "user": {}}` on every republish, since leaving it out keeps `comments`. Read the threads before an open review's first 0.4.0 republish.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Page: one screen at a time, and who has answered each`.

### Task 13: Who are you, and your part

**Files:**
- Modify: `page/template.html`, `page/draft.js`
- Test: `tests/design-review-page-test`

**Interfaces:**
- Consumes: `nameEvent`, `partOf`.
- Produces: `needsName(local) -> boolean`: false once a name is chosen or `local.reading` is set.

- [ ] **Step 1: Write the failing test:** after Just reading, `needsName` is false, also for the same `local` reloaded.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The dialog: a button per reviewer, **Someone else** with a box and **Use this name**, and **Just reading**. `showModal()` where supported. Elsewhere the same panel sits at the top, not modal.
  - Esc is Just reading for this visit. Focus starts on the first name. Enter commits through `nameEvent('change')`. Phone width: one column, `max-height:100dvh`, scrolling.
  - The bar shows "Answering as Sam" and **Not you?**, which reopens the dialog.
  - A typed name not on the review is told at once. On a Google or GitHub page: "Your answers count only after the review's owner adds you." On a store page: "You aren't on the reviewer list. Your answers still count once you submit." (Problem 1.)
  - With `asks: screens`, card fieldsets are disabled and note boxes read-only, with "You're asked for the screens only. These decisions are for the others." on each card.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Page: ask who you are first, and show your part`.

### Task 14: The bar at the bottom of the window

**Files:**
- Modify: `page/state.js`, `page/template.html`
- Test: `tests/design-review-page-test`

**Interfaces:**
- Consumes: `submitState`, `markSent`.
- Produces: `barAway(coarse, tag, type) -> boolean`: true for a coarse pointer in a `TEXTAREA` or a text `INPUT`.

- [ ] **Step 1: Write the failing tests:** `barAway(true, 'TEXTAREA', '')` is true. `barAway(false, 'TEXTAREA', '')` and `barAway(true, 'INPUT', 'radio')` are false. The template's `.bar` has `position:fixed` and `env(safe-area-inset-bottom` in its padding.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `.bar` is fixed at the bottom on every tab: name, Previous and Next for the open tab, the unsent line, Submit, Submit on GitHub where present, Copy. Two rows at most on a phone. On Start, Next goes to the reviewer's own tab and Previous is off.
  - A `ResizeObserver` sets `--bar-h`. The body's `padding-bottom` and `scroll-padding-bottom` are `calc(var(--bar-h) + 16px)`, so the last item and the focused control stay clear. `focusin` and `focusout` apply `barAway`.
  - Submit's label, state and line come from `submitState`. An off anchor gets `aria-disabled` and no `href`.
  - `markSent` runs on following the Google link, on Submit on GitHub's copy, and when a store `set` resolves.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `Page: the bar stays at the bottom of the window`.

### Task 15: Version 0.4.0

**Files:**
- Modify: `.claude-plugin/plugin.json`, `README.md` (one line on tabs and parts), `SKILL.md` (Phase A step 7: what a reviewer sees first)

- [ ] **Step 1:** `jq -r .version .claude-plugin/plugin.json`. Expected: `0.4.0`.
- [ ] **Step 2:** Run `scripts/check`. Expected: all `ok`. Read SKILL.md through once for contradictions.
- [ ] **Step 3: Commit** `Version 0.4.0`.

**PR 2 hand-off.** Walk runbook 4 to 8 on a private sample page with screens and Google, at desktop and phone widths. The user pushes and opens the PR.

## Checked by the architect

The plan was read against the spec and the code on November 30, 2026. Two tests were added to Task 5: without them, a second browser's first Submit would have cleared every card it never touched. The dot colors in Task 12 were made specific.

## Not checked while planning

- `hidden="until-found"`, `beforeunload`, the fixed bar and safe areas inside the artifact frame.
- Whether a new deployment version keeps its address for open pages.
- `Code.gs` runs only in node with stubs.
