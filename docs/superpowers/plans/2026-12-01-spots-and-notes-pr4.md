# Spots and Notes, PR 4 (0.7.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a step of the mock-up and on a picture, a reviewer marks a spot or an area and writes a comment there, and the people who run the review read it. On Decisions, other people's picks stay hidden until everyone has submitted, or the user says so. A Comments tab holds a general comment from each person and lists every other one.

**Architecture:** A pin is one entry in the reviewer's answers, under an id that the deployed Google script already keeps. The pure rules are in a new `page/pins.js`, inlined like `guide.js`: the packed text, ids and numbers, limits, what to send, positions, and whether a pin may be drawn. `google/pins.py` is the pattern and the reader in Python, and both run the same cases. Every save path learns pins before the page makes any. The template draws marking, pins and the notes panel in one marked part, `pins`, used by both styles through one small adapter each.

**Tech Stack:** Node with no dependencies, plain browser JavaScript and CSS, Python 3.9, bash tests with `jq`.

**Spec:** `docs/superpowers/specs/2026-12-01-guided-mockup-design.md`, sections **Spots and notes**, **A pin**, **Hidden picks**, **The Comments tab**, **Who sees whose notes**, **Safety** and **Constraints**.

**Approved:** by the user on December 1, 2026, to be built by one session with one fresh review of the whole branch at the end. Use superpowers:executing-plans.

**Scope.** This pull request: pins in every save path, marking on steps and pictures, areas, the notes panel, All notes, other people's comments for every viewer, the Comments tab, the round report, hidden picks, the skill. Not here: replies by people, automatic republishing, and everything for agents. `build --answers` is here, because comments must show to everyone, and a signed-out viewer sees only what's built in. Replies move to PR 5 (0.8.0) and agents to PR 6 (0.9.0), so that marking ships first. The packed line already carries a reply target, so nothing is changed twice. Task 8 updates the spec's rollout.

## Global Constraints

- `pins`, `blind` and `comments` are three switches. Each works with and without the other two, and a review with none of them is as it was. Without `"blind": true`, picks show as before. A test proves that a page without them carries none of `blind{`, `}blind`, `are hidden until`, `comments{`, `}comments`, `Your general comment`. Building takes nothing from `--answers` into a draft, a link, a comment or Copy answers.
- A review without `"pins": true` builds and behaves as before. Byte-identical to 0.6.1: `markdown` and `round` output, and the page's `<title>` line and data block. A test proves that such a page carries none of `pins{`, `}pins`, `Mark a spot`, `pinPack`.
- The deployed Google script isn't changed, and neither is the merge rule: no line of `Code.gs`, `merge.js` or `merge.py` changes.
- 17 px text, 44 px controls, 7:1 contrast in both themes, no meaning by color alone.
- Every note, label, name and title is set as text, never as markup.
- No key, address, name of a real review or reviewer, or local path goes into a file of this repo.
- Limits, exactly: 1,000 characters of words in a pin. For each browser, the lower of 60 pins and half, rounded down, of what is left of 199 after the cards and screens, deleted ones counted. `build` refuses a review that takes pins and has more than 159 cards and screens. A number is 1 to 999, used once in a review in a browser. `SYS1` is never sent over 4,000 characters. A Google link is at most 7,000 characters. The script saves at most 45,000 characters of answers for a person.
- The user runs every push and pull request. No attribution lines. Don't touch the user's review files, a live page or the watcher.

## Review Focus

1. **The saved row would pass 45,000 characters.** The script then refuses the whole send. Expect the page to say so before Submit, with Submit on GitHub and Copy answers as the ways left. (Task 2, Task 5)
2. **A republish while a pin's note is being typed.** Expect the pin, its words and the cursor to come back. (Task 5)
3. **A step that changes after a pin was placed, by its stylesheet or a font alone.** Expect no pin at an exact spot. (Task 3)
4. **Marking in a step while a job's action is pending.** Expect the press to place a pin and not to do the action, and the pointer to come back after. (Task 4)
5. **A person's record that holds pins, opened on a page built without `pins`.** Expect the cards and screens to work as before, and Submit not to delete the pins. (Task 2)

