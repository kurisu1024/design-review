# Saving answers through GitHub: design

Date: 2026-11-27. Status: approved by Chris, 2026-11-27. Built first. Page: https://claude.ai/artifact/UEJS2hT8HVfY4B44pS7tdu. The Google setup wizard (`2026-11-27-google-setup-wizard-design.md`) follows it, for Google Workspace teams.

## Why

The plugin is going public, for personal and open-source projects as well as work teams. Today a reviewer can save answers in two ways: through the Claude page, which needs a Claude invite, or through Google, which needs a shared Google Workspace and a setup. A personal or open-source project usually has neither.

Every review already starts from a GitHub issue, so every reviewer already has a GitHub account. A comment on that issue, signed by the reviewer's GitHub login, is a save path that needs no setup and no secret.

## Goals

- A reviewer with only a GitHub account and the page link can send their answers in under a minute.
- Who sent the answers is proved by their GitHub login, not by a name they typed.
- Nothing to set up. A review gets this path whenever its design is on a GitHub issue, which is always.
- The owner controls who counts: `--invite <login>` adds a reviewer, `--revoke <login>` removes one.
- The Claude page and the Google path keep working exactly as they do today, next to this one.

## Non-goals

- No posting on the reviewer's behalf. The reviewer pastes their own comment.
- No GitHub app, bot, webhook or token beyond the owner's own `gh` login.
- No live updates. Answers from GitHub arrive when the owner says "check the answers", like the other paths.
- No hosting service for the page. Where the page is shown is covered under "Who can open the page".

## Anti-goals

- A comment from someone not on the reviewer list moves a card.
- A comment counts under a name other than its author's.
- Answers to an older version of a card count as answers to the new one. (The existing `enter` checks already prevent this. The new path must reuse them, not copy them.)
- A revoked reviewer's earlier answers keep counting without the owner knowing.

## Approaches

Chosen in conversation on 2026-11-27, against two others:

- **GitHub comments (chosen).** Reaches everyone the skill can already serve, needs no setup, and the identity is GitHub's.
- **Google with per-reviewer invite codes.** Works for anyone, but the owner needs a Google account and a setup, and each code is a secret that works for whoever holds the link.
- **Adding outside reviewers to the owner's Google Workspace.** Rejected: it creates a paid company account with access to everything shared in the company.

## The design

### What changes in review.json

- `reviewers` stays a list of first names.
- New, optional `github`: a map from each reviewer's first name to their GitHub login, such as `{"Chris": "kurisu1024", "Sam": "samdev"}`. Every name in it must be on `reviewers`. Logins are compared without regard to case.
- New, optional `issueUrl`: the design issue's address. `build` checks that it is an `https://github.com/<owner>/<repo>/issues/<n>` address.
- A review without these builds exactly as today.

The skill fills both in Phase A. Intake already reads the issue and its author's login. For each other reviewer the user names, the skill asks for their GitHub login if it cannot find it on the issue.

### What changes on the page

When `issueUrl` is set, the page gets a **Submit on GitHub** button next to Copy answers. It is shown in every mode, because it never needs the page to save anything.

Pressing it:
1. Checks a name is chosen, as Submit does today.
2. Copies the comment text to the clipboard.
3. Opens the issue in a new tab, at the comment box.
4. Says on the page: "Copied. Paste it as a comment on the issue that just opened, and press Comment."

The comment text is today's Copy answers text, wrapped for GitHub:

```
**Design review answers from Sam** (review myapp-issue-42)

<details><summary>Sam's answers, 14 cards</summary>

    C1. Keep the old table for a month
       Answer: Accept
    ...
    DATA (for import, leave this line as it is): {"review":"myapp-issue-42","name":"Sam","answers":{...}}

</details>
```

The answers sit in an indented code block, so GitHub shows them as written and the DATA line keeps its exact text. The `<details>` fold keeps a long review from flooding the issue.

If copying fails, the button falls back to what Copy answers does today: select the text and ask the reviewer to copy it.

### Reading answers from GitHub

A new `build.mjs` command:

```
node build.mjs github <review.json> <comments.json> -o <dir>
```

