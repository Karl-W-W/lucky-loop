/**
 * check-legal — the legal gate (2026-09-22).
 *
 * The Stripe-minimum pages (pricing card, Impressum, Datenschutz, AGB, Kontakt)
 * render CONTENT that Karl types: data/impressum.json, data/pricing.json and
 * content/legal/*.md. A placeholder, an empty field or a draft marker in any of
 * them is a legal page that lies — so this gate refuses the build (npm prebuild)
 * and the CI gates job. It checks shape and consistency only; whether a sentence
 * is TRUE is a human's job and is not claimed here.
 *   node scripts/check-legal.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["impressum", "datenschutz", "agb", "kontakt"];
const FORBIDDEN = ["{{", "}}", "[[", "]]", "TODO", "TBD", "FIXME", "XXX", "Muster", "Lorem", "PLACEHOLDER", "coming soon"];
const has = (s, t) => s.toLowerCase().includes(t.toLowerCase());
const problems = [];

function read(p) {
  const abs = join(ROOT, p);
  if (!existsSync(abs)) { problems.push(`${p}: missing`); return ""; }
  const s = readFileSync(abs, "utf8");
  if (!s.trim()) problems.push(`${p}: empty`);
  return s;
}
function nonEmpty(obj, key, file) {
  const v = obj[key];
  if (typeof v !== "string" || !v.trim()) problems.push(`${file}: "${key}" is empty`);
  else if (FORBIDDEN.some((t) => has(v, t))) problems.push(`${file}: "${key}" holds a placeholder`);
}

const impressum = JSON.parse(read("data/impressum.json") || "{}");
for (const k of ["name", "street", "city", "country", "email", "responsible"]) nonEmpty(impressum, k, "data/impressum.json");
if (impressum.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(impressum.email)) problems.push("data/impressum.json: email is not an address");

const pricing = JSON.parse(read("data/pricing.json") || "{}");
// Two states, never a mix (Karl, 2026-12-26: nothing is sold while the preview is out).
// `offered: false` must be written out; a missing field is not "nothing for sale".
const selling = pricing.offered !== false;
if (selling && typeof pricing.hosted !== "object" && typeof pricing.setup !== "object") problems.push("data/pricing.json: neither `offered: false` nor an offer");
if (!selling) for (const k of ["hosted", "setup", "paymentLink", "methods"]) if (k in pricing) problems.push(`data/pricing.json: "${k}" is set although offered is false`);
if (selling) {
if (pricing.currency !== "EUR") problems.push("data/pricing.json: currency must be EUR");
if (pricing.audience !== "business") problems.push("data/pricing.json: audience must be \"business\" (B2B only, Karl 2026-09-22)");
if (!Number.isInteger(pricing.hosted?.monthlyEur) || pricing.hosted.monthlyEur <= 0) problems.push("data/pricing.json: hosted.monthlyEur must be a positive integer");
if (!Number.isInteger(pricing.setup?.fromEur) || pricing.setup.fromEur <= 0) problems.push("data/pricing.json: setup.fromEur must be a positive integer");
if (!Array.isArray(pricing.methods) || pricing.methods.length === 0) problems.push("data/pricing.json: methods is empty");
if (typeof pricing.paymentLink !== "string" || (pricing.paymentLink && !/^https:\/\/(buy|checkout)\.stripe\.com\//.test(pricing.paymentLink)))
  problems.push("data/pricing.json: paymentLink must be empty or a https://buy.stripe.com/… or https://checkout.stripe.com/… URL");
}

const texts = {};
for (const page of PAGES) {
  const p = `content/legal/${page}.md`;
  const s = read(p); texts[page] = s;
  if (!s) continue;
  for (const t of FORBIDDEN) if (has(s, t)) problems.push(`${p}: contains "${t}"`);
  if (!/^# /m.test(s)) problems.push(`${p}: no "# " title`);
  if (!/^Stand: \d{1,2}\. \w+ \d{4}\s*$/m.test(s)) problems.push(`${p}: no closing "Stand: <date>" line`);
  if (/^\|/m.test(s) || /<[a-z]+[ >]/i.test(s)) problems.push(`${p}: tables or HTML are not rendered — plain markdown only`);
}
// Impressum block must match the JSON, character for character.
if (texts.impressum) for (const k of ["name", "street", "city", "email"]) {
  if (impressum[k] && !texts.impressum.includes(impressum[k])) problems.push(`content/legal/impressum.md: does not carry data/impressum.json "${k}" (${impressum[k]})`);
}
// The phone is optional, but the texts must agree with the JSON either way:
// a number in the data with "gibt es nicht" on the page is the drift this catches.
for (const page of ["impressum", "kontakt"]) {
  const s = texts[page]; if (!s) continue;
  if (impressum.phone && !s.includes(impressum.phone)) problems.push(`content/legal/${page}.md: does not carry data/impressum.json "phone" (${impressum.phone})`);
  if (impressum.phone && /Telefonnummer gibt es nicht|no phone (line|number)/i.test(s)) problems.push(`content/legal/${page}.md: says there is no phone, but data/impressum.json has one`);
}
// Nothing for sale: no legal page may still name a price, a paid product or a payment provider.
const OFFER_WORDS = [/€\s?\d|\d\s?(€|EUR|Euro)\b/i, /Lucky Loop Hosted/i, /Stripe/i, /\bSEPA\b/i, /Einrichtungsgebühr|setup fee/i, /Monatsgebühr|per month|pro Monat/i];
if (!selling) for (const page of PAGES) for (const re of OFFER_WORDS) {
  const hit = (texts[page] || "").match(re);
  if (hit) problems.push(`content/legal/${page}.md: says "${hit[0]}", but data/pricing.json says nothing is offered`);
}
// The AGB must carry the same amounts the price card shows.
if (selling && texts.agb) {
  const m = String(pricing.hosted?.monthlyEur ?? ""), s = String(pricing.setup?.fromEur ?? "");
  const sDot = s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (m && !texts.agb.includes(m)) problems.push(`content/legal/agb.md: does not state the monthly price ${m}`);
  if (s && !texts.agb.includes(s) && !texts.agb.includes(sDot)) problems.push(`content/legal/agb.md: does not state the setup price ${sDot}`);
  if (!/§\s*14\s*BGB/.test(texts.agb)) problems.push("content/legal/agb.md: must state the B2B scope (§ 14 BGB)");
  if (/Widerrufsbelehrung|Widerrufsformular|312k/.test(texts.agb)) problems.push("content/legal/agb.md: consumer clauses (Widerruf, § 312k) do not belong in a B2B-only AGB");
}

// The maturity sentence in the AGB and on the Kontakt page restates numbers
// that /war and / DERIVE at build (data/okrs.json O3/KR1.derived, from
// data/loop-runs.json). Hand-typed prose drifts; this check fails the build
// when the legal pages no longer carry the derived pass count or miss one of
// the derived document types — the same rule as the price mismatch above.
const DOC_WORDS = {
  invoice: /Rechnung|invoice/i, "vat-invoice": /Umsatzsteuerrechnung|VAT invoice/i, receipt: /Beleg|receipt/i,
  other: /sonstig|other document/i, reminder: /Mahnung|reminder/i, statement: /Kontoauszug|statement/i, notice: /Bescheid|notice/i,
};
const NUM_WORDS = { 1: "ein|one", 2: "zwei|two", 3: "drei|three", 4: "vier|four", 5: "fünf|five", 6: "sechs|six", 7: "sieben|seven", 8: "acht|eight", 9: "neun|nine", 10: "zehn|ten" };

// A FLOOR, not an equality (2026-11-07). The equality rule deadlocked the publish hop twice:
// every new pass moved the derived count, the Action's PR went red on this gate, and only a
// hand edit plus a public push could free it (stale since 2026-10-27; the 16-document fix of
// 10-29 was itself stale at 20 passes before anyone merged it). A dated sentence ("Mit Stand
// vom …, N Dokumente") stays TRUE as the loop grows; what would make it false is claiming MORE
// than the loop did, or naming a document type the loop never processed. So: the stated count
// must exist and be <= the derived total; every type the loop processed must be named or
// covered by "sonstige/other documents"; a named type the loop never saw is refused.
const WORD_NUM = Object.fromEntries(Object.entries(NUM_WORDS).flatMap(([n, w]) => w.split("|").map((x) => [x.toLowerCase(), Number(n)])));
export function maturityProblems(texts, d) {
  const out = [];
  const total = d.passes + (d.fixturesExcluded || 0);
  const types = d.docTypes || [];
  for (const page of ["agb", "kontakt"]) {
    const s = texts[page]; if (!s) continue;
    const counts = [...s.matchAll(/(\d+|[a-zäöü]+)\s+(Dokumente|documents)\s+(verarbeitet|processed)/gi)]
      .map((m) => (/^\d+$/.test(m[1]) ? Number(m[1]) : WORD_NUM[m[1].toLowerCase()]))
      .filter((n) => Number.isInteger(n));
    if (!counts.length) out.push(`content/legal/${page}.md: the maturity sentence states no document count ("N Dokumente verarbeitet")`);
    for (const n of counts) if (n > total) out.push(`content/legal/${page}.md: claims ${n} documents, but the loop derived only ${total} — the page overstates`);
    const para = s.split(/\n\s*\n/).filter((p) => /(Dokumente|documents)\s+(verarbeitet|processed)/i.test(p)).join("\n");
    const covered = DOC_WORDS.other.test(para);
    for (const t of types) {
      const re = DOC_WORDS[t];
      if (re && !re.test(para) && !covered) out.push(`content/legal/${page}.md: derived document type "${t}" is neither named nor covered by "sonstige Dokumente"`);
    }
    for (const [t, re] of Object.entries(DOC_WORDS)) {
      if (t !== "other" && !types.includes(t) && re.test(para) && !(t === "invoice" && types.includes("vat-invoice"))) out.push(`content/legal/${page}.md: names "${t}", a document type the loop never processed`);
    }
  }
  return out;
}
try {
  const okrs = JSON.parse(read("data/okrs.json") || "{}");
  const kr1 = (okrs.objectives || []).find((o) => o.id === "O3")?.keyResults?.find((k) => k.id === "KR1");
  const d = kr1 && kr1.derived;
  if (selling && d && Number.isInteger(d.passes)) problems.push(...maturityProblems(texts, d));
} catch (e) { problems.push(`data/okrs.json: unreadable for the maturity check (${e.message})`); }

if (problems.length) {
  console.error(`check-legal: REFUSING — ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`check-legal: ok — impressum ${impressum.name} · ${selling ? `hosted €${pricing.hosted.monthlyEur}/month · setup from €${pricing.setup.fromEur} · paymentLink ${pricing.paymentLink ? "set" : "empty (mailto)"}` : "nothing offered for sale"} · ${PAGES.length} legal pages`);