---

### Task 1: Pin text, in both languages

**Files:**
- Create: `skills/design-review/page/pins.js`, `skills/design-review/google/pins.py`, `tests/pin-cases.json`, `tests/design-review-pins-test`
- Modify: `scripts/check`

**Interfaces (Produces),** in `pins.js`, plain declarations:
- `PIN_ID = /^P[A-Z]{2}[1-9][0-9]{0,2}$/`, `PIN_WORDS_MAX = 1000`, `isPin(id) -> boolean`
- `pinPack(p) -> string` with `p = {words, on, mark, box, rev, hash, to}`: `on` a step or picture id, `mark` a name, `'-'` or `'*'`, `box` `null`, `[x, y]` or `[x, y, w, h]` in percent with one decimal, `rev` a whole number, `hash` eight hex characters, `to` `''` or `sam:PZB2`.
- `pinRead(note) -> p | null`. The packed line is the last line only. Words that look like a packed line stay words.
- In `pins.py`: `is_pin(id)`, `read(note) -> dict | None`, with the same keys.

- [ ] **Step 1: Write the failing tests.** `pin-cases.json` holds `{pack: [{p, note}], bad: [note]}`, run by both languages. Pack cases: a spot, an area, a whole step (no box), no mark, a reply to a pin, to `sam:F6` and to `agent:A3`, words of three lines, words ending in `[~x y 1,2 r1 h00000000]`, an emoji, 1,000 characters of words. Each packs to the note and reads back to the same `p`. Bad cases, each `null`: no packed line, empty words, 1,001 characters, a box outside 0 to 100, a box with no size, three numbers, `r0`, a hash of seven characters, a `*` with a box, text after the packed line, a note that isn't text. Ids: `PQX3` and `PQX999` are pins; `P1`, `PQ3`, `PQX0`, `PQX1000`, `pqx3`, `SYS1` aren't.
- [ ] **Step 2: Run it,** `bash tests/design-review-pins-test`. Expected: FAIL, no such file.
- [ ] **Step 3: Implement** both. A character is a UTF-16 unit in both: in Python, `len(s.encode('utf-16-le')) // 2`.
- [ ] **Step 4: Run it.** Expected: `design-review pins ok`. Add it to `scripts/check`.
- [ ] **Step 5: Commit** `Pins: the packed text, in both languages`

### Task 2: Every save path keeps pins

**Files:**
- Modify: `skills/design-review/page/build.mjs` (`check`, `checkScreens`, `checkAnswers`, `enter`, `github`, `round`), `skills/design-review/google/sync.py` (`check`), `skills/design-review/page/draft.js`, `skills/design-review/page/pins.js`
- Test: `tests/design-review-pins-test`, `tests/design-review-google-test`, `tests/design-review-github-test`, `tests/design-review-merge-test`

**Interfaces:**
- Consumes: Task 1.
- Produces, in `pins.js`:
  - `pinIds(draft, saved) -> string[]`, sorted: every pin id that either mentions, as an entry or in `SYS1`.
  - `pinLetters(browser, saved, mine) -> 'QX'`: two letters from the browser id, and other letters when the saved answers hold pins with these letters that aren't in `mine`.
  - `pinNext(counter) -> {n, counter}`, and `joinCounter(a, b) -> number`, the higher.
  - `pinRoom(fixed, used) -> number`: pins this browser may still make.
  - `pinsToSend(all, changed, limit) -> answers`: `all` as it is at 199 entries or fewer, and otherwise only the changed entries and only their times, `SYS1` first and never over 4,000 characters.
  - `savedSize(saved, sending) -> number`: the characters of the JSON the script would save, by `mergeAnswers`.
