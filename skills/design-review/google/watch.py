#!/usr/bin/env python3
"""Watches the design review answers Sheet and prepares the page updates.

Every 15 seconds it asks the watch address how many rows each review's tab has and when the last was saved.
When a review on the live list changes, it runs sync.py for it and prints what sync found:
  WRITE  a checked record is ready, merged with the record the sync wrote before but not with the page's: get that
         reviewer's page record, run sync.py with --page and --all, and write the file its line names
  CHECK  a row failed a check and was not turned into a record; someone has to look
  CHECK PIN  one spot in a row couldn't be read and was left out; the rest of the row was kept
  GONE   a reviewer's row went away while the page still shows their record
For a review that is not on the list, it prints one line saying its answers changed.

The watch address, the watch key and the live list (reviews.json) are read once, when it starts, from the
settings folder sync.py describes. Start it again after the list changes. Prints review names, cleaned
reviewer names, card ids, counts and times. Never an answer, a note, an email or the key.

It runs only while something keeps it running and the computer is awake.

Usage: watch.py
"""
import json, os, sys, time, urllib.parse, urllib.request
import sync


def say(line):
    print(line, flush=True)


def main():
    try:
        url = sync.watch_address()
        key = sync.setting("watch-key.local.txt")
        listed = sync.live_reviews()
        folder = sync.settings_dir()
    except sync.SettingsError as err:
        sys.exit("design-review google: %s" % err)
    query = urllib.parse.urlencode({"watch": "1", "key": key})

    def read():
        with urllib.request.urlopen(url + "?" + query, timeout=45) as r:
            data = json.loads(r.read().decode("utf-8"))
        if not isinstance(data.get("reviews"), dict):
            raise ValueError("no counts")
        return {name: (v.get("rows", 0), v.get("last")) for name, v in data["reviews"].items()}

    def prepare(review):
        """Runs the sync for a listed review. Returns True when it printed something."""
        entry = listed[review]
        try:
            lines = sync.run(os.path.join(folder, entry["review"]))
        except Exception as err:
            say("SYNC FAILED %s: %s. Nothing was prepared for the page." % (review, type(err).__name__))
            return True
        for line in lines:
            say(line + " page=" + entry["page"])
        return bool(lines)

    seen, fails = None, 0
    while True:
        try:
            now = read()
        except Exception:
            fails += 1
            if fails == 8:
                say("WATCH FAILING: no count from the watch address for 2 minutes")
        else:
            if fails >= 8:
                say("WATCH BACK")
            fails = 0
            if seen is None:
                for review in sorted(listed):
                    prepare(review)
            else:
                for review in sorted(set(now) | set(seen)):
                    rows, last = now.get(review, (0, None))
                    was_rows, was_last = seen.get(review, (0, None))
                    if (rows, last) == (was_rows, was_last):
                        continue
                    if review in listed and prepare(review):
                        continue
                    if review not in now:
                        say("TAB REMOVED: %s (had %d people)" % (review, was_rows))
                    elif rows > was_rows:
                        say("NEW ANSWERS: %s people %d -> %d, last saved %s" % (review, was_rows, rows, last))
                    elif rows < was_rows:
                        say("ROWS REMOVED: %s people %d -> %d" % (review, was_rows, rows))
                    else:
                        say("ANSWERS CHANGED: %s, %d people, last saved %s" % (review, rows, last))
            seen = now
        time.sleep(15)


if __name__ == "__main__":
    main()
