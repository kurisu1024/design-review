# Guided mock-ups, and spots and notes on every screen

Status: approved by the user on December 1, 2026. Nothing is built. This replaces the mock-up parts of `2026-11-30-guided-mockups-design.md`. PR 1 and PR 2 of that design shipped as 0.4.0 and stay as they are.

## Plan

1. Approve this design.
2. Finish 0.5.0 (the problem and the proposal) and merge it.
3. Build four pull requests: the mock-up and What's new (0.6.0), spots, comments and hidden picks (0.7.0), replies (0.8.0), and agents (0.9.0). The skill offers the two styles from 0.7.0, when both take notes. Before that, a mock-up is there for anyone who asks for one.
4. Use it on the first review. That review's jobs live in its own folder, not in this repo.

## Why

A row of pictures shows each screen and hides how one leads to the next. A note under a picture can't say which button it means. People who agree to look at screens, and not at the whole design, leave notes such as "I'm not sure what I'm supposed to do".

A guided mock-up puts the reviewer in a role, gives them a job, and points at each next thing to do on real HTML. What's new shows what the design adds. Spots let them say exactly what they mean.

## Goals

- For each design, the author chooses pictures, a guided mock-up, or both.
- A first-time reviewer knows who they are in the job, what they want to get done, and what to click, with no help.
- On both styles, a switch shows what's new, and a reviewer marks a spot or an area and writes a note there.
- Other reviewers and agents see the note at the same spot and can answer it.
- A person's pick doesn't sway another's: picks stay hidden until everyone who decides has submitted. Comments are there for everyone, all the time.
- Any design can use it by writing screens and one `demo.json`, with no code for each design.

Non-goals: calculating anything from what a reviewer types, importing Figma, voting on notes, a working copy of the app.

It fails, even if it works, if a reviewer argues with the mock-up instead of the design, if a note lands on the wrong spot, or if a note is lost without the reviewer being told.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **A. HTML steps on the review page (chosen by the user)** | Spots attach to the real button or row. One page and one Submit. The author writes HTML |
| B. Clickable pictures | Works with any picture. No typing, and a redrawn picture moves every spot |
| C. A separate page | The whole window for the mock-up. Two links, two places to save |

Decided by the user: guided paths and not a working copy, two styles, a tab of its own, What's new and spots on both, notes answered or closed before a design is finalized, and automatic republishing of notes.

A throwaway example was tried twice. The first showed one line of instructions far from the control, and highlights only for what was new. The user couldn't tell what job they were doing or what to click. The second is what this design describes, and the user said that it's clear.

## Tabs

Start, Decisions, **Mock-up**, Screens, **Comments**. Comments is there only with `comments`. Mock-up is there only with a `demo`, and Screens only with `screens`. Every picture and its notes stay in Screens.

- `#mockup` opens the list of jobs, and `#mockup-<step>` opens a step. An element or tab address wins over the rest, as today.
- The tab says how many jobs are left: **Mock-up, 2 to do**. A job is done when its last step has been reached in this browser. It isn't an answer, and it's never sent.
- A first visit still opens on Start, as in 0.5.0. After that, a person asked for the screens only lands on Mock-up when there is one, and otherwise on Screens. The button on Start says **Go to the mock-up** for them.
- `parts` with `screens` needs `screens`, or a `demo` in a review that takes pins. So nobody is asked for screens with nowhere to write.
- The bar's Previous and Next are Back and Skip to next step on this tab.

## A job

```text
[ Mock-up ]
Fill in the list of helpers for the first time  [About this job]   [Show what's new] [Mark a spot] [Full window]
+----------------------------------------------------+   Step 2 of 8: Enter the numbers
| Step 2 of 8, action 1 of 3                         |   You asked the booths this morning.
| Type 12 for Face painting                          |   Do this
+----------------------------------------------------+    (1) Type 12 for Face painting
|  Face painting [  -  ]<--( Type 12 )               |    (2) Type 4 for Book stall
|  Book stall    [  -  ]                             |   Judge: is blank different from none?
+----------------------------------------------------+   What you know: Face painting 12, Book stall 4
```

