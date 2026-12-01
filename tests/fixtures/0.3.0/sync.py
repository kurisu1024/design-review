#!/usr/bin/env python3
"""Turns a design review's Google Sheet rows into the records the review page reads.

For each reviewer's row it checks the answers against the review, with no judgment:
  - the name is on the review's reviewer list, and only one row uses it
  - every answered card is in the review
  - every pick is one of that card's options, or empty
  - every answer names a version of the card that exists
  - an answer under a screen's id is a note of at most 4,000 characters, with no pick, at version 1

A row that passes becomes <out>/<name>.json, ready to be written to the page as it is, and a WRITE line is
printed. A row that fails any check is not turned into a record: a CHECK line says why, and the row is saved as
<out>/check-row-<n>.json for a person or an agent to look at. A reviewer whose row has gone prints a GONE line.

Nothing a reviewer typed is printed: lines carry the review, a cleaned name, card ids and reasons only.

The watch address and the watch key are the user's own and are never in the repo. They are read from
$DESIGN_REVIEW_GOOGLE_DIR, else $DESIGN_REVIEW_HOME/google/, else ~/.design-review/google/ (watch-url.txt and
watch-key.local.txt). setup.md beside this file says how
they get there.

Usage: sync.py <review.json> [--out <dir>] [--all]
  --all   print a WRITE line for every clean row, not only the ones that changed since the last run
"""
import hashlib, json, os, re, sys, urllib.parse, urllib.request

ENTERED_BY = "Sync script, from the Google Sheet row this reviewer saved"


def slug(name):
    """The page's own rule for a reviewer's record name."""
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", str(name or "").lower()))[:60]


def clean(name):
    """A name that is safe to print: letters, digits and a few marks, 40 characters at most."""
    return re.sub(r"[^A-Za-z0-9 ._'-]", "?", str(name or "").strip())[:40] or "(no name)"


def cards_of(review):
    out = {}
    for group in review.get("groups", []):
        for card in group.get("cards", []):
            out[card["id"]] = {"rev": int(card.get("rev", 1)), "values": {o["value"] for o in card.get("options", [])}}
    return out


def screens_of(review):
    """Screen ids. A screen takes a note, never a pick, and its note is stored under its id like a card's answer."""
    return {s["id"] for s in (review.get("screens") or {}).get("items", [])}


def check(review, people):
    """Returns (records, problems, notes). records: slug -> record. problems and notes: row number -> list of text."""
    cards = cards_of(review)
    screens = screens_of(review)
    listed = {slug(r) for r in review.get("reviewers", [])}
    uses = {}
    for p in people:
        uses[slug(p.get("name"))] = uses.get(slug(p.get("name")), 0) + 1
    records, problems, notes = {}, {}, {}
    for n, p in enumerate(people, 1):
        bad, older = [], []
        name = str(p.get("name") or "").strip()
        key = slug(name)
        if not key:
            bad.append("the row has no usable name")
        elif key not in listed:
            bad.append("the name is not on the reviewer list")
        if key and uses.get(key, 0) > 1:
            bad.append("%d rows use this name, so two accounts answered as the same person" % uses[key])
        answers = p.get("answers")
        if not isinstance(answers, dict) or not answers:
            bad.append("the answers could not be read")
            answers = {}
        doc = {}
        for card_id in sorted(answers):
            a = answers[card_id] if isinstance(answers[card_id], dict) else {}
            if card_id in screens:
                pick, note, rev = a.get("pick", ""), a.get("note", ""), a.get("rev", 1)
                if pick:
                    bad.append("screen %s has a pick; a screen takes a note only" % card_id)
                elif not isinstance(note, str) or len(note) > 4000:
                    bad.append("screen %s has a note that is not text or is over 4,000 characters" % card_id)
                elif rev != 1 or isinstance(rev, bool):
                    bad.append("screen %s is answered at a version other than 1" % card_id)
                elif note:
                    doc[card_id] = {"pick": "", "note": note, "rev": 1}
                continue
            card = cards.get(card_id)
            if card is None:
                bad.append("answers a card this review does not have (%s)" % clean(card_id))
                continue
            pick, note, rev = a.get("pick", ""), a.get("note", ""), a.get("rev", 1)
            if not isinstance(pick, str) or not isinstance(note, str):
                bad.append("card %s has a pick or note that is not text" % card_id)
                continue
            if pick and pick not in card["values"]:
                bad.append("card %s has a pick that is not one of its options" % card_id)
            if not isinstance(rev, int) or isinstance(rev, bool) or rev < 1 or rev > card["rev"]:
                bad.append("card %s is answered at a version the review does not have" % card_id)
            elif rev < card["rev"] and pick:
                older.append(card_id)
            doc[card_id] = {"pick": pick, "note": note, "rev": rev}
        if bad:
            problems[n] = bad
            continue
        records[key] = {"name": name, "submittedAt": p.get("savedAt"), "enteredBy": ENTERED_BY, "answers": doc}
        if older:
            notes[n] = ["answers an older version of: " + ", ".join(older)]
    return records, problems, notes


