# Pit stop training

A free, self-paced training app for backend, security, networking and sysadmin skills. It runs entirely in the browser: no account, no server, no tracking.

Open it: https://anmol-1998.github.io/pitstop-training/

## What's inside

- **Four tracks** on a shared foundation: Backend, Security (towards SOC analyst tier 1), Networking (towards network/NOC engineer) and Sysadmin (towards junior system administrator). An optional 10-question placement quiz suggests the fresher path or the fast lane.
- **Laps** of four concept cards each. Every card asks you to predict first, then teaches why it matters (a real, public incident), how it works, runnable code, how it breaks, what production teams do, and a build task. Three scenario questions per card come back on a spaced-review schedule.
- **Labs** you run on your own machine, an **AI-off checkpoint** per lap, and an "at work" task with an interview-story box.
- **31 lectures**, about 2½ hours: each teaches one idea from the beginning, with pictures that draw themselves in time with the voice, key points and questions. Coding interviews, databases, backend basics, system design, Java, containers and cloud, security, AI, big data, and the working engineer: Git, CI/CD, logs and traces, working with AI coding tools, testing agents, and what is coming next.
- **119 narrated explainers with demos**: one for every lap, plus data engineering, Python, Java, cloud, system design, coding patterns, SQL and Go. One deep, relaxed computer voice reads them ([Pocket TTS](https://github.com/kyutai-labs/pocket-tts) by Kyutai, CC BY 4.0), and the captions are always on screen.
- **60 practice tasks** with steps, a "done when" for each, and scripts that check your work (`content/kit/`).
- **[GPT quest](https://anmol-1998.github.io/pitstop-training/gpt-quest/)**: 45 missions with videos, from a tiny language model to RAG, agents and production, with drills and notebooks.
- A **log-hunting game** with a Kibana-style query bar on synthetic logs, and a rate-limiter simulator.

## On your phone, and offline

Open the site once, then choose **Add to Home screen** in the browser menu. It opens like an app, and what you've loaded also works without a connection, including the voice of each lesson you've opened. GPT quest's videos need internet. Practice tasks that need code are for a computer; system design needs only paper.

## Your progress

Progress is saved in your browser's local storage on this device only. Use **Backup and restore** (linked from Today and Plans) to copy your progress as text and paste it on another device. Clearing site data deletes it, so keep a backup.

**No AI is needed anywhere.** You mark your own explanations and checkpoints: the points of a good answer open after you have written yours. GPT quest's missions that call a language model show a free way to run one on your own computer. Some buttons copy a prompt for an AI assistant, and they are optional.

## Running the labs

The lab scripts are not published yet. Until they are, each lab's setup note in the app describes the machines and services it needs, so you can build them yourself. When published, they will live in a folder `~/pitstop-labs`, one folder per lap under `core/`, `sec/`, `net/` and `sys/`, and each lap folder will have:

```sh
cd ~/pitstop-labs/<track>/<lap>   # e.g. ~/pitstop-labs/sec/s1
./up.sh      # start the lab machines
./check.sh   # check your work
./down.sh    # stop and clean up
```

The Backend track's labs use Paperly, an example open-source Go and PostgreSQL shop: https://github.com/Anmol-1998/paperly. Where a lab says `~/stationery-commerce`, use your clone of it (`git clone https://github.com/Anmol-1998/paperly ~/stationery-commerce`), or apply the steps to any web app of your own.

Read the lap folder's `README.md` for what it needs (most labs need Docker; Windows/Active Directory labs use Vagrant with Microsoft evaluation images and about 16 GB of RAM). Only attack or scan the lab machines these scripts start, never systems you don't own or have written permission to test.

## About this site

This repository holds the built site only: the page, its content files, the practice scripts, GPT quest and `.nojekyll`. The [`voice` branch](https://github.com/Anmol-1998/pitstop-training/tree/voice/tools/voice) has the scripts that record the narrator. GPT quest's practice sentences are CC0 (`gpt-quest/data/LICENSES.md`).

## Working on the code

Start with [find your way](docs/FIND-YOUR-WAY.md), and use [find out what went wrong](docs/DEBUGGING.md) when something breaks. AI tools read [AGENTS.md](AGENTS.md).

## License

MIT. See `LICENSE`.

The incidents described in the cards are public cases, cited in the card. Names, emails and log data in the labs and games are made up.