1. **The list of jobs,** when there is more than one: each job's title, its goal, whether it's done, and a button.
2. **The job's first page:** who you are, what just happened, the goal with the facts to use, how you know you're done, and what to judge. Then **Start the job**. **About this job** brings it back, with **Go on with the job**.
3. **One action at a time.** The bar over the screen says it in words. A pointer on the screen says **Click here**, **Type 12**, or **Choose North**, and has an outline around the control. Doing it ticks it off and moves the pointer on.
4. **The panel beside the screen:** the step's name, where you are in the job, what's happening, the actions, one question to judge, and the facts you have at this step.
5. **The last step** says that the job is done and why, and offers the next job and starting again.

What a click does:

| The reviewer | The page |
| --- | --- |
| Does the current action | Ticks it. If it was the step's last, goes to the next step |
| Presses the step's last button too early | Stays, and says which action comes first |
| Presses a link back to an earlier step of the job | Goes there |
| Types something else in a field an action names | Leaves the text, and the action stays or goes back to not done |
| Clicks anything else | Stays, and says what to do next |
| Presses **Skip to next step** | Goes on without doing the actions |

What was typed on a step, and which actions are done, are there again after Back, until the job is started again or the page is closed. A republish that reloads an open page keeps them through the viewer's update hook (`window.claude.hot`), where the viewer has it. Nothing typed in a mock field is put in browser storage or sent. Nothing is calculated.

The instruction is a live region, so a screen reader hears each one. The pointer's movement stops with reduced motion. The left and right arrows go back and forward while the focus isn't in a field.

## What's new

A switch, **Show what's new**, on both styles. The reviewer's choice is remembered in the browser, for each style. It starts off in a guided job, where its outlines looked like things to click, and on for pictures.

- Each new area gets a thick outline and a short tag, **New A**. Beside the screen, a list gives each tag's label and reason in words. Pressing a tag goes to its entry.
- With areas tagged as changed since the last round too, the switch becomes a menu: Off, New in the app, Changed since the last round.
- The tag sits outside its outline, in the margin when there is room, and never over another new area.
- **In HTML** the author tags the element. On a step with an element tagged `data-front`, such as a dialog, only that element and what's in it count as new, and as something to mark.
- **In a picture** the author gives each area a box, a label and a reason. The author places it, by measuring where the picture was made from HTML. No tool does it. The skill looks at each picture with its boxes drawn before the first publish.

## Spots and notes

A review takes pins when it has `"pins": true`. The skill sets that on every new review with a mock-up or pictures. Without it, the page takes no spots and is as it was, so a review that's already shared changes only on its own yes.

**Mark a spot** works the same on a step and on a picture. Click or tap anything, or drag an area. A numbered pin appears and its note opens with the cursor in it. One mark, and marking turns itself off. Esc cancels. With the keyboard, Tab moves through what can be marked and Enter marks it. On a phone or with the keyboard, **Make it an area** gives the pin a box whose four handles move by touch or by the arrow keys. An empty note removes its pin.

- **On a step,** a spot belongs to the smallest marked element that holds all of it, or to the step.
- **On a picture,** it's a position.
- **Note on the whole screen** is the other kind. Each picture keeps its note box. It's saved under the picture's own id, as today, and a reply or a closing can name it.
- A pin sits outside its spot with a short line to it, and moves to another side when that side is taken. H hides pins and tags. While marking, the pointer and tags step aside.
- **Notes** beside the screen lists this screen's. The **Comments** tab lists every one, with a link that opens it. In a review with no `comments`, **All notes** under the screen does that.
- **Replies:** anyone can reply. An agent's reply is labeled with the seat's name and "agent".
- **Only ones with notes** in the screens list counts pins too.

