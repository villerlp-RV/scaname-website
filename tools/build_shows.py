#!/usr/bin/env python3
"""Builds shows.html, shows/<slug>.ics and shows/list.json from tools/shows.json.

Run from the repo root:  python3 tools/build_shows.py
Edit shows.json (dates from each show's official site), then re-run and commit.
"""
import json, html, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "tools/shows.json").read_text())
checked = data["checked"]                      # e.g. "2026-12-15"
today = datetime.date.today()
FIELDS = data["fields"]                        # {key: label}
shows = sorted((s for s in data["shows"] if datetime.date.fromisoformat(s["end"]) >= today), key=lambda s: s["start"])

MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
MONTH = ["January","February","March","April","May","June","July","August","September","October","November","December"]
e = html.escape
d = datetime.date.fromisoformat

def span(s):
    a, b = d(s["start"]), d(s["end"])
    if a == b: return f"{MON[a.month-1]} {a.day}, {a.year}"
    if a.month == b.month: return f"{MON[a.month-1]} {a.day}–{b.day}, {b.year}"
    return f"{MON[a.month-1]} {a.day} – {MON[b.month-1]} {b.day}, {b.year}"

def ics(s):
    end = d(s["end"]) + datetime.timedelta(days=1)
    esc = lambda t: t.replace("\\", "\\\\").replace(",", "\\,").replace(";", r"\;")
    loc = s["city"] + (", " + s["venue"] if s.get("venue") else "")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Scaname//Trade shows//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
             "BEGIN:VEVENT", f"UID:{s['slug']}-{s['start']}@scaname.com", f"DTSTAMP:{checked.replace('-', '')}T000000Z",
             f"DTSTART;VALUE=DATE:{s['start'].replace('-', '')}", f"DTEND;VALUE=DATE:{end.isoformat().replace('-', '')}",
             f"SUMMARY:{esc(s['name'])}", f"LOCATION:{esc(loc)}", f"URL:{s['url']}",
             "DESCRIPTION:" + esc(f"Official site: {s['url']} . Dates from the official site as of {checked}; check before you travel. "
                                  "Scan every card and badge with Scaname: https://scaname.com/?utm_source=calendar"),
             "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR"]
    def fold(line):  # RFC 5545: lines of at most 75 octets
        out, b = [], line.encode()
        while len(b) > 75:
            cut = 75 if not out else 74
            while (b[cut] & 0xC0) == 0x80: cut -= 1
            out.append(b[:cut].decode()); b = b[cut:]
        out.append(b.decode())
        return "\r\n ".join(out)
    return "\r\n".join(fold(l) for l in lines) + "\r\n"

out = ROOT / "shows"; out.mkdir(exist_ok=True)
for f in out.glob("*.ics"): f.unlink()
for s in shows: (out / f"{s['slug']}.ics").write_text(ics(s), newline="")

# The list the app reads (Event mode, src/lib/shows.js in the app repo). Every
# app version in use reads it, so add keys but don't rename or remove any.
# "event" is a shorter name for the event's tag, which holds 60 characters.
for s in shows:
    assert len(s.get("event") or s["name"]) <= 60, f'{s["slug"]}: add a short "event" name (at most 60 characters)'
KEYS = ("slug", "name", "event", "start", "end", "city", "field")
(out / "list.json").write_text(json.dumps({"checked": checked, "fields": FIELDS, "shows": [{k: s[k] for k in KEYS if s.get(k)} for s in shows]}, ensure_ascii=False, indent=1) + "\n")

chips = '<button type="button" class="chip on" data-field="all" aria-pressed="true">All fields</button>' + "".join(
    f'<button type="button" class="chip" data-field="{k}" aria-pressed="false">{e(v)}</button>' for k, v in FIELDS.items())
body, month = [], None
for s in shows:
    a = d(s["start"])
    if (a.year, a.month) != month:
        if month: body.append("</div></section>")
        month = (a.year, a.month)
        body.append(f'<section class="month"><h2>{MONTH[a.month-1]} {a.year}</h2><div class="show-list">')
    tag = FIELDS[s["field"]]
    body.append(
        f'<article class="show" data-field="{s["field"]}" data-end="{s["end"]}">'
        f'<div class="show-date"><span>{MON[a.month-1]}</span><b>{a.day}</b></div>'
        f'<div class="show-main"><h3><a href="{e(s["url"])}" rel="noopener" target="_blank">{e(s["name"])}</a></h3>'
        f'<p class="show-meta">{span(s)} · {e(s["city"])}{(" · " + e(s["venue"])) if s.get("venue") else ""}</p>'
        f'<p class="show-tip">{e(s["tip"])}</p>'
        f'<p class="show-actions"><span class="show-tag">{e(tag)}</span><a class="show-cal" href="/shows/{s["slug"]}.ics" download>+ Add to calendar</a></p></div></article>')
if month: body.append("</div></section>")

cd = d(checked)
tpl = (ROOT / "tools/shows.template.html").read_text()
page = (tpl.replace("{{CHIPS}}", chips).replace("{{LIST}}", "\n".join(body))
           .replace("{{CHECKED}}", f"{MONTH[cd.month-1]} {cd.day}, {cd.year}").replace("{{COUNT}}", str(len(shows))))
(ROOT / "shows.html").write_text(page)
print(f"{len(shows)} shows written")
