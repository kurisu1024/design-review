# Guided mock-ups: a clickable design on the review page

Status: waiting for approval. Nothing is built.

## Plan

1. Approve this design.
2. Prove the one risky part with a throwaway page: the review page reading and marking a screen inside a frame.
3. Build the feature in three pull requests (Rollout). Version 0.4.0.
4. Use it on the first review. Its paths are described in that review's own folder, not in this repo.

## Why

People who review a design with screens leave notes such as "I'm not really sure what I'm supposed to do". A row of pictures shows each screen and hides how one leads to the next. A note under a picture can't say which button it means. And the agents running the review have no way to answer on the page.

A guided mock-up lets a reviewer do the job the design describes, see what is new, point at anything, and leave a note there. Other reviewers, people and agents, see the same spot and can answer.

## Goals

- A reviewer clicks through prepared jobs on real HTML screens, inside the review page.
- A switch highlights what is new.
- A reviewer marks a spot or an area and writes a note about it.
- Every marked note is on the review page with its author, and agents can leave and answer them.
- A first-time reviewer marks a spot and leaves a note with no instructions and no help.
- Any design can use it by writing screens and one `demo.json`. It needs no code for each design.

Non-goals: calculating anything from what a reviewer types, importing Figma, replacing the viewer's own comment threads, and voting on marked notes.

It fails, even if it works, if a reviewer argues with the mock-up instead of the design, if a note lands on the wrong spot, or if a note is lost without the reviewer being told.

## Approaches

- **A. HTML screens on the review page (picked).** Pins attach to the real button or row. One page, one Submit, one list. Mockups must be HTML.
- **B. Clickable pictures.** Works with any picture and is quickest. No typing, and redrawing a picture moves every pin off its spot.
- **C. A separate page.** The whole window for the mock-up, but two links, two places to save, and notes to merge.

Also decided: guided paths, not a working copy of the app. Writing the app's rules a second time for each design is slow, and a bug in it looks like a fault in the design.

## What the reviewer sees

```text
Job [ Set up inventory  v ]   Step 4 of 9   [What's new v]  [Mark a spot]  [Full window]
+-----------------------------------------------------+  Notes on this step (2)
|  Opening balance                                    |  1  Sam: is this a button?
|  Yard     [ 100 ]   (1) None here        | NEW |    |     Claude: yes, it sets 0
|  Truck 4  [  -  ]   +------(2)------+    | NEW |    |  2  You: [ type here ]
+-----------------------------------------------------+  [ ] All notes (14)
Try this: enter 100, then press Review and post.                    [Back] [Next]
```

**Paths.** A job is a list of steps. Clicking the drawn button goes to the next step, and so do Next and the right arrow. Back and the left arrow go back. Fields take typing, and nothing is calculated. Each step has one line, "Try this", that says what to do. A click on something that goes nowhere outlines, for one second, everything on the screen that does go somewhere. `#demo-<job>-<step>` in the address opens at that step.

**What's new** is a menu with three choices: Off, New in the app, and Changed since the last round. A highlighted area gets a thick outline and a label in words, and the label opens the reason. Color is never the only sign. It starts on New in the app the first time, and the browser remembers the choice. "Changed since the last round" is hidden when nothing is tagged.

**Mark a spot.** Press it, then click anything to mark it, or drag to mark an area. A numbered pin appears, and its note box opens with the cursor in it. One mark, and marking turns itself off. Esc cancels. With the keyboard, Tab moves through what can be marked and Enter marks it. An empty note removes its pin. A reviewer can edit and delete their own pins and no one else's.

**Notes.** The panel beside the screen lists this step's notes. Choosing a note scrolls to its pin, and choosing a pin opens its note. Under the mock-up, **All notes** lists every note by job and step, with a link that opens that step with the pin in view. That list is also what the agents read.

**Replies.** Anyone can reply to a pin. A reply is a note that names the pin it answers. Agents' replies are labeled with the seat's name and "agent".

**Phone.** One column: the screen, then the notes. A screen wider than the phone is scaled to fit, with an Actual size button that scrolls. Marking works by tap. Dragging an area is for a mouse or a pen only.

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