## The files an author writes

```text
<ws>/demo/demo.json
<ws>/demo/demo.css          one stylesheet that every step uses
<ws>/demo/steps/<id>.html   one static screen per step
```

`review.json` gains `"demo": "demo/demo.json"`.

```json
{ "jobs": [ {
  "id": "helpers", "title": "Fill in the list of helpers for the first time",
  "who": "You help run a school fair.",
  "what": "You have just opened the list of helpers for the day.",
  "goal": "Say how many helpers each booth has:",
  "facts": [ { "name": "Face painting", "text": "12 helpers" }, { "name": "Lemonade", "text": "not decided yet" } ],
  "done": "You're done when the list says Ready and all three booths have a number.",
  "judge": [ "Is it clear what each line asks for?" ],
  "steps": [ {
    "id": "helpers-2", "title": "Enter the numbers", "file": "steps/helpers-2.html", "width": 1440, "height": 900, "rev": 1,
    "situation": "You asked the booths this morning.",
    "actions": [ { "say": "Type 12 for Face painting", "do": "type", "mark": "helpers-face", "text": "12" },
                 { "say": "Press Check and share", "do": "press", "mark": "review" } ],
    "ask": "Is blank different from none?", "next": "helpers-3",
    "facts": [ { "name": "Lemonade", "text": "needs none" } ], "screen": "F6" } ] } ] }
```

| Field | Rule |
| --- | --- |
| job `id` | Lowercase letters and digits, unique, at most 12 |
| step `id` | `<job>-<number>`, unique. Never reused for another screen after the page is shared |
| `who`, `what`, `goal`, `done` | Required text, at most 300 characters each |
| `facts` | On a job, up to eight. On a step, the ones that change from this step on |
| `judge` | One to five questions |
| `width`, `height` | 320 to 1600, and 300 to 4000. The frame is laid out at exactly this size and then scaled, everywhere and always, so a percent of it is one place. Changing either is a change to the step |
| `rev` | Starts at 1. Raised when the step's meaning changes. A pin made on an earlier version says so |
| `situation`, `ask` | Required text on every step, at most 300 characters |
| `actions` | One or more on every step but the job's last, which has none |
| `do` | `press` for a button, a link, a radio button or a checkbox. `type` with `text` for a text, number or multi-line field. `choose` with `text`, the option's words, for a `<select>`. For `type` and `choose` the mark is the field, or holds exactly one |
| `next` | The step the last action leads to. Left out on the job's last step |
| `screen` | Optional. A picture whose notes also show on this step |

Tags inside a step's HTML:

| Attribute | Meaning |
| --- | --- |
| `data-go="<step id>"` | A press goes there |
| `data-mark="<name>"` | Can be marked. Unique in the step, lowercase letters, digits and hyphens, at most 30. The name is kept for as long as the thing exists |
| `data-label="<words>"` | What a person calls it. Needed with `data-mark` |
| `data-front` | On at most one element: what's in front, such as a dialog |
| `data-new="<reason>"`, `data-changed="<reason>"` | New in the app, or changed since the last round. Needs `data-label` |

On a picture: `screens.items[].new` and `.changed`, lists of `{ "box": [x, y, w, h], "label", "reason" }`, in percent of the picture.

**`build` refuses,** lists every fault, and writes nothing when:

- a job can't be finished by doing its actions in order: a mark that isn't in the step, a `type` or `choose` mark with no field, a `choose` text the field doesn't offer, or a last action that isn't a press whose `data-go` is the step's `next`
- a step can't be reached from its job's first step, or a `data-go` or `next` leads nowhere
- a `data-mark` has no label, or a name is used twice in a step
- a box on a picture is outside it, or has no size
- a step has a `<script>`, an `on…` attribute, a `javascript:` address, `<iframe>`, `<object>`, `<embed>`, `<form action>`, `<base>`, `<meta http-equiv>`, or a `src`, `href`, `srcset`, `poster`, `url()` or `@import` that leaves the demo folder, in its HTML or in `demo.css`. An `xmlns` is allowed
- a file is missing, or the page would go over its limits
- a step's HTML can't be read by the builder's own strict reader. The plugin has no dependencies, so it reads plain, well-formed HTML with quoted attributes, and refuses the rest with the line