`comments.json` is the issue's comments fetched by the skill with `gh api graphql`, paginated, with each comment's author login, last editor login, update time, link and body. GraphQL is used because the REST comments call does not say who last edited a comment. (Builder check, decided by Claude.) `build.mjs` stays offline and has no dependencies.

For each comment that holds a DATA line for this review:

1. **Author.** The comment's author login must be a value in `github`. If it is not, the comment is skipped and reported as `NOT A REVIEWER @<login>`.
2. **Edited by someone else.** Anyone with write access to the repo can edit another person's comment. If the last editor is not the author, the comment is skipped and reported as `EDITED BY @<editor> on @<author>'s answers`. (Builder check, decided by Claude.)
3. **Name.** The DATA line's name must be the reviewer that login belongs to. If not, it is skipped and reported as `WRONG NAME @<login> says <name>`.
4. **Latest wins.** When one login has several comments for this review, only the most recently updated one counts. Editing a comment counts as sending it again. If that newest comment fails a check, nothing from GitHub counts for that login: their newest comment is what they meant, and an older one is not used in its place. (Builder check, decided by Claude.)
5. **Same checks as `enter`.** Review id, card ids, options and card versions are checked by the code `enter` already uses, moved into one shared function. A comment that fails is reported as `CHECK @<login> <comment link>: <reason>` and nothing is written for it.
6. **Write.** A passing comment becomes `<dir>/<name>.json`, the same document `enter` writes, with `enteredBy` set to `GitHub comment <comment link>` and `submittedAt` set to the comment's update time.

It prints one line per comment, then a summary line. It never prints a note's text.

**A comment that went away.** The skill passes the page's current records to the command (`--page <answers dir>`). For each record whose `enteredBy` starts with `GitHub comment` and whose author has no counting comment any more, it prints `GONE @<login> <old comment link>`, as the Google path does. The skill reports it and changes nothing until the user says. (Builder check, decided by Claude.)

### Where GitHub answers go

The answers from GitHub join the others in the tally. In Phase B, after the existing answers read and before the round step:

- **Page published as a Claude artifact:** each written file is set into the page's `reviewers` collection, as `enter` files are today. Their picks then show on the page for everyone.
- **A reviewer who also saved on the Claude page:** the newer of the two wins, by `submittedAt`. The skill says which one it kept.

The round step then reads the answers folder as today, and the round file names which answers came from GitHub, with a link to each comment.

### Who counts, and invite and revoke

- **Who counts on GitHub:** only logins in `github`. Comments from anyone else are listed in the report, by login, so the owner can invite them.
- `/design-review:design-review <N> --invite <login> [--name <first name>]` adds the name to `reviewers` and the login to `github`, then rebuilds and republishes the page. If `--name` is missing, the skill uses the GitHub profile's first name or asks.
- `/design-review:design-review <N> --revoke <login>` removes both. Their comments stop counting from the next check. If the page already holds their answers, the skill says so and asks before removing that record. Removing a record is the user's call each time.
- Each of these changes `review.json` and the page, but nothing on GitHub. They need no extra yes beyond the command itself.

### Who can open the page

A reviewer without a Claude account must be able to open the page. Two ways, and the first needs checking:

1. **The Claude artifact, published to the web by the owner.** The owner turns on public sharing in Claude. Without a Claude session the page cannot save, so it runs in its existing read-only mode, where Copy answers and Submit on GitHub both work. **Unproven:** whether a page published to the web runs its script. If it does not, the buttons do nothing.
2. **The built HTML file, posted anywhere.** The file `build` writes stands alone and already works with no Claude runtime. The skill can attach it to the issue as a gist link, on the user's yes. This is the fallback if option 1 fails.

A gist cannot be that fallback: GitHub shows a gist's HTML as source, not as a page. The real fallback is to attach the built file somewhere the reviewer can download it, and have them open it in their browser. The page works from a downloaded file.

The first task of the plan checks option 1 on a real page.

**Checked 2026-11-27:** Chris shared a built page to the web and opened it signed out of Claude. The page loaded, picks worked and Copy answers copied. Option 1 works. If it fails, the plan stops and comes back to Chris before building the rest. (Builder check, decided by Claude.)

### Private repos

Allowed, with a warning (decided by Chris, 2026-11-27).

- Before the page is published to the web for a review whose issue is in a private repo, the skill warns: "This design is in a private repo. Publishing the page to the web lets anyone with the link read the design." It asks the user's yes for that review. The yes covers that one review only.
- Without that yes, the review still gets the Submit on GitHub button, for reviewers who can open the page another way (a Claude invite).
- In a private repo, a reviewer can only see and comment on the issue if they are a collaborator. `--invite` checks this, read-only (`gh api repos/<owner>/<repo>/collaborators/<login>`). If they are not one, it tells the owner to add them on GitHub. The skill never adds a collaborator itself.

### Skill changes

- Phase A intake: record `issueUrl` and the reviewers' GitHub logins. Step 7 gets one more line, for a reviewer with only GitHub: "send them the page link. They press Submit on GitHub and paste the comment."
- Phase B: fetch the comments, run `github`, set the written files into the page, report the skipped comments, then run the round as today.
- Phase C: the same fresh read of GitHub before the final tally, so a late comment is not missed.
- New `--invite` and `--revoke` arguments.

### Testing

Automated, in `tests/design-review-test`, with saved comment JSON and no network:
- a clean comment becomes a record under its author's name,
- a comment from a login not on `github` is skipped and reported,
- a DATA name that does not match the author is skipped,
- of two comments from one login, the newer counts, and an edit counts,
- a bad option, an unknown card and an old card version are refused exactly as `enter` refuses them,
- the printed lines never contain a note,
- a review without `github` or `issueUrl` builds the same page as before.

By hand, once: build a page with `issueUrl`, press Submit on GitHub, paste the comment on a test issue in a personal repo, and see the picks reach the page and the round.

## Plan

1. Check the one unproven part: share a test page to the web and open it with no Claude account. If its buttons do not work, stop and come back to Chris.
2. PR 1: read answers from GitHub.
3. PR 2: the Submit on GitHub button.
4. PR 3: the skill uses it.
5. Later: the Google setup wizard, its own design.

## Rollout

| PR | What's in it | What people see when it merges | Runbook steps |
|---|---|---|---|
| Check | No code. A test page shared to the web, opened with no Claude account. | Nothing. Decides how reviewers open the page. | 1 |
| PR 1 | The `github` command. The `enter` checks moved into one shared function. The optional `issueUrl` and `github` fields. Tests. | Nothing on the page. A review without the new fields builds exactly as before. | 2 |
| PR 2 | The Submit on GitHub button and the comment text. | Pages with `issueUrl` show the button next to Copy answers. | 3 |
| PR 3 | The skill: logins in Phase A, GitHub answers in Phases B and C, `--invite`, `--revoke`, the private-repo warning, docs and README. | The whole path works end to end. | 4, 5, 6, 7 |

## Runbook

Walked once by hand on a public test repo under kurisu1024, then on a private one.

1. Share a built test page to the web. Open it signed out of Claude. Press Copy answers. It must copy. (Check)
2. Run `github` on saved sample comments: one clean, one from a stranger, one edited by someone else. Only the clean one becomes answers. (PR 1)
3. On a page with `issueUrl`, choose a name, press Submit on GitHub. The issue opens and the answers are on the clipboard. (PR 2)
4. Paste the comment on the test issue. Say "check the answers". The picks show on the page and in the round report, with a link to the comment. (PR 3)
5. Edit that comment from a second account with write access. Check again. It is reported as edited by someone else and no longer counts. (PR 3)
6. Invite a second login, then revoke it. The page gains and loses the name. The skill asks before removing answers it already holds. (PR 3)
7. Repeat on a private repo. The skill warns before sharing the page to the web, and invite reports a reviewer who is not a collaborator. (PR 3)

## Left to the builder

- The exact wording on the button and the page.
- How the shared validation function is cut out of `enter`.
- Whether `github` reports go to stdout or a file, as long as the skill can read them.
