/* Proves the legal gate refuses an offer while nothing is sold. Run:
 *   node --test scripts/legal-offer.test.mjs      (npm run test:legal)
 * The last tests run the real gate on a copy of the real pages, so a pattern
 * that works here but is not wired into the build is red too. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { notOfferedProblems, offerHits } from "./legal-offer.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AGB = "content/legal/agb.md";
const PRICING = "data/pricing.json";

const OFFERS = [
  "499 €.", "499 €", "499 € im Monat", "499€", "2.500,00 €", "€499", "€ 499", "EUR 499", "499 EUR", "499EUR",
  "499 Euro.", "499 euros", "499,- monatlich", "499,–", "499 monatlich", "499 im Monat", "499/month", "$499", "499 USD", "499 CHF",
  "£499", "499 €", "499 &euro;", "https://paypal.me/example", "Zahlung über Stripe", "per SEPA-Lastschrift",
  "Lucky Loop Hosted", "eine Einrichtungsgebühr",
];
const HARMLESS = [
  "Wir antworten innerhalb eines Monats.", "We answer within one month.", "bis zu zwei Monate", "31 days in a row",
  "Art. 12 Abs. 3 DSGVO", "§ 14 BGB", "in der Europäischen Union", "separate", "Stand: 26. Dezember 2026",
  "Es gibt keinen Bezahlvorgang, und wir verarbeiten keine Zahlungsdaten.",
];

test("every way to write a price or name a payment provider is an offer", () => {
  for (const line of OFFERS) assert.ok(offerHits(line).length, `not caught: ${line}`);
});
test("ordinary legal text is not an offer", () => {
  for (const line of HARMLESS) assert.deepEqual(offerHits(line), [], line);
});
test("pricing.json: no other field while nothing is offered", () => {
  const today = JSON.parse(readFileSync(join(ROOT, PRICING), "utf8"));
  assert.deepEqual(notOfferedProblems(today), []);
  for (const extra of [{ price: 499 }, { monthlyEur: 499 }, { hosted: {} }, { paymentLink: "" }, { about: "now 499 €" }])
    assert.ok(notOfferedProblems({ ...today, ...extra }).length, JSON.stringify(extra));
});

/** Runs the real gate on a copy of the real content, after `change` has edited it. */
function gate(change) {
  const dir = mkdtempSync(join(tmpdir(), "legal-gate-"));
  try {
    mkdirSync(join(dir, "scripts"));
    for (const f of ["check-legal.mjs", "legal-offer.mjs"]) cpSync(join(ROOT, "scripts", f), join(dir, "scripts", f));
    for (const d of ["data", "content"]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
    change(dir);
    return spawnSync(process.execPath, [join(dir, "scripts/check-legal.mjs")], { encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const edit = (file, fn) => (dir) => writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), "utf8")));

test("the gate passes today's pages", () => {
  const r = gate(() => {});
  assert.equal(r.status, 0, r.stderr);
});
test("the gate refuses each offer in the AGB", () => {
  for (const line of OFFERS) {
    const r = gate(edit(AGB, (s) => s.replace(/^Stand:/m, `${line}\n\nStand:`)));
    assert.equal(r.status, 1, `stayed green on: ${line}`);
    assert.match(r.stderr, /agb\.md: says/, line);
  }
});
test("the gate refuses a price field in pricing.json", () => {
  for (const key of ["price", "monthlyEur"]) {
    const r = gate(edit(PRICING, (s) => JSON.stringify({ ...JSON.parse(s), [key]: 499 })));
    assert.equal(r.status, 1, key);
    assert.match(r.stderr, new RegExp(`"${key}" is set`));
  }
});