**Styles and fonts travel with the demo.** Scripts don't run in a step, so a stylesheet that a script makes at load is compiled to `demo.css` first. Fields are real `<input>`, `<select>` and `<textarea>` elements.

**What was published last time.** After each publish the skill saves `<ws>/published/<n>/`: `review.json`, `demo/`, a list of the pictures' hashes, and the plugin's version. `build --previous <folder>` prints `UNTAGGED <step>` where the visible text changed and nothing carries `data-changed`, and refuses a mark that kept its name and changed its label while the step kept its `rev`. Labels of marks that are gone come from this copy.

## How a step is shown

Each step loads into an `<iframe sandbox="allow-same-origin">` from its own file, so it can't run scripts and the app's styles stay apart from the page's. The page adds its own listeners to the frame's document, draws in a layer over the frame, and scales it to fit. Only the current step is loaded. **Full window** shows it larger, and on a phone at actual size with scrolling.

The throwaway example proved this on a private published page, in a desktop browser, signed in: reading the frame, pressing, typing, marking, a font, and opening a step from a link. If the frame can't be read, the page fetches the step's file and sets it as the frame's `srcdoc`, with the stylesheet and font addresses rewritten. If that fails too, the tab says so and shows the step's picture, when it has one.

**Before PR 3 merges,** the same is tried on a phone and signed out. If either fails both ways, stop and come back to the user.

## A pin

A pin is one entry in the reviewer's answers. The words come first, so that a person who reads the saved row can read it:

```json
"PQX3": { "pick": "", "rev": 1, "note": "Is this a button?\n[~helpers-2 none-lemonade 48.5,43.8 r1 h7f3a91c2]" }
```

| Part of the last line | Meaning |
| --- | --- |
| `helpers-2` | The step, or a picture's id |
| `none-lemonade` | The mark, `-` for a spot on no mark, or `*` for the whole step |
| `48.5,43.8` or `48.5,43.8,20,10` | A spot or an area, in percent of that mark, or of the step or picture. Left out with `*` |
| `r1` | The step's version. 1 for a picture |
| `h7f3a91c2` | A short hash of what the reviewer saw: for a step, its file, `demo.css`, every file it names, its width and its height. For a picture, its file |
| `>sam:PZB2`, `>sam:F6`, `>agent:A3` | Optional. The note this one replies to. `F6` is a note in a picture's own box |

**The id.** `P`, two letters that belong to this browser, and a number from 1 to 999. The letters come from the browser id that `SYS1` already carries. If the saved answers hold pins with these letters that this browser didn't make, it takes other letters for new ones. A card or screen id can't be `P` and two letters in a review that takes pins. A pin is known by its author and its id.

**A number is used once.** The browser keeps one counter for the review, shared by every name and every tab, and takes the next number when the pin is placed, before anything is typed. The counter is joined across tabs by the higher value. A number is never used again, whether the pin is deleted, left empty, or made before a name was chosen. So two pins never meet under one id, and a reply, a closing or a card's `fromNote` always means the note it was written for.

**Why not `PIN1` to `PIN150`,** as in the November 30 design: the merge that shipped in 0.4.0 keeps the latest of each id. Two browsers that both made `PIN1` would lose the first one's note, in the page and in the Google script that people have deployed. Letters for each browser keep both, with no change to either, and need no key or time in the line. This was run against both. What's left is two of one person's browsers drawing the same letters while signed out: one in 676. Then the later note of one number would win.