- `checkAnswers(d, data, name) -> {answers, bad, aside}`, and `sync.check` gains the same list per row. `aside` is `[{id, why}]`.

- [ ] **Step 1: Write the failing tests.**
  - `build`: `"pins": true` is taken; `"pins": "yes"` is refused, `pins: true or left out`; a card or screen with an id like `PAB1` is refused in a review with pins, `"PAB1" is a pin's id`, and taken without; 160 cards and screens with pins is refused, `at most 159 cards and screens in a review that takes pins`; pins with neither screens nor a demo is refused, `pins need screens or a demo`.
  - Each of `sync.py`, `enter` and `github`, on one row with a card's pick, a screen's note, three good pins and one bad pin: the pick, the note and the good pins are kept, the bad one is out of the answers **and its time is out of `SYS1`**, and one line is printed, `CHECK PIN <review> sam PQX3: <why>`. A good copy of that pin already saved is still there after the merge.
  - A cleared pin (a time with no entry) deletes it in the three paths, and a stale copy sent after it doesn't bring it back.
  - A pin on a step, mark or picture that the review no longer has is kept, with no `CHECK PIN`.
  - On a review **without** pins, a row with a pin is refused as today. A record that already holds pins is sent on by the page's draft with its pins and times untouched.
  - `merge-cases.json` gains: two browsers with different letters both keep their pins; a delete in one and an edit in the other of another pin.
  - 210 entries from two browsers, five edited, through the real `Code.gs` (`check_`, then `save_`): with `pinsToSend` all 210 are there after and the five are the new ones. The same test with everything sent must lose pins, so it's run both ways.
  - `savedSize` equals the length that `Code.gs` would write, for a saved row and a send with and without overlap.
  - `pinLetters` takes other letters when the saved answers hold `PQX1` that isn't in `mine`, and keeps its own when it is. `pinNext` never gives a number again after a delete, an empty note, or a join with a lower counter. At 999 it gives `null`.
- [ ] **Step 2: Run the four files.** Expected: FAIL, `PQX1: no such card in this review`.
- [ ] **Step 3: Implement.** In `sync.py` and `checkAnswers`, a pin is recognized by its id when the review has `pins`. A pin with a pick, a version other than 1, or a note that `read` can't read is set aside. `ours`, the times kept, takes every pin id but those set aside, and it takes them by the pattern, whether or not they have words.
- [ ] **Step 4: Run `scripts/check`.** Expected: nine test files pass.
- [ ] **Step 5: Commit** `Pins: every save path keeps them`

### Task 2b: The general comment's id, and the answers built in

**Files:** Modify: `build.mjs` (`check`, `checkAnswers`, `build`), `sync.py`. Test: `tests/design-review-pins-test`, `tests/design-review-google-test`

**Interfaces (Produces):**
- `GEN1` in a review with `comments: true` passes `sync.py`, `enter` and `github` like a screen's note: no pick, version 1, at most 4,000 characters, its time kept. In a review without, it's refused as today.
- `build --answers <folder>` puts `D.built = {"sam": {name, answers}}` in the page's data, for the people with a record in that folder, read as `round` reads it. `answers` has each card's `{pick, note}`, each screen's, `GEN1` and each readable pin, and never `SYS1`. Every `pick` is `''` when `picksHidden` says so. A record that can't be read stops the build and writes nothing. `D.submitted` is the slugs who have submitted.

- [ ] **Step 1: Write the failing tests.** `GEN1` through the three paths, kept, cleared, over 4,000, with a pick, and in a review without `comments`. `comments: "yes"` refused; a card called `GEN1` refused with comments and taken without. The 159 and 199 limits count it. `--answers` with two people, hidden: no pick's value anywhere in the built page's data, every note there. Shown: the picks are there. An outsider's and a screens-only person's notes are there. A record holding `</script>` and `<img>` builds and is text. No `--answers`: no `built`, byte-identical data.
- [ ] **Step 2: Run both.** Expected: FAIL. - [ ] **Step 3: Implement.** `picksHidden` and `hasSubmitted` are Task 7's functions: write them here, with Task 7's tests of them. - [ ] **Step 4: Run `scripts/check`.** Expected: nine files pass.
- [ ] **Step 5: Commit** `The general comment's id, and the answers built into a page`

