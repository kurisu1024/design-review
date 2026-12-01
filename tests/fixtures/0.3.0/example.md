The core of the design is right and we would keep it. One part needs to change before any code, because it does not match how visits are saved today. One more is a choice for Sam, with options.

## Plan

1. Alex answers each card and submits.
2. Sam answers each card and submits. Cards where the two differ show as not agreed.
3. We go back and forth on the cards that are not agreed until every card is agreed.
4. We write the final design. Building starts only after both approve it and the pull request split.

No code has been written.

## What we would keep as designed

Every reviewer agreed on these. None of the changes below touch them.

- Every change to stock is a row in an append-only ledger.
- Usage is never blocked. A negative balance shows up as something to fix.

## What the code check changed

We checked each statement the design makes about today's code. These do not hold.

| The design assumes | What the code does today |
| --- | --- |
| A dose row is a stable record to post from. | Saving a visit on the web deletes every dose row and writes new ones with new ids. |

## Changes we recommend

Each card shows what the design says, what we found, and what we propose.

### C1. Post usage per visit, when the visit completes

- **The design:** Each dose row posts when the row is written, keyed on that row's id.
- **What we found:** Dose rows are rewritten on every web save. One edit would reverse and repost every dose.
- **Example:** A dose is edited from 12 oz to 10 oz. As designed the ledger holds −12, +12 and −10, and a usage report shows 22 oz used.
- **Proposed:** One posting per visit and product. It posts when the visit completes, and again if the visit is edited later.
- **Options:**
  - **Accept the change.** **(Recommended)**
  - **Keep as designed.** Needs the visit save path rebuilt first so dose rows stop changing.
  - **Discuss.**
- **Review vote:** 5 of 5 for the change.

## Decisions for Sam

These are real choices. The design's own answer is always one of the options.

### D1. Does the first release need dollars?

- **The design:** One moving average cost per product. Stock value is reported in dollars from the start.
- **What we found:** The quantity rules are sound. The dollar rules give wrong values in four ordinary cases.
- **Options:**
  - **A. Quantities first.** Record the price on every receipt. No dollar reports until release two. **(Recommended)**
  - **B. Dollars from day one, with three added rules.**
  - **C. As designed.** No reviewer supports this.
- **Review vote:** 3 for A, 2 for B. The disagreement is about timing, not about which rules are right.

## Proposed releases and pull requests

This assumes the recommended option on every card. Every pull request merges dark behind the `inventory` flag.

| PR | What is in it | What people see once it merges | Runbook steps |
| --- | --- | --- | --- |
| 1 | Tables and the posting function. | Nothing. No screen calls it yet. | none |
| 2 | Office screens: receive, transfer, count. | The office can enter stock. | 1, 2 |

## Runbook

A first draft of the steps to switch one organization on, numbered to match the table above.

1. Turn the flag on for the organization. Confirm other organizations see no change.
2. Receive ten jugs at the yard. Check the yard's on-hand rises by ten.

## How this was reviewed

One researcher wrote a sourced report. Four reviewers read the design without seeing each other's work, with a cross-model reviewer as a fifth seat. A separate check compared the design's claims with the code. In a second round each reviewer read the others' findings and voted on the disputed points.

Minds changed in the debate. The architect moved from B to A on dollars.

<details><summary>What we could not verify</summary>

- Nothing was run. No tests, no database queries, no measurements.
- We do not know how many organizations use the old inventory numbers.

</details>