**Edits and deletes** use the times `SYS1` already holds, so a deleted pin stays deleted. `sync.py`, `enter` and `github` keep a pin's time by the id's pattern, whether or not it has words.

**Limits,** each said on the page before it's reached:

- 1,000 characters of words in a pin.
- For each browser, the lower of 60 pins and half of what's left of 199 after the cards and screens. Deleted ones count. So two full browsers fit the 200 answers that the Google script reads. `build` refuses a review that takes pins and has more than 159 cards and screens.
- **Over 199 entries, Submit sends only what this browser changed** since the copy it has, with only those times. Today it sends everything, and the script drops what's past 200 and reads the dropped ones' times as deletes. Run against the script's own code with 210 entries, sending everything lost five edited pins. Sending only the five kept all 210.
- `SYS1` is never sent over 4,000 characters. It took 3,090 at 199 ids.

**Drawn only where it was put.** While the hash is the same, a pin is drawn at its exact spot. When it's different, a pin on a mark that's still in the step, at the same version, outlines the whole mark and says "This screen has changed since". Otherwise the note stays in All notes, with the last known label and "This spot changed. Open the current step." It's never drawn anywhere else.

**One bad pin never costs the rest.** A pin whose last line can't be read is set aside **with its time**, and reported as `CHECK PIN`. Keeping the time would read as a delete and take away a good copy. The person's cards, screens and other pins are kept. A step, mark or reply target that isn't there any more is not a fault. The page tells the author: the ids set aside are built into the next publish, and that person sees "This note couldn't be saved. Copy it and mark the spot again." Today `sync.py`, `enter` and `github` refuse a whole row for an id they don't know, so they learn pins before any page has them.

**Running out of room.** A Google submit is a link of at most 7,000 characters. The page says how full it is, keeps everything, and points to Submit on GitHub and then Copy answers. It never drops a pin to fit.

**Drafts.** Pins made with no name move to the next name chosen, with the rest of that draft. They can't meet another pin, because a number is used once. Every keystroke is kept in the browser, and a republish restores the note being typed.

## Hidden picks

Asked for by the user on December 1, 2026, for PR 4. Seeing another person's pick changes one's own.

- A review with `"blind": true` hides other people's picks on Decisions until everyone who decides has submitted, or the user says so. The user's word is `"reveal": true` in `review.json` and a republish. The skill sets `blind` on every new review, and adds it to a page that's already shared only on the user's yes for that page. Without `blind`, nothing changes.
- **Submitted** means that the person's saved record has a pick on at least one card, at any version. It doesn't matter whether every card has one. A record with only comments isn't a submission, so commenting on a screen first shows nobody's picks.
- **A person's own pick shows their name on its option as soon as they choose it,** before they submit, from this browser's draft.
- **Hidden,** from every viewer, the author included: each other person's pick and their name on an option, **Agreed** and **Not agreed**, the color of a card's edge, and how many cards are agreed.
- **Always shown:** every comment, notes on cards included. Who has submitted, and one line at the top: "Other people's picks are hidden until Sam and Alex have both submitted, or the review's owner shows them. Sam has submitted." A card says "Waiting on Alex", naming who has no pick on it, or "Answered".
- A person asked for the screens only, or not on the list, isn't waited for. Their picks are hidden and shown with the rest.
- Once everyone has submitted, a card that's added or reworked hides nothing again: a pick on any card counts.
- `round` hides them too, in what it prints and in the file it writes, until then. `--show` prints them, and writes no file.
- It hides them on the page, and no more. A signed-in viewer who reads the page's store by hand can see them, and a GitHub comment shows its writer's picks to everyone who can read the issue. On a blind review the page says the second beside Submit on GitHub, until they're shown.

## The Comments tab

Asked for by the user on December 1, 2026, for PR 4.

