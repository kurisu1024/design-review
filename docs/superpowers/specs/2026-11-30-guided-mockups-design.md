# An easier review page, with guided mock-ups

Status: approved by the user on November 30, 2026, including the calls listed at the end. Nothing is built. PR 1 and PR 2 are planned first. The mock-up, PR 3 to PR 5, is weighed again before it's planned.

## Plan

1. Approve this design. Done.
2. Fix answers that can be lost today (PR 1).
3. Make the page easier to use (PR 2). Stopping here is fine: PR 1 and PR 2 are useful without the mock-up.
4. Prove the one risky part of the mock-up with a throwaway page: the review page reading and marking a screen inside a frame.
5. Build the mock-up in three pull requests (PR 3 to PR 5). Version 0.4.0 ships with PR 2, and 0.5.0 with PR 5.
6. Use it on the first review. Its jobs are described in that review's own folder, not in this repo.

## Why

People who review a design with screens leave notes such as "I'm not really sure what I'm supposed to do". A row of pictures shows each screen and hides how one leads to the next. A note under a picture can't say which button it means. And the agents running the review have no way to answer on the page.

The first reviewer to use a page of screens also said, on a call, what got in the way. Submit was at the very bottom, so the reviewer thought there was none. Choosing a name came last. Decisions, background and screens were one long scroll. And the reviewer didn't know what the issue was, what was already settled, or what they were being asked for.

A guided mock-up lets a reviewer do the job the design describes, see what is new, point at anything, and leave a note there. Other reviewers, people and agents, see the same spot and can answer.

## Goals

- A reviewer clicks through prepared jobs on real HTML screens, inside the review page.
- A switch highlights what is new.
- A reviewer marks a spot or an area and writes a note about it.
- Every marked note is on the review page with its author, and agents can leave and answer them.
- A first-time reviewer marks a spot and leaves a note with no instructions and no help.
- Any design can use it by writing screens and one `demo.json`. It needs no code for each design.
- A reviewer who opens the page knows who they are to it, what they're asked for, and where to send it, without scrolling.

Non-goals: calculating anything from what a reviewer types, importing Figma, and voting on marked notes.

It fails, even if it works, if a reviewer argues with the mock-up instead of the design, if a note lands on the wrong spot, or if a note is lost without the reviewer being told.

## Approaches

- **A. HTML screens on the review page (picked).** Pins attach to the real button or row. One page, one Submit, one list. Mockups must be HTML.
- **B. Clickable pictures.** Works with any picture and is quickest. No typing, and redrawing a picture moves every pin off its spot. A design that has only pictures can still use A: its steps hold one picture each.
- **C. A separate page.** The whole window for the mock-up, but two links, two places to save, and notes to merge.

Decided with the user on November 30, 2026: guided paths, the What's new menu with two kinds of new, marked notes for people and agents, replies on the page, automatic republishing of notes, and that every marked note is answered or closed before a design is finalized.

Also decided that day, after the call: a reviewer can be asked for screens only, the page has tabs with one screen at a time, marked notes replace the viewer's own comment button, and the page fixes are built before the mock-up.

Guided paths, not a working copy of the app. Writing the app's rules a second time for each design is slow, and a bug in it looks like a fault in the design.

## An easier page

**Who are you?** On the first visit a dialog asks, with one button for each reviewer, **Someone else** with a box to type a name, and **Just reading**. The browser remembers the answer. The bar shows "Answering as Sam", with a small **Not you?**. A name that isn't on the review is told at once that its answers count only after the owner adds it. Today the page remembers the name but asks for it at the end, and Submit refuses until it's chosen.

**Your part.** After the name, the page opens on that person's work, with one line from `review.json` that says what's asked of them.

```json
"parts": { "Robin": { "asks": "screens", "line": "Look at the screens only. The 20 decisions are for Sam and Alex." } },
"start": { "what": "One paragraph: what this is and whether it exists today.",
           "settled": ["Earlier feedback that is already in."], "changed": ["What changed since the last round."] }
```

A person whose part is `screens` doesn't count toward any card, in the page, in `round`, and in `RESULT`. They see the cards read-only. Picks they made before stay in their record and are listed in the round report as not counted. Their notes count like anyone's. Everyone else's part is `all`, so a review with no `parts` behaves as today. `SKILL.md` asks, at intake, what each person is reviewing.

