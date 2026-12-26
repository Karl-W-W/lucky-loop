/* What counts as an offer while data/pricing.json says `offered: false`.
 * Pure functions, so scripts/legal-offer.test.mjs can try them on made-up lines;
 * scripts/check-legal.mjs runs them on the real pages and refuses the build.
 *
 * A word list, not understanding: it catches amounts, billing periods and the
 * names of common payment providers. A price written out in words
 * ("fünfhundert im Monat") gets past it, so a human still reads the text. */

// No \b after a sign: \b needs a letter or digit beside it, so "499 €." never matched.
// Codes and words use letter lookarounds instead, so "499EUR" counts and "Europa" does not.
const CURRENCY = /[€$£¥]|&(?:euro|pound|yen|dollar);|(?<!\p{L})(?:EUR|Euros?|USD|(?:US-?)?Dollars?|CHF|Franken|GBP)(?!\p{L})/iu;
const PERIOD = "(?:monatlich|jährlich|wöchentlich|monthly|yearly|annually|(?:im|pro|je|per|a|/)\\s*(?:Monat|Jahr|Woche|month|year|week|mo)(?!\\p{L}))";

export const OFFER_WORDS = [
  CURRENCY,
  /\d\s*,\s*[-–—]/, // 499,-
  new RegExp(`\\d[\\d.,]*\\s*[-–—]?\\s*${PERIOD}`, "iu"), // 499 monatlich
  /pro Monat|per month|Monatsgebühr|monthly fee/i,
  /Einrichtungsgebühr|setup fee/i,
  /Lucky Loop Hosted/i,
  /Stripe|PayPal|Klarna|Mollie|Gumroad|Lemon\s?Squeezy|\bPaddle\b|\bSEPA\b/i,
];

/** The first match of every pattern that hits, in the page's own words. */
export function offerHits(text) {
  return OFFER_WORDS.map((re) => text.match(re)?.[0]).filter(Boolean);
}

// An allow-list: a price field under any name is refused, not only the names we thought of.
const FIELDS_WHEN_NOT_OFFERED = ["schema", "about", "offered", "updatedAt"];

/** What is wrong with a pricing.json that says `offered: false`. */
export function notOfferedProblems(pricing) {
  return [
    ...Object.keys(pricing).filter((k) => !FIELDS_WHEN_NOT_OFFERED.includes(k)).map((k) => `"${k}" is set although offered is false`),
    ...Object.entries(pricing).flatMap(([k, v]) => offerHits(JSON.stringify(v)).map((hit) => `"${k}" says "${hit}" although offered is false`)),
  ];
}