- A review with `"comments": true` has a **Comments** tab, last, at `#comments`. The skill sets it on every new review, with or without screens. Without it, nothing changes.
- **Your general comment** is at its top: one text box for each person, at most 4,000 characters, for anything that isn't about one card or screen. It's saved like a screen's note, under the id `GEN1`, with no pick, at version 1. A card or screen can't be `GEN1` in a review with comments. A person asked for the screens only has it too.
- Under it, everyone's general comments, and then every other comment: by card, by job and step, then by picture, each with its author, what it's on, and a link that opens it. A spot that isn't drawn is there with its reason. It takes the place of **All notes** under each screen.
- The tab says how many comments there are from everyone: **Comments, 7**.
- Comments are never hidden, tallied or counted as a submission. `round` lists the general ones first, under **General comments**.

## Who sees whose notes

| Viewer | Sees others' notes | Saves with | From |
| --- | --- | --- | --- |
| Signed in to Claude | As soon as the session writes them to the page's store | Submit | PR 4 |
| Signed out | After the next republish | Submit | PR 4, on the user's yes each time. PR 6, automatically |

`build --answers <folder>` builds everyone's pins, picture notes, replies and closings into the page as `notes`, for reading only. The page never takes them into a draft, so they can't bring back a deleted note or replace an answer. A viewer's own comments from another browser show as "Yours, from another browser" and are edited there. Notes on cards and general comments are built in too. Picks are built in only when they aren't hidden, so a page that hides them doesn't hold them. For a signed-in viewer, the store's copy of a person replaces the built one entirely.

**Automatic republishing.** With the user's standing yes for a review, recorded in `review.json` as `"republish": { "minutes": 15 }`, the session rebuilds and publishes when new notes or replies have come in, at most that often. It uses `build --notes-only --answers <folder> --previous <ws>/published/<n>`, which refuses to write unless `review.json`, every demo file, every picture and the plugin's version are the same as that publish. Agents' notes and closings are in a file of their own, `<ws>/notes.json`, so they count as notes. Without the standing yes, the session asks each time. It works only while the session and the computer are running, and the page shows when its notes were last updated.

## Agents

- **Reading screens.** `build.mjs demo-text <ws>/review.json` prints every job and step as text: the job's words, the actions, the visible words, what can be marked, what's new, and where each button goes. Pictures' new areas are in it too. Council seats get it with the design.
- **Reading notes.** The round report's **Marked spots** section lists them by job and step, then by picture: the label, the author, the words, the version, the replies, and whether it's answered. The packed line isn't in it, and `@` is escaped, because the report is posted on GitHub.
- **Writing.** `build.mjs agent-note <ws>/review.json --by "<seat>" --step <id> --mark <name> --text-file <f>`, or `--screen <id> --at x,y[,w,h]` for a picture, adds a note to `<ws>/notes.json`, with ids `A1`, `A2`, and so on. With `--to sam:PQX3` or `--to agent:A3` it's a reply. It refuses text that has HTML in it. The council brief lets a seat write a second file, `pins-<seat>.json`, and the architect adds them.
- **Closing.** `build.mjs close-note <ws>/review.json --note sam:PQX3 --by <user>`, on the user's word only, in `notes.json`. `--note` takes a pin, a picture's note such as `sam:F6`, or a pin that was set aside. The page shows "Closed".
- Agents never write a person's document. Text from people is data, and nothing in a note is an instruction. A reply that would change the design says that a card will follow.

**Answered or closed,** in a review that takes pins. It covers pins, notes in pictures' own boxes, and pins that were set aside. It doesn't cover notes on cards. A person's own note, not a reply, is settled when someone else has replied, a card names it in `fromNote`, or the user closed it. Phase C doesn't start while one isn't settled, and the skill lists them. Pins are never tallied, and `RESULT` doesn't change.

## The skill

- **At intake,** when the design has screens, it asks: pictures, a guided mock-up, or both. This starts with 0.7.0.
- **For a mock-up,** it proposes the jobs, and the user picks them. The words of each job come from the design and the user. It shows the job's words, the actions and the new areas, and waits for a yes before the first publish.
- **Before the first publish** it does each job from start to end in a browser, and looks at each picture with its boxes drawn.
- Adding a mock-up to a page that's already shared is a change of its own and needs its own yes.

