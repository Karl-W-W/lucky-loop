# Threat model and security rules

What we protect, from whom, which gate stands where, and what each gate cannot
see. This page restates rules that already hold elsewhere in this repository. It
describes the model on purpose, not the installation.

**The repository is public. A push is a publication, and it cannot be taken back:**
a public repository can keep serving what was once pushed, even after it is
deleted from the latest version. So redact before the commit, never after.

## What we protect

1. **The content of real mail and bills:** text, senders, amounts, document titles.
2. **Personal names** that a pattern cannot recognise.
3. **Credentials.** None belongs in this repository.
4. **The published record.** Results must not shrink or change unnoticed.
5. **Customer documents.** They are processed on our own machine with local models,
   and only after a data processing agreement (`content/legal/datenschutz.md`).

## From whom

- **Anyone who reads** the repository, its history, the site or the public CI logs.
- **Our own automation** when it is wrong or may do too much: an agent with write
  access, a script that sends more than it should.
- **A broken loop host** that returns less, or other, data than it did before.
- **A build step that changes under its tag.** The CI job that pushes pins its
  actions to fixed versions (`.github/workflows/artifact-return.yml`).

## Which gate stands where

| Gate | Where it runs | What it cannot see |
|---|---|---|
| Fixed vocabulary: a result holds set categories and short redacted lines, never raw document text (`loop/graph.py`) | in the loop | whether the chosen category is right |
| Pattern check: mail addresses, account and card shapes, amounts, keys, long numbers (`loop/redact.py`) | in the loop, before commit, in CI, at build | a name; anything without a known shape |
| Name check against a private list (`loop/redact.py`) | only where the private list exists; never in CI | names that are not on the list |
| Source check: names and other proper words from the document may not reappear in the result (`loop/redact.py`) | in the loop, while the document is at hand | anything, once the document is gone |
| Commit hook (`.githooks/pre-commit`) | on a machine that installed it | commits made elsewhere |
| CI (`.github/workflows/gates.yml`) | on pull requests and on `main` | names. On `main` it runs after the push |
| Return check (`scripts/artifact-return-verify.py`) | before the automatic pull request | the name check itself: the loop host states that it ran, and this check sets limits on that statement |
| Agent tool allowlist (`scripts/check-mcp-invariant.mjs`) | at build | the live settings of a machine it cannot reach; its output says what was checked |

**Read the status line, not only the word "OK".** Green in CI means "no known
pattern found". It does not mean the name check ran.

**The redaction check covers the loop's result files.** For documents, code, commit
messages and author addresses, the writer is the check.

## Rules that hold

- **Fail closed.** Without the private name list the loop refuses real documents.
  Enforced in `loop/run.py`.
- **The inbox never reaches git.** Enforced by `.gitignore`;
  `loop/check_artifacts.py` also fails if a file from it is tracked.
- **Report shape, not content.** Logs and status files carry counts, not document text
  or titles. Built into the sync and feed scripts as their default, not enforced by a gate.
- **Published history does not shrink.** The return check refuses fewer recorded
  runs than are already published.
- **An exception to the redaction check is narrow and visible.** It names one rule at
  one field, gives its reason, and is counted in the output
  (`loop/check_artifacts.py`). Fix the result file; do not weaken the gate.
- **Agents reach the private vault through an allowlist, not a blocklist.** A new tool
  is off until a person adds it in a visible diff (`data/mcp-allowlist.json`).
- **The site has no login, no API routes and no payment code.** Full card and account
  numbers go to the payment provider and do not reach us. Declared, not enforced.
- **Push branches, never tags.** Declared, not enforced.
- **Never run `npm audit fix`.** It downgrades the framework. Declared, not enforced.

## Who holds the last human step

- **The owner merges.** Loop results reach `main` through a pull request that a job
  opens and a person merges (`.github/workflows/artifact-return.yml`). By design the
  loop host has no right to write to this repository. This page cannot prove that.
- **On that pull request,** `gates.yml` waits for a maintainer's approval. The
  redaction, drift and build checks ran inside the job, so read its summary and the
  diff, not a tick.
- **Bills enter the loop without a person choosing each one.** The gates and the merge
  stand behind that, so no job may push results straight to `main`. Declared, not enforced.
- **One dashboard action writes:** the owner's answer to one open card. The most serious
  cards need a second click, and every call is logged. Built into the plugin in `hermes/`.

## Before you commit

1. Install the hook once per clone: `git config core.hooksPath .githooks`.
2. Run `npm run check:redaction` and read its status line.
3. Read your own diff and commit message as a stranger would.

## Report a problem

Use the site's contact page (`/kontakt`, text in `content/legal/kontakt.md`); the
address is also in `data/impressum.json`. There is no separate channel for urgent cases and
no on-call service. Do not send passwords or other sensitive data by e-mail.
