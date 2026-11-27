# Council: seats, briefs, the debate

Read this at stage 3. It holds what each seat is asked, how the cross-model seat is run, and the round-two format.

## Seats

Who votes: three or four lens seats from the table below, the cross-model seat when it runs, the researcher, and you as the architect. So a full council is seven or eight votes, and a vote line reads "6 of 7", never a fixed number.

Each lens seat is a fresh general-purpose agent. Pick the three or four lenses where this design carries the most risk; the contrarian is always one of them. Name the lenses you left out in `how.intro`.

| Seat | Always? | Lens |
|---|---|---|
| Contrarian | yes | Scope. What is the simplest thing that answers the problem statement? What can leave the first release? What is the cheapest way to find out the design is wrong? |
| Data and concurrency | when the design adds tables or writes | Org scoping on every table, keys, locks, what two writers do at once, what a replay does, migration safety. |
| Domain rules | when the design has rules that produce numbers or states | Work each rule through with small round numbers. Find the inputs that give a wrong or undefined result. |
| Field and surface | when a phone, an offline path or a customer-facing surface is involved | What the person in the field does, in order, with bad signal. What the phone must never decide. |
| Security and tenancy | when the design adds an endpoint, a permission or a message to a customer | Who can call it, who can see it, which gate a customer message passes first. |
| Cross-model | when the CLI is present | The whole design, cold, from a different model. |

You are the architect seat. Write your own review to `<ws>/peer-review-architect.md` before you read the others, so the council's findings do not become yours by default. The researcher writes no round-one review; the research report stands in for it.

## Round one brief

Every seat gets the same frame and its own lens. Give the seat the paths, not the pasted files.

```
You are the <lens> seat on a design review council. The design is <ws>/design.md. A check of the design's
claims against today's code is <ws>/code-check.md. Treat the author's design as intent: say what you would
keep as firmly as what you would change.

The repo is read-only for you: the one file you write is your review. Do not run tests, typechecks, builds,
servers or any database command. Do not read <ws>/council/ or any other reviewer's work. You may read the repo
to check a fact.

Write <ws>/council/seat-<lens>.md:
1. A ranked table of findings: severity (blocker, major, minor), one line each.
2. Each finding: what the design says, what goes wrong, a worked example with numbers or a concrete sequence,
   your evidence (file:line, or "derived from the design text", or "assumed"), and the change you propose.
3. What you would keep as designed, and why.
4. What you could not verify.
Mark each statement Derived or Assumed. Under 1,500 words.
```

## The cross-model seat

The cross-model seat is the Codex CLI. Use `codex` if it is on PATH. On a Mac where it is not, it may ship inside the ChatGPT app at `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`. `<codex>` below is whichever exists.

```bash
<codex> exec -s read-only -C <worktree> --color never -o <ws>/council/seat-cross-model.md "<the round one brief>" < <ws>/design.md > <ws>/council/cross-model-run.log 2>&1
```

Run it in the background; a pass takes a few minutes. The log's `session id:` line is needed for round two:

```bash
<codex> exec resume <session id> -o <ws>/council/round2-cross-model.md "Round two of the council: debate. Round one was blind; you may now read the other reviewers. Read <ws>/council/round2-brief.md and every seat-*.md beside it, then reply in the format the brief asks for. Do not edit any file." < /dev/null > <ws>/council/cross-model-run2.log 2>&1
```

A resumed run does not keep the read-only sandbox. Run `git status` when it finishes and say so if it changed anything.

If the binary is missing or the run fails, the council runs without that seat. Put "no cross-model reviewer took part" in `how.unverified`. Never write a seat's review yourself.

## Round two: the debate

Round one was blind. Round two is not. Write `<ws>/council/round2-brief.md`:

1. **Shared facts.** The code-check findings every seat must now argue from, numbered.
2. **Motions.** One per point where two seats disagreed or one seat stood alone. Each motion has lettered options, and each option names the seat that holds it:

```
**M1. Dollars in the first release.**
- (a) Quantity only. A nullable cost on receipts, no dollar reports until release two. (Contrarian, Cross-model)
- (b) Cost on every movement from day one. (Architect)
- (c) As designed, repaired. (Domain rules)
```

3. **Reply format.** A table: motion, vote, reason in at most three sentences, the strongest argument against the vote and the seat's answer to it, concede yes or no. Then at most five lines on anything in another seat's findings the seat believes is wrong, with the evidence. Under 500 words.

Resume each lens seat and the researcher with SendMessage to the same agent, so each keeps its first reading. The instruction is the same for all: read the brief and the other seats' files, reply in the brief's format, write `<ws>/council/round2-<lens>.md`. You vote too, in `<ws>/council/round2-architect.md`, and you may be moved.

## From votes to cards

- A motion every seat agrees on, or one the code check settles, becomes a **change** card. The vote line reads like "7 of 7 for the change."
- A motion that stays split becomes a **decide** card. Its options are the motion's options in plain words, the design's own answer among them. The vote line gives the count and one sentence for each side.
- Your recommendation on a decide card is the majority unless you can say in one sentence why not. Say it on the card.
- `how.votes` is the full table, one row per motion, one column per seat. `how.outro` says which votes moved in the debate and why.
- An option no seat supports still appears if it is the design's own answer. Say that no reviewer supports it.