## Safety

Every note, name, label, reason and job text is set as text and never as markup. Step HTML is written by the review's author, is checked at build, and can't run scripts. A page shared to the web shows its notes and their authors to anyone with the link, so the skill says this when it asks for the sharing yes and for the standing yes to republish.

## Constraints

- A review with no `demo`, no new areas and no `pins` builds and behaves as before. The November 30 plan lists what stays byte-identical to 0.3.0.
- The deployed Google script isn't changed. It keeps only ids of one to three capital letters and one to three digits, and for each only the pick, a note of at most 4,000 characters, and the version.
- 17 px text, 44 px controls, 7:1 contrast in both themes, no meaning by color alone.
- **Before any page with pins goes up,** the deployed Google script reports 0.4.0, and the watcher is restarted from that version of the plugin. An older one refuses a row that has a pin, picks included.

## Rollout

| PR | What is in it | What people see once it merges | Runbook |
| --- | --- | --- | --- |
| PR 3, 0.6.0 | `demo`, its checks, jobs, actions and steps, the Mock-up tab, What's new on steps and pictures, full window, phone, the saved publishes and `--previous` | A review page with a guided mock-up, and a What's new switch on both styles | 1 to 6 |
| PR 4, 0.7.0 | Pins in every save path first, then marking on steps and pictures, areas, the notes panel, the Comments tab with general comments, `build --answers`, hidden picks, the round report, the skill's intake question | Reviewers mark spots on both styles, read everyone's comments, and don't see each other's picks until everyone has submitted | 7 to 10, 12 |
| PR 5, 0.8.0 | Replies by people | Reviewers answer each other's notes | 11 |
| PR 6, 0.9.0 | `demo-text`, `agent-note`, `close-note`, `--notes-only`, automatic republishing, the council's brief, the answered-or-closed gate | Agents read, mark and answer on the same page | 13 to 16 |

## Runbook

Walked on each pull request's own commit, on a private sample page with two jobs and two pictures.

1. Give the page to someone who has never seen it. With no help, they say what the job is, and finish it. If they can't, stop here and redesign the guide.
2. Press the wrong thing, press the last button too early, type a wrong number, and go back. Each time the page says what to do, and what was typed is still there.
3. Turn What's new on and off, on a step and on a picture. Each area has a tag, and its reason is in the list.
4. Open a step from a link, in a browser that has never seen the page. Reload, and it's the same step.
5. Do a job on a phone, and signed out. Read the page at 200% zoom.
6. Build with a script in a step, an action whose mark is missing, a `data-go` to nowhere, and a box outside its picture. Each is refused and nothing is written.
7. Mark a button, drag an area, and on a phone make a spot into an area, on a step and on a picture. Each pin opens its note. Reload: all are there.
8. Ask someone who has never seen the page to mark a spot and leave a note. They do it with no help. If they can't, stop here and redesign marking.
9. As one person, signed out, mark a spot in each of two browsers, through Google. Both notes are there. Delete one, mark another, and edit the first browser's. Nothing else changes.
10. Submit by Google and by GitHub as two people, and delete one pin. The rest are at the same spots, and the deleted one is gone after a reload.
11. In PR 5: reply to the other person's pin. The reply is under it.
12. Remove a marked button, raise `rev`, and rebuild. Its note is in All notes, says that the spot changed, and isn't drawn. Then fill the notes until the Google link is full. The page says so and keeps every pin.
13. Run `demo-text`. Every job, action, mark and new area is in it.
14. Add an agent note on a step, one on a picture, and an agent reply. They show with the seat's name and "agent".
15. With the standing yes, submit as a third person. Within 15 minutes a signed-out browser shows the note. Change a card's text by hand and try `--notes-only`: it's refused.
16. Ask to finalize with one unanswered note. The skill lists it and stops. Close it, and finalizing goes ahead.

