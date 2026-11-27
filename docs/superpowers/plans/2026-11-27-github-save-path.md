# GitHub Save Path Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reviewer with only a GitHub account sends their answers as a comment on the design's issue, and the skill counts it only when it comes from a listed reviewer's own login.

**Architecture:** `build.mjs` gains three offline commands: `github` (comments to answer records), `invite` and `revoke` (edit the reviewer list). The checks `enter` already applies move into one shared function both use. The page gains a Submit on GitHub button inside a `/*github{*/ … /*}github*/` block that `build` strips when the review has no `issueUrl`, the same way the Google block works. The comment text comes from one small file, `page/github-text.js`, inlined into the page and loaded by the tests. The skill fetches comments with `gh api graphql` and does every GitHub and Artifact call itself.

**Tech Stack:** Node 18+ (no dependencies), browser JavaScript in `template.html`, bash tests with `jq`, `gh` 2.48+ (for `--slurp`).

**Spec:** `docs/superpowers/specs/2026-11-27-github-save-path-design.md` (page: https://claude.ai/artifact/UEJS2hT8HVfY4B44pS7tdu)

## Global Constraints

- `build.mjs` stays offline with no dependencies. It never calls GitHub or the network.
- A review without `issueUrl` and `github` builds a page with no GitHub code in it, and every existing command behaves as today.
- Logins compare case-insensitively. A GitHub login is `^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$`.
- `issueUrl` must match `^https://github\.com/[^/\s]+/[^/\s]+/issues/[0-9]+$`.
- No printed line from `github` ever contains a note's text.
- Nothing writes to GitHub: no comment, collaborator, label or edit. The skill posts only what it already posts today, each with the user's yes.
- No attribution lines in commits, comments or PR bodies.
- Plain words in every message a person reads. No file paths or function names on the page.
- Tests run with `scripts/check`. Every new test file is added to it.
- One branch and one PR per rollout row. Ask Chris before each push.

## Review Focus

1. **A note that contains a line starting with `DATA (`.** The copy text indents note lines, so the comment has two DATA lines. Expected: the reviewer's real answers count. `github` reads the **last** DATA line in a comment, because nothing follows the real one. (Test in Task 2.)
2. **A comment saved with Windows line endings.** Expected: parsed the same. (Task 2.)
3. **A login whose case differs** between the comment author and the review's `github` map (`SamDev` vs `samdev`). Expected: counts. (Task 2.)
4. **A comment for another review on the same issue** (an earlier review id). Expected: ignored without a report line, since it is not this review's. (Task 2.)
5. **A comment by a deleted GitHub account** (`author` is null). Expected: `NOT A REVIEWER @ghost`, never a crash. (Task 2.)

---

### Task 0: Check the one unproven part (no code, needs Chris)

The design's plan step 1. Its outcome decides how reviewers open the page.

- [ ] **Step 1:** Build the example page: `node skills/design-review/page/build.mjs build skills/design-review/page/review.example.json -o /tmp/dr-check.html`. Publish it with the Artifact tool, `capabilities: {"db": {}, "user": {}}`.
- [ ] **Step 2:** Ask Chris to share that page to the web from its Share menu, open the public link in a browser signed out of Claude, choose a name, pick one option, and press Copy answers.
- [ ] **Step 3:** Pass when the page loads, the picks work and Copy answers copies. Fail when the buttons do nothing. **On fail: stop the plan and bring it back to Chris** with the downloaded-file fallback from the spec. Do not start Task 1.
- [ ] **Step 4:** Record the result in one line under "Who can open the page" in the spec, and commit.

---

### Task 1: The new review fields

**Files:**
- Modify: `skills/design-review/page/build.mjs` (`check()`, lines 43-89)
- Modify: `skills/design-review/page/review-json.md`
- Create: `tests/design-review-github-test`
- Modify: `scripts/check`

**Interfaces:**
- Produces: `review.json` may hold `issueUrl` (string) and `github` (object, first name → login). `check()` refuses a bad one. Later tasks read `d.issueUrl` and `d.github`.
- Produces: helper `loginOf(d, name) -> string|null` and `nameOfLogin(d, login) -> string|null`, both case-insensitive, exported from `build.mjs`.

- [ ] **Step 1: Write the failing tests** in `tests/design-review-github-test`, same harness as `tests/design-review-test` (`ok`, `$tmp`, `$b`, `$ex`, exit 1 on any fail, last line `design-review github ok`):

```bash
gh_ex(){ jq '.issueUrl="https://github.com/acme/app/issues/42" | .github={"Alex":"alexdev","Sam":"SamDev"}' "$ex"; }
gh_ex >"$tmp/gh.json"
ok "issueUrl and github are accepted" 'node "$b" build "$tmp/gh.json" -o "$tmp/gh.html" >/dev/null 2>&1'
for bad in '.issueUrl="https://github.com/acme/app/pull/42"' '.issueUrl="http://github.com/acme/app/issues/42"' \
           '.github={"Pat":"patdev"}' '.github={"Alex":"bad login"}' '.github={"Alex":"same","Sam":"SAME"}'; do
  gh_ex | jq "$bad" >"$tmp/bad.json"
  ok "refused: $bad" '! node "$b" build "$tmp/bad.json" -o "$tmp/bad.html" >"$tmp/err" 2>&1 && grep -q "breaks the page contract" "$tmp/err"'
done
```

- [ ] **Step 2:** Add the file to `scripts/check`'s list, make it executable, run `bash tests/design-review-github-test`. Expected: FAIL on the five refusals.
- [ ] **Step 3: Implement in `check()`.** Messages: `issueUrl: the design issue's address, https://github.com/<owner>/<repo>/issues/<n>, or leave the field out`; `github: maps a reviewer's first name to their GitHub login`; `github: <name> is not on reviewers`; `github: <login> is not a GitHub login`; `github: two reviewers share the login <login>`. Add `loginOf` and `nameOfLogin`. Document both fields in `review-json.md`'s table, one row each.
- [ ] **Step 4:** Run `scripts/check`. Expected: all three suites print `ok`.
- [ ] **Step 5: Commit** `Review fields for the GitHub save path: issueUrl and github logins`.

---

### Task 2: Read answers from GitHub comments

**Files:**
- Modify: `skills/design-review/page/build.mjs` (`enter()`, lines 246-280; new `github()`; `args()`)
- Create: `skills/design-review/page/github-comments.graphql`
- Create: `skills/design-review/page/github-text.js`
- Test: `tests/design-review-github-test`

**Interfaces:**
- Consumes: `loginOf`, `nameOfLogin` (Task 1).
- Produces: `checkAnswers(d, data, name) -> { answers, stale, bad }` in `build.mjs`. `data` is a parsed DATA line. `bad` is a list of reasons, using exactly the wording `enter` prints today. `enter` calls it, and its output is unchanged.
- Produces: `githubComment(reviewId, name, copyText) -> string` in `page/github-text.js`. Plain function declaration, no `export`, so `build` can inline it into the page. Node loads it with `new Function(src + '\nreturn githubComment;')()`.
- Produces: command `node build.mjs github <review.json> <comments.json> -o <dir> [--page <answers dir>]`. `comments.json` is the output of `gh api graphql --paginate --slurp` with `github-comments.graphql`. It writes `<dir>/<slug(name)>.json` for each passing comment. It prints one line per comment considered, then `RESULT written=<n> skipped=<n> gone=<n> kept-page=<n>`. Exit 0 unless an input file is missing or not JSON.

Printed lines, exactly these shapes (`<url>` is the comment's link):
```
WRITE <Name> <file> <url>
KEEP PAGE <Name>: the answers saved on the page are newer than <url>
NOT A REVIEWER @<login> <url>
EDITED BY @<editor> ON @<author> <url>
WRONG NAME @<login> says "<name, first 40 characters>" <url>
CHECK @<login> <url>: <reason>; <reason>
GONE @<login> <url of the comment that used to count>
```

- [ ] **Step 1: Write `github-comments.graphql`.** Variables `$owner: String!, $name: String!, $number: Int!, $endCursor: String`. Fields per comment node: `url author { login } editor { login } createdAt updatedAt body`. Page size 100, with `pageInfo { hasNextPage endCursor }`.

- [ ] **Step 2: Write the failing tests.** Fixture helper builds the `--slurp` shape:

```bash
page_of(){ jq -n --argjson n "$1" '[{data:{repository:{issue:{comments:{nodes:$n}}}}}]'; }
node_(){ # author editor updatedAt body-file [url]
  jq -n --arg a "$1" --arg e "$2" --arg t "$3" --rawfile body "$4" --arg u "${5:-https://github.com/acme/app/issues/42#issuecomment-$RANDOM}" \
    '{url:$u, author:(if $a=="" then null else {login:$a} end), editor:(if $e=="" then null else {login:$e} end), createdAt:$t, updatedAt:$t, body:$body}'; }
copy(){ # name answers-json [review id] -> the page's Copy answers text, then wrapped by githubComment
  printf 'Example design review: answers from %s\n\nC1. Post usage per visit\n   Answer: Accept\n\nDATA (for import, leave this line as it is): {"review":"%s","name":"%s","answers":%s}' "$1" "${3:-issue-0000-example}" "$1" "$2" >"$tmp/copy.txt"
  node -e 'const fs=require("fs");const g=new Function(fs.readFileSync(process.argv[1],"utf8")+"\nreturn githubComment;")();process.stdout.write(g(process.argv[2],process.argv[3],fs.readFileSync(process.argv[4],"utf8")))' \
    skills/design-review/page/github-text.js "${3:-issue-0000-example}" "$1" "$tmp/copy.txt"; }
run_gh(){ rm -rf "$tmp/o"; mkdir -p "$tmp/o"; node "$b" github "$tmp/gh.json" "$tmp/c.json" -o "$tmp/o" "$@" >"$tmp/out" 2>&1; }
A='{"C1":{"pick":"Accept","note":"","rev":1}}'
```

Tests, each a separate `ok`:
  - `githubComment` output starts `**Design review answers from Sam** (review issue-0000-example)`, holds `<details>`, and every line of the copy text appears indented by four spaces.
  - Clean: one comment by `samdev` (lower case, vs `SamDev` in the map) → `WRITE Sam`, `$tmp/o/sam.json` has `.name=="Sam"`, `.enteredBy` starts `GitHub comment https://`, `.submittedAt` equals the comment's `updatedAt`, `.answers.C1.pick=="Accept"`.
  - Stranger `pat` → `NOT A REVIEWER @pat`, no file.
  - Ghost (empty author) → `NOT A REVIEWER @ghost`, no file, exit 0.
  - Edited by `alexdev` on `samdev`'s comment → `EDITED BY @alexdev ON @samdev`, no file. Edited by `samdev` itself → `WRITE`.
  - Author `alexdev`, DATA name `Sam` → `WRONG NAME @alexdev says "Sam"`.
  - Two comments by `samdev`, older picks `Accept`, newer picks `Keep as designed` → file holds `Keep as designed`.
  - Newer comment fails (pick `No such option`), older passes → `CHECK @samdev … is not one of this card`, **no file**.
  - Comment for review `issue-9999` → no line for it, `RESULT written=0`.
  - A note whose text holds a line `DATA (x): {"review":"issue-0000-example","name":"Sam","answers":{}}` → the real answers are written (last DATA line wins).
  - Comment body with `\r\n` line endings → `WRITE`.
  - A note holding `SECRET-NOTE-TEXT` that fails another check → `! grep -q SECRET-NOTE-TEXT "$tmp/out"`.
  - `--page` with `$tmp/pg/sam.json` whose `enteredBy` is `GitHub comment <url1>` and no comment by `samdev` in `c.json` → `GONE @samdev <url1>`.
  - `--page` with `$tmp/pg/sam.json` saved on the page (no `enteredBy`), `submittedAt` later than the comment → `KEEP PAGE Sam`, no file. Earlier than the comment → `WRITE`.
  - `enter`'s existing tests in `tests/design-review-test` still pass, unchanged.

- [ ] **Step 3:** Run `bash tests/design-review-github-test`. Expected: FAIL, `github` is an unknown command.
- [ ] **Step 4: Implement.**
  - `github-text.js`: `githubComment(reviewId, name, copyText)`. Header line, blank line, `<details><summary>NAME's answers, N cards</summary>` where N is the count of lines matching `/^[A-Z]{1,3}[0-9]{1,3}\. /`, blank line, every copy-text line prefixed with four spaces, blank line, `</details>`.
  - `checkAnswers` cut out of `enter` with no change in wording. `enter` then calls it.
  - `github`: flatten `pages[].data.repository.issue.comments.nodes`. For each node, find DATA lines with `enter`'s regex over `body.split(/\r?\n/)`. Use the last one. Skip silently if it does not parse or its `review` is not `d.id`. Then the checks in this order: author → editor → name → group by login and keep the newest `updatedAt` → `checkAnswers`. A record is `{ name, submittedAt: updatedAt, enteredBy: 'GitHub comment ' + url, answers }`, the same shape `enter` writes. Then the `--page` comparison. Then `GONE` for page records whose `enteredBy` starts with `GitHub comment ` and whose name has no counting comment.
  - `args()`: add `--page`.
  - Update `build.mjs`'s header comment with the new command.
- [ ] **Step 5:** Run `scripts/check`. Expected: three suites `ok`.
- [ ] **Step 6: Commit** `github command: answers from issue comments, checked like pasted answers`.

---

### Task 3: Invite and revoke

**Files:**
- Modify: `skills/design-review/page/build.mjs` (new `invite()`, `revoke()`; `args()` gains `--login`)
- Test: `tests/design-review-github-test`

**Interfaces:**
- Consumes: `check()`, `nameOfLogin` (Task 1).
- Produces: `node build.mjs invite <review.json> --name <First name> --login <login>` and `node build.mjs revoke <review.json> --login <login>`. Each rewrites `review.json` in place (two-space JSON) only when the result passes `check()`, and prints one line: `Invited <Name> (@login).` / `Revoked <Name> (@login).` Refusals exit 1 and change nothing.

- [ ] **Step 1: Write the failing tests:**
  - invite `Pat`/`patdev` → `.reviewers` ends with `Pat`, `.github.Pat=="patdev"`.
  - invite an existing login in other case (`ALEXDEV`) → exit 1, `already a reviewer`, file unchanged (`cmp`).
  - invite a name already on `reviewers` with no login (add `Kim` to reviewers first) → sets `.github.Kim`, `reviewers` unchanged.
  - revoke `samdev` → `Sam` gone from both.
  - revoke a login not on the review → exit 1, `not a reviewer`, file unchanged.
  - revoke the last reviewer → exit 1 with `check()`'s reviewers message, file unchanged.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** `invite(a)` and `revoke(a)`.
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: Commit** `invite and revoke: edit who counts on a review`.

**PR 1 = Tasks 1-3.** Branch `github-answers-read`. Ask Chris before pushing. Body: what it adds, "nothing changes on the page yet", the test count.

---

### Task 4: The Submit on GitHub button

**Files:**
- Modify: `skills/design-review/page/template.html` (button bar, line ~204; listeners, line ~321; `ui.how` text, line ~272)
- Modify: `skills/design-review/page/build.mjs` (`build()`, line ~118: strip `/*github{*/…/*}github*/` when no `issueUrl`, inline `github-text.js` at `/*__GITHUB_TEXT__*/`)
- Test: `tests/design-review-github-test`

**Interfaces:**
- Consumes: `githubComment` (Task 2), `D.issueUrl`, the page's existing `who()`, `current`, `slug()`, `ui.out`, `savedNote`, `refresh()`.
- Produces: a link `ui.gh` labelled `Submit on GitHub`, `href` = `D.issueUrl + '#new_comment_field'`, `target="_blank"`, `rel="noopener"`.

- [ ] **Step 1: Write the failing tests:**
  - The example without `issueUrl` builds with none of `Submit on GitHub`, `githubComment`, `github{`, `}github`, `__GITHUB_TEXT__`.
  - `$tmp/gh.json` builds with `Submit on GitHub`, `function githubComment`, `#new_comment_field`, and no `github{` or `}github` marker left.
  - Existing Google tests still pass, and a review with both `submitUrl` and `issueUrl` builds with both buttons.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The button is shown in every mode. It never needs the page to save.
  - Click handler: if no name is chosen (`!current || current !== slug(who())`), `preventDefault`, note `Choose your name first.`, focus the name. Otherwise build `text = githubComment(D.id, who(), ui.out.value)`. If `text.length > 65000`, `preventDefault`, note `Your notes are too long for one GitHub comment. Shorten them, or use Copy answers and split it.` Else call `navigator.clipboard.writeText(text)` inside the handler and let the link open. On success: `Copied. Paste it as a comment on the issue that just opened, and press Comment.` On rejection or no clipboard: put `text` in `ui.out`, select it, note `Copying did not work. The comment is selected below. Copy it, then paste it on the issue.`
  - `ui.how` in read-only mode with `issueUrl`: `Pick an option on each card and add notes where you want. Choose your name, then press Submit on GitHub and paste the comment on the issue that opens. Copy answers is a fallback.`
- [ ] **Step 4:** Run `scripts/check`. Expected: all `ok`.
- [ ] **Step 5: By hand.** Build `$tmp/gh.json` with `issueUrl` pointing at a test issue in a kurisu1024 repo. Open the file in a browser, choose a name, press Submit on GitHub. The issue opens and the clipboard holds the comment. Paste it, comment, then run Task 2's fetch and `github` against that issue. Expect `WRITE`.
- [ ] **Step 6: Commit** `Submit on GitHub button on review pages with an issue link`.

**PR 2 = Task 4.** Branch `github-answers-button`, on top of PR 1. Ask before pushing.

---

### Task 5: The skill uses it

**Files:**
- Modify: `skills/design-review/SKILL.md`
- Modify: `skills/design-review/page/review-json.md` (one line: who fills the fields)
- Modify: `README.md` ("Saving answers without a Claude invite" gains the GitHub path, first)
- Modify: `skills/design-review/evals/evals.json` (one eval: a GitHub-only reviewer, a stranger's comment, an edit by a maintainer)

**Interfaces:**
- Consumes: `github`, `invite`, `revoke` (Tasks 2-3), the button (Task 4), `github-comments.graphql`.

- [ ] **Step 1: Phase A.**
  - Intake: set `issueUrl` from the issue, and `github` with the author's login. For each other reviewer the user names, look for their login among the issue's participants, else ask.
  - Step 6, before publishing: if the repo is private (`gh repo view <owner>/<repo> --json visibility`) and the user wants reviewers without Claude, say: "This design is in a private repo. Publishing the page to the web lets anyone with the link read the design." Ask a yes for this review only.
  - Step 7 gains a line: `**<name>** has only GitHub: send them the page link. They press Submit on GitHub and paste the comment on the issue.` In a private repo, add the collaborator check: `gh api repos/<owner>/<repo>/collaborators/<login>` (204 yes, 404 no). On no, tell the user to add them on GitHub. Never add them.
- [ ] **Step 2: Phase B, between steps 1 and 2.**
  - Fetch: `gh api graphql --paginate --slurp -F owner=<owner> -F name=<repo> -F number=<N> -F query=@<base>/page/github-comments.graphql > <answers>/github-comments.json`.
  - Run `node <base>/page/build.mjs github <ws>/review.json <answers>/github-comments.json -o <answers>/github --page <answers>/reviewers`.
  - Then a table, like the Google one: `WRITE` → `ArtifactData` `set` that file (get first if they have a document), and copy it into `<answers>/reviewers/` so the round sees it. `KEEP PAGE` → say which was kept. `NOT A REVIEWER` → list the logins and offer `--invite`. `EDITED BY`, `WRONG NAME`, `CHECK` → report, change nothing. `GONE` → report, change nothing until the user says.
  - A fetch failure stops the check and is reported. Never tally without it on a review that has `issueUrl`.
- [ ] **Step 3: Phase C.** The fresh read before the final tally includes the GitHub fetch and `github` run.
- [ ] **Step 4: Arguments.** `argument-hint` becomes `<issue-number> [--answers | --final | --invite <login> [--name <first name>] | --revoke <login>]`. `--invite`: the collaborator check in a private repo, then `build.mjs invite`, rebuild, republish to the same link. `--revoke`: `build.mjs revoke`, rebuild, republish. If the page holds that reviewer's record, say so and ask before deleting it with `ArtifactData`.
- [ ] **Step 5: "Mistakes" table**, two rows: "Count a comment from someone not on the review because their answer looks reasonable" → "Report it and offer --invite. Only a WRITE file goes to the page." and "Fix a reviewer's comment, or ask a maintainer to" → "An edit by anyone but the author stops the comment counting. Ask the reviewer to comment again."
- [ ] **Step 6:** Run `scripts/check`. Expected: all `ok`. Read SKILL.md top to bottom once for steps that now contradict each other.
- [ ] **Step 7: Walk the runbook**, steps 3-7 of the spec, on a public test repo under kurisu1024, then a private one. Record each step's result in the PR body.
- [ ] **Step 8: Commit** `Design review skill: GitHub answers, invite and revoke, private-repo warning`.

**PR 3 = Task 5.** Branch `github-answers-skill`, on top of PR 2. Ask before pushing. Bump `.claude-plugin/plugin.json` to `0.2.0` in this PR.
