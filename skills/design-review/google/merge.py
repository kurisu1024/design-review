"""The one merge rule for a reviewer's answers, in Python. page/merge.js is the same rule in JavaScript, and both run
the same cases (tests/merge-cases.json). Read the comments there for SYS1 and the rule; the names here are the same
in snake case.

SYS1 is the first answer: {"pick": "", "note": "times1 <browser> <id>:<time> ...", "rev": 1}. A time is milliseconds
since 1970 in eight base-36 characters, ids strictly ascending. A time with no answer is a clear. An answer with no
time has time 0. An id in neither is not mentioned.
"""
import copy, math, re
from datetime import datetime, timedelta, timezone

MERGE_TIME_MIN = 78364164096  # 36^7, in 1972: the smallest eight-character time
MERGE_TIME_MAX = 2821109907455  # 36^8 - 1, in 2059: the largest
SYS1_FORMAT = re.compile(r"times1 [a-z0-9]{7}( [A-Z]{1,3}[0-9]{1,3}:[a-z0-9]{8})*")
ISO_FORMAT = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])")
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def has_content(a):
    """An answer counts when it has a pick or a note. Its version alone is not an edit."""
    return isinstance(a, dict) and ((isinstance(a.get("pick"), str) and a["pick"] != "")
                                    or (isinstance(a.get("note"), str) and a["note"] != ""))


def time_of(s):
    """A record's submittedAt as epoch milliseconds. Anything but an ISO time with a zone counts as 0, and so does a
    day or hour that doesn't exist."""
    if not isinstance(s, str) or not ISO_FORMAT.fullmatch(s):
        return 0
    try:
        return (datetime.fromisoformat(s.replace("Z", "+00:00")) - EPOCH) // timedelta(milliseconds=1)
    except ValueError:
        return 0


def read_times(answers):
    """None when the answers have no SYS1, False when it is unreadable, else {"browser", "times"}."""
    if not isinstance(answers, dict) or "SYS1" not in answers:
        return None
    sys1 = answers["SYS1"]
    note = sys1.get("note") if isinstance(sys1, dict) else None
    if not isinstance(note, str) or not SYS1_FORMAT.fullmatch(note):
        return False
    parts = note.split(" ")
    times, last = {}, ""
    for part in parts[2:]:
        item, t = part.split(":")
        if item <= last:
            return False
        times[item] = int(t, 36)
        last = item
    return {"browser": parts[1], "times": times}


def base36(n):
    out = ""
    while n:
        n, d = divmod(n, 36)
        out = DIGITS[d] + out
    return out or "0"


def pack_times(browser, times):
    """SYS1's note: ids sorted, each time clamped to what eight base-36 characters hold. Times of 0 or less are left out."""
    out = "times1 " + browser
    for item in sorted(times or {}):
        t = times[item]
        if isinstance(t, bool) or not isinstance(t, (int, float)) or not t > 0:
            continue
        t = MERGE_TIME_MAX if t >= MERGE_TIME_MAX else MERGE_TIME_MIN if t <= MERGE_TIME_MIN else int(math.floor(t))
        out += " " + item + ":" + base36(t)
    return out


def merge_answers(saved, incoming, at):
    """Merges incoming answers into saved ones. at is when the incoming answers arrived, or 0: incoming times above it
    are lowered to it. Per id, the side that doesn't mention it loses, else the later time wins, and on a tie the side
    with content, else incoming. Incoming without SYS1 is returned as it is. Saved answers with an unreadable SYS1 count
    as having no times. Incoming with an unreadable SYS1 raises ValueError: callers refuse it first."""
    inc = read_times(incoming)
    if inc is None:
        return copy.deepcopy(incoming)
    if inc is False:
        raise ValueError("The incoming answers carry an unreadable SYS1.")
    sv = read_times(saved)
    saved_times = sv["times"] if sv else {}
    saved = saved if isinstance(saved, dict) else {}
    inc_times = dict((i, at if at and at > 0 and t > at else t) for i, t in inc["times"].items())
    ids = set(saved) | set(saved_times) | set(incoming) | set(inc_times)
    ids.discard("SYS1")
    out = {"SYS1": {"pick": "", "note": "", "rev": 1}}
    times = {}
    for item in sorted(ids):
        s_mentions = item in saved or item in saved_times
        i_mentions = item in incoming or item in inc_times
        sa, ia = saved.get(item), incoming.get(item)
        st, it = saved_times.get(item, 0), inc_times.get(item, 0)
        take_saved = not i_mentions or (s_mentions and (st > it or (st == it and has_content(sa) and not has_content(ia))))
        a, t = (sa, st) if take_saved else (ia, it)
        if has_content(a):
            out[item] = copy.deepcopy(a)
        if t > 0:
            times[item] = t
    out["SYS1"]["note"] = pack_times(inc["browser"], times)
    return out


def merge_record(saved, incoming):
    """Merges an incoming record ({name, submittedAt, enteredBy?, answers}) into the saved one, or None. An incoming
    record older than the saved one leaves it unchanged when either has no SYS1: incoming without SYS1 is out of date,
    and a saved record without SYS1 replaced every answer after incoming was sent. Else the answers merge at incoming's
    submittedAt, the name is incoming's, and submittedAt and enteredBy come from the later record, incoming on a tie."""
    in_at = time_of(incoming.get("submittedAt"))
    out = copy.deepcopy(incoming)
    if not isinstance(saved, dict):
        out["answers"] = merge_answers(None, incoming.get("answers"), in_at)
        return out
    saved_at, in_times = time_of(saved.get("submittedAt")), read_times(incoming.get("answers"))
    if in_at < saved_at and (in_times is None or (in_times and read_times(saved.get("answers")) is None)):
        return copy.deepcopy(saved)
    out["answers"] = merge_answers(saved.get("answers"), incoming.get("answers"), in_at)
    if saved_at > in_at:
        for field in ("submittedAt", "enteredBy"):
            if field in saved:
                out[field] = saved[field]
            else:
                out.pop(field, None)
    return out