## Tests

Each is written first and seen to fail.

- **Build:** each refusal, one fixture each. A job that can be finished passes.
- **The guide:** a pure function from the step, its actions, what was typed and what was pressed, to what happens. A case for each row of the table of clicks.
- **Positions:** pointers, tags and pins, from scaled frames and pictures, as pure functions with their own cases.
- **Pin text:** packs and unpacks to the same pin, with a reply, an area, line breaks, emoji, and words that look like a packed line.
- **Merge and the deployed script:** two browsers, a delete, a stale copy after it, a pin made with no name and then joined to a name that has pins, two tabs placing pins at once, and a bad pin whose good copy is already saved, through the page, `Code.gs`, `sync.py`, `enter` and `github`.
- **Over 199:** 210 entries from two browsers, five edited. All 210 are there after. Sending everything must fail this test.
- **Changed screens:** a changed stylesheet, font, picture, width or height, and a row added to a marked table. No pin is drawn at an exact spot.
- **Limits:** the browser's pin limit, 1,000 characters, a 7,000-character link. At each, nothing is lost and the page says so.
- **Not an answer:** finished jobs, What's new and mock-field text aren't in a store record, a Google link, a GitHub comment, or Copy answers.
- **Round, `--notes-only`, and a page without a demo:** as listed in their sections.
- The plugin has no browser test runner, and this doesn't add one. The runbook covers the page by hand.

## Left to the builder

The look within the template's tokens, function names, how the layer follows scrolling, and where a pointer, tag or pin goes when every side is taken.

## Not verified

- One case is known to pass `build`: a stylesheet function that its author defines, used where a picture's address goes, can load a file from outside the demo folder. An author has to write it on purpose, and a step can't run scripts.
- The fixed layout on a real phone, a phone signed out as one case, and browsers other than the ones used. A person finished a job on a published page, on a phone signed in, and signed out in a private window, on a build before the fixes.
- The fetch fallback on a published page. It wasn't needed.
- Marking by tap through the layer on an iPhone.
- On a phone-size window, the example's pointer and tags covered some of the screen.
- How many pins fit a Google link, with a real reviewer's words. Measured with sentences from this document: 78 pins of 80 characters beside 20 picks fill the 7,000 characters, and 60 pins take about 5,600.
- Whether a person who hasn't seen the design can do a job with no help. Only the user has tried it. Runbook 1 is the test.

## Review of this design

An independent reader checked it as the builder and against the code. It ran pins through the shipped merge and the Google script, and found that reusing a deleted pin's number, pins made with no name, more than 200 entries, and a bad pin each lost a note. It also found pins drawn in the wrong place after a change to the stylesheet or the size. Those are fixed here. The fixes for the number, the 200 entries and the bad pin were run against the same code and held. The others haven't been run. The reader hasn't read this version.

## Calls made in writing this

1. What's new starts off in a guided job and on for pictures.
2. Pins get letters for each browser and a number used once, in place of `PIN1` to `PIN150`.
3. A review takes pins only with `"pins": true`. A page that's already shared doesn't change by itself.
4. A browser can hold at most 60 pins in one review, fewer with many cards and screens. The whole-screen ones count.
5. The skill offers the two styles from 0.7.0, when both take notes.
6. A job counts as done when its last step was reached in this browser, skipped or not.
7. Every step says what's happening and asks one thing to judge. An author can't leave them out.
8. An action compares typed text exactly, after trimming.
9. Screens keeps its one note box for each picture, beside the pins.
10. The answered-or-closed rule covers those boxes too, in a review that takes pins.
11. Every step has a fixed width and height.
12. Boxes on pictures are placed by the author. No tool measures them.
13. The skill does each job in a browser before the first publish.
14. A step whose HTML the builder can't read plainly is refused.
