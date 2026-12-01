# Saving review answers through Google: one-time setup

This is for a person. It takes about ten minutes, once. After it, any review page can let a reviewer press Submit without a Claude invite: their answers land in one Google Sheet, under their own work Google account.

**What an agent may and may not do here.** Every click on a Google permission screen is yours: choosing the account, "Review permissions", "Allow". An agent never types a password or a sign-in code, and never presses Allow for you. The watch key in step 3 is a secret: put it in its file yourself, and do not paste it into a chat.

## What you end up with

| Thing | What it is | Who can use it |
|---|---|---|
| One Google Sheet | Where answers are saved. One tab per review, one row per Google account | You, and whoever you share the Sheet with |
| The submit address | Where a review page sends a reviewer's answers | Only people signed in to an account in your Google Workspace |
| The watch address | Where the watcher asks what has been saved | Anyone on the internet, but it answers only to a caller that also has the watch key |
| The watch key | The secret that goes with the watch address | You. It lives in one file on your machine |

Know this before you start: someone holding both the watch address and the watch key can list the live reviews and read every reviewer's name, picks and notes. They cannot read an email address and cannot save or change anything. Keep the key on your machine.

## 1. Make the Sheet and paste the script

1. In the shared Google Workspace, make a new Google Sheet. Name it something like "Design review answers". Keep it private to you; reviewers do not need to open it.
2. In the Sheet: **Extensions > Apps Script**. A script editor opens with a file named `Code.gs`.
3. Delete what is in `Code.gs`. Paste all of `Code.gs` from this folder. Save.

The first line of the script, `@OnlyCurrentDoc`, limits it to this one Sheet. It cannot read or change any other file in your Drive.

## 2. Run setup once

1. In the script editor's toolbar, choose the function **setup** and press **Run**.
2. Google asks for permission. These clicks are yours: **Review permissions**, pick your work account, **Allow**.
3. Open the **Execution log**. It shows the Sheet's address and a line starting `Watch key:`. Leave the log open for step 4.

Running `setup` again later prints the same key. It does not make a new one.

## 3. Make the two deployments

Both are **Deploy > New deployment**, type **Web app**, **Execute as: Me**. Only "Who has access" differs. Each one asks you to authorize once more; those clicks are yours too.

| Deployment | Description to type | Who has access | Its web app address is the |
|---|---|---|---|
| First | Submit | **Anyone within** your organization | submit address |
| Second | Watch | **Anyone** | watch address |

For the second, choose **Anyone**, not "Anyone with a Google account": the watcher is a script and is not signed in. Copy each web app address when Google shows it. Both end in `/exec`.

If "Anyone" is not offered, your Workspace administrator has turned off sharing outside the organization. Then the watcher cannot work. Stop here and use the page's ordinary saving and Copy answers.

## 4. Put the two addresses and the key on your machine

They go outside every repo, in `~/.design-review/google/` (or `$DESIGN_REVIEW_HOME/google/`, or the folder `$DESIGN_REVIEW_GOOGLE_DIR` names):

```bash
mkdir -p ~/.design-review/google
```

Make these files in that folder, with a text editor, one line each:

| File | Holds |
|---|---|
| `submit-url.txt` | The first deployment's address |
| `watch-url.txt` | The second deployment's address |
| `watch-key.local.txt` | The watch key from the Execution log |

The key's file name has `.local.` in it on purpose: if you keep `~/.design-review` in git, the skill's save never commits a file named like that, so the key stays out of its history and out of any backup of it. Keep that exact name. Then make it readable only by you:

```bash
chmod 600 ~/.design-review/google/watch-key.local.txt
```

The fourth file there, `reviews.json`, is the list of live reviews. The design-review skill adds and removes entries; you do not need to make it. Its shape:

```json
{ "myapp-issue-1234": { "review": "../reviews/myapp-issue-1234/review.json", "page": "https://<the page's address>" } }
```

`review` is the path to that review's `review.json`, absolute or relative to this folder.

## 5. Check it

Open the submit address in a browser where you are signed in to your work account. It should show a page saying "Design review answers. Nothing was sent just now." and "Script version 0.4.0." Then ask the agent to run the watcher (`python3 <skill folder>/google/watch.py`). With no reviews yet it prints nothing and keeps running; a wrong address or key prints `WATCH FAILING` after two minutes.

## Day to day

- **Reviewers** need the page link and to be signed in to their work Google account in that browser. Submit opens a Google tab that says Saved. A reviewer signed in to a personal account, or to none, gets "Not saved".
- **A second Submit** from the same account, under the same name, is joined into that account's row: each card keeps its latest edit, so answers from a second browser add to the first. Under another name it replaces the row. So does a Submit from a page built before 0.4.0.
- **When a review is finished**, delete its tab in the Sheet. The script never deletes a row or a tab, and it stops making new tabs at 40.
- **The watcher** runs only while a session keeps it running and the computer is awake. Nothing is lost while it is off: the rows stay in the Sheet and are picked up at the next run.
- **Very long notes** do not fit: the answers travel in the link, which has a length limit. The page says so, and the reviewer uses Copy answers instead.

## Updating to 0.4.0

Version 0.4.0 of the script joins a second browser's answers into the reviewer's row instead of replacing it. Updating keeps both addresses, so pages already sent out keep working.

1. Open the Sheet, then **Extensions > Apps Script**.
2. Delete what is in `Code.gs`. Paste all of `Code.gs` from this folder. Save.
3. **Deploy > Manage deployments**. Edit **each** of the two deployments (Submit and Watch): press the pencil, set Version to **New version**, and press **Deploy**. If Google asks for permission again, those clicks are yours.
4. Never use **Deploy > New deployment** for this. It makes a new address, and pages and the watcher would still use the old one.
5. Open the submit address in a browser where you are signed in to your work account. It should say "Script version 0.4.0."
6. Ask the agent to stop the watcher and start it again.

Version 0.7.0 of the plugin doesn't change the script, so it needs no update. Before the first page with spots or a Comments tab goes up, ask the agent to stop the watcher and start it again from 0.7.0. An older watcher refuses a whole row that has one, picks included.

A later version of `Code.gs` updates the same way.

## Starting over

To retire a key, delete the `WATCH_KEY` script property (Project Settings > Script properties), run `setup` again, and replace the contents of `watch-key.local.txt`. To switch the whole thing off, archive both deployments under Manage deployments.
