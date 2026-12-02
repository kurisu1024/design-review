"""A pin's id and its note, read in Python. page/pins.js packs and reads the same text, and both run the same cases
(tests/pin-cases.json). Read the comments there for what each part means. A character is a UTF-16 unit, as in the page.
"""
import re

PIN_ID = re.compile(r"P[A-Z]{2}[1-9][0-9]{0,2}")
PIN_WORDS_MAX = 1000
PIN_LINE = re.compile(
    r"\[~([a-z0-9]{1,12}-[1-9][0-9]{0,3}|[A-Z]{1,3}[0-9]{1,3}) ([a-z0-9-]{1,30}|\*)(?: ([0-9.,]+))?"
    r" r([1-9][0-9]{0,8}) h([0-9a-f]{8})(?: >([a-z0-9-]{1,60}:[A-Z]{1,3}[0-9]{1,3}))?\]")
PIN_PERCENT = re.compile(r"(0|[1-9][0-9]{0,2})(?:\.([0-9]))?")


def is_pin(item):
    return isinstance(item, str) and PIN_ID.fullmatch(item) is not None


def units(s):
    """How long JavaScript says this text is."""
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def read(note):
    """The pin a note holds, or None. Only the last line says where: words that look like one stay words."""
    if not isinstance(note, str):
        return None
    words, sep, line = note.rpartition("\n")
    if not sep or not words or units(words) > PIN_WORDS_MAX:
        return None
    m = PIN_LINE.fullmatch(line)
    if not m:
        return None
    on, mark, box, rev, seen, to = m.groups()
    if (mark == "*") != (box is None):
        return None
    if box is not None:
        t = []
        for part in box.split(","):
            n = PIN_PERCENT.fullmatch(part)
            if not n:
                return None
            t.append(int(n.group(1)) * 10 + int(n.group(2) or 0))
        if len(t) not in (2, 4) or max(t) > 1000:
            return None
        if len(t) == 4 and (t[2] < 1 or t[3] < 1 or t[0] + t[2] > 1000 or t[1] + t[3] > 1000):
            return None
        box = [v / 10 for v in t]
    return {"words": words, "on": on, "mark": mark, "box": box, "rev": int(rev), "hash": seen, "to": to or ""}
