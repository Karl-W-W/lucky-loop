# Design principles

How Lucky Loop looks, reads and shows numbers. This page restates rules that
already hold elsewhere in this repository. After each rule stands the place that
enforces it, or "declared, not enforced". "Built into" means the code does it
today and no gate would notice a change.

## Honest numbers

- **Derive numbers; do not type them.** The pass and document counts on the home page
  come from committed data at build time. Built into `app/page.tsx`. The goals marked as
  derived are checked by `scripts/gen-okr-derived.mjs --check`.
- **Show the sample time beside every sampled value.** A snapshot without its time
  looks live when it is not. Declared, not enforced.
- **Give every computed display a state for "empty" and for "the date has
  passed".** The pattern is `dueState()` in `app/war/data.ts`: it returns a named
  state, and the page draws that state. Declared, not enforced.
- **Ship no indicator whose failing state cannot be reached.** Someone must have
  watched it go red on purpose. Declared, not enforced.
- **Publish no number that cannot be corrected.** Share cards are cached by other
  services for days, so ours carries no count. Built into
  `app/opengraph-image.tsx`.

## The public site

The tokens live under `.ll-home` in `app/globals.css`. Read the values there.
No gate checks the look; these rules are built into that file.

- **One light theme, sharp corners, hairline rules.**
- **Sans for display and body text, mono for labels, buttons and small notes.**
- **Pine is the structural colour** for headings, links and rules. **Clover is the
  only accent. Brass is a rare highlight.** Clover and brass are for marks, never
  for text.
- **One main action, one quiet action.** The second button is the same size with
  less pull (`.ll-cta--quiet`).
- **Keyboard focus is always visible,** and the button transition is off for people
  who ask for reduced motion.
- **New styles are nested under `.ll-home`** and touch nothing outside it. The
  shared footer is the exception and carries its own tokens.

## The dark dashboard look

No visitor reaches this look since the dashboards left the public site. Its code
still builds, so its rules still hold for anyone who edits it. The tokens live on
`.war-root` in `app/globals.css`. Declared, not enforced.

- **Keep the dark command-center look and its tested palette.**
- **Status colours are reserved for state.** State also has its own shape and a
  spoken word, so it never rests on colour alone
  (`app/war/components/StatusIcon.tsx`).
- **Charts:** thin lines, markers with a ring in the surface colour, solid hairline
  gridlines. Text uses ink colours, never the colour of a series. A table is the
  fallback where hovering is not possible.

## The owner's screen

It is not part of the public site. The code is in `hermes/desktop-plugins/fleet/`.

- **The Today page is readable at a glance,** with what needs a person first. Built
  into `plugin.js`.
- **Each waiting item keeps three things apart:** the steps in plain words, the
  exact command to paste, and the check that proves it worked. The command holds no
  comments and no placeholders. Declared, not enforced.
- **A failed refresh shows a loud "stale" state,** never an old number that looks
  current. Built into `plugin.js`.
- **What cannot be seen is said, not left out.** "Unknown" is different from zero and
  from failure. Built into the plugin and its backend.
- **Goals are labelled "derived" or "declared".** Built into `plugin.js`.

## Words and content

- **Content is not code.** Change a price or a legal sentence in `data/*.json` or
  `content/legal/*.md`, never in a component. `scripts/check-legal.mjs` checks that
  prices and operator details agree across those files.
- **The German legal text is the binding one.** Each legal page opens with an
  English summary. Declared, not enforced.
- **Legal pages use plain markdown only:** no tables, no HTML. The legal gate
  refuses both, and the small in-house renderer
  (`app/components/site/Markdown.tsx`, no library) draws neither.
- **No draft reaches a legal page.** The legal gate fails on placeholders, empty
  fields and draft markers. It cannot tell whether a sentence is true; a person
  must.

## Page mechanics

- **No tracker, cookie, third-party script or runtime font.** The privacy page is
  true only without them; anyone who adds one rewrites that page in the same
  commit. Declared, not enforced.
- **A route with its own `openGraph` also needs its own share-image file.** Without
  it the page ships with no image and the build stays green. Declared, not enforced.
- **The site address is set once,** in `app/lib/site.ts`. It changes only when the
  new address already answers. Declared, not enforced.