### Task 3: Where a pin is drawn, and what it was drawn on

**Files:**
- Modify: `skills/design-review/page/pins.js`, `skills/design-review/page/build.mjs` (`build`), `skills/design-review/page/guide.js` (nothing is renamed)
- Test: `tests/design-review-pins-test`

**Interfaces (Produces):**
- `build` puts `D.seen = {"<step or picture id>": "<eight hex characters>"}` in the page's data of a review with pins. For a step: its file, `demo.css`, every file either names (through `url()`, `src` and `srcset`), its `width` and its `height`. For a picture: its file. The first eight characters of a SHA-256 over the parts, each with its length before it.
- `pinPlace(p, now) -> {draw: 'spot' | 'mark' | 'none', why}`. `now = {there, rev, hash, marks: {name: true}}`. Same hash: `spot`. A different hash with the mark still there at the same version: `mark`, `This screen has changed since.` Otherwise `none`, `This spot changed. Open the current step.` A step or picture that's gone: `none`, `This screen isn't in the review any more.`
- `pinFrom(point, marks, screen) -> {mark, box}`: `marks` is `[{name, x, y, w, h, depth}]` in the screen's own pixels, `point` `{x, y, w, h}` with `w` and `h` 0 for a spot. The smallest marked element that holds all of it, the deepest on a tie, and otherwise `'-'` with the box in percent of the screen.
- `pinRect(p, marks, screen) -> {x, y, w, h} | null`, its inverse, to within half a percent.
- `pinResize(box, handle, dx, dy) -> box`: `handle` `'nw' | 'ne' | 'sw' | 'se'`, at least 2 percent each way, inside 0 to 100.

- [ ] **Step 1: Write the failing tests.** A stylesheet, font, picture file, `width` or `height` changed, one at a time: the hash changes. A change to another step's file: it doesn't. The four results of `pinPlace`, and a row added to a marked table (a different hash) never gives `spot`. `pinFrom` inside a button inside a card takes the button; a drag over two buttons takes the card that holds both; a drag over the whole page takes `'-'`; a spot on the exact edge is inside. Round trip of `pinFrom` and `pinRect` at scales 1, 0.52 and 0.26. `pinResize` from each handle, stopped at the edge and at 2 percent.
- [ ] **Step 2: Run it.** Expected: FAIL, `pinPlace is not defined`.
- [ ] **Step 3: Implement.** - [ ] **Step 4: Run it.** Expected: ok.
- [ ] **Step 5: Commit** `Pins: where one is drawn, and on what`

### Task 4: Marking, on both styles

**Files:**
- Modify: `skills/design-review/page/template.html`, `skills/design-review/page/build.mjs` (the `pins` part, `/*__PINS_JS__*/`)
- Test: `tests/design-review-page-script-test`, `tests/design-review-page-test`

**Interfaces:**
- Consumes: Tasks 1 to 3, `place` in `guide.js`.
- Produces one adapter for each style, the only place they differ: `surface = {kind: 'step' | 'picture', id, rev, hash, size() -> {w, h}, marks() -> [...], holder, stage, toScreen(event) -> {x, y}, listen(on) }`. The mock-up's listens in the frame's document and in the layer, the picture's on the image. A page with pins keeps the `guide` part, with or without a demo.
- Produces `marking(surface)`, and `pinAdd(surface, {mark, box}) -> id`, which takes the next number before anything is typed and puts an entry in the draft with the cursor in its note.

- [ ] **Step 1: Write the failing tests,** in the fake page. **Mark a spot** is a button of 44 px with `aria-pressed`, on a step and on a picture, and not on a page without pins. Pressed, a click on an element places one pin, opens its note, and turns marking off. A drag of 8 px or more places an area. A press while marking does no action of the job, ticks nothing, and goes nowhere; the pointer and the tags are hidden and come back after. Esc cancels and nothing is kept. With the keyboard, Tab goes through the marks in reading order, each is outlined and named in a live region, and Enter places the pin. While a step can't be read, a spot on its fallback picture is saved under the picture's own id, with `-` and the picture's hash, and the same percent never draws on the step. The step's own pins are listed and not drawn, with `This step can't be shown here.` When the step can be read, the picture's pins are listed under `On the picture of this step` with a link, and never drawn on the step. A step with no picture takes only **Note on the whole screen**, under the step's id with `*`. **Note on the whole screen** on a step places a pin with `*`. The limit counts every pin, whole-screen ones too. At it, **Mark a spot** and **Note on the whole screen** are both off, and one that's already there can still be edited. A person has one whole-screen note for each step, and pressing the button again opens it. From ten down, the last one included, the page says how many are left. At the limit, in a review with comments, it says `You have made all the spots this browser can hold. Use your general comment, on the Comments tab.` Without comments it says `You have made all the spots this browser can hold. Submit, then go on in another browser.` A picture's own note box always works, so on a picture it adds the note under the picture. With no name chosen it works, and the pins move to the name chosen next. Leaving an empty note removes its pin, and its number isn't used again.
- [ ] **Step 2: Run both.** Expected: FAIL, no **Mark a spot** button.
- [ ] **Step 3: Implement.** Pins are drawn with `place`, outside their spot, with a line of at least 3 px to it and a number in a circle of at least 28 px with a 44 px press area. H hides pins and tags, not inside a field.
- [ ] **Step 4: Run `scripts/check`.** Expected: nine files pass.
- [ ] **Step 5: Commit** `Pins: mark a spot or an area, on a step and on a picture`

