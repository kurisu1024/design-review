# review.json

One file describes the whole review. `build.mjs` checks it, then builds the page, the issue comment and the round tally from it. `review.example.json` is a complete small one; copy it.

Text is plain. `**bold**` and `` `code` `` are the only marks. An HTML tag anywhere fails the build.

| Field | Required | What it is |
|---|---|---|
| `id` | yes | `<repo>-issue-<N>`. Lowercase, digits, hyphens. Also names the browser's saved draft. |
| `title` | yes | Two to four words. The browser tab name. |
| `heading` | no | The page's headline when it should differ from `title`. |
| `meta` | yes | One line: project, issue, whose design, date, who it is for. |
| `lede` | yes | The outcome in two or three sentences. It opens the issue comment too, or follows the problem and the proposal there when the review has them. |
| `submitUrl` | no | The Google submit address, `https://…`. Only for a review that saves through Google (`../google/setup.md`). With it, Submit opens that address in a new tab with the answers in the link, and Google saves them. Without it, the page is built exactly as before. |
| `designUrl` | no | The address of the current design page, `https://…`. The page shows it near the top as "Read the full design", opening in a new tab, and the issue comment names it in one line. |
| `screens` | no | The design's frames, for people to look at and leave a note on. See "Screens" below. Without it, the page is built exactly as before. |
| `demo` | no | A guided mock-up: `"demo/demo.json"`, the one value allowed. See "The mock-up" below. Without it, the page is built exactly as before. |
| `pins` | no | `true`, the one value allowed: reviewers mark spots and areas on steps and pictures. It needs `screens` or a `demo`, and at most 159 cards and screens, the general comment counted. A card or screen can't have a pin's id: `P`, two letters and a number, such as `PAB1`. A reviewer can't be called Aside. See "Spots, comments and hidden picks" below. |
| `comments` | no | `true`: a Comments tab, with a general comment from each person, saved under `GEN1`, and a list of every other one. A card or screen can't be `GEN1` then, and it counts as one of the 199. |
| `blind` | no | `true`: other people's picks are hidden on Decisions until everyone who decides has submitted. |
| `reveal` | no | `true`: on a blind review, shows the picks before that. The skill sets it on the user's word only. |
| `issueUrl` | no | The design issue's address, `https://github.com/<owner>/<repo>/issues/<n>`. With it, the page gets a Submit on GitHub button: it copies the answers as a comment and opens the issue. |
| `github` | no | Each reviewer's GitHub login, by first name: `{"Sam": "samdev"}`. Every name must be on `reviewers`. Only comments by these logins count as answers (`build.mjs github`). Change it with `build.mjs invite` and `revoke`. The skill fills `issueUrl` and `github` at intake. |
| `reviewers` | yes | First names of the people who must agree. A card is agreed when all of them, and anyone else who submits, pick the same option. A reviewer asked for the screens only (`parts`) is left out. |
| `parts` | no | What each reviewer is asked for. See "Parts" below. Without it, everyone is asked for all of it. |
| `start` | no | `what` (required): one paragraph, what this is and whether it exists today. `settled`: a list of earlier feedback that is already in. `changed`: a list of what changed since the last round. Shown on the Start tab. See "The problem and the proposal" below for what else Start holds and when a page opens there. |
| `start.problem` | with the next two | Text, at most 600 characters: who has the problem, and what they can't do today. |
| `start.proposal` | with the problem | One to eight parts of what the design proposes, each `{name, text}`. A name is unique, at most 40 characters. A text is at most 300 characters. |
| `plan` | yes | Steps from here to building. At least two. |
| `planNote` | no | One line under the plan, such as "No code has been written." |
| `keep.items` | no | What the council would not reopen. `keep.intro`, `keep.title` optional. |
| `facts` | no | `columns`, `rows`, `intro`: the design's claims about the code that do not hold. |
| `groups[]` | yes | `id`, `title`, `kind` (`change` or `decide`), `cards`. Optional `intro`, `stat` (the label under the count at the top), `flow`. At most 199 cards and screens together: the Google path keeps 200 answers, and the save times (`SYS1`) take one. |
| `groups[].flow` | no | A before and after picture: lanes of `{title, steps:[{text, tone, then}]}`. `tone` is `bad` or `good`; `then` labels the arrow to the next step. |
| `rollout` | yes | `columns`, `rows`: one row per pull request, in order. Optional `intro`, `outro`. |
| `runbook.steps` | yes | Numbered steps. Optional `runbook.intro`. |
| `how.intro` | yes | Who reviewed, in how many rounds. |
| `how.votes` | no | `columns`, `rows`: the motion table. Shown on the page, left out of the issue comment. |
| `how.outro` | no | Which votes moved in the debate. |
| `how.unverified` | yes | A list. What was not run, measured or compared. |
| `how.sources` | no | How a reader can get the full findings. Never a path on your machine; the readers cannot open it. |

