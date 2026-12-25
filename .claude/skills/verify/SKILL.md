---
name: verify
description: Prove that a change to this repository works before anyone calls it done. Runs the repo's gates, tests and production build, opens the built site in a real browser, measures the privacy page's promise (no cookies, no other servers, own fonts), then has you try to break the change. Use after any change to app/, content/, data/, loop/, scripts/, langflow/, agents/, config or dependencies, before saying "done", before a commit or pull request, and when asked to verify, check or test this repo.
user-invocable: true
---

# verify

You are proving a change, not defending it. A green run says the known checks
pass. Whether THIS change does what it claims is steps 1, 3 and 4, your part.

## 1. Say what must be true

Read the change: `git status --short -uall` (open the files marked `??`, no diff
shows them), `git diff HEAD`, and on a branch `git diff origin/main...HEAD`.
Write down in one sentence each: what the change promises, and the one place it is
most likely to be wrong. If you cannot name that place, you have not read it yet.

## 2. Run the mechanics (one to three minutes)

```bash
node .claude/skills/verify/verify.mjs
```

Give it a ten-minute timeout. It copies the working tree, uncommitted files
included, to a temporary folder and does everything there: `npm ci`, every `check:*`, `test:*`
and `*:check` script in `package.json`, the build with its prebuild chain,
`next start`, then Chromium. The checkout is only read. Do not run
`npm run build` in the checkout instead: prebuild rewrites tracked data files.

It prints the copy's path, called COPY below, and one line per check.

When something is red:

- Read the log named in the line. Do not guess from the summary.
- Yours or the repo's? In `COPY/site` take your change out (`git stash -u`, or
  check out the commit before it) and repeat the one command. Still red means the
  repo was already broken: report it, do not fix it on the side.
- Looks like network or a half-written file? Run it once more. Twice red is red.
- Never edit a gate, a check or this skill to get to green.

## 3. Look

Open the pictures in `COPY/first-run/`: the `.png` files for every page you
touched, always `home.png` and `home-phone.png`. The script proves a price is on
the page. Only you can see that a sentence lost a space, a box overlaps, or the
text is no longer true. Read the changed text word by word; the `.txt` files
beside the pictures hold what a visitor reads.

If the change is outside the site (`loop/`, `hermes/`, `deploy/`, workflows), the
browser run says almost nothing about it, and the script prints a line "Changed
files outside the website". Run the changed thing itself with safe input; most
scripts here have a dry run or a self-test, named in their header.
If it can only run on the loop host, it is "done but unchecked".

## 4. Try to break it

Work in `COPY/site`, never in the checkout. Edit there, then:

```bash
node .claude/skills/verify/verify.mjs --probe COPY
node .claude/skills/verify/verify.mjs --probe COPY --now 2028-01-15
```

This rebuilds without the gates, drives the site again, and prints which visible
lines changed against the first run. Without a finished first run (red build)
there is nothing to compare: get step 2 green first. `--now` moves the clock for
the build, the server and the browser. The change you are proving is staged in the copy, so
`git diff` there shows only your probe. Between probes, undo with
`git checkout -- . && git clean -fdq` in `COPY/site`; it keeps your change.

Pick the probes from the diff, at least two, aimed at the weak place from step 1.
This repo's model is the day-after rule: a countdown once said "TODAY, 0 days
left" for five days after the date, because nobody asked what it shows next.
So for every computed display the change touches:
- **Empty.** Empty array, missing field, zero, exactly one ("1 passes"?).
- **Later.** Time has passed and no new data came. Does it say so, or does an old
  number still look current?
- **Past the edge.** The day before, the day itself, the day after. More than the
  target. A very long word on a phone.

For other changes:

- **A gate or check:** feed it the thing it must refuse. A gate you have not seen
  red is not checked.
- **Price or legal text:** change one side only (the JSON or the AGB) and see
  `npm run check:legal` refuse it.
- **A script, a font, an embed, analytics:** the privacy page may just have become
  false. The page is rewritten in the same commit, or the change does not ship.
- **A redirect or route:** the address with a trailing slash, its `.rsc` data
  address, and an address below it.

When a probe finds something, fix it in the checkout and start again at step 2:
the old run described the old code.

## 5. Clean up

```bash
node .claude/skills/verify/verify.mjs --clean COPY
```

Then `git status --short` must match step 1. If the script named files that changed
while it ran, somebody else works here: leave them alone and say they are not covered.

## 6. Report

The owner is not technical and listens to this read aloud. Short sentences, plain
words, no tables. One line per check, each starting with one of three states:

- **Done and checked:** what is true, then the command and what it showed.
- **Done but unchecked:** it is there, nobody has seen it work.
- **Not done:** it failed, or it could not run here. Say which of the two.

A check of yours that went red as intended is "done and checked": the guard works.

Worst news first. Reword and merge the script's lines, never lift one to a better
state. Leave out paths and log names. Add your own probes: what you tried, what it
showed. "No contact with any other server" means: after loading, scrolling,
clicking everything and moving the page's clock two minutes ahead, not more. If
the script says "Browser check: not done", say exactly that: the privacy promise was not measured.

Always close with what this skill cannot check, even when all is green:

- **Real names.** Done but unchecked: the by-name half of the privacy filter. The
  name list exists only on the loop host; this machine and the automatic check on
  GitHub run the pattern half. (On the loop host the script says it ran.)
- **The live website.** Done but unchecked: this run saw a local build. After a
  deploy somebody has to open the real address.
