# Instructions for AI coding tools

A free training site: plain HTML and JavaScript on GitHub Pages. No build step, no framework, no server. Read `docs/FIND-YOUR-WAY.md` for the map and `docs/DEBUGGING.md` for how to run and check it.

## Commands

| To | Run |
|---|---|
| Start it | `python3 -m http.server 8000` |
| Check a content file | `node --check content/practice.js` |
| Check that the guides name real files | `python3 docs/check_guides.py` |

## Rules that must not break

- **This repository is public.** No private names, employers, salaries or job-search details, in any file or commit.
- Every lesson, answer and check works without an AI, an account or a paid service. An AI button may exist, but never as the only way.
- Never change or reuse an `id`. People's progress is saved under it.
- Text that a person typed goes through `esc()` before it is put on a page.
- If the words of a lesson or lecture change, its voice no longer matches. Say so.
- After any change, raise the number in `NAME` in `sw.js`.
- It must work at 360 px wide, and with no internet after the first visit.
- No tracking, no outside scripts.

## How to work here

1. Say which files and lines you looked at before you explain a cause.
2. Keep the change small. `index.html` is long: search for the function, do not rewrite the file.
3. Check facts against an official source before you put them in a lesson.
4. Report what you opened and tested, and what you did not.
5. Do not commit or push unless asked: a push to `main` is live within minutes.
6. If you move something that the guides name, update the guides.