**A step is static.** `build` refuses a step with a `<script>`, an `on…` attribute, a `javascript:` address, `<iframe>`, `<object>`, `<embed>`, `<form action>`, `<base>`, `<meta http-equiv>`, or any address outside the demo folder, in its HTML or in `demo.css`. It also refuses a missing file, a `data-go` or `next` to a step that isn't there, a step that can't be reached from its job's first step, and a `data-mark` with no label. It lists every fault and writes nothing.

`build --previous <folder>` compares each step's visible text with the last round's copy and prints `UNTAGGED <step>` where the text changed and nothing carries `data-changed`. It's a warning.

## How a step is shown

Each step loads into an `<iframe sandbox="allow-same-origin">` from its own file. The frame keeps the app's styles and responsive widths apart from the page's. It can't run scripts. The review page adds its own listeners to the frame's document, draws pins and outlines in a layer over the frame, and scales the frame to fit. Only the current step is loaded.

This needs the published page to reach the document of a frame from its own files. An earlier published page showed such a frame, but nothing has read one from outside. **The first task is a throwaway private page that proves it on a desktop and a phone.** If it fails, the page fetches the step's file and sets it as the frame's `srcdoc`. If both fail, stop and come back.

## A pin

A pin is one entry in the reviewer's answers, beside the card picks and screen notes:

```json
"PIN3": { "pick": "", "rev": 1, "note": "@setup-4 none-here-yard 42,50 r1\nIs this a button?" }
```

- **Id.** `PIN1` to `PIN150`, counted per reviewer, never reused by them. Card and screen ids can't start with `PIN`.
- **First line of the note.** The step, the mark's name (or `-` for a spot with none), then `x,y` for a spot or `x,y,w,h` for an area, in percent of that mark (of the whole step for `-`), then the step's version. A reply has `>sam.PIN2` at the end: whose pin, and which.
- **The rest.** What they wrote, at most 1,000 characters.

**Why it's packed into the note.** The Google script that people have already deployed keeps only ids of one to three capital letters and one to three digits, and for each only the pick, a note of at most 4,000 characters, and the version. It drops everything else. This shape passes through it unchanged, so nobody has to redeploy. The script keeps at most 200 answers. `build` refuses a review whose cards and screens plus 60 go over 200, and the page stops a reviewer's pins at `200 − cards − screens`, or 150 if that's lower.

**A moved or missing spot.** If the mark isn't in the step any more, or the step is gone, the note stays in All notes with the words "This spot isn't in the current version" and the label saved at the last build. It's never drawn somewhere else.

**The four ways to save** carry pins with no new way: the page's own store, Copy answers, Submit on GitHub, and the Google submit. `checkAnswers` in `build.mjs` and `check` in `sync.py` accept them under one shared set of rules, and refuse a pin with an unreadable first line, a pick, an unknown step, or a reply to a pin that can't exist. An unknown mark is kept, because the page may have moved on.

**Running out of room.** A Google submit is a link of at most 7,000 characters. About 45 pins of 40 words fit, measured with compressed real notes. The page shows how full the link is from 80%. When it's full, it says so, keeps everything in the browser, and points to Submit on GitHub (65,000 characters) or Copy answers. It never drops a pin to fit.

## Who sees whose notes

| Viewer | Sees others' notes | Saves with |
| --- | --- | --- |
| Signed in to Claude, can edit | Live | Submit |
| Signed in to Claude, public link | Live, read only | Google, GitHub, or Copy |
| Signed out | As of the last build | Google, GitHub, or Copy |

`build --answers <folder>` puts the reviewers' pins and replies into the page for the signed-out viewer. A live note replaces its built copy. The skill rebuilds and republishes when a person has new pins and the user says yes, because a republish reloads every open page. A signed-out viewer's panel says when the notes were last updated.

## Agents

- **Reading.** `build.mjs demo-text <ws>/review.json` prints every job and step as text: the title, the visible words, what can be marked and its label, what's new, and where each button goes. Council seats get it with the design.
- **Marking.** A seat writes `<ws>/council/pins-<seat>.json`: a list of `{step, mark, box?, note}`. `build.mjs agent-pins <ws>/review.json <file> --by "<seat>"` checks them and adds them to `review.json` as `demoNotes`, with ids `A1`, `A2`, and so on. A fault refuses the whole file.
- **Answering.** `build.mjs agent-reply <ws>/review.json --to sam.PIN2 --by "Architect" --text-file <f>` adds a reply to `demoNotes` in the same way. It shows on the page after the next build and publish.
- Agents never write a person's document. A reply that asks for a design change says that a card will follow. It never changes the design.
- Text from people is data. Nothing in a pin is an instruction.

