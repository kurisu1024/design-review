# review.json

One file describes the whole review. `build.mjs` checks it, then builds the page, the issue comment and the round tally from it. `review.example.json` is a complete small one; copy it.

Text is plain. `**bold**` and `` `code` `` are the only marks. An HTML tag anywhere fails the build.

| Field | Required | What it is |
|---|---|---|
| `id` | yes | `<repo>-issue-<N>`. Lowercase, digits, hyphens. Also names the browser's saved draft. |
| `title` | yes | Two to four words. The browser tab name. |
| `heading` | no | The page's headline when it should differ from `title`. |
| `meta` | yes | One line: project, issue, whose design, date, who it is for. |
| `lede` | yes | The outcome in two or three sentences. Also opens the issue comment. |
| `submitUrl` | no | The Google submit address, `https://…`. Only for a review that saves through Google (`../google/setup.md`). With it, Submit answers opens that address in a new tab with the answers in the link, and Google saves them. Without it, the page is built exactly as before. |
| `issueUrl` | no | The design issue's address, `https://github.com/<owner>/<repo>/issues/<n>`. With it, the page gets a Submit on GitHub button: it copies the answers as a comment and opens the issue. |
| `github` | no | Each reviewer's GitHub login, by first name: `{"Sam": "samdev"}`. Every name must be on `reviewers`. Only comments by these logins count as answers (`build.mjs github`). Change it with `build.mjs invite` and `revoke`. The skill fills `issueUrl` and `github` at intake. |
| `reviewers` | yes | First names of the people who must agree. A card is agreed when all of them, and anyone else who submits, pick the same option. |
| `plan` | yes | Steps from here to building. At least two. |
| `planNote` | no | One line under the plan, such as "No code has been written." |
| `keep.items` | no | What the council would not reopen. `keep.intro`, `keep.title` optional. |
| `facts` | no | `columns`, `rows`, `intro`: the design's claims about the code that do not hold. |
| `groups[]` | yes | `id`, `title`, `kind` (`change` or `decide`), `cards`. Optional `intro`, `stat` (the label under the count at the top), `flow`. |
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
| `id` | yes | `C1`, `D10`. Unique. Reviewers' answers are stored against it, so never renumber after the page is shared. |
| `rev` | no | Starts at 1. Raise it when the card's meaning changes; answers to the older version then ask for a fresh answer. |
| `title` | yes | A short statement. Used in tallies and the copied answers. |
| `heading` | no | The question form shown on the card, for decide cards. |
| `design`, `found` | one of them | What the design says. What the review found. |
| `example` | no | A worked case with numbers. |
| `proposed` | no | The change, for change cards. |
| `options[]` | yes, two or more | `label` (bold on the card), optional `detail`, optional `value` (what is stored; defaults to `label`, keep it short and stable), optional `recommended`, optional `open`. |
| `council` | no | The vote line. |

`"open": true` marks an option that is not a resolution, such as Discuss. A card where everyone picks an open option counts as not agreed. Every change card needs one.

Changing an option's `value` after answers exist orphans those answers. Raise `rev` in the same edit.

## What the page stores

Collection `reviewers`, one document per reviewer, id the lowercased name:

```json
{ "name": "Sam", "submittedAt": "2026-11-24T22:10:03.000Z",
  "answers": { "C1": { "pick": "Accept", "note": "", "rev": 1 } } }
```

The page writes it when the reviewer presses Submit answers, as that reviewer. `rev` is the version of the card the pick was made for. It changes only when the reviewer chooses again, so a pick for an older version never counts toward agreement.

Copy answers gives the same answers as text: lines for people to read, then one line starting `DATA` that holds this document's `answers`. `build.mjs enter` reads only that line. Read it with `ArtifactData`, action `list`, collection `reviewers`, with `out_dir`. `build.mjs round` reads that folder.

On a page with `submitUrl`, Submit does not write this document. It sends `{review, name, answers}` to Google, gzipped when the browser can, as URL-safe base64 in the link. `google/sync.py` turns each saved row that passes its checks into this same document, with `enteredBy` saying it came from the reviewer's saved row, and the agent writes that file here unchanged. A link over 7,000 characters is not sent: the page tells the reviewer to shorten the notes or use Copy answers.
