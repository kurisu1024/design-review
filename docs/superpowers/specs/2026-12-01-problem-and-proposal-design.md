# The problem and the proposal come before the questions

Status: approved by the user on December 1, 2026. Nothing is built.

## Why

A reviewer said that a review page needs the problem being solved and the proposed solution before the questions. Without them, it was hard to start answering.

Version 0.4.0 doesn't fix this:

- No field holds the problem or the proposal. `start.what` says what the thing is and whether it exists today.
- `start` is optional.
- A reviewer who chooses a name opens on Decisions or Screens, so they pass the Start tab.
- The issue comment opens with the review's outcome, then the plan.

## What a reviewer gets

1. **Start opens first.** After choosing a name on a first visit, every reviewer sees Start. It shows **The problem**, then **What we propose**, then what's there today.
2. **A button leads to the work.** After the proposal, it says **Go to the 20 decisions** or **Go to the 47 screens**, with that person's own count. With nothing left, it says **Go to Decisions** or **Go to Screens**.
3. **Later visits open on the work,** as they do today.
4. **Each card says what it's about.** Under its title: **Part of the proposal: Opening balances**. A card can name more than one part.
5. **The issue comment opens with the problem and the proposal.** The outcome follows. Each card has the same line.

## Fields

| Field | What it is |
| --- | --- |
| `start.problem` | Text, at most 600 characters: who has the problem, and what they can't do today |
| `start.proposal` | One to eight parts, each with a unique `name` (40 characters) and a `text` (300 characters) |
| `about`, on a card | A list of one or more part names |

Screens have no `about`. Their captions already explain them.

## Rules

- **All or none.** When a review has any of the three, the builder refuses it unless it has all of them, on every card. It also refuses a name that isn't in the proposal.
- **Older reviews still build.** A review with none of the three builds and opens as it does now. `build` and `markdown` then print one `NO CONTEXT` line.
- **The skill stops on `NO CONTEXT`** for a new review, and doesn't publish it. For a review already shared, it tells the user and asks.
- **The words come from the design.** If the design doesn't state the problem, the skill asks the user and doesn't invent one.
- **The user approves the words first.** The skill shows the problem, the proposal, and each card's part before the first publish.
- **The proposal is the design's own.** It doesn't hold what the council would change. Cards hold that.
- **An address wins.** A link to a card, a screen or a tab opens there, on a first visit too.
- **What counts as a first visit:** the browser hasn't left Start for this review under that name. Using the button or another tab counts as leaving. A reload before then shows Start again. Another browser shows it once more.
- **The mark stays in the browser.** It isn't an answer, and isn't sent to Google, GitHub or the shared store.
- **The current page rules hold:** 17 px text, 44 px controls, 7:1 contrast, no meaning by color alone, and all text set as text.

## Approaches

| Approach | Trade-off |
| --- | --- |
| Open on Start | One extra click, once. Cards have no link to the proposal |
| Put both above the questions | No extra click. The questions move down on every visit |
| **Open on Start, plus a line on each card (chosen by the user)** | Most context. One more line per card to write and keep right |

Requiring the fields in the builder for every review was left out. Every command checks `review.json`, so it would stop tallies and syncs for reviews already shared.

## Not in this change

- A line on each screen.
- Showing Start again when its words change in a later round.
- The three known page problems: the blinking "too long" warning, a screens-only reviewer's old pick, and the focus outline at full size.

## Where it changes

`page/build.mjs`, `page/template.html`, `page/state.js`, `page/review-json.md`, `page/review.example.json`, `SKILL.md`, and their tests. Version 0.5.0, one pull request, built after the notes filter (0.4.1) is merged, because both edit the page template.

## Done when

1. A first visit opens on Start for a decisions reviewer, a screens-only reviewer, and a name not on the review. The button leads to the right place with the right count.
2. A second visit opens on the work. A link to a card opens the card both times.
3. Each card and the issue comment show the part names.
4. The builder refuses each partial case, and a name not in the proposal.
5. An older review builds with no visible change and prints `NO CONTEXT`.
6. A test shows that the first-visit mark isn't in a Google link, a GitHub comment, Copy answers, or the shared record.
7. Someone who hasn't seen the design opens a page and can say the problem and the proposal before answering a card. A test can't check this.

## Calls made in writing this

- The limits of 600, 40 and 300 characters, and of eight parts, are defaults. They aren't measured.
- `NO CONTEXT` is a printed line, so older reviews keep working.
- The user approves the words before the first publish. The request didn't ask for this.
- `start.what` stays, after the proposal.