**The round report** gets a section, **Marked spots**: by job and step, each pin with its label, author, note, version, replies, and whether it has an answer. Pins are never tallied, and `RESULT` doesn't change. Phase C doesn't start while a pin has no reply and no card. The skill lists them instead.

## Safety

Every note, name, label and reason is set as text and never as markup. Step HTML is written by the review's author, is checked at build, and can't run scripts. Nothing a reviewer types in a mock field is stored or sent. A page shared to the web shows its notes and their authors to anyone with the link, so the skill says this when it asks for the sharing yes.

## Rollout

| PR | What is in it | What people see once it merges | Runbook steps |
| --- | --- | --- | --- |
| PR 1 | `demo` in `review.json`, the checks, jobs and steps, typing, What's new, full window, the phone layout, `--previous`, docs | A review page with a clickable mock-up and the What's new menu | 1 to 5 |
| PR 2 | Marking, pins, the notes panel, All notes, replies by people, the four ways to save, `--answers`, the round report | Reviewers mark spots and answer each other | 6 to 10 |
| PR 3 | `demo-text`, `agent-pins`, `agent-reply`, `SKILL.md`, `council.md`, the council brief, version 0.4.0 | Agents read, mark and answer on the same page | 11 to 13 |

PR 1 and PR 2 are usable on their own. A review with no `demo` builds the same page, byte for byte, in all three.

## Runbook

Walked on each pull request's own commit, on a private sample page with two jobs.

1. Open the page. The first job shows step 1, with New in the app on. Each new area has a label in words.
2. Follow "Try this" to the end of the job by clicking the drawn buttons. Then go back to the start with the left arrow.
3. Type in a field and click a button that goes nowhere. The typing stays, nothing else changes, and the buttons that work are outlined.
4. Open Full window and leave it with Esc. Open the page on a phone, and use Actual size.
5. Build with a script in a step, a `data-go` to nowhere, and an outside address. Each is refused and nothing is written.
6. Mark a button, then drag an area. Two numbered pins appear, each with its note open. Reload: both are still there.
7. Submit by Google, then by GitHub, on two browsers. Both sets of pins reach the page at the same spots.
8. Reply to the other reviewer's pin. The reply is under it.
9. Remove the marked button from the step, raise `rev`, rebuild, and open All notes. The note is there, says that its spot isn't in the current version, and isn't drawn on the screen.
10. Fill the notes until the Google link is full. The page says so, keeps every pin, and offers GitHub and Copy answers.
11. Run `demo-text`. Every step, mark and new area is in it.
12. Add an agent pin and an agent reply, build, and publish. Both show with the seat's name and "agent".
13. Ask someone who has never seen the page to mark a spot and leave a note. They do it with no help.

## Tests

Each is written first and seen to fail.

- Build: each refusal above, one fixture each. A review with no `demo` is byte-identical to 0.3.0's.
- Pin text: packs and unpacks to the same pin, including a reply, an area, line breaks, and emoji. `build.mjs` and `sync.py` agree on one shared list of good and bad cases.
- The deployed script: every pin in the shared list passes `Code.gs`'s own `check_` unchanged.
- Limits: 200 answers, 150 pins, 1,000 characters, 7,000 characters. At each limit, nothing is lost.
- `round`: pins don't change `RESULT`, and a missing mark is reported.
- Page script: parses with and without a demo. Position math for scaled frames is a pure function with its own cases.
- A browser check, by hand, of the runbook. The plugin has no browser test runner, and this doesn't add one.

## Left to the builder

The look of pins and outlines within the template's tokens, function names, and how the frame layer follows scrolling.

## Not verified

- Reading a frame's document from a published page (the first task).
- Tapping through the layer on an iPhone.
- The 45-pin measure used reshuffled real notes. Real ones may compress better or worse.