## A card

| Field | Required | What it is |
|---|---|---|
| `id` | yes | `C1`, `D10`. Unique. Reviewers' answers are stored against it, so never renumber after the page is shared. Never `SYS` and digits: those ids are kept for the page. |
| `rev` | no | Starts at 1. Raise it when the card's meaning changes; answers to the older version then ask for a fresh answer. |
| `title` | yes | A short statement. Used in tallies and the copied answers. |
| `about` | with the problem and the proposal | A list of one or more proposal names, as written in `start.proposal`: the parts of the proposal this card is about. |
| `heading` | no | The question form shown on the card, for decide cards. |
| `design`, `found` | one of them | What the design says. What the review found. |
| `example` | no | A worked case with numbers. |
| `proposed` | no | The change, for change cards. |
| `options[]` | yes, two or more | `label` (bold on the card), optional `detail`, optional `value` (what is stored; defaults to `label`, keep it short and stable), optional `recommended`, optional `open`. |
| `council` | no | The vote line. |

`"open": true` marks an option that is not a resolution, such as Discuss. A card where everyone picks an open option counts as not agreed. Every change card needs one.

Changing an option's `value` after answers exist orphans those answers. Raise `rev` in the same edit.

## Spots, comments and hidden picks

Three switches. Each works with and without the other two, and a review with none of them is as it was.

- **A pin** is an answer under an id such as `PQX3`, with no pick, at version 1. Its note is the words and then one line that says where, which `page/pins.js` packs and `google/pins.py` reads too. One that can't be read is set aside with its time, and the rest of that person's answers are kept: `sync.py`, `enter` and `github` print `CHECK PIN` and keep its id in `aside.json` beside the records. `build --aside <folder>` tells that person on the page.
- **A pin is drawn only where it was put.** `build` puts a short hash of every step and picture in the page (`seen`). When it changed, a pin on a mark that's still there, in a step of the same `rev`, outlines the mark. Otherwise it's listed and not drawn.
- **`GEN1`** is a person's general comment: a note of at most 4,000 characters, kept as a screen's note is.
- **Submitted,** for hidden picks, means a saved pick on at least one card, at any version. A record with only comments isn't one. A person asked for the screens only, or not on the list, isn't waited for. `round` hides them too: `--show` prints them and writes no file.
- **`build --answers <folder of records>`** builds everyone's answers into the page, for reading: card notes, screen notes, general comments and pins, and the picks only where they aren't hidden. Nothing of them goes into a draft, or is sent. In the page's store, a person's own record takes their place.
- **Limits:** 1,000 characters in a pin. In each browser, the lower of 60 pins and half of what's left of 199 after the cards and screens.

## The problem and the proposal

```json
"start": {
  "problem": "Who has the problem, and what they can't do today.",
  "proposal": [ { "name": "Posting stock", "text": "One part of what the design proposes." } ],
  "what": "What this is, and whether it exists today."
}
```

A reviewer reads the problem and the proposal before the questions. `start.problem`, `start.proposal` and each card's `about` come together: a review with any of them has all of them, on every card, or the build is refused. It is also refused when an `about` names a part that is not in the proposal, or names one twice. Names are compared as written there. Two parts can't share a name, even in other letters. Screens have no `about`: their captions explain them.

The words hold what the design proposes, not what the council would change. Cards hold that.

On the page, Start opens with **The problem**, then **What we propose**, then a button to the reviewer's own work with their own count, such as **Go to the 20 decisions**, then `start.what`. Under its title, each card says **Part of the proposal:** and the names. The issue comment opens with the problem and the proposal, then the outcome, and each card has the same line.

A first visit opens on Start. A visit is a first one until the person leaves Start, by the button, another tab or Next. After that the page opens on their work: Decisions, or for someone asked for the screens only, Mock-up when the review has one and otherwise Screens. The browser keeps this per name, so another browser shows Start once more. It is not an answer and is sent nowhere. An address that names a card, a screen or a tab opens there, on a first visit too. The page writes the open tab into its own address, so after a reload that address counts as one: a name chosen then stays on that tab.

A review with none of the three builds and opens as before: a reviewer with a name opens on their work and finds `start` under Start. `build` and `markdown` then print one line, `NO CONTEXT`. A new review is not published without them.

## Parts

```json
"parts": { "Robin": { "asks": "screens", "line": "Look at the screens only. The decisions are for Sam and Alex." } }
```

