"""Builds report.html from report.template.html by inserting the captured evidence (evidence/*.txt)."""
import html, pathlib, re, sys

here = pathlib.Path(__file__).parent
tpl = (here / 'report.template.html').read_text(encoding='utf8')

# Figures show commands in short form ("curl POST /api/chat <body>"); the full commands are in evidence/*.txt.
SHORT = [
    (r"for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null -w \"attempt \$i: HTTP %\{http_code\}\\n\" -X POST (https?://[^/ ]+/api/\w+) -H 'Content-Type: application/json' -d '(.*?)'; done",
     r"for i in 1..8: curl POST \1 \2"),
    (r"curl -s(?: -o /dev/null)? -w '[^']*' -X POST (https?://[^/ ]+/api/\w+) -H 'Content-Type: application/json' -d ", r"curl POST \1 "),
    (r"curl -s -i -X POST (https?://[^/ ]+/api/\w+) -H 'Content-Type: application/json' -d (\S+) \| grep [^\n]*", r"curl -i POST \1 \2"),
    (r"curl -s -w '[^']*' (https?://[^/ ]+/api/\w+)", r"curl GET \1"),
    (r"curl -s -i (https?://[^/ ]+/api/\w+) \| grep [^\n]*", r"curl -i GET \1"),
    (r"curl -sI (https?://[^ ]+) \| grep [^\n]*", r"curl -I \1"),
    (r" \| tail -c 160", ""),
    (r"'\$i'", "$i"),
    (r"http://localhost:3001(?=/api)", ""),  # localhost figures show the path only; live figures keep the host
]

def ev(match):
    text = (here / 'evidence' / f'{match.group(1)}.txt').read_text(encoding='utf8').strip()
    for pat, rep in SHORT:
        text = re.sub(pat, rep, text)
    return html.escape(text, quote=False)

out = re.sub(r'\{\{ev:([\w-]+)\}\}', ev, tpl)
(here / 'report.html').write_text(out, encoding='utf8')
print('wrote', here / 'report.html')