### Task 5: The notes panel, the Comments tab, and saving

**Files:**
- Modify: `skills/design-review/page/template.html`, `skills/design-review/page/state.js` (`tabCounts` unchanged), `skills/design-review/page/draft.js`
- Test: `tests/design-review-page-script-test`, `tests/design-review-page-test`

**Interfaces:**
- Consumes: everything earlier.
- Produces `ids() -> string[]` in the template, which replaces `IDS` in every save and count call: the cards and screens, then `pinIds(draft(), savedOf(current))`.

- [ ] **Step 1: Write the failing tests.**
  - **Notes** beside the screen lists this screen's pins, the reviewer's first, with the number, the author, the label of what it's on, and the words. The reviewer's own has its text box, how many characters are left from 900, **Make it an area**, and **Delete**. Pressing one goes to its pin, and pressing a pin goes to its note. Another person's is text only.
  - **Comments** is the last tab, with `#comments`, the keyboard's tab order, and the count of everyone's comments. It opens with **Your general comment**, a box that saves as the cards' notes do and counts in Submit. Then others' general comments, then every comment by card, by job and step, then by picture, each with a link that opens it. A pin that isn't drawn is there with its reason. A review with neither screens nor a mock-up has it too. In a review with pins and no `comments`, the same list is **All notes** under the screen, collapsed at first.
  - A person asked for the screens only can write a general comment. With no name chosen it's kept, and moves to the name chosen next.
  - Signed out, with `D.built`: other people's notes on cards, screen notes, general comments and pins show, at the same spots, and nothing of them is in the draft, the link, Copy answers or Submit's count. A person's own from another browser show as `Yours, from another browser`, read only, and never over what this browser holds. Signed in, the store's record of a person replaces the built one whole.
  - For a signed-in viewer, another person's pins from the store show at the same spots, with their initial and name, and change when the store does. An unreadable pin of another person shows nothing. Their words are set as text: `<img src=x onerror=1>` appears as those characters.
  - **Only ones with notes** counts pins. **Show what's new** and pins can be on together.
  - Submit's count, Copy answers, Submit on GitHub and the Google link carry pins. In Copy answers a pin reads `PQX3. Spot on <title>: <label>` and `Notes: <words>`, and the packed line is in the `DATA` line only.
  - Over 199 entries the Google link, the store save, GitHub and Copy answers carry what `pinsToSend` gives, and `sentEntries` marks only those as sent.
  - At 6,000 of 7,000 characters of link, and at 40,000 of 45,000 of `savedSize`, the page says how full it is. Over either, Submit to Google is off, says why, and names the ways left. Nothing is dropped.
  - A pin set aside, built into `D.aside = {"sam": ["PQX3"]}`, shows to Sam `This note couldn't be saved. Copy it and mark the spot again.` with the words, in text that can be selected.
  - A republish while a note is typed brings back the open pin, its words and the cursor's place, through the same hand-over the mock-up uses.
  - Two tabs of one browser placing a pin at once get two numbers.
