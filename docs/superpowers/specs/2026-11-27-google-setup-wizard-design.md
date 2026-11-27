# Google setup wizard: design

Date: 2026-11-27. Status: draft, second in line. The GitHub save path (its own design) is built first; this wizard follows, for Google Workspace teams.

## Why

The plugin's optional Google save path lets reviewers submit answers without a Claude invite. Setting it up today is a ten-minute manual guide (`skills/design-review/google/setup.md`): make a Sheet, paste a script, run it, copy a key out of a log, publish two web apps by hand, and write three settings files.

The plugin is going public. Each person who installs it sets up their own Sheet, under their own Google account. A ten-minute copy-and-paste guide is where most of them would give up. The wizard does that work for them and stops only where Google requires a person to click.

## Goals

- Works for owners and reviewers in the same Google Workspace. Personal Gmail accounts are not supported.
- One command, run after the normal plugin install, takes a user from nothing to a working Google save path.
- It stops only for what Google will not let a tool do: signing in, turning on the Apps Script API setting, and any consent screen.
- Running it again is safe. It picks up where it stopped, or confirms that everything already works.
- The same command updates the script in place when a plugin update changes it. The two web addresses do not change.
- When Google's command-line tool cannot be used (an admin blocks it, or Node is too old), it falls back to a guided manual path and still saves the files for the user.

## Non-goals

- Nothing runs at plugin install time. Claude plugins cannot do that, and most users never need Google saving.
- No separate installer package.
- No automation of Google consent screens, the Apps Script API setting, or admin allow-listing.
- No deleting Sheets, tabs, rows or deployments. Retiring a setup stays manual.
- No support for more than one Sheet per user.

## Anti-goals (a failure even if it works)

- The watch key appears in a chat, a log, a command line, a commit, or anything the wizard prints.
- The tool types a password, a sign-in code, or presses Allow.
- A rerun creates a second Sheet, a second script, or new web addresses when the old ones still work.
- A user ends up with a half-done setup and no clear next step.

## Constraints

- Google's command-line tool for Apps Script is clasp (`@google/clasp`). Version 3 needs Node 22 or later. It is run through `npx` with a pinned major version, so nothing is installed globally.
- clasp needs the user to turn on "Google Apps Script API" at script.google.com/home/usersettings. No tool can do that.
- `clasp run` (running a function from the command line) needs the user's own Google Cloud project and OAuth client. The wizard must not need it. So the one-time `setup()` run in the editor goes away (see Watch key).
- A web app's access setting comes from the script's manifest (`appsscript.json`, `webapp.access`): `MYSELF`, `DOMAIN`, `ANYONE` (any signed-in Google user) or `ANYONE_ANONYMOUS`.
- `DOMAIN` only means something for a Google Workspace account. A personal Gmail account has no domain.
- The Claude agent's shell has no keyboard input. A wizard that waits for typed answers would hang there.

## Approaches considered

- **A. A setup command inside the plugin (chosen).** Install stays the normal one command. A setup command does the Google part. Chosen because plugins cannot run at install time, and people who never use Google saving are never asked for Google access.
- **B. Its own installer package** that installs the plugin and then sets up Google. One command, but a second thing to publish and maintain, and every installer would be asked for Google access.
- **C. Guided by hand.** No Google tool: the wizard opens each Google page and the user pastes back what it shows. Works when admins block clasp, but stays at about eight clicks and pastes. Kept as A's fallback, not as the main path.

## The design

### How it is run

- A plugin command, `/design-review:setup-google`. Its instructions tell the agent to run the wizard script and relay each stop to the user.
- The wizard is a Node script in the plugin, `skills/design-review/google/setup.mjs`. A user can also run it straight from a terminal.
- It never waits for typed input. Each run does every step it can, then either finishes or stops with one line starting `NEXT:` that says exactly what the person must do, and exits. Running it again continues from there. This works the same for the agent and in a terminal.
- Exit codes: 0 done, 2 waiting on the person (a `NEXT:` line was printed), 1 failed (an error line was printed).

### Where it keeps things

Everything goes in the existing settings folder, `<google>` (`$DESIGN_REVIEW_GOOGLE_DIR`, else `$DESIGN_REVIEW_HOME/google`, else `~/.design-review/google`), which `sync.py` and `watch.py` already read:

| File | Holds | New? |
|---|---|---|
| `submit-url.txt` | the Submit web address | same as today |
| `watch-url.txt` | the Watch web address | same as today |
| `watch-key.local.txt` | the watch key, mode 600 | same as today |
| `setup-state.json` | Sheet id and address, script id, both deployment ids, the Code.gs hash it last pushed | new |
| `script/` | the clasp project folder: `.clasp.json`, `Code.gs`, `Key.gs`, `appsscript.json` | new |

`submit-url.txt` and `watch-url.txt` are written last, only after the final check passes. Their presence keeps meaning "set up and working", which the design-review skill already relies on.

### The steps

Each run walks these in order. A step that is already done is checked and skipped.

