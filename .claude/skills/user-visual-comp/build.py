"""Builds a one-by-one visual review page and records the user's decisions. See SKILL.md.
  build.py build  <manifest.json>
  build.py record <manifest.json> <response.txt>"""
import datetime, hashlib, json, re, shutil, struct, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def fail(message):
    sys.exit(f"error: {message}")


def png_size(path):
    if not path.is_file():
        fail(f"no such image: {path}")
    head = path.read_bytes()[:24]
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        fail(f"not a PNG: {path}")
    return struct.unpack(">II", head[16:24])


def image(folder, item_id, spec, default_label):
    source = (folder / spec["src"]).resolve()
    width, height = png_size(source)
    scale = spec.get("scale", 1)
    width, height = width / scale, height / scale
    x, y, w, h = spec.get("crop", [0, 0, width, height])
    if w <= 0 or h <= 0 or x < 0 or y < 0 or x + w > width + 1 or y + h > height + 1:
        fail(f"{item_id}: crop {[x, y, w, h]} is outside {spec['src']} ({width:g} x {height:g})")
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if not source.is_relative_to(folder):  # the server only sees the review folder
        copy = folder / "images" / f"{digest[:16]}.png"
        copy.parent.mkdir(exist_ok=True)
        shutil.copyfile(source, copy)
        source = copy
    return {
        "src": f"{source.relative_to(folder).as_posix()}?v={digest[:12]}",
        "label": spec.get("label", default_label),
        "size": [width, height], "crop": [x, y, w, h], "digest": digest,
    }


def load(manifest):
    data = json.loads(manifest.read_text())
    items, seen = [], set()
    for item in data["items"]:
        if not re.fullmatch(r"[a-z0-9-]+", item["id"]) or item["id"] in seen:
            fail(f"bad or repeated id: {item['id']}")
        seen.add(item["id"])
        views = []
        for view in item["views"]:
            app = image(manifest.parent, item["id"], view["app"], "App")
            reference = view.get("reference") and image(manifest.parent, item["id"], view["reference"], "Design")
            if reference and any(abs(a - b) > 1 for a, b in zip(app["crop"][2:], reference["crop"][2:])):
                print(f"warning: {item['id']} ({view['label']}): the two images differ in size: "
                      f"{reference['crop'][2:]} and {app['crop'][2:]}")
            views.append({"label": view["label"], "app": app, "reference": reference})
        shown = json.dumps([[v["label"], *[i and [i["digest"], i["crop"]] for i in (v["app"], v["reference"])]] for v in views])
        items.append({"id": item["id"], "title": item["title"], "check": item["check"], "views": views,
                      "hash": hashlib.sha256(shown.encode()).hexdigest()[:16]})
    return data, items


def read_state(manifest):
    path = manifest.parent / "decisions.json"
    return path, json.loads(path.read_text()) if path.exists() else {"page": None, "decisions": {}}


def write_state(path, state):
    path.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n")


def build(manifest):
    data, items = load(manifest)
    path, state = read_state(manifest)
    decided = {i["id"] for i in items if state["decisions"].get(i["id"], {}).get("hash") == i["hash"]}
    items = [i for i in items if i["id"] not in decided]
    hashes = {i["id"]: i["hash"] for i in items}
    page_id = hashlib.sha256(json.dumps(hashes).encode()).hexdigest()[:8]
    page = {"title": data["title"], "id": page_id, "background": data.get("background", "#06080a"), "items": items}
    text = json.dumps(page, ensure_ascii=False).replace("<", "\\u003c")
    (manifest.parent / "index.html").write_text((HERE / "page.html").read_text().replace("__DATA__", text))
    state["page"] = {"id": page_id, "hashes": hashes}
    write_state(path, state)
    print(f"wrote {manifest.parent / 'index.html'}: {len(items)} to review, {len(decided)} already decided and hidden")


def record(manifest, response):
    text = response.read_text().replace("\r\n", "\n")
    path, state = read_state(manifest)
    found = re.search(r"^Page: ([0-9a-f]{8})$", text, re.M)
    if not found or not state["page"] or found[1] != state["page"]["id"]:
        fail("this response is not from the current page; reload the page and copy it again")
    section, current, result = None, None, {}
    for line in text.split("\n"):
        if heading := re.match(r"(Accepted|Rejected|Not decided) \(\d+\):$", line):
            section, current = heading[1], None
        elif section and (entry := re.match(r"- ([a-z0-9-]+): ", line)):
            current = entry[1]
            if current not in state["page"]["hashes"]:
                fail(f"unknown item: {current}")
            result[current] = {"decision": section, "instead": []}
        elif section == "Rejected" and current and line.startswith("  "):
            result[current]["instead"].append(line[2:].removeprefix("Instead: "))
    today = datetime.date.today().isoformat()
    for item, entry in result.items():
        if entry["decision"] == "Not decided":
            print(f"not decided: {item}")
            continue
        saved = {"decision": entry["decision"].lower(), "date": today, "hash": state["page"]["hashes"][item]}
        if entry["decision"] == "Rejected":
            saved["instead"] = "\n".join(entry["instead"]).strip()
            print(f"rejected: {item}: {saved['instead']}")
        state["decisions"][item] = saved
    write_state(path, state)
    print(f"recorded {sum(e['decision'] != 'Not decided' for e in result.values())} decisions in {path}")


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["build", manifest]:
            build(Path(manifest).resolve())
        case ["record", manifest, response]:
            record(Path(manifest).resolve(), Path(response))
        case _:
            sys.exit(__doc__)