class SettingsError(Exception):
    """A setting is missing or unusable. The text names the file, never its contents."""


def settings_dir():
    """The user's own Google settings, outside the repo: $DESIGN_REVIEW_GOOGLE_DIR, else <home>/google/,
    where <home> is $DESIGN_REVIEW_HOME, else ~/.design-review."""
    override = os.environ.get("DESIGN_REVIEW_GOOGLE_DIR")
    if override:
        return override
    home = os.environ.get("DESIGN_REVIEW_HOME") or os.path.join(os.path.expanduser("~"), ".design-review")
    return os.path.join(home, "google")


def setting(name):
    """One settings file's text. Missing or empty stops the run, saying which file."""
    path = os.path.join(settings_dir(), name)
    try:
        text = open(path).read().strip()
    except OSError:
        text = ""
    if not text:
        raise SettingsError("%s is missing or empty. google/setup.md in the design-review skill says what goes there." % path)
    return text


def watch_address():
    """The watch address. It must be https: the watch key travels in the link."""
    url = setting("watch-url.txt")
    if not url.startswith("https://"):
        raise SettingsError("watch-url.txt in %s does not hold an https address" % settings_dir())
    return url


def live_reviews():
    """The live list: review id -> {"review": path to its review.json, "page": the page address}. No file means none."""
    path = os.path.join(settings_dir(), "reviews.json")
    if not os.path.exists(path):
        return {}
    try:
        listed = json.load(open(path))
    except ValueError:
        listed = None
    if not isinstance(listed, dict):
        raise SettingsError("reviews.json in %s is not valid JSON, or is not a list of reviews by id" % settings_dir())
    return listed


def fetch(review_id):
    url = watch_address()
    key = setting("watch-key.local.txt")
    query = urllib.parse.urlencode({"watch": "1", "key": key, "review": review_id})
    with urllib.request.urlopen(url + "?" + query, timeout=45) as r:
        data = json.loads(r.read().decode("utf-8"))
    if data.get("review") != review_id or not isinstance(data.get("people"), list):
        raise ValueError("the watch address did not return this review's rows")
    return data["people"]


def run(review_path, out=None, everything=False, people=None):
    """Checks the rows and writes the record files. Returns the lines to print."""
    review = json.load(open(review_path))
    review_id = review["id"]
    out = out or os.path.join(os.path.dirname(os.path.abspath(review_path)), "sync-" + review_id)
    os.makedirs(out, exist_ok=True)
    if people is None:
        people = fetch(review_id)
    records, problems, notes = check(review, people)
    state_path = os.path.join(out, "state.json")
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}
    lines = []
    row_of = {slug(p.get("name")): n for n, p in enumerate(people, 1)}
    for key in sorted(records):
        text = json.dumps(records[key], indent=2, ensure_ascii=False, sort_keys=True)
        mark = hashlib.sha256(text.encode("utf-8")).hexdigest()
        path = os.path.join(out, key + ".json")
        if everything or state.get(key) != mark or not os.path.exists(path):
            open(path, "w").write(text + "\n")
            extra = "".join(" (" + t + ")" for t in notes.get(row_of.get(key), []))
            lines.append("WRITE %s %s %s%s" % (review_id, key, path, extra))
        state[key] = mark
    for n in sorted(problems):
        path = os.path.join(out, "check-row-%d.json" % n)
        open(path, "w").write(json.dumps(people[n - 1], indent=2, ensure_ascii=False) + "\n")
        mark = hashlib.sha256(open(path, "rb").read()).hexdigest()
        tag = "check-row-%d" % n
        if everything or state.get(tag) != mark:
            lines.append("CHECK %s row %d name=%s: %s. Row saved as %s" % (review_id, n, clean(people[n - 1].get("name")), "; ".join(problems[n]), path))
        state[tag] = mark
    for key in sorted(k for k in state if not k.startswith("check-row-") and k not in records):
        lines.append("GONE %s %s: this reviewer's row is no longer a clean row in the Sheet, and the page still shows their record" % (review_id, key))
        del state[key]
    for tag in [k for k in state if k.startswith("check-row-") and int(k.rsplit("-", 1)[1]) not in problems]:
        del state[tag]
    open(state_path, "w").write(json.dumps(state, indent=2, sort_keys=True) + "\n")
    return lines


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        sys.exit(0)
    out = args[args.index("--out") + 1] if "--out" in args else None
    try:
        lines = run(args[0], out, "--all" in args)
    except SettingsError as err:
        sys.exit("design-review google: %s" % err)
    for line in lines:
        print(line, flush=True)
