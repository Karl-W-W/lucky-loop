# Lucky Loop

This is the source of the Lucky Loop website, <https://lucky-loop-one.vercel.app>, and of some tools its owner runs.

**Lucky Loop is an early preview: six pages for the app of [Hermes Agent](https://github.com/NousResearch/hermes-agent).**
They show your goals and their numbers, the decisions that wait for you, and the agents you run in [herdr](https://herdr.dev), which is optional. They only show.
They run no loops yet; agents that keep working until a goal is reached come later, without a date.

**The preview is not in this repository.** It has its own, `Karl-W-W/lucky-loop-for-hermes`. The website links to it once it
is published.

## What is in here

- `app/`, `content/`: the website, with its legal pages.
- `loop/`: a small experiment that sorts the owner's own bills and admin documents with a local model. Its results are in
  `data/loop-runs.json`. It is not a product and not part of the preview.
- `hermes/`: the pages the owner uses. They are not the preview: some of what they do depends on the owner's own machines.
- `app/war/`, `app/loop/`: two old dashboards. They are retired, and their addresses lead to the home page.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # see below — this is not just `next build`
```

`npm run build` first runs `prebuild`, a row of checks (the whole list is in
`package.json`). A failure in **any** of them blocks the build. Among them:

1. `scripts/gen-ledger.mjs` — regenerates `data/ledger.json` from `git log`.
2. `loop/check_artifacts.py` — the redaction gate: refuses to publish loop
   artifacts containing PII.
3. `langflow/gen-flow.py --check-drift` — the drift gate: refuses to ship a
   canvas that no longer matches the source it documents.

Checks 2 and 3 need `python3` on PATH. A fresh clone also has no commit-time
redaction gate until you run `git config core.hooksPath .githooks` once —
that setting is local and cannot be committed.

See `CLAUDE.md` for the working rules and data conventions.