1. **Node.** Node 22 or later, else switch to the manual path (below).
2. **Signed in.** Ask clasp who is signed in. If nobody is: `NEXT: run npx @google/clasp@3 login in a terminal and approve in the browser.` The person runs that themselves. The agent never runs `login`.
3. **Confirm the account.** Before anything is made in Google, stop once: `NEXT: this will make the Sheet and two web apps in <account>. Run again with --yes to go ahead.` A wrong account caught here costs nothing. A wrong account caught later means deleting things by hand. (Builder check, decided by Claude.)
4. **Workspace only.** Submit is always open to accounts in the owner's Google Workspace (`DOMAIN`), and to no one else. Google gives a script run as its owner the reviewer's email only when both are in the same Workspace, and the script needs that email to know who saved. If the signed-in account is a personal Gmail account, stop for good: `Google saving needs a Google Workspace account. Reviewers can still save through the page with a Claude invite, or send Copy answers.` (Decided by Chris, 2026-11-27.)
5. **Make the Sheet and its script.** `clasp create-script --type sheets --title "Design review answers"` in `<google>/script/`. If clasp says the Apps Script API is off: `NEXT: turn on Google Apps Script API at https://script.google.com/home/usersettings, then run this again.`
6. **Watch key.** If `watch-key.local.txt` is missing, make 32 random bytes as hex, write the file with mode 600. Write `Key.gs` holding only the key's SHA-256: `const WATCH_KEY_SHA256 = '<hex>';`.
7. **Push the code.** Copy the plugin's `Code.gs` into the script folder and push it with `Key.gs` and the manifest.
8. **Two web apps.** Push the manifest with `webapp.access` set to `DOMAIN` and `executeAs: USER_DEPLOYING`, then create the deployment "Submit". Push it again with `ANYONE_ANONYMOUS`, then create "Watch". Each deployment is pinned to its own version, and so keeps its own access setting. Save both deployment ids and addresses in the state file.
9. **Check.** Call the Watch address with the key. A JSON answer with `rows: 0` (or more) passes. If Google answers with a sign-in or consent page instead: `NEXT: open <the Submit address> in your browser, signed in as <account>, and press Allow. Then run this again.` The state file records that this was asked. If the next run still gets a sign-in page, the Workspace admin most likely blocks web apps open to anyone. Then stop for good with a plain message: the watcher cannot work on this account, and reviewers should save through the page or use Copy answers. Never send the person to press Allow a second time. If the key is refused, stop and say so. (Builder check, decided by Claude.)
10. **Finish.** Write `submit-url.txt` and `watch-url.txt`. Print the Sheet's address, who can press Submit (people in this Workspace), and the two limits that matter: the watcher runs only while a session keeps it going, and anyone with both the watch address and the key can read reviewers' names, picks and notes.

### Watch key change to Code.gs

Today the script makes the key itself in `setup()` and stores it in a script property, which needs a run in the editor. Instead:

- The wizard makes the key. The script holds only its SHA-256, in `Key.gs`.
- `watch_()` hashes the key it is sent and compares it with `WATCH_KEY_SHA256`. A wrong or missing key gets the same empty answer as today.
- `setup()` and the script property go away. There are no existing setups to migrate.
- Anyone who can edit the Sheet can read `Key.gs`. They see only the hash, which does not give them the key.

### Updating

`setup.mjs --update`: if the plugin's `Code.gs` differs from the hash in the state file, push it and move both deployments to the new code, each with its own manifest, using `update-deployment` with the saved ids. The addresses stay the same. Then run the check. The command's instructions tell the agent to run this after a plugin update. The design-review skill runs `setup.mjs --check` before it uses the Google path, and tells the user to run the update when the script is out of date.

`--check` works the same for a wizard setup and a manual one: the Watch address must answer with the key. It reports "out of date" when the plugin's `Code.gs` differs from the one last pushed or handed out, and that only warns. It never blocks the Google path, because an older script keeps working until a change to what the page sends. (Builder check, decided by Claude.)

### Manual fallback (approach C)

Used when Node is too old, clasp is blocked, or the user passes `--manual`. It is the same resumable script with different steps:

1. Make the key and print the Sheet-making steps, with the exact `Key.gs` line to paste. The key itself is never printed: the line holds only the hash.
2. `NEXT:` paste the Submit address into `<google>/submit-url.txt` and the Watch address into `<google>/watch-url.txt`, then run this again.
3. On the next run, check the addresses are https and end in `/exec`, then run the same check as the wizard's check step.

The manual path saves the hash of the `Code.gs` it handed out in the state file, so `--check` can tell when it is out of date. On a manual setup, `--update` prints the re-paste steps instead of pushing.

`setup.md` becomes: run the setup command, plus this fallback written out for a person.

### What the setup command and docs change

- New `commands/setup-google.md` in the plugin.
- `SKILL.md`: the Google path points to the setup command instead of `setup.md`.
- `setup.md`: rewritten around the command, with the manual fallback.
- `README.md`: one line under "Saving answers without a Claude invite".

### Testing

- Automated, with no Google contact: the step logic runs against a fake `clasp` (a small script named by a `CLASP` environment variable) that records calls and plays back canned answers. Cases:
  - a fresh run stops at sign-in,
  - an Apps Script API error gives that `NEXT:`,
  - a full run writes all files with mode 600 on the key,
  - a rerun on a finished setup changes nothing,
  - `--update` keeps the deployment ids,
  - a consent page at the check gives that `NEXT:`,
  - the key never appears in anything printed.
- The `Code.gs` key check runs as a unit test in Node with the Apps Script calls stubbed.
- By hand, once, on Chris's Workspace account: a full run from nothing, a rerun, and an `--update`. Then submit from a real review page and see the row reach the page through the watcher.

## Unproven, to settle first

These two are the first task of the plan, as a throwaway test on Chris's account, before anything else is built:

1. **Two deployments with different access from one script.** The design assumes each deployment keeps the access setting of the version it is pinned to. If it does not, the fallback is a second script bound to the same Sheet (`clasp create-script --parentId <sheet id>`), one for Submit and one for Watch.
2. **Consent after deploying from the command line.** Whether the owner must open the web app once and press Allow before it answers. The design handles both outcomes. The test decides whether the `NEXT:` in the check step is the normal path or a rare one.

## Left to the builder

- Wording of `NEXT:` lines and the summary, following the plugin's plain style.
- How the fake clasp is built and how canned answers are stored.
- How Workspace vs gmail.com is detected from the signed-in account for the access default.
- The exact pinned clasp version.