| Field | Required | What it is |
|---|---|---|
| key | yes | A name on `reviewers`. |
| `asks` | yes | `all`, the default for anyone without a part, or `screens`. `screens` needs a review with `screens`. |
| `line` | no | Plain text, at most 200 characters: what is asked of that person. The page shows it once they choose their name. |

A person asked for the screens only never counts toward a card, on the page or in `round`: they are never waited on, and their picks do not tip a card. Picks they made stay in their record, and `round` lists them under "Not counted, asked for screens only". Their notes count like anyone's: their screen notes, and card notes already in their record. On the page they see the cards read-only, each saying why, with no "Not seen by you" on the list of cards. A card note of theirs not yet sent, such as one written before they chose their name, stays open so they can change or clear it. Their screen notes stay open. At least one reviewer must be asked for `all`. `build.mjs revoke` removes the revoked person's part.

## Screens

```json
"screens": {
  "intro": "One line about the screens. Optional.",
  "items": [
    { "id": "F1", "title": "Warehouses before setup: the checklist", "caption": "What the frame shows.", "image": "screens/F1.png" }
  ]
}
```

| Field | Required | What it is |
|---|---|---|
| `items[]` | yes, one or more | One per frame, in the order people should read them. |
| `id` | yes | Like a card id: one to three capital letters, then one to three digits (`F1`, `SC12`). Unique among screens, and never the same as a card id: a screen's note is stored under its id beside the card answers. Never `SYS` and digits. Never renumber after the page is shared. |
| `title` | yes | Plain text. Also the image's alt text. |
| `caption` | no | Plain text: what the frame shows. |
| `image` | yes | A path relative to the folder `review.json` is in, such as `screens/F1.png`: letters, digits, `-`, `_`, `.` and `/` only. Refused when it starts with `/`, holds `..`, is a web address, is not `.png`, `.jpg`, `.jpeg` or `.webp`, or the file is not there. |

| `new`, `changed` | no | On a picture: the areas that are new in the app, or changed since the last round. Each is `{ "box": [x, y, w, h], "label", "reason" }`, with the box in percent of the picture and inside it. `label` is what a person calls it, `reason` why it is there, at most 300 characters each. The author measures the box: no tool does. |

`build` does not copy or inline the images. It prints them as an Artifact `files` map, published path to file on disk, and the page is published with each image as a file at that same path. It also prints the capabilities every page is published with, screens or not: `{"db": {}, "user": {}}`.

The page gets a Screens tab. It shows one screen at a time, large, with the list of screens beside it from 1000 px wide and folded above it below that. The list, Previous and Next, and the left and right arrow keys move between screens, also at full size, where Shift with an arrow scrolls the screen sideways. `#screen-<id>` in the address opens that screen. Every screen has a note box, **Your note on this screen**.

The Decisions tab has the same kind of list for the cards, on every page. Each entry names everyone who left a pick or a note there, each with a dot holding their initial in their own color, and says **Not seen by you** where the reviewer has left nothing there. **Only ones not seen by you** filters a list to those. The screens list also has **Only ones with notes**: it shows the screens where anyone's saved note, or the reviewer's own note in this browser, has text. A pick alone is no note. Once this browser holds the reviewer's edit or saved copy of a screen, that copy decides for their own note: a cleared note no longer counts, sent or not. Other people's notes still count. Ticked together, both filters apply.

A screen is never tallied. Its note travels with the reviewer's answers: under the screen's id, as `{ "pick": "", "note": "<text>", "rev": 1 }`, at most 4,000 characters, never a pick. It is in Submit, Copy answers (a line `F1. <title>` and its `Notes:`), Submit on GitHub and the Google submit. `build.mjs round` lists the notes under **Screen notes**, per screen.

**What's new.** A picture with `new` or `changed` areas has a switch, **Show what's new**. With both kinds it is a menu: Off, New in the app, Changed since the last round. Each area gets a thick outline and a short tag, such as **New A**, and the list beside the picture says each in words. Pressing a tag goes to its line. It starts on for pictures and off for the mock-up, and the browser remembers the choice for each. The full-size view shows none. The choice is not an answer and is sent nowhere.

## The mock-up

A reviewer takes a role, gets a job, and does it on real HTML, with a pointer at each next thing to do. `review.json` has `"demo": "demo/demo.json"`, and beside it:

```text
demo/demo.json          the jobs and their steps
demo/demo.css           one stylesheet that every step uses
demo/steps/<id>.html    one static screen per step
demo/files/...          fonts and pictures that they use
```

