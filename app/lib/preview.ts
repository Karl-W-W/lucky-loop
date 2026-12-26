/* The early preview: the six Lucky Loop pages for Hermes Agent, in a repository
 * of their own. The words on the home page follow that repository's README.
 *
 * PACK_PUBLIC and the real GitHub visibility must move together. While it is
 * false the home page says that the preview cannot be downloaded yet and links
 * nowhere, because a link to a private repository is a 404 for a stranger. */
export const PACK_URL = "https://github.com/Karl-W-W/lucky-loop-for-hermes";
export const PACK_PUBLIC = false;

/* One sentence for the search result, the link preview and the page head. */
export const PREVIEW_TITLE = "Lucky Loop: an early preview for Hermes Agent";
export const PREVIEW_DESCRIPTION =
  "Six pages for the Hermes Agent app: your goals, the decisions that wait for you, and the agents you run in herdr. They only show. No loops yet.";

/* Where the preview was tried. The only place on the site that names it, so a
 * new try (Windows, say) changes these lines and nothing else. */
export const HERMES_VERSION = "1.1.1";
const TRIED_ON = `Hermes ${HERMES_VERSION}. On Linux, in the desktop window and in the browser version of the app. On one Mac (macOS 27.0.1, Apple chip), in the desktop window. Windows was not tried.`;

export const PREVIEW_PAGES: { name: string; shows: string }[] = [
  {
    name: "Lucky Loop",
    shows:
      "The overview. How many agents work and how many wait, the decisions that are open, and each goal with its numbers.",
  },
  {
    name: "Agents in herdr",
    shows: "Every agent you run in herdr, a terminal for agents, sorted by what it is doing right now. herdr is optional: without it this page stays empty and the others work.",
  },
  {
    name: "Decisions",
    shows: "Each open decision in full: the question, the reason, the possible answers and the suggested one.",
  },
  {
    name: "Work map",
    shows: "Each goal with its numbers, and which of them are met, on track or late.",
  },
  {
    name: "Memory",
    shows: "The Markdown notes in your git repository, with a search over the list.",
  },
  {
    name: "Setup",
    shows: "Where everything is read from, and what your machine runs on a timer.",
  },
];

export const PREVIEW_LIMITS: { name: string; says: string }[] = [
  {
    name: "Loops",
    says: "Nothing in it plans work, starts an agent or checks a result, so no goal moves because of it. That is planned for later, without a date.",
  },
  {
    name: "Buttons",
    says: "You cannot answer a decision, start an agent or stop one from the pages. To answer, you change a line in your own file.",
  },
  {
    name: "Counting",
    says: "A number can only count the ticked lines in one of your notes.",
  },
  {
    name: "Tested on",
    says: TRIED_ON,
  },
];