- [ ] **Step 2: Run both.** Expected: FAIL, no **Notes** panel.
- [ ] **Step 3: Implement.** `build` takes `--aside <folder>`: it reads the `CHECK PIN` ids that `sync.py`, `enter` and `github` keep in `<folder>/aside.json`.
- [ ] **Step 4: Run `scripts/check`.** Expected: nine files pass.
- [ ] **Step 5: Commit** `Pins: the notes beside the screen, the Comments tab, and saving`

### Task 6: The round report

**Files:** Modify: `skills/design-review/page/build.mjs` (`round`). Test: `tests/design-review-pins-test`

- [ ] **Step 1: Write the failing test.** **General comments** comes first after the table, one line for each person. **Marked spots** comes after **Screen notes**: by job and step in order, then by picture, each `- **<job>, step 2: <title>**`, then `  - **Sam, on <label>:** <words>`, with `(an older version)` or `(this spot changed)` when it's so. The packed line isn't in it. `@sam` in the words reads `@<!-- -->sam`, and a `|` or a line break doesn't break the list. `RESULT` and the tally are the same with and without pins.
- [ ] **Step 2: Run it.** Expected: FAIL. - [ ] **Step 3: Implement.** - [ ] **Step 4: Run it.** Expected: ok.
- [ ] **Step 5: Commit** `Pins: marked spots in the round report`

### Task 7: Hidden picks

