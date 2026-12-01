# design-review

A Claude Code plugin that reviews a design before any code is written. It works in three phases.

1. **Council.** A researcher and a code check run first. The code check tests every claim the design makes about today's code. Then a council of agents reviews the design blind, and argues in a second round. An optional cross-model seat runs through the Codex CLI.
2. **People.** The findings become a review page, published as a Claude artifact. The design's author and the other reviewers answer each card on the page. The skill tallies the answers and reworks the cards that are not agreed. A card is agreed only when everyone picks the same option. Nobody is outvoted.
3. **Final.** Once every card is agreed, the skill writes the final design and, on your yes, one sub-issue per pull request.

Nothing reaches GitHub without your yes for that exact write.

The review page asks who you are on the first visit and opens on the problem and the proposal. Each card says which part of the proposal it is about. The page shows each person's part, and has Start, Decisions and Screens tabs, a Mock-up tab when the review has a guided mock-up, and a Comments tab. Reviewers can mark spots on the mock-up and the pictures, and other people's picks stay hidden until everyone has submitted. A bar stays at the bottom of the window for Previous, Next, Submit and Copy.

## Install

```bash
claude plugin marketplace add kurisu1024/design-review
claude plugin install design-review@design-review
```

Then ask for a design review of an issue, or run `/design-review:design-review <issue#>`.

## Needs

- `gh`, signed in, for reading and commenting on issues.
- `node` 18 or later, to build the page.
- `python3`, only for the optional Google save path.
- The Codex CLI, only for the cross-model seat. Without it, the council runs without that seat and says so.

## Where review files live

Each review's files go in `~/.design-review/reviews/<repo>-issue-<N>/`, outside every repo. Set `DESIGN_REVIEW_HOME` to move that folder. If you make it a git repository, the skill commits to it at the end of each phase and never commits a file with `.local.` in its name.

## Saving answers without a Claude invite

**GitHub, nothing to set up.** Every review starts from a GitHub issue. A reviewer with only a GitHub account opens the page, presses **Submit on GitHub**, and pastes the comment on the issue. Only comments from the reviewers' own GitHub logins count. Add or remove a reviewer with `--invite <login>` and `--revoke <login>`. For a design in a private repo, the skill warns before you share the page to the web.

**Google, for Workspace teams.** Optional. Reviewers can save through a Google Sheet in your Google Workspace instead. The one-time setup is in [`skills/design-review/google/setup.md`](skills/design-review/google/setup.md).

## Tests

```bash
scripts/check
```

Needs `node`, `python3`, `jq` and `perl`.
