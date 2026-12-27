---
name: user-visual-comp
description: Build a local page where the user reviews screens one by one (design or "before" against the app), accepts or rejects each with what to do instead, and copies a response to paste into the chat. Use when the user must judge visual results, when they ask to compare designs with the app, or when they paste a response that starts with "Visual review:".
---

# User visual comparison

One page, one screen at a time. The user switches between side by side and overlap with an opacity
slider, accepts or rejects each screen, and pastes the generated response into the chat.

## 1. Choose what to show

**Show only what needs the user's decision.** Leave out:

- screens with no open question: checked automatically and unchanged since the user accepted them;
- differences they already accepted, unless what they accepted has changed;
- anything you can settle yourself. Fix your own mistakes before asking.

`build.py` also hides every item already decided while its images and crops stay the same. Tell the
user in one line what you left out and why. If nothing is left, say so and do not build a page.

## 2. Write the manifest

`<review folder>/manifest.json`. Paths are relative to the manifest. Images are PNG.

```json
{
  "title": "Hub and public profiles (009)",
  "items": [
    {
      "id": "coaching-ended",
      "title": "Notice after coaching ends",
      "check": "The notice names the coach.",
      "views": [
        {
          "label": "Desktop",
          "reference": { "src": "design/ended.png", "label": "Design", "crop": [0, 28, 1176, 198] },
          "app": { "src": "app/ended.png", "scale": 2, "crop": [240, 32, 1176, 198] }
        }
      ]
    }
  ]
}
```

- `id`: lower case letters, digits and hyphens. Keep it the same between rounds.
- `check`: one or two short sentences on what to look at. Write what is new or uncertain, in plain words.
- `reference`: the design, or the earlier version with `"label": "Before"`. Leave it out if there is
  nothing to compare with; the switch is then off for that screen.
- `scale`: image pixels for each CSS pixel, 2 for a screenshot at double density. Default 1.
- `crop`: `[x, y, width, height]` in CSS pixels. Use it when one image shows more than the other. Both
  crops must have the same size and start at the same element, or the overlap is misleading.
- `background` (top level, optional): the colour behind transparent images.

## 3. Build, check and serve

```bash
python3 .claude/skills/user-visual-comp/build.py build <review folder>/manifest.json   # writes index.html beside it
python3 -m http.server 8099 --bind 127.0.0.1 --directory <review folder>               # in the background
```

Reuse a server that is already running for the folder. Before giving the user the link, open the page
in a browser, look at each comparison in overlap, and correct crops that do not line up.

## 4. Handle the response

When the user pastes a response that starts with `Visual review:`:

1. Save it to a file and run `build.py record <manifest> <file>`. This writes `decisions.json` beside the
   manifest. It refuses a response from an older page: ask the user to reload and copy again.
2. Do what each rejected item says under "Instead". It is the user's own request. Ask only if it is
   unclear or conflicts with the spec or constitution.
3. Take new screenshots, rebuild and tell the user. Only the changed screens and those not decided
   appear.
