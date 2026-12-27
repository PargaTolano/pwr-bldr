"""Builds review/all.html: each frame, design beside app, with its differences from
frames/report.md. Run after `pnpm visual:009` and after exporting the design PNGs into design/.
  python3 review/build.py
review/index.html is the one by one review of what is still open (skill user-visual-comp)."""
import html, json, os, re, shutil, datetime
here = os.path.dirname(os.path.abspath(__file__))
report = open(os.path.join(here, "..", "frames", "report.md")).read()
sections = {}
for part in re.split(r"\n## ", report)[1:]:
    name, _, body = part.partition("\n")
    sections[name.strip()] = [l for l in body.splitlines() if l.startswith("| ") and not l.startswith("| Slot") and not l.startswith("|---")]
FRAMES = [
    "hub", "hub-mobile", "hub-filtered", "hub-filtered-mobile", "hub-tag-menu", "hub-empty",
    "profile", "profile-mobile", "profile-loading", "profile-loading-mobile",
    "program-editor", "program-editor-mobile", "program-owner-view", "program-owner-view-mobile",
    "program-visitor", "program-visitor-mobile",
    "state-owner-private", "state-visitor-rating", "state-visitor-rated", "state-shared-private",
    "state-trainee-coached", "state-coaching-ended", "dialog-make-private", "dialog-end-coaching",
    "tags-empty", "tags-typing", "tags-full", "sidenav-states", "nav-drawer",
]
# The app's images come from the last run.
for kind, source in (("app", "."), ("undrawn", "undrawn")):
    target = os.path.join(here, kind)
    shutil.rmtree(target, ignore_errors=True)
    os.makedirs(target)
    folder = os.path.join(here, "..", "frames", source)
    for n in os.listdir(folder):
        if n.endswith(".app.png"):
            shutil.copy(os.path.join(folder, n), target)
accepted = json.load(open(os.path.join(here, "../../../apps/web/tests/visual/accepted.009.json")))
decisions = "".join(f'<tr><td>#{a["id"]}</td><td>{html.escape(a["where"])}</td><td>{html.escape(a["reason"])}</td></tr>'
                    for a in accepted)
def img(path, label):
    file = os.path.join(here, path)
    if not os.path.exists(file):
        return f'<p class="none">No {label.lower()}</p>'
    src = f"{path}?v={int(os.path.getmtime(file))}"  # a re-run keeps the name, so the browser would show its cached copy
    return f'<a href="{src}"><img src="{src}" alt="{label}" loading="lazy"></a>'
out = []
for f in FRAMES:
    rows = sections.get(f, [])
    cells = "".join("<tr>" + "".join(f"<td>{html.escape(c.strip())}</td>" for c in r.strip("|").split("|")) + "</tr>" for r in rows)
    diffs = f'<table><tr><th>Slot</th><th>Property</th><th>Design</th><th>App</th><th>Accepted</th></tr>{cells}</table>' if rows else "<p>No differences</p>"
    out.append(f'<section><h2>{f}</h2><div class="pair"><figure><figcaption>Design</figcaption>{img("design/"+f+".png","Design image")}</figure>'
               f'<figure><figcaption>App</figcaption>{img("app/"+f+".app.png","App image")}</figure></div><details><summary>Differences ({len(rows)})</summary>{diffs}</details></section>')
und = sorted({n.rsplit(".", 3)[0] for n in os.listdir(os.path.join(here, "undrawn")) if n.endswith(".png")})
u = "".join(f'<div><h3>{n}</h3><div class="pair">' + img(f"undrawn/{n}.1440.app.png", "Desktop image") + img(f"undrawn/{n}.390.app.png", "Mobile image") + "</div></div>" for n in und)
page = f'''<!doctype html><meta charset="utf-8"><title>009 side by side</title>
<style>body{{background:#06080a;color:#f4f5f7;font:14px system-ui;margin:24px}}h2{{margin:40px 0 8px}}.pair{{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}}
img{{width:100%;border:1px solid #0f405e}}figcaption{{color:#b4bbc4;margin-bottom:4px}}table{{border-collapse:collapse;margin-top:8px}}td,th{{border:1px solid #0f405e;padding:4px 8px;text-align:left}}
.none{{color:#b4bbc4}}summary{{cursor:pointer;margin-top:8px}}h3{{margin:24px 0 4px}}</style>
<h1>Hub and public profiles (009): design beside app</h1><p>Check run {html.escape(re.search(r"Generated (\S+)", report).group(1))}; built {datetime.datetime.now():%Y-%m-%d %H:%M}. Click an image for full size.</p>
<h2>Accepted differences</h2><table><tr><th>No.</th><th>Where</th><th>Why the app differs</th></tr>{decisions}</table>
{"".join(out)}<h2>Not drawn in the design (app only)</h2>{u}'''
open(os.path.join(here, "all.html"), "w").write(page)
print("wrote review/all.html")
