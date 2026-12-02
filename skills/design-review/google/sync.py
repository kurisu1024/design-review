#!/usr/bin/env python3
"""Turns a design review's Google Sheet rows into the records the review page reads.

For each reviewer's row it checks the answers against the review, with no judgment:
  - the name is on the review's reviewer list, and only one row uses it
  - every answered card is in the review
  - every pick is one of that card's options, or empty
  - every answer names a version of the card that exists
  - an answer under a screen's id is a note of at most 4,000 characters, with no pick, at version 1
  - SYS1, the save times a page from 0.4.0 sends first, can be read; the times of ids this review lacks are dropped,
    and a row with SYS1 holds an answer or a time
  - in a review that takes pins, a pin (pins.py beside this file) has no pick, version 1 and a last line that can be
    read. One that fails is set aside with its time, so a good copy already saved stays, and refuses nothing: a
    CHECK PIN line says which and why, and <out>/aside.json keeps it for build --aside

A row that passes is merged (merge.py beside this file) into the record the page holds, read from --page, and the
record this sync wrote before, at the time the row was saved: the later edit of each answer wins, so a second
browser's row or a newer paste is not lost. A row without SYS1 comes from a page built before 0.4.0 and replaces the
record, unless the record is newer. The result becomes <out>/<name>.json, ready to be written to the page as it is,
and a WRITE line is printed, or a KEEP line when the page already has these answers. A row that fails any check is
not turned into a record: a CHECK line says why, and the row is saved as <out>/check-row-<n>.json for a person or an
agent to look at. A reviewer whose row has gone prints a GONE line.

Nothing a reviewer typed is printed: lines carry the review, a cleaned name, card ids and reasons only.

The watch address and the watch key are the user's own and are never in the repo. They are read from
$DESIGN_REVIEW_GOOGLE_DIR, else $DESIGN_REVIEW_HOME/google/, else ~/.design-review/google/ (watch-url.txt and
watch-key.local.txt). setup.md beside this file says how
they get there.

Usage: sync.py <review.json> [--out <dir>] [--all] [--page <answers dir>]
  --all    print a WRITE or KEEP line for every clean row, not only the ones that changed since the last run
  --page   the page's records, as ArtifactData saved them: <dir>/reviewers/<name>.json or <dir>/<name>.json.
           A folder that does not exist, or a record file that cannot be read as a record, stops the run before
           anything is written: read as no record, the next write would replace that person's answers.
"""
import copy, hashlib, json, os, re, sys, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:  # python3 -I leaves the script's folder off the path
    sys.path.insert(0, HERE)
import merge
import pins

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
    """Screen ids. A screen takes a note, never a pick, and its note is stored under its id like a card's answer. In a
    review with comments a person's general comment, GEN1, is kept the same way."""
    return {s["id"] for s in (review.get("screens") or {}).get("items", [])} | ({"GEN1"} if review.get("comments") is True else set())


def pin_fault(a):
    """Why a pin's entry is set aside, or ''. One with no note is a clear."""
    pick, note, rev = a.get("pick", ""), a.get("note", ""), a.get("rev", 1)
    if pick:
        return "it has a pick"
    if rev != 1 or isinstance(rev, bool):
        return "its version is not 1"
    return "its last line can't be read" if note != "" and pins.read(note) is None else ""