```json
{ "jobs": [ {
  "id": "helpers", "title": "Fill in the list for the first time",
  "who": "You help run a school fair.", "what": "You have just opened the list of helpers for the day.",
  "goal": "Say how many helpers each booth has:", "facts": [ { "name": "Face painting", "text": "12 helpers" } ],
  "done": "You're done when the list says Ready.", "judge": [ "Is it clear what each line asks for?" ],
  "steps": [
    { "id": "helpers-1", "title": "Enter the numbers", "file": "steps/helpers-1.html", "width": 1280, "height": 900, "rev": 1,
      "situation": "You asked this morning.", "ask": "Is blank different from none?",
      "actions": [ { "say": "Type 12 for Face painting", "do": "type", "mark": "helpers-face", "text": "12" },
                   { "say": "Press Check and share", "do": "press", "mark": "review" } ],
      "next": "helpers-2", "facts": [ { "name": "Face painting", "text": "asked" } ], "screen": "F1" },
    { "id": "helpers-2", "title": "Ready", "file": "steps/helpers-2.html", "width": 1280, "height": 720, "rev": 1,
      "situation": "The list has its numbers.", "ask": "Anything you would change?" } ] } ] }
```

| Field of a job | Required | What it is |
|---|---|---|
| `id` | yes | Lowercase letters and digits, at most 12. Unique. |
| `title`, `who`, `what`, `goal`, `done` | yes | Text, at most 300 characters each: the job's name, who the reviewer is in it, what just happened, what they want, and how they know they are done. |
| `facts` | no | Up to eight `{name, text}`: what the reviewer knows. |
| `judge` | yes | One to five questions to judge while doing it. |
| `steps` | yes | One or more, in order. The last is where the job is done. |