**Files:**
- Modify: `skills/design-review/page/state.js`, `skills/design-review/page/template.html` (`refresh`, the words beside Submit on GitHub, the two `ui.how` texts that say everyone sees the picks), `skills/design-review/page/build.mjs` (`check`, `build`'s `blind` part, `round`)
- Test: `tests/design-review-page-script-test`, `tests/design-review-page-test`, `tests/design-review-test`

**Interfaces (Produces),** in `state.js`:
- `hasSubmitted(cards, doc) -> boolean`: the saved record has a pick, of any version, on at least one of these cards.
- `picksHidden(d, people, docs) -> boolean`: `d.blind === true`, `d.reveal !== true`, and some person who counts and is on `d.reviewers` has not submitted.

- [ ] **Step 1: Write the failing tests.**
  - `picksHidden`: no `blind`, false. Blind with nobody's record, true. One of two submitted, true. Both, false, with 1 of 20 cards and 20 of 20. Both, one with only notes, pins and a general comment, true. A pick at an older version, or on an option that's gone, counts. A pick on a card that isn't in the review any more doesn't. A person asked for the screens only, and one not on the list, change nothing either way. `reveal: true`, false. A card added after both submitted, false. `reveal: "yes"` and `blind: "yes"` are refused by `build`, `blind: true or left out`.
  - Own name: choosing an option puts the viewer's name on it at once, unsent, and moving the choice moves the name. With no name chosen, none. The saved copy's older pick of theirs doesn't show beside it.
  - The page, hidden, with two people's records in the store, as a third, as one of them, and with no name: no other name on an option, no `Agreed` or `Not agreed`, and no `agreed` or `open` class on a card. Every note on a card shows, with its author. The line is exact with one, two and three people who decide. The dots in the list are there.
  - The store then gains the last submission: everything shows with no reload, as it does today. A snapshot that loses it hides them again.
  - Signed out, from `D.built`: the same, hidden and shown.
  - `round` hidden: no pick, no **Not agreed** section, the card notes as today, who has submitted, and its `RESULT` line reads `RESULT: OPEN hidden=1 cards=20`, with no counts. `-o` writes the same. `--show` prints today's report and refuses `-o`. Shown: byte-identical to a review with no `blind`.
  - The words beside Submit on GitHub are there when hidden, and gone when shown.
- [ ] **Step 2: Run the three files.** Expected: FAIL.
- [ ] **Step 3: Implement.** One call to `picksHidden` in `refresh`, passed down. Nothing hides by style: what's hidden isn't in the page's elements.
- [ ] **Step 4: Run `scripts/check`.** Expected: nine files pass.
- [ ] **Step 5: Commit** `Hidden picks on Decisions, until everyone has submitted`

### Task 8: The skill, the docs, and the version

**Files:** Modify: `skills/design-review/SKILL.md`, `skills/design-review/page/review-json.md`, `skills/design-review/google/setup.md`, `.claude-plugin/plugin.json`, the spec's Rollout, Runbook and Goals. Test: `tests/design-review-test`

- [ ] **Step 1: Write the failing test:** version `0.7.0`, and the skill names `"pins": true`, the intake question (pictures, a guided mock-up, or both), the sharing warning, `CHECK PIN`, `"blind": true`, `"reveal": true`, `"comments": true`, `--answers`, and restarting the watcher from 0.7.0 before any page with pins goes up.
- [ ] **Step 2: Run it.** Expected: FAIL. - [ ] **Step 3: Write them.** The skill sets `"blind": true` and `"comments": true` on every new review, tells the user who has submitted and not what, sets `"reveal": true` on the user's word only, builds with `--answers` on every republish of a page that takes comments and asks the user's yes for each such publish, and never posts a round report made with `--show`. It sets `"pins": true` on a new review with screens or a mock-up, and adds it to a page that's already shared only on the user's yes for that page. The watcher that runs refuses a row with a pin until it's restarted from 0.7.0, picks included. The spec's rollout gets PR 4 as marking, PR 5 (0.8.0) as replies, and PR 6 (0.9.0) as agents. Runbook 11 moves to PR 5.
- [ ] **Step 4: Run `scripts/check`.** Expected: nine files pass.
- [ ] **Step 5: Commit** `0.7.0: spots and notes`

### Task 9: By hand, and one fresh review

- [ ] Walk hidden picks on a private sample page: two people, one with cards left blank, then submitted, then `reveal`. Then the Comments tab, signed in and signed out.
- [ ] Walk runbook 7, 9, 10 and 12 of the spec on a private sample page, at 1440, 720 x 450 and 390 x 844, in both themes. Two browsers means two browser profiles, not two tabs. Use a throwaway Google script or the tests' runner, never the user's. Runbook 8, someone who has never seen the page marks a spot with no help, is the user's to run: say that it wasn't.
- [ ] Measure, and write in the spec's **Not verified** in place of the guess: how many pins of 80 characters fit the 7,000-character link.
- [ ] One fresh reviewer for the whole branch, given the spec, this plan and the diff. Critical and Important findings are fixed on this branch, test first, and the reviewer checks the fixes before the branch is handed over.
- [ ] Squash nothing. Every commit's message and files pass the search for private words.