def check(review, people, aside=None):
    """Returns (records, problems, notes). records: slug -> record. problems and notes: row number -> list of text.
    aside, when given, gets row number -> list of (pin id, why) for the pins set aside."""
    cards = cards_of(review)
    screens = screens_of(review)
    takes_pins = review.get("pins") is True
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
        doc, timed, ours = {}, merge.read_times(answers), []
        bad_pins = {}
        for i in sorted(answers):
            fault = pin_fault(answers[i] if isinstance(answers[i], dict) else {"rev": 0}) if takes_pins and pins.is_pin(i) else ""
            if fault:
                bad_pins[i] = fault
        if bad_pins and aside is not None and key in listed and uses[key] == 1:
            aside[n] = [(i, bad_pins[i]) for i in sorted(bad_pins)]
        if timed is False:
            bad.append("SYS1: the save times could not be read")
        elif timed:  # first, with the times of this review's ids only: a card the review no longer has refuses nothing
            ours = [i for i in sorted(timed["times"]) if i in cards or i in screens or (takes_pins and pins.is_pin(i) and i not in bad_pins)]
            doc["SYS1"] = {"pick": "", "note": merge.pack_times(timed["browser"], dict((i, timed["times"][i]) for i in ours)), "rev": 1}
        for card_id in sorted(answers):
            if card_id == "SYS1":
                continue
            a = answers[card_id] if isinstance(answers[card_id], dict) else {}
            if takes_pins and pins.is_pin(card_id):
                if card_id not in bad_pins and a.get("note"):
                    doc[card_id] = {"pick": "", "note": a["note"], "rev": 1}
                continue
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
        if timed and not bad and not ours and not any(merge.has_content(a) for i, a in doc.items() if i != "SYS1"):
            bad.append("the row holds no answers")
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


class PageError(Exception):
    """The --page folder or a record in it cannot be read. The text names the path, never its contents."""


def page_record(page, key):
    """The record the page holds for this reviewer, from <page>/reviewers/<key>.json or <page>/<key>.json, or None
    when neither file is there. The record may be wrapped in "data" or "fields", as ArtifactData saves it. A record
    whose name is not this key is refused: it would be merged into another person's answers."""
    for path in (os.path.join(page, "reviewers", key + ".json"), os.path.join(page, key + ".json")):
        if os.path.exists(path):
            try:
                v = json.load(open(path))
            except ValueError:
                v = None
            r = (v.get("data") or v.get("fields") or v) if isinstance(v, dict) else None
            if not isinstance(r, dict) or not isinstance(r.get("answers"), dict):
                raise PageError("%s cannot be read as a reviewer's record. Nothing was written." % path)
            if slug(r.get("name")) != key:
                raise PageError("%s holds another reviewer's record: the name in it is not this file's. Nothing was written." % path)
            return r
    return None


def fold_held(saved, held):
    """Folds the record this sync wrote before into the page's. It is a saved copy, so unlike a row its times are
    never lowered to its submittedAt. Otherwise merge.merge_record's rule: held older than the page's record leaves
    that unchanged when either has no SYS1, and submittedAt and enteredBy come from the later record, held on a tie."""
    if not isinstance(saved, dict):
        return copy.deepcopy(held)
    saved_at, held_at = merge.time_of(saved.get("submittedAt")), merge.time_of(held.get("submittedAt"))
    held_times = merge.read_times(held.get("answers"))
    if held_at < saved_at and (held_times is None or (held_times and merge.read_times(saved.get("answers")) is None)):
        return copy.deepcopy(saved)
    out = copy.deepcopy(held)
    out["answers"] = merge.merge_answers(saved.get("answers"), held.get("answers"), 0)
    if saved_at > held_at:
        for field in ("submittedAt", "enteredBy"):
            if field in saved:
                out[field] = saved[field]
            else:
                out.pop(field, None)
    return out


def same_answers(x, y):
    """Every answer and every save time equal, whichever browser saved them last."""
    def flat(a):
        a = a if isinstance(a, dict) else {}
        t = merge.read_times(a)
        return (sorted(t["times"].items()) if t else [],
                [(i, (a[i] or {}).get("pick") or "", (a[i] or {}).get("note") or "", (a[i] or {}).get("rev"))
                 for i in sorted(a) if i != "SYS1"])
    return flat(x) == flat(y)


def ordered(x):
    """Keys sorted, as 0.3.0 wrote them, but SYS1 first: the Google script keeps the first 200 answers."""
    if isinstance(x, dict):
        return dict((k, ordered(x[k])) for k in sorted(x, key=lambda k: (k != "SYS1", k)))
    if isinstance(x, list):
        return [ordered(v) for v in x]
    return x