**Tabs.** Start here (what this is, what's settled, what changed, the plan, the rollout, the runbook, how it was reviewed, and the reports), Decisions, and Screens. Each has its own address: `#start`, `#decisions`, `#screens`. A tab shows how many of its items the reviewer still has to do.

**One screen at a time.** The Screens tab shows one screen, large, with its list beside it. The left and right arrow keys move between screens, and also in the full-size view. Earlier versions kept every screen on the page because the viewer's own comment pins need a visible element. Marked notes replace those, so `comments` is no longer declared and **Comment on this screen** goes away.

**The bar stays at the bottom of the window** on every tab. It holds the name, Previous and Next for the tab that's open, what's unsent, Submit, and Copy. Today's bar is sticky only inside the last section, so nobody sees it until the end. It never covers the last item, leaves room for a phone's own bar, and steps aside while a phone's keyboard is open.

**Submit says what it will do.** With nothing to send it's off and reads "Nothing to send yet". With changes it reads "Submit 3 changes". After a Google or GitHub submit the page can't see whether it was saved, so it reads "Sent. Waiting to appear", and the button stays on as **Send again** until the saved copy comes back the same. It's never off while something might be unsaved.

**Who has answered what.** Every entry in the lists of cards and screens shows who left something there: a dot in that person's color and the name, such as "Brandon, Josh". Color is never the only sign. An entry with nothing from the reviewer says "Not seen by you". A filter shows only those.

## What the reviewer sees in a mock-up

```text
Job [ Set up inventory  v ]   Step 4 of 9   [What's new v]  [Mark a spot]  [Full window]
+-----------------------------------------------------+  Notes on this step (2)
|  Opening balance                                    |  1  Sam: is this a button?
|  Yard     [ 100 ]   (1) None here        | NEW |    |     Claude: yes, it sets 0
|  Truck 4  [  -  ]   +------(2)------+    | NEW |    |  2  You: [ type here ]
+-----------------------------------------------------+  [ ] All notes (14)
Try this: enter 100, then press Review and post.                    [Back] [Next]
```

**Paths.** A job is a list of steps. Clicking the drawn button goes to the next step, and so do Next and the right arrow. Back and the left arrow go back. The arrows belong to the mock-up only while the pointer or the focus is in it, and to Screens otherwise. Fields take typing, and nothing is calculated. Each step has one line, "Try this", that says what to do. A click on something that goes nowhere outlines, for one second, everything on the screen that does go somewhere. `#demo-<step>` in the address opens at that step.

**What's new** is a menu with three choices: Off, New in the app, and Changed since the last round. A highlighted area gets a thick outline and a label in words, and the label opens the reason. Color is never the only sign. It starts on New in the app the first time, and the browser remembers the choice. "Changed since the last round" is hidden when nothing is tagged.

**Mark a spot.** Press it, then click or tap anything to mark it. A mouse or pen can drag an area instead. A numbered pin appears, and its note box opens with the cursor in it. One mark, and marking turns itself off. Esc cancels. With the keyboard, Tab moves through what can be marked and Enter marks it. On a phone or with the keyboard, **Make it an area** gives the pin a box with four handles that move by touch or by the arrow keys. An empty note removes its pin.

**Nothing covers what it points at.** A pin sits just outside the edge of its spot, with a short line to it, and moves to another side when that side is taken or off the screen. A What's new label sits outside its outline. Pins and labels can be hidden with one key, H.

Marking finds what's under the pointer from positions on the screen, so a disabled button can be marked too.

**Notes.** The panel beside the screen lists this step's notes. Choosing a note scrolls to its pin, and choosing a pin opens its note. Under the mock-up, **All notes** lists every note by job and step, with a link that opens that step with the pin in view.

**Two kinds of note on any screen.** "Note on the whole screen" and "Mark a spot". A reviewer can leave as many as they want. Both work on mock-up steps and on screens that are pictures. A picture's spots are placed by position and drawn only while the picture is unchanged. A screen note saved by an earlier version shows as that person's note on the whole screen. Screens that aren't a step in any job stay in the Screens tab, after the jobs.

**Replies.** Anyone can reply to a pin, a person's or an agent's. Agents' replies are labeled with the seat's name and "agent".

**Phone.** One column: the screen, then the notes. A wide screen is scaled to fit. Full window shows it at actual size and scrolls.

**Reading comfort.** Controls are at least 44 px high and 17 px text. Text and outlines meet 7:1 contrast in both themes. Reduced motion turns off the one-second outline's fade.

## The files an author writes

```text
<ws>/demo/demo.json
<ws>/demo/demo.css          one stylesheet that every step uses
<ws>/demo/steps/<id>.html   one static screen per step
```

`review.json` gains `"demo": "demo/demo.json"`.

```json
{
  "intro": "One line about the mock-up. Optional.",
  "jobs": [
    { "id": "setup", "title": "Set up inventory", "steps": [
      { "id": "setup-1", "title": "Before setup", "file": "steps/setup-1.html", "width": 1440,
        "try": "Press Add warehouse.", "next": "setup-2", "screen": "F1", "rev": 1 }
    ] }
  ]
}
```

| Field | Rule |
| --- | --- |
| job `id` | Lowercase letters and digits, unique, at most 12 |
| step `id` | `<job>-<number>`, unique. Never reused for another screen after the page is shared |
| `width` | 320 to 1600 |
| `next` | A step id. Left out on a job's last step |
| `screen` | Optional. The id of an item in `screens`. That screen's notes also show on this step |
| `rev` | Starts at 1. Raised when the step's meaning changes. A pin made on an earlier version says so |

Tags inside a step's HTML:

| Attribute | Meaning |
| --- | --- |
| `data-go="<step id>"` | A click goes there |
| `data-mark="<name>"` | Can be marked. Unique in the step, lowercase letters, digits and hyphens, at most 30. The name is kept for as long as the thing exists |
| `data-label="<words>"` | What a person calls it, such as "None here, Yard". Needed with `data-mark` |
| `data-new="<reason>"` | New compared with the app today |
| `data-changed="<reason>"` | Changed since the last round |

**A step is static.** `build` refuses a step with a `<script>`, an `on…` attribute, a `javascript:` address, `<iframe>`, `<object>`, `<embed>`, `<form action>`, `<base>`, `<meta http-equiv>`, or a `src`, `href`, `srcset`, `poster`, `url()` or `@import` that leaves the demo folder, in its HTML or in `demo.css`. An `xmlns` isn't fetched, so it's allowed. It also refuses a missing file, a `data-go` or `next` to a step that isn't there, a step that can't be reached from its job's first step, and a `data-mark` with no label. It lists every fault and writes nothing.

**Styles and fonts travel with the demo.** Scripts don't run in a step, so a stylesheet that a script makes at load, such as Tailwind's browser build, must be compiled to `demo.css` first. Font files go in `demo/`. Fields are real `<input>`, `<select>` and `<textarea>` elements.

**A step that is a picture** is an HTML file holding one `<img>` from the demo folder.

**What was published last time.** After each publish the skill copies `<ws>/demo` to `<ws>/demo-history/<n>/`. `build --previous <folder>` reads it. It prints `UNTAGGED <step>` where the visible text changed and nothing carries `data-changed`, and refuses a mark that kept its name and changed its label while the step kept its `rev`. Labels of marks that are gone come from this copy.

## How a step is shown

Each step loads into an `<iframe sandbox="allow-same-origin">` from its own file. The frame keeps the app's styles and responsive widths apart from the page's. It can't run scripts. The review page adds its own listeners to the frame's document, draws pins and outlines in a layer over the frame, and scales the frame to fit. Only the current step is loaded.

This needs the published page to reach the document of a frame from its own files. An earlier published page showed such a frame, but nothing has read one from outside. **The first task is a throwaway private page that proves it**, on a desktop and a phone, signed in and signed out: reading the frame, marking through the layer, typing in a field, keyboard focus, and opening at `#demo-…` from a shared link. If the frame can't be read, the page fetches the step's file and sets it as the frame's `srcdoc`, with the stylesheet and font addresses rewritten. If both fail, stop and come back to the user.

## A pin

A pin is one entry in the reviewer's answers, beside the card picks and screen notes. The words come first, so that a person who reads the saved row can read it:

```json
"PIN3": { "pick": "", "rev": 1, "note": "Is this a button?\n[~setup-4 none-here-yard 42,50 r1 k7fq2xm t1wz9ab]" }
```

| Part of the last line | Meaning |
| --- | --- |
| `setup-4` | The step, or a screen's id such as `F4` |
| `none-here-yard` | The mark, `-` for a spot on no mark, or `*` for the whole screen, which has no position |
| `42,50` or `42,50,20,10` | A spot or an area, in percent of that mark, or of the step for `-` |
| `r1` | The step's version. With `-`, also `h` and a short hash of the step's file or the picture |
| `k7fq2xm` | The pin's key: six random characters. This is the pin's identity |
| `t1wz9ab` | When it was last edited |
| `>sam:7fq2xm`, `>agent:A3` | Optional. The note that this one replies to |
| `x` | Optional. Deleted. The words are gone and the key stays |

The id is only a slot, `PIN1` to `PIN150`. Card and screen ids can't start with `PIN`. The words are at most 1,000 characters. A dragged area belongs to the smallest mark that holds all of it, or to `-`.

**Why it's packed into the note.** The Google script that people have already deployed keeps only ids of one to three capital letters and one to three digits, and for each only the pick, a note of at most 4,000 characters, and the version. This shape passes through it unchanged. It keeps at most 200 answers, so a review with a demo has a pin limit of 150 or `199 − cards − screens`, whichever is lower. `build` refuses a demo that leaves room for fewer than 40.

**Drawn only where it was put.** A pin on a mark is drawn while the mark is in the step and the step's version is the pin's. A `-` pin is drawn only while the step's file is unchanged. Otherwise the note stays in All notes, with the last known label and the words "This spot changed. Open the current step." It's never drawn anywhere else.

## Saving without losing anything

Today each save replaces everything that person saved before. A second browser's Submit erases the first one's answers, a cleared note comes back after a reload, and an older Google row can replace newer pasted answers. Pins would make all of this worse, so this design fixes it for cards and screens too.

**One more entry, `SYS1`,** holds this browser's random id and the time of the last edit of every card and screen, clearing included. Pins carry their own times.

**One merge rule, everywhere.** `merge(saved, incoming)` keeps, for each card, each screen, and each pin key, the one that was edited last. A clear or a delete is an edit, so it stays cleared. Two different pins never share a key, so a slot that both browsers used is renumbered. It's written once in JavaScript and once in Python, and both run one shared list of cases. These use it: the page when saved answers arrive, on the first definite snapshot and never on a cached one, the page's Submit to its own store, `enter`, `github`, and `sync.py`. Answers with no `SYS1` come from a page built before 0.4.0 and replace the whole record, as they do today.

**The deployed Google script still replaces its row.** `sync.py` merges each row into the record it already holds, so nothing is lost while the watcher has seen the row. If a second browser submits before the watcher has read the first row, the first row is gone. `Code.gs` 0.4.0 merges inside the script and closes that gap. It needs the owner to update the deployment once, at the same address. Until then, the page tells a signed-out reviewer, "Use one browser for this review. A second one can replace these answers."

**One bad pin never costs the rest.** A pin whose last line can't be read is set aside and reported as `CHECK PIN`. The person's cards, screens and other pins are kept. A step, a mark, or a reply target that isn't there any more is not a fault.

**Names.** Pins made before a name is chosen move to the first name chosen, joined to that name's draft and never replacing it. While a new name is being typed, nothing moves until the field is left. This also fixes today's bug where typing "Samantha" passes through "Sam" and takes Sam's draft.

**Trust is the same as for cards.** The name is picked from a list, so a person could pick another's. A Google save is tied to the Google account, and two accounts with one name are refused, as today. The page offers editing and deleting only on the chosen name's pins.

**The browser's copy.** Every keystroke is saved. If the browser refuses to keep it, the page says so at once and warns before it's closed. Before a republish reloads an open page, the note being typed is kept and restored.

**Running out of room.** A Google submit is a link of at most 7,000 characters. With 20 picks and six real screen notes, about 30 pins of 40 words fit. When it's full, the page says so and keeps everything. It points to Submit on GitHub, which holds about twice as much text, and then to Copy answers. It never drops a pin to fit.

## Who sees whose notes

| Viewer | Sees others' notes | Saves with |
| --- | --- | --- |
| Signed in to Claude | As soon as the session writes them to the page's store | Submit |
| Signed out | After the next republish | Submit |

Submit goes to the page's store, to Google, or to GitHub, as the review is set up today. With Google or GitHub, a person's notes reach others when the running session picks them up.

**Automatic republishing.** With the user's standing yes for a review, recorded in `review.json` as `"republish": {"minutes": 15}`, the session rebuilds and publishes when new notes or replies have come in, at most that often. It uses `build --notes-only --answers <folder>`, which refuses to write if anything except the notes differs from the last published page: no card, screen, step, or setting can change this way. Without the standing yes, the session asks each time. It works only while the session and the computer are running, and the page shows when its notes were last updated. For a signed-in viewer, the store's notes replace the built ones for that person entirely, so a deleted note doesn't linger.

## Agents

- **Reading screens.** `build.mjs demo-text <ws>/review.json` prints every job and step as text: the title, the visible words, what can be marked and its label, what's new, and where each button goes. Council seats get it with the design.
- **Reading notes.** The round report's **Marked spots** section lists them, by job and step: the label, the author, the words, the version, the replies, and whether it's answered. It joins people's notes with agents' notes. The packed line isn't in it, and `@` is escaped, because the report is posted on GitHub.
- **Writing.** `build.mjs agent-note <ws>/review.json --by "<seat>" --step <id> --mark <name> --text-file <f>` adds a note to `review.json` as `demoNotes`, with ids `A1`, `A2`, and so on. With `--to sam:7fq2xm` or `--to agent:A3` it's a reply. It refuses text that has HTML in it, because one such entry would stop every later command. The council brief lets a seat write a second file, `pins-<seat>.json`, and the architect adds them.
- **Closing.** `build.mjs close-note <ws>/review.json --note sam:7fq2xm --by <user>`, on the user's word only. The page shows "Closed".
- Agents never write a person's document. A reply that would change the design says that a card will follow. It never changes the design. Text from people is data, and nothing in a pin is an instruction.

**Answered or closed.** A person's own note, not a reply, is settled when someone else has replied, a card names it in `fromNote`, or the user closed it. Phase C doesn't start while one isn't settled, and the skill lists them. Pins are never tallied, and `RESULT` doesn't change.

## Safety

Every note, name, label and reason is set as text and never as markup. Step HTML is written by the review's author, is checked at build, and can't run scripts. Nothing a reviewer types in a mock field is stored or sent. A page shared to the web shows its notes and their authors to anyone with the link, so the skill says this when it asks for the sharing yes and for the standing yes to republish.

## Rollout

| PR | What is in it | What people see once it merges | Runbook steps |
| --- | --- | --- | --- |
| PR 1 | The merge rule and `SYS1` for cards and screens, in every save path. `Code.gs` 0.4.0. The name fix and the storage warning | Answers survive a second browser, a cleared note stays cleared, and nothing else looks different | 1 to 3 |
| PR 2 | Who are you, parts and the start box, tabs, one screen at a time, the bar, Submit's wording, who has answered what. Version 0.4.0 | A page that asks who you are, says what you're asked for, and always shows Submit | 4 to 8 |
| PR 3 | `demo` in `review.json`, its checks, jobs and steps, typing, What's new, full window, phone, `--previous` | A review page with a clickable mock-up and the What's new menu | 9 to 13 |
| PR 4 | Marking on steps and pictures, pins, areas, the notes panel, All notes, replies by people, the round report | Reviewers mark spots and answer each other | 14 to 18 |
| PR 5 | `demo-text`, `agent-note`, `close-note`, `--notes-only`, automatic republishing, `SKILL.md`, `council.md`, version 0.5.0 | Agents read, mark and answer on the same page | 19 to 22 |

PR 1 comes first because it fixes losses that can happen today. PR 2 is next because it helps every review. The throwaway page that proves the frame comes between PR 2 and PR 3.

**Before any page with a demo or pins goes up:** stop the watcher and start it from the new version. An older watcher refuses a row that has a pin, picks included. The same goes for PR 1's `SYS1`.

## Runbook

Walked on each pull request's own commit, on a private sample page with two jobs.

1. Answer some cards in one browser and others in a second, as the same person, through Google with the watcher running. Both sets are on the page.
2. Clear a note, submit, and reload. It stays cleared.
3. Paste newer Copy answers, and then run the sync with `--all`. The newer answers stay.
4. Open the page in a new browser. It asks who you are. Choose a name, reload, and it doesn't ask again. Type a name that isn't on the review, and it says that the answers don't count yet.
5. As a person whose part is screens, open the page. It opens on Screens with the one line, and the cards are read-only. Answer every card as everyone else: `RESULT` is `CONSENSUS` without that person.
6. Scroll each tab on a computer and a phone. The bar is always in view, never covers the last item, and steps aside for the phone's keyboard.
7. Submit is off with nothing to send, and counts changes. Block the Google tab and press it: it reads "Sent. Waiting to appear" and Send again works.
8. Move through the screens with the arrow keys, also at full size. Leave a note as two people. The list shows both names on that screen, and "Not seen by you" on the rest.
9. Open the page. The first job shows step 1, with New in the app on. Each new area has a label in words.
10. Follow "Try this" to the end of the job by clicking the drawn buttons. Then go back to the start with the left arrow.
11. Type in a field and click a button that goes nowhere. The typing stays, nothing else changes, and the buttons that work are outlined.
12. Open Full window and leave it with Esc. Open the page on a phone.
13. Build with a script in a step, a `data-go` to nowhere, and an outside address. Each is refused and nothing is written.
14. Mark a button, drag an area, and on a phone make a spot into an area. Each pin opens its note. Reload: all are there.
15. Ask someone who has never seen the page to mark a spot and leave a note. They do it with no help. If they can't, stop here and redesign marking.
16. Submit by Google and by GitHub as two people, and delete one pin. Pins are at the same spots on the page, and the deleted one is gone after a reload.
17. Reply to the other person's pin. The reply is under it.
18. Remove a marked button, raise `rev`, and rebuild. Its note is in All notes, says that the spot changed, and isn't drawn. Then fill the notes until the Google link is full. The page says so and keeps every pin.
19. Run `demo-text`. Every step, mark and new area is in it.
20. Add an agent note and an agent reply. Both show with the seat's name and "agent".
21. With the standing yes, submit as a third person. Within 15 minutes a signed-out browser shows the note. Change a card's text by hand and try `--notes-only`: it's refused.
22. Ask to finalize with one unanswered note. The skill lists it and stops. Close it, and finalizing goes ahead.

## Tests

Each is written first and seen to fail.

- **Merge:** one shared list of cases for JavaScript and Python: two browsers, a cleared pick, a deleted pin, a reused slot, a stale row after a newer paste, a record with no `SYS1`, a cached first snapshot, and clocks that disagree by an hour.
- **Build:** each refusal above, one fixture each.
- **Pin text:** packs and unpacks to the same pin, with a reply, an area, line breaks, emoji, and words that look like a packed line. A bad pin is set aside and the rest is kept.
- **The deployed script:** every pin and `SYS1` in the shared list passes 0.3.0's `check_` unchanged.
- **Limits:** 200 answers, 150 pins, 1,000 characters, a 7,000-character link, and 45,000 characters of JSON. At each, nothing is lost and the page says so.
- **Parts:** a screens-only person never blocks or tips a card, in the page, `round`, and `RESULT`. An old pick of theirs is listed and not counted.
- **Submit's state:** a pure function with cases for nothing, changes, sent, came back the same, came back different, and storage blocked.
- **Round:** pins don't change `RESULT`, a missing mark is reported, and no packed line or bare `@` is in the report.
- **`--notes-only`:** refuses a changed card, screen, step, or setting.
- **Page script:** parses with and without a demo. Position math for scaled frames is a pure function with its own cases.
- The plugin has no browser test runner, and this doesn't add one. The runbook covers the page by hand.

## Left to the builder

The look of pins and outlines within the template's tokens, function names, and how the layer follows scrolling.

## Not verified

- Reading a frame's document from a published page, and tapping through the layer on an iPhone. The first task covers both.
- The 30-pin figure is a measurement of sliced design text with real picks and notes. Other text may compress better or worse.
- A browser's clock decides which edit is newest. Two computers whose clocks differ by minutes could order two edits of the same note wrongly.
- Whether updating the Google deployment keeps the same address for everyone who already has the page open.

## Review of this design

An independent agent read this as the builder and against the code. It found that saving would have lost pins and picks, that the capacity and layout claims were wrong, and that a bad pin would have cost a person's whole row. Those are fixed here. It has not read this version. The outside cross-model reviewer wasn't used.

Calls made here, approved with the design: the merge fix goes first and covers cards too, `Code.gs` is updated once by its owner, five pull requests, the first-time-user test can stop PR 4, and Submit stays on as Send again until the saved copy is seen.

Left out on purpose, from the same call: a queue of changes to send together, swiping between screens, showing a note as "being fixed" (nothing is changed from a note), and video.