| Field of a step | Required | What it is |
|---|---|---|
| `id` | yes | `<job>-<number>`. Unique. Never reused for another screen after the page is shared. |
| `title`, `situation`, `ask` | yes | Text, at most 300 characters each: the step's name, what is happening, and one thing to judge. |
| `file` | yes | `steps/<id>.html`. |
| `width`, `height` | yes | Whole numbers, 320 to 1600 and 300 to 4000. The screen is laid out at exactly this size and then scaled. Changing either is a change to the step. A step taller than its `height` is cut off there, and the page says so. |
| `rev` | no | Starts at 1. Raise it when the step's meaning changes. |
| `actions` | all but the last step | One or more, in order: `{say, do, mark, text}`. `say` is what to do, in words. `do` is `press` (a button, a link, a radio button or a checkbox), `type` (a text, number or multi-line field, with `text`) or `choose` (a `<select>`, with `text`, the option's words). For `type` and `choose` the mark is the field, or holds exactly one. Typed text is compared exactly, after trimming. |
| `next` | all but the last step | The step the last action leads to: a press on a mark whose `data-go` is that step. |
| `facts` | no | `{name, text}`: the ones that change from this step on. |
| `screen` | no | The id of a picture. It is shown if the step can't be. |

| Attribute in a step's HTML | What it means |
|---|---|
| `data-mark="<name>"` | The name of a thing: lowercase letters, digits and hyphens, at most 30, unique in the step. It is kept for as long as the thing exists. |
| `data-label="<words>"` | What a person calls it. Needed with `data-mark`, `data-new` and `data-changed`. |
| `data-go="<step id>"` | A press goes there. |
| `data-front` | On at most one element: what is in front, such as a dialog. Only it and what is in it count as new. |
| `data-new="<reason>"`, `data-changed="<reason>"` | New in the app, or changed since the last round. |

**What HTML a step may use:**

- Plain, well-formed HTML: every element closed, every value in quotes, no attribute twice. Attributes with no value (`disabled`, `checked`, `hidden`) are fine, and so are `style`, `role`, `tabindex`, `data-` and `aria-`.
- Real fields: `<input>`, `<select>` and `<textarea>`. A form has no `action`.
- `<svg>` with `g`, `path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse`, `defs`, `clipPath`, `linearGradient`, `radialGradient`, `stop`, `title` and `desc`, and no `href`.
- Files in the demo folder only. `data:` pictures and fonts in `url()`, and `data:` pictures in an `<img>`'s `src`.
- No scripts, `on…` attributes, `javascript:` addresses, frames, `<object>`, `<embed>`, `<base>`, `<meta http-equiv>`, `<template>`, `<noscript>` or `<math>`. A stylesheet that a script makes at load is compiled to `demo.css` first.

`build` refuses anything else, with the step and the line. It also refuses a job that can't be finished by doing its actions in order, a step that can't be reached, a page over what a viewer takes (255 files, 16 MB for the page and each text file, 15 MB for each other file, 64 MB in all), and each rule in the tables. It lists every fault and writes nothing. It prints the demo's files in the same `files` map as the pictures.

`build --previous <folder>` compares with the last publish, where the folder holds its `review.json` and `demo/`. It prints `UNTAGGED <step>` for a step whose visible text changed with no `data-changed` in it, and refuses a mark that kept its name and changed its label in a step that kept its `rev`.

**Another word for a job.** When the people on a review call the jobs something else, `review.json` can say so next to `"demo"`:

```json
"noun": { "one": "use case", "many": "use cases" }
```

The page then says that word wherever it would say job: the list's heading, a job's page and its buttons, "Use case 2 of 9" and **All use cases** in the bar, and what the bar says at the end. It's capitalized at the start of a sentence or a label. Each word has only lowercase letters, digits, spaces and hyphens, starts with a letter, and has at most 30 characters. `build` refuses anything else, and a `noun` in a review with no demo. Without the field, the page says job and jobs. The words in `demo.json`, the addresses and `build`'s own messages still say job.

**What the reviewer sees.** A Mock-up tab between Decisions and Screens, which says how many jobs are left. `#mockup` in the address opens the list of jobs (with one job, its page), and `#mockup-<step>` opens a step. A job's page says who they are, what happened, the goal with the facts, how they know they are done, and what to judge, with **Start the job**. A step shows what to do now in a bar over the screen, with a pointer at it, and beside it the step's name, what is happening, the actions, the question and the facts. Doing an action ticks it. The step's last one goes on. A press too early, or on something else, says what to do next. Back, **Skip to next step** and the arrow keys move between steps. **Full window** shows the screen larger, and on a phone at its actual size.

A job is done when its last step was reached in this browser. What is typed stays there until the job is started again or the page is closed, and through a republish where the viewer can hand it on. None of it is an answer: finished jobs, What's new and typed text are in no record, link or comment, and typed text is not in browser storage either. A person asked for the screens only lands on Mock-up after Start, and a part with `screens` still needs `screens`.

## What the page stores

Collection `reviewers`, one document per reviewer, id the lowercased name:

```json
{ "name": "Sam", "submittedAt": "2026-11-24T22:10:03.000Z",
  "answers": { "C1": { "pick": "Accept", "note": "", "rev": 1 } } }
```

The page writes it when the reviewer presses Submit, as that reviewer. `rev` is the version of the card the pick was made for. It changes only when the reviewer chooses again, so a pick for an older version never counts toward agreement.

Copy answers gives the same answers as text: lines for people to read, then one line starting `DATA` that holds this document's `answers`. `build.mjs enter` reads only that line. Read it with `ArtifactData`, action `list`, collection `reviewers`, with `out_dir`. `build.mjs round` reads that folder.

### Save times and the merge

From 0.4.0 the first answer is `SYS1`, the save times: `{ "pick": "", "note": "times1 k7fq2xm C1:mx2i4g00 D1:mx2i9k1a", "rev": 1 }`. The note names the browser (seven random characters), then each card or screen with the time of its last edit, clearing included, ids in order. A time with no answer means the card was cleared. An answer with no time has time 0. It fits the deployed Google script unchanged.

Wherever saved answers meet new ones, one merge rule decides, per card and screen: the later edit wins, so a clear stays cleared and a second browser adds to the first instead of replacing it. Answers without `SYS1` come from a page built before 0.4.0 and replace the whole record, unless the saved record is newer. An answer to a card the review no longer has stays, and its time refuses nothing.

- `build.mjs enter … --page <answers dir>` merges the pasted answers into that person's record in the folder `ArtifactData` saved, at this computer's time. Without `--page` it writes the paste alone. A `SYS1` that cannot be read is refused: nothing is written.
- With `--page`, `enter` and `github` read each record as `ArtifactData` saved it, plain or wrapped in `data` or `fields`. A folder that does not exist, or a file in it that cannot be read as a record, stops them before they write anything.
- `build.mjs github … --page <answers dir>`: when a reviewer's newest comment carries `SYS1` and passes, their older comments that carry `SYS1` and pass the same checks fold in first, oldest first, each at its own time, and the result merges into the page record. When that changes nothing, it prints `KEEP PAGE` instead of writing. A newest comment without `SYS1` counts alone, as before.

On a page with `submitUrl`, Submit does not write this document. It sends `{review, name, answers}` to Google, gzipped when the browser can, as URL-safe base64 in the link. `google/sync.py` turns each saved row that passes its checks into this same document, with `enteredBy` saying it came from the reviewer's saved row, and the agent writes that file here unchanged. A link over 7,000 characters is not sent: the page tells the reviewer to shorten the notes or use Copy answers.
