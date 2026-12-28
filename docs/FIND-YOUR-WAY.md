# Find your way around the code

The whole site is plain HTML and JavaScript. There is nothing to install and nothing to build: change a file, reload the page. When something is broken, go to [DEBUGGING.md](DEBUGGING.md).

## The site in five lines

1. `index.html` holds the styles, then loads every file in `content/`, then runs one long script: the app.
2. Each file in `content/` only puts data on the page: `window.PIT_…` lists, or `LAPS.push(…)`.
3. `route()` reads the part after `#` in the address and calls one function that draws the page: `vToday()`, `vLap()`, `vCard()`, `vLab()`, `vBoss()`, `vPractice()`.
4. Everything you do is kept in one object, `S`. `save()` writes it to this browser's storage.
5. `sw.js` keeps a copy for when there is no internet.

`gpt-quest/index.html` is a second, separate app with its own script and storage.

## Follow one tap

You open a card and answer a question.

| Step | Where | What to notice |
|---|---|---|
| 1. The address becomes `#card-l1c1` | `route()` in `index.html` | One long `if` chain. Every page starts here |
| 2. The page is drawn | `vCard()` | It builds HTML as text and hands it to `W()`, which puts it on the page |
| 3. The words come from a data file | `content/l1.js` and the other laps | Text from people goes through `esc()`, so it can never become HTML |
| 4. You tap an answer | the listeners at the end of `vCard()` | They change `S`, call `save()` or `gain()`, and draw the page again |
| 5. You mark your explanation | `selfMark()` and `cardPoints()` | No AI: the points come from the card itself |

## Where things live

| Subject | File |
|---|---|
| The 13 backend laps | `content/l1.js` to `content/l13.js` |
| The other tracks: base, networking, security, systems | `content/tracks/` |
| Answers to the checkpoint questions | `content/answers.js` |
| Practice tasks, and the job-market table | `content/practice.js` |
| Files that check a learner's work | `content/kit/` |
| The lectures, and the tools that draw them | `content/lectures/`, starting with `draw.js` |
| The words and times of the voice | `content/voice/script.js`, `content/voice/times.js` |
| GPT quest | `gpt-quest/index.html`, `gpt-quest/transcripts.js` |

## Find the code behind anything you see

| You have | Search for it like this |
|---|---|
| Words on a page | `git grep -n "Predict first" -- '*.html' '*.js'` |
| An address, `#practice` | `git grep -n '"practice"' -- index.html` |
| A function, and who calls it | `git grep -n "vLab("` |
| A lecture | `git grep -n 'L("gitcore"'` |

## Change something safely

- **A card or a question:** edit its file in `content/`. Keep every `id`: people's progress is saved under it.
- **A lecture:** the start of `content/lectures/draw.js` explains the format. Each `|` in the words is the moment when the next drawing appears, so there is always one fewer `|` than there are steps.
- **Words that are read aloud:** the voice has to be recorded again, or that scene is silent. The [voice branch](https://github.com/Anmol-1998/pitstop-training/tree/voice/tools/voice) says how.
- **Any file:** change the name in the first line of code in `sw.js`, such as `pitstop-4` to `pitstop-5`. Old copies are then thrown away.
