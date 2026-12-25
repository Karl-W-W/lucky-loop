# Product principles

What Lucky Loop is, who it is for, and the rules that decide what it may do and
say. This page restates rules that already hold elsewhere in this repository.
After each rule stands the place that enforces it, or "declared, not enforced".

## What it is

- **An agent harness for recurring admin.** One loop perceives, decides, acts,
  evaluates and adapts. It is aimed at mail, bills and admin. Defined in
  `loop/graph.py`; the home page draws it from `data/loop-def.json`.
- **The public site is the offer, the legal pages and contact.** Dashboards are
  not part of it. Enforced by the redirects in `next.config.ts` and by the two
  retired page files, which only send a visitor home.
- **The full product site waits** until the owner has one screen on which he can
  see and manage the work. Declared, not enforced.

## What is sold, and to whom

- **Businesses only.** Consumers cannot order. Enforced by
  `scripts/check-legal.mjs`: the audience must be "business", the terms must say
  so, and consumer clauses in the terms fail the build.
- **Setup first, then Hosted.** The one-time Setup is offered before the monthly
  service. The order is written into `app/page.tsx` and
  `app/components/site/PricingCard.tsx`; no gate checks it.
- **Prices live in one file,** `data/pricing.json`. The price card reads it, and
  `scripts/check-legal.mjs` fails the build when the terms do not carry the same
  amounts.
- **No payment link is invented.** While the link in `data/pricing.json` is
  empty, the button opens an e-mail. Built into `PricingCard.tsx`; the legal gate
  refuses a link that is not a Stripe address.

## Who decides

- **Decisions stay with the customer.** What the playbook reserves, and what the
  agents cannot place with confidence, goes to the customer as a "NEEDS YOU"
  card, and that item waits. Promised in `content/legal/agb.md`, section 3.1;
  declared, not enforced.
- **A person sets up and tends every customer loop.** Promised in the same
  section; declared, not enforced.
- **An item that waits on a person is written to the queue before it is mentioned
  in chat.** Declared, not enforced (`data/okrs.json`, O4/KR2).
- **Money, deleting, secrets, sending and public pushes stay with the owner.**
  Declared, not enforced.
- **Agents add cards; the owner closes them.** Declared, not enforced.
- **The owner's dashboard reports; it does not run things.** It is a place to read
  and talk, never the orchestrator. Its pages have one write action: the owner's own
  answer to one open card. Built into the dashboard plugin under `hermes/`.

## What the loop accepts

- **It is an admin triage queue, not a general document reader.** Its categories
  are fixed lists in `loop/graph.py`, and the code forces every category the model
  picks onto them. Other kinds of documents stay out: declared, not enforced.
- **Only bills are fed in unattended.** `scripts/feed-from-bills.mjs` reads one
  source folder and caps how many it takes per run. For anything else a person
  chooses the document; `scripts/feed-loop.mjs` sends nothing by default.
- **Only "converged" counts as success.** Running out of attempts is a failure.
  Enforced by the exit codes in `loop/run.py`.

## What we promise, and what we do not

- **No guaranteed outcome, and no legal, tax or financial advice.** Stated in
  `content/legal/agb.md`, section 3.1; declared, not enforced.
- **Customer documents stay on our own machine, with local models.** The loop calls
  only a local model (`loop/graph.py`). No customer data is processed before a data
  processing agreement is signed (`content/legal/datenschutz.md`, section 8); that
  step is declared, not enforced.
- **We say how mature the product is.** The terms and the contact page carry a
  dated count of processed documents. `scripts/check-legal.mjs` fails the build
  if they claim more documents than the loop recorded, or a document type it
  never processed.
- **Copy does not imply breadth the records do not show.** Declared, not enforced
  beyond that check.

## How we keep score

- **Real data only, no mock numbers.** Declared, not enforced.
- **A number is either derived or declared, and says which.**
  `scripts/gen-okr-derived.mjs` computes the derived goals in `data/okrs.json`;
  its `--check` in CI fails if someone edits one by hand.
- **A score is never raised to flatter the work.** A calculation that flatters is
  deleted, not tuned. Declared, not enforced.
- **Diagrams are generated, not drawn.** `loop/run.py` writes the loop diagram from
  the graph that ran. The drift gate (`langflow/gen-flow.py --check-drift`) fails the
  build when the committed architecture canvas is out of date.
- **We build in the open.** The source is public, so what may be written here is
  limited by `docs/SECURITY.md`.
