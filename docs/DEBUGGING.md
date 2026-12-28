# Find out what went wrong

Everything here works without an AI tool, and needs only a browser and Python.

## Run it on your computer

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Change a file and reload. Opening `index.html` by double-click works too, but practice files and offline use do not.

## The first look

Press `F12` for the developer tools.

- **Console:** red text is an error, with the file and line. Click it. If the whole page is empty, look here first: one missing comma in a file in `content/` stops everything.
- **Network:** a red line is a file that did not load.
- **Application, Local storage:** your progress is under `pitstop-v1`.
- **Application, Service workers:** the offline copy.

On a phone there is no console. Open the page on a computer and press `Ctrl+Shift+M` for a phone-sized view, or connect an Android phone by cable and open `chrome://inspect`.

## Useful lines for the console

```js
JSON.parse(localStorage.getItem("pitstop-v1"))        // everything the app remembers
localStorage.removeItem("pitstop-v1")                 // start again (save a backup first)
PIT_LECT.map(l => [l.id, l.scenes.length])            // all lectures
document.documentElement.scrollWidth > innerWidth     // true means that something is too wide
```

## Stop the program and look inside

In the developer tools open **Sources**, then `index.html`, and press `Ctrl+F` to find a function such as `function vCard`. Click the line number: that is a breakpoint. Do the thing on the page. `F10` runs one line, `F11` goes into a function, `F8` carries on. Point at any name to see its value.

## When this happens…

| What you see | Usual reason |
|---|---|
| Your change does not show | The offline copy. In Application, Service workers, tick "Update on reload", or open a private window |
| The page is empty | A mistake in one file. The console names it. Check one with `node --check content/practice.js` |
| "Not here" for a link | The `id` after `#` does not exist |
| A lecture has no voice | The words changed after the recording. `content/voice/times.js` no longer matches |
| A drawing comes at the wrong moment | Count the `\|` marks and the steps of that scene |
| Progress is gone | Another browser, a private window, or cleared data. Restore a backup |

## Check before you push

```sh
for f in content/*.js content/tracks/*.js content/lectures/*.js; do node --check "$f"; done
python3 docs/check_guides.py
```

Then open one card, one lecture and one checkpoint on a phone-sized screen, with the console open.

## Ask Git

`git log --oneline -15` shows what changed lately. `git log -S "some words" --oneline` shows when words came or went. `git diff` shows what you changed. `git restore FILE` drops an unsaved change for good. To find the change that broke something, start with `git bisect start`; the lecture "How Git really works" shows it.

## With an AI tool

[AGENTS.md](../AGENTS.md) gives AI tools this project's rules. Ask for the file and line first, and check what it changed with `git diff`.
