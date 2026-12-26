import type { Metadata } from "next";
import Link from "next/link";
import LoopMark from "./components/site/LoopMark";
import SiteFooter from "./components/site/SiteFooter";
import { HERMES_VERSION, PACK_PUBLIC, PACK_URL, PREVIEW_DESCRIPTION, PREVIEW_LIMITS, PREVIEW_PAGES, PREVIEW_TITLE } from "./lib/preview";

// Karl's ruling of 2026-10-02: /war and /loop left the public site (see the
// redirects in next.config.ts).
// Karl's choice of 2026-12-26: the first public launch is the six pages for
// Hermes as an early preview, and the page says plainly that loops come later.
// While the preview is out the site sells nothing (Karl, 2026-12-26). The former
// offer, prices and terms are in the git history, in the commit before that change.

export const metadata: Metadata = {
  title: PREVIEW_TITLE,
  description: PREVIEW_DESCRIPTION,
};

export default function Home() {
  return (
    <main className="ll-home">
      <div className="ll-shell">
        <header className="ll-masthead">
          <LoopMark className="ll-mark" />
          <span className="ll-wordmark">Lucky Loop</span>
          <nav className="ll-masthead-nav" aria-label="Primary">
            <a href="#preview">Preview</a>
            <Link href="/kontakt">Contact</Link>
          </nav>
        </header>

        <section className="ll-hero" aria-labelledby="ll-title">
          <p className="ll-eyebrow">Early preview</p>
          <h1 id="ll-title" className="ll-h1">
            See your goals, your decisions and your agents in one place.
          </h1>
          <p className="ll-lead">
            Lucky Loop adds six pages to the app of{" "}
            <a href="https://github.com/NousResearch/hermes-agent">Hermes Agent</a>. They show your
            goals and their numbers, the decisions that wait for you, and the agents you run in{" "}
            <a href="https://herdr.dev">herdr</a>, a terminal for agents.
          </p>
          <p className="ll-lead">
            <strong>This is an early preview. The pages only show. They run no loops yet:</strong>{" "}
            agents that keep working until a goal is reached come later.
          </p>
        </section>

        <section className="ll-section" id="preview" aria-labelledby="ll-pages">
          <div className="ll-section-head">
            <h2 id="ll-pages" className="ll-h2">
              The six pages
            </h2>
            <p className="ll-note">What they do today</p>
          </div>
          <div className="ll-strip ll-strip--wide">
            {PREVIEW_PAGES.map((p) => (
              <div key={p.name} className="ll-strip-row">
                <span className="ll-strip-key">{p.name}</span>
                <p className="ll-strip-val">{p.shows}</p>
              </div>
            ))}
          </div>
          <p className="ll-sub">
            Goals, numbers and decisions come from plain files in a git repository of your own. The
            pages change nothing in it.
          </p>
        </section>

        <section className="ll-section" aria-labelledby="ll-limits">
          <div className="ll-section-head">
            <h2 id="ll-limits" className="ll-h2">
              What it does not do yet
            </h2>
          </div>
          <div className="ll-strip ll-strip--wide">
            {PREVIEW_LIMITS.map((l) => (
              <div key={l.name} className="ll-strip-row">
                <span className="ll-strip-key">{l.name}</span>
                <p className="ll-strip-val">{l.says}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="ll-section" aria-labelledby="ll-try">
          <div className="ll-section-head">
            <h2 id="ll-try" className="ll-h2">
              Try it
            </h2>
            <p className="ll-note">Hermes {HERMES_VERSION} · git · Python 3.9 or newer</p>
          </div>
          <p className="ll-cta-note">
            One command puts the pages in, and one takes them out again. A made-up sample comes with
            them, so there is something to see. It is free for everything that is not commercial. A
            business may test it for up to 31 days in a row.
          </p>
          {PACK_PUBLIC ? null : (
            <p className="ll-cta-note ll-cta-note--next">
              It cannot be downloaded yet. The link to the install page will stand here on the day it
              is published.
            </p>
          )}
          <div className="ll-cta-row">
            {PACK_PUBLIC ? (
              <a className="ll-cta" href={PACK_URL}>
                Install the preview
              </a>
            ) : null}
            <Link className={PACK_PUBLIC ? "ll-cta ll-cta--quiet" : "ll-cta"} href="/kontakt">
              Ask a question
            </Link>
          </div>
        </section>

        <section className="ll-closer" aria-label="Closing note">
          <span className="ll-closer-rule" aria-hidden />
          <p className="ll-closer-line">
            Luck is preparation meeting opportunity. We build the preparation.
          </p>
        </section>

        <SiteFooter />
      </div>
    </main>
  );
}