def keep_aside(out, found):
    """Keeps which pins were set aside for these people (key -> ids) in <out>/aside.json. No ids takes a person out, and
    a folder where nothing was ever set aside gets no file."""
    path = os.path.join(out, "aside.json")
    held = {}
    if os.path.exists(path):
        try:
            held = json.load(open(path))
        except ValueError:
            held = {}
        held = held if isinstance(held, dict) else {}
    elif not any(found.values()):
        return
    for key in found:
        if found[key]:
            held[key] = found[key]
        else:
            held.pop(key, None)
    open(path, "w").write(json.dumps(held, indent=2, sort_keys=True) + "\n")


def run(review_path, out=None, everything=False, people=None, page=None):
    """Checks the rows and writes the record files. Each record folds the page's record (from page), the one this sync
    wrote before, then the row, at the time it was saved. Returns the lines to print."""
    review = json.load(open(review_path))
    review_id = review["id"]
    if page and not os.path.isdir(page):
        raise PageError("the --page folder %s does not exist. Nothing was written." % page)
    out = out or os.path.join(os.path.dirname(os.path.abspath(review_path)), "sync-" + review_id)
    os.makedirs(out, exist_ok=True)
    if people is None:
        people = fetch(review_id)
    aside = {}
    records, problems, notes = check(review, people, aside)
    mine_of = dict((key, page_record(page, key) if page else None) for key in records)
    state_path = os.path.join(out, "state.json")
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}
    lines = []
    row_of = {slug(p.get("name")): n for n, p in enumerate(people, 1)}
    for key in sorted(records):
        path = os.path.join(out, key + ".json")
        mine = mine_of[key]
        record = mine
        if os.path.exists(path):
            record = fold_held(record, json.load(open(path)))
        record = merge.merge_record(record, records[key])
        text = json.dumps(ordered(record), indent=2, ensure_ascii=False)
        mark = hashlib.sha256(text.encode("utf-8")).hexdigest()
        if everything or state.get(key) != mark or not os.path.exists(path):
            open(path, "w").write(text + "\n")
            if mine is not None and same_answers(record.get("answers"), mine.get("answers")):
                lines.append("KEEP %s %s: the page already has these answers" % (review_id, key))
            else:
                extra = "".join(" (" + t + ")" for t in notes.get(row_of.get(key), []))
                lines.append("WRITE %s %s %s%s" % (review_id, key, path, extra))
        state[key] = mark
    if review.get("pins") is True:
        keep_aside(out, dict((slug(p.get("name")), [i for i, _ in aside.get(n, [])]) for n, p in enumerate(people, 1)
                             if n in aside or n not in problems))
        for n, p in enumerate(people, 1):
            tag = "check-pin-" + slug(p.get("name"))
            mark = hashlib.sha256(json.dumps([[i, why, p["answers"][i]] for i, why in aside.get(n, [])], sort_keys=True).encode("utf-8")).hexdigest() if n in aside else None
            if n in aside and (everything or state.get(tag) != mark):
                lines.extend("CHECK PIN %s %s %s: %s" % (review_id, slug(p.get("name")), i, why) for i, why in aside[n])
            if mark:
                state[tag] = mark
            elif n not in problems:
                state.pop(tag, None)
    for n in sorted(problems):
        path = os.path.join(out, "check-row-%d.json" % n)
        open(path, "w").write(json.dumps(people[n - 1], indent=2, ensure_ascii=False) + "\n")
        mark = hashlib.sha256(open(path, "rb").read()).hexdigest()
        tag = "check-row-%d" % n
        if everything or state.get(tag) != mark:
            lines.append("CHECK %s row %d name=%s: %s. Row saved as %s" % (review_id, n, clean(people[n - 1].get("name")), "; ".join(problems[n]), path))
        state[tag] = mark
    for key in sorted(k for k in state if not k.startswith(("check-row-", "check-pin-")) and k not in records):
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
    page = args[args.index("--page") + 1] if "--page" in args else None
    try:
        lines = run(args[0], out, "--all" in args, page=page)
    except (SettingsError, PageError) as err:
        sys.exit("design-review google: %s" % err)
    for line in lines:
        print(line, flush=True)
