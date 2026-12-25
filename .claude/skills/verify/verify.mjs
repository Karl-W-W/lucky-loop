#!/usr/bin/env node
/* The mechanics of the verify skill. Everything happens in a throwaway COPY of
 * the working tree (commits + uncommitted + untracked files), because the
 * prebuild chain rewrites tracked data files and other agents may be using the
 * checkout. Nothing in the checkout is ever written.
 *
 *   node verify.mjs                      full run; prints the copy's path
 *   node verify.mjs --probe DIR          rebuild an edited copy and drive it again
 *   node verify.mjs --probe DIR --now T  the same, but the clock reads T
 *   node verify.mjs --clean DIR          delete the copy
 *
 * Exit code: 0 no check failed, 1 a check failed, 2 the script itself broke.
 * A check that could not run here is reported as "not done", never as passed. */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drive, findPlaywright } from "./browser.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const MARKER = ".lucky-loop-verify";
const NAME_LIST = "loop/name_tokens_local.py"; // gitignored; only on the loop host
const RETIRED = ["/war", "/loop"]; // CLAUDE.md, "The dashboards left the public site"

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const probeDir = option("--probe");
const cleanDir = option("--clean");
const now = option("--now");
for (const [i, a] of args.entries()) {
  const isValue = ["--probe", "--clean", "--now"].includes(args[i - 1]);
  if (!isValue && !["--probe", "--clean", "--now"].includes(a)) die(`unknown argument ${a}`);
  if (!isValue && !args[i + 1]) die(`${a} needs a value`);
}
if (now && (!probeDir || Number.isNaN(Date.parse(now)))) die("--now needs --probe DIR and a date such as 2027-06-01");

function die(message) {
  console.error(`verify: ${message}`);
  process.exit(2);
}
process.on("uncaughtException", (e) => die(`the script itself broke, so nothing is proven: ${e.stack ?? e}`));

/* ---- the report: the owner's three states, one line per check ---- */
const DONE = "Done and checked";
const UNCHECKED = "Done but unchecked";
const NOT_DONE = "Not done";
const COULD_NOT = "Not done, it could not run here";
const lines = [];
let failed = 0;
function record(state, what, how, showed) {
  if (state === false) failed += 1;
  const label = state === true ? DONE : state === false ? `${NOT_DONE}, the check failed` : state;
  const line = `${label}: ${what}. ${how ? `(${how}) ` : ""}${showed}`;
  lines.push(line);
  console.log(`  ${line}`);
}

/* ---- running things ---- */
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(VERCEL|GIT_|NODE_OPTIONS|NODE_ENV|PORT$)/.test(k)));
Object.assign(env, { NEXT_TELEMETRY_DISABLED: "1", CI: "1", GIT_OPTIONAL_LOCKS: "0" });
const timeEnv = now ? { VERIFY_NOW: now, NODE_OPTIONS: `--require "${join(HERE, "clock.cjs")}"` } : {};

function git(cwd, ...rest) {
  const r = spawnSync("git", ["-C", cwd, ...rest], { env, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`git ${rest.join(" ")}: ${r.stderr}`);
  return r.stdout.toString();
}
function run(logDir, name, command, cwd, extraEnv = {}) {
  const [bin, ...rest] = command.split(" ");
  const r = spawnSync(bin, rest, { cwd, env: { ...env, ...extraEnv }, encoding: "utf8", maxBuffer: 1 << 28, timeout: 900_000 });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}${r.error ? `\n${r.error.message}` : ""}`;
  const log = join(logDir, `${name.replace(/\W+/g, "-")}.log`);
  writeFileSync(log, out);
  return { ok: r.status === 0, out, log };
}
const tail = (out) => out.trim().split("\n").filter((l) => l.trim()).pop()?.trim().slice(0, 220) ?? "no output";

/* ---- the copy ---- */
// A name ending in "/" is another repository inside this one, such as an agent's worktree: not ours.
const changedFiles = (root, since = "HEAD") =>
  [...git(root, "diff", "--name-only", "--no-renames", "-z", since).split("\0"), ...git(root, "ls-files", "-o", "--exclude-standard", "-z").split("\0")].filter((f) => f && !f.endsWith("/"));

function fingerprint(root) {
  const state = { HEAD: git(root, "rev-parse", "HEAD").trim() };
  for (const f of changedFiles(root)) {
    const p = join(root, f);
    const stat = lstatSync(p, { throwIfNoEntry: false });
    state[f] = !stat ? "deleted" : stat.isSymbolicLink() ? readlinkSync(p) : `${stat.mode} ${createHash("sha256").update(readFileSync(p)).digest("hex")}`;
  }
  return state;
}

function makeCopy(root) {
  const dir = mkdtempSync(join(tmpdir(), "lucky-loop-verify-"));
  const site = join(dir, "site");
  writeFileSync(join(dir, MARKER), "");
  mkdirSync(join(dir, "logs"));
  git(root, "clone", "-q", "--no-hardlinks", root, site);
  git(site, "checkout", "-q", "--detach", git(root, "rev-parse", "HEAD").trim());
  for (const f of changedFiles(root)) {
    const from = join(root, f);
    rmSync(join(site, f), { force: true, recursive: true });
    if (lstatSync(from, { throwIfNoEntry: false })) cpSync(from, join(site, f), { verbatimSymlinks: true });
  }
  // Staged, so that `git checkout -- .` in the copy undoes a probe and keeps the change under test.
  git(site, "add", "-A");
  if (existsSync(join(root, NAME_LIST))) symlinkSync(join(root, NAME_LIST), join(site, NAME_LIST));
  return { dir, site };
}

/* ---- gates, tests, build ---- */
const PLAIN = {
  "check:flow": "The architecture drawing still points at real code",
  "check:drift": "The architecture drawing matches the repository",
  "check:redaction": "No private data patterns in the published files",
  "test:redaction": "The privacy filter catches its own test leaks",
  "test:okr": "The goal numbers are calculated by the agreed rule",
  "check:okr": "The goal numbers match the recorded data",
  "check:mcp": "The agents' tool list holds no writing tool",
  "check:legal": "The legal pages are complete and agree with the price card",
  "agents:check": "The agent files match their register",
};
const summaryLine = {
  "check:redaction": (out) => `${out.match(/name gate: [^·\n]*/)?.[0].trim() ?? "name gate line not found"}; ${tail(out)}`,
  "check:mcp": (out) => `${tail(out)}${/NO HOST CHECKED/.test(out) ? " Committed list only, no live machine was asked" : ""}`,
  "test:okr": (out) => ["pass", "fail"].map((k) => out.match(new RegExp(`^\\W*${k} \\d+`, "m"))?.[0].replace(/^\W*/, "") ?? "").join(", "),
};

/* Where this branch left main, so that a change already committed counts too. */
function branchPoint(root) {
  try {
    return git(root, "merge-base", "HEAD", "origin/main").trim();
  } catch {
    return "HEAD";
  }
}

function gates(site, logDir, since) {
  const pkg = JSON.parse(readFileSync(join(site, "package.json"), "utf8"));
  // Read from package.json, so a gate added tomorrow runs without editing this file.
  // They run BEFORE the build: prebuild rewrites data files and would hide a stale one.
  let byName = false;
  for (const name of Object.keys(pkg.scripts).filter((s) => /^(check|test)(:|$)|:check$/.test(s))) {
    const r = run(logDir, name, `npm run -s ${name}`, site);
    if (name === "check:redaction") byName = r.ok && !/local deny-list ABSENT/.test(r.out) && existsSync(join(site, NAME_LIST));
    record(r.ok, PLAIN[name] ?? `The repository's own check ${name}`, `npm run ${name}`, (summaryLine[name] ?? tail)(r.out) + (r.ok ? "" : ` - log ${r.log}`));
  }
  const code = changedFiles(site, since).filter((f) => /\.(m?[jt]s|[jt]sx|cjs)$/.test(f) && existsSync(join(site, f)));
  if (code.length) {
    const r = run(logDir, "lint", `npx --no-install eslint ${code.join(" ")}`, site);
    record(r.ok, "The changed code files pass the code style check", "eslint on the changed files", r.ok ? `${code.length} files, ${r.out.trim() ? tail(r.out) : "nothing to report"}` : `${tail(r.out)} - log ${r.log}`);
  }
  // What the site run cannot reach. A file that does not even parse is caught here;
  // whether it does the right thing is for whoever changed it to show.
  const outside = changedFiles(site, since).filter((f) => !/^(app|content|data|docs|public|\.claude\/skills\/verify)\/|^[^/]+$|\.(md|txt)$/.test(f) && existsSync(join(site, f)));
  const parsers = { py: ["python3", "-c", "import ast,sys; ast.parse(open(sys.argv[1], encoding='utf-8').read(), sys.argv[1])"], sh: ["bash", "-n"] };
  const readable = outside.filter((f) => parsers[f.split(".").pop()]);
  if (readable.length) {
    const bad = readable.map((f) => {
      const [bin, ...rest] = parsers[f.split(".").pop()];
      const r = spawnSync(bin, [...rest, f], { cwd: site, env, encoding: "utf8" });
      return r.status === 0 ? "" : `${f}: ${tail(r.stderr ?? String(r.error))}`;
    }).filter(Boolean);
    record(!bad.length, "The changed Python and shell files can be read by their language", "syntax check, nothing was run", bad.join("; ") || `${readable.length} files`);
  }
  if (outside.length) record(UNCHECKED, "Changed files outside the website", "", `Nothing in this script shows that they do their job: ${outside.join(" ")}`);
  return byName;
}

function build(site, logDir) {
  const ledger = () => JSON.parse(readFileSync(join(site, "data/ledger.json"), "utf8"));
  const before = ledger().commits.length;
  const data = readdirSync(join(site, "data")).map((f) => [join(site, "data", f), readFileSync(join(site, "data", f))]);
  const r = run(logDir, "build", "npm run build", site);
  record(r.ok, "The production site builds, with every gate the deploy runs", "npm run build", r.ok ? `${r.out.match(/Generating static pages[^\n]*\((\d+\/\d+)\)(?![\s\S]*Generating static pages)/)?.[1] ?? "all"} pages generated` : `${tail(r.out)} - log ${r.log}`);
  const after = ledger();
  // prebuild rewrote data files; put the change's own versions back for probing.
  for (const [file, bytes] of data) writeFileSync(file, bytes);
  if (!r.ok) return false;
  record(after.source === "git" && after.commits.length >= before, "The commit history on record did not shrink", "same floor check as CI", `${before} before, ${after.commits.length} derived from ${after.source}`);
  return true;
}

/* ---- the running site ---- */
function pagesIn(site) {
  const found = [];
  const skipped = [];
  (function walk(dir, path) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name), /^\(.*\)$/.test(e.name) ? path : `${path}/${e.name}`);
      else if (/^page\.(tsx|jsx|ts|js|mdx)$/.test(e.name)) (/\[/.test(path) ? skipped : found).push(path || "/");
    }
  })(join(site, "app"), "");
  return { pages: found.filter((p) => !RETIRED.includes(p)).sort(), skipped };
}

async function serve(site, logDir) {
  const port = await new Promise((ok) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port: p } = s.address();
      s.close(() => ok(p));
    });
  });
  // `next start` (node_modules/next/dist/docs/01-app/03-api-reference/06-cli/next.md),
  // started without npm in between so that killing this process kills the server.
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], { cwd: site, env: { ...env, ...timeEnv } });
  const log = join(logDir, "server.log");
  writeFileSync(log, "");
  let out = "";
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => { out += d; appendFileSync(log, d); });
  const stop = () => child.kill("SIGKILL");
  process.on("exit", stop);
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(2));
  const origin = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) break;
    if (await fetch(origin).then((r) => r.ok, () => false)) return { origin, stop, output: () => out };
    await new Promise((r) => setTimeout(r, 500));
  }
  stop();
  throw new Error(`the built site did not start: ${tail(out)} - log ${log}`);
}

async function follow(origin, path, headers = {}) {
  let url = new URL(path, origin);
  const hops = [];
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { redirect: "manual", headers });
    const to = r.headers.get("location");
    if (!(r.status >= 300 && r.status < 400 && to)) return { status: r.status, path: url.pathname, type: r.headers.get("content-type") ?? "", cookie: r.headers.get("set-cookie"), body: await r.text(), hops };
    url = new URL(to, url);
    hops.push({ status: r.status, to: url.pathname });
  }
  return { status: 0, path: "redirect loop", type: "", body: "", hops };
}

async function addresses(site, origin, pages) {
  const bad = [];
  const targets = [];
  for (const p of RETIRED) {
    targets.push(p, `${p}/`, `${p}/any/thing`, `${p}/opengraph-image`, `${p}.rsc`, `${p}.segments/_tree.segment.rsc`);
    // The data files this very build wrote, whatever Next calls them this year.
    const dir = join(site, ".next/server/app", `${p}.segments`);
    if (existsSync(dir)) targets.push(...readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).map((f) => `${p}.segments/${f}`));
  }
  const unique = [...new Set(targets)];
  for (const t of unique) {
    for (const headers of [{}, { RSC: "1" }]) {
      const r = await follow(origin, t, headers);
      if (r.path !== "/" || r.status !== 200) bad.push(`${t} ended at ${r.path} with ${r.status}`);
      else if (r.hops.some((h) => h.to === "/" && [301, 308].includes(h.status))) bad.push(`${t} redirects permanently`);
    }
  }
  record(!bad.length, "The old dashboards and their data addresses all end at the home page", "HTTP requests to the local server", bad.length ? [...new Set(bad)].slice(0, 5).join("; ") : `${unique.length} addresses, all temporary redirects`);

  const broken = [];
  const glued = [];
  const links = new Map();
  for (const p of pages) {
    const { status, body, cookie } = await follow(origin, p);
    if (status !== 200) broken.push(`${p} answers ${status}`);
    if (cookie) broken.push(`${p} sets a cookie`);
    const html = body.replace(/<script[\s\S]*?<\/script>/g, "").replace(/&amp;/g, "&");
    // React marks the seam between two pieces of text. Letters on both sides can mean a
    // lost space ("have" + "run") or an honest ending ("pass" + "es"): a person decides.
    for (const m of html.matchAll(/(\p{L}+)<!-- -->(\p{L}+)/gu)) glued.push(`"${m[1]}${m[2]}" on ${p}`);
    for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) if (/^[/#]/.test(m[1])) links.set(new URL(m[1], origin + p).href, p);
    const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    if (!image) broken.push(`${p} has no share picture`);
    else {
      const u = new URL(image);
      const r = await follow(origin, u.pathname + u.search);
      if (r.status !== 200 || !r.type.startsWith("image/")) broken.push(`share picture of ${p} answers ${r.status}`);
    }
  }
  for (const [href, from] of links) {
    const u = new URL(href);
    const r = await follow(origin, u.pathname + u.search);
    if (r.status !== 200) broken.push(`link ${u.pathname} on ${from} answers ${r.status}`);
    else if (u.hash && !r.body.includes(`id="${decodeURIComponent(u.hash.slice(1))}"`)) broken.push(`link ${u.pathname}${u.hash} on ${from} points at nothing`);
  }
  const map = [...(await follow(origin, "/sitemap.xml")).body.matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname).sort();
  if (map.join() !== pages.join()) broken.push(`sitemap lists ${map.join(" ")} but the pages are ${pages.join(" ")}`);
  if ((await follow(origin, "/no-such-page")).status !== 404) broken.push("an unknown address does not answer 404");
  record(!broken.length, "Every internal link, share picture and sitemap entry works", "HTTP requests to the local server", broken.length ? [...new Set(broken)].slice(0, 5).join("; ") : `${links.size} links, ${pages.length} share pictures, ${map.length} sitemap entries`);
  if (glued.length) record(UNCHECKED, "Two words may have run together", "", `Look at ${[...new Set(glued)].slice(0, 5).join("; ")}`);
}

async function driveSite(site, logDir, outDir) {
  const { pages, skipped } = pagesIn(site);
  const { origin, stop, output } = await serve(site, logDir);
  const read = (f) => JSON.parse(readFileSync(join(site, f), "utf8"));
  let texts = {};
  try {
    await addresses(site, origin, pages);
    const playwright = findPlaywright(site);
    let why = playwright ? "" : "Playwright is not installed on this machine";
    if (playwright) {
      try {
        const r = await drive({ playwright, origin, pages, retired: RETIRED, pricing: read("data/pricing.json"), impressum: read("data/impressum.json"), outDir, now });
        texts = r.texts;
        for (const { ok, what, showed } of r.results) record(ok, what, "Chromium on the local build", showed);
      } catch (e) {
        // No browser binary is a missing tool. Anything else is a real failure.
        if (/Executable doesn't exist|missing dependencies/i.test(e.message)) why = "Playwright is here but its browser is not";
        else record(false, "The browser run finishes", "Chromium on the local build", e.message.split("\n")[0]);
      }
    }
    if (why) record(COULD_NOT, "Browser check: not done", "", `${why}, so the page texts, price card, console errors, cookies, other servers and fonts were not measured`);
    if (skipped.length) record(COULD_NOT, "Pages with a variable address were not opened", "", skipped.join(" "));
    const errors = output().split("\n").filter((l) => /⨯|\bError\b/.test(l));
    record(!errors.length, "The server reported no error while serving", "next start", errors.length ? `${errors[0].trim().slice(0, 200)}` : "0 errors in its log");
  } finally {
    stop();
  }
  return texts;
}

/* ---- the three modes ---- */
const checkCopy = (dir) => {
  if (!existsSync(join(dir, MARKER))) die(`${dir} is not a copy this script made`);
  return resolve(dir);
};

if (cleanDir) {
  rmSync(checkCopy(cleanDir), { recursive: true, force: true });
  console.log(`verify: deleted ${cleanDir}`);
} else if (probeDir) {
  const dir = checkCopy(probeDir);
  const site = join(dir, "site");
  const n = readdirSync(dir).filter((f) => f.startsWith("probe-")).length + 1;
  const outDir = join(dir, `probe-${n}`);
  mkdirSync(outDir);
  console.log(`verify: probe ${n}${now ? `, clock set to ${now}` : ""}`);
  // `next build` alone: the gates would refuse deliberately broken data, and the
  // question here is what a visitor SEES, not whether the gate is awake.
  rmSync(join(site, ".next"), { recursive: true, force: true });
  const r = run(outDir, "build", "npx --no-install next build", site, timeEnv);
  record(r.ok, "The probed site builds", "next build", r.ok ? "built" : `${tail(r.out)} - log ${r.log}`);
  if (r.ok) {
    const texts = await driveSite(site, outDir, outDir);
    console.log("\nWhat a visitor reads now, against the first run:");
    const diff = [];
    for (const [name, text] of Object.entries(texts)) {
      const first = join(dir, "first-run", `${name}.txt`);
      const [a, b] = [existsSync(first) ? readFileSync(first, "utf8") : "", text].map((t) => t.split("\n").map((l) => l.trim()).filter(Boolean));
      for (const l of a.filter((x) => !b.includes(x))) diff.push(`  ${name}  - ${l}`);
      for (const l of b.filter((x) => !a.includes(x))) diff.push(`  ${name}  + ${l}`);
    }
    console.log(diff.join("\n") || (Object.keys(texts).length ? "  no visible text changed" : "  not measured, because no browser ran"));
  }
  console.log(`\nPictures and texts: ${outDir}`);
} else {
  const root = git(HERE, "rev-parse", "--show-toplevel").trim();
  const before = fingerprint(root);
  const { dir, site } = makeCopy(root);
  const logDir = join(dir, "logs");
  console.log(`verify: working in a copy, ${dir}`);
  console.log(`verify: ${Object.keys(before).length - 1} uncommitted files on top of commit ${before.HEAD.slice(0, 7)}\n`);
  let byName = false;
  const install = run(logDir, "install", "npm ci --no-audit --no-fund", site);
  if (!install.ok) {
    record(false, "The dependencies install from the lock file", "npm ci", `${tail(install.out)} - log ${install.log}`);
    record(COULD_NOT, "Browser check: not done", "", "Without dependencies no gate, no test, no build and no page was checked");
  } else {
    byName = gates(site, logDir, branchPoint(root));
    if (build(site, logDir)) {
      try {
        await driveSite(site, logDir, join(dir, "first-run"));
      } catch (e) {
        record(false, "The built site starts", "next start", e.message);
      }
    } else record(COULD_NOT, "Browser check: not done", "", "There is no built site to open, so pages, links, old dashboard addresses, price card, cookies, other servers and fonts were not checked");
  }
  const after = fingerprint(root);
  const moved = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((f) => before[f] !== after[f]);
  if (moved.length) record(UNCHECKED, "Someone else changed files while this ran, and those changes are not covered", "", moved.join(" "));
  else record(true, "The checkout is exactly as it was", "fingerprint before and after", `${Object.keys(before).length - 1} uncommitted files, all unchanged`);
  if (byName) record(true, "The privacy filter also ran with the real names", "npm run check:redaction", "the private name list is on this machine");
  else record(UNCHECKED, "Real names in the published files", "", "The private name list exists only on the loop host, so only the pattern half of the privacy filter ran here");
  record(UNCHECKED, "The live website", "", "This run only saw a local build. Nobody looked at the deployed site");
  if (existsSync(join(dir, "first-run"))) console.log(`\nPictures and page texts: ${join(dir, "first-run")}`);
  console.log(`\nProbe the copy:  node ${join(HERE, "verify.mjs")} --probe ${dir}\nDelete the copy: node ${join(HERE, "verify.mjs")} --clean ${dir}`);
}

if (!cleanDir) {
  console.log(`\n${lines.filter((l) => l.startsWith(DONE)).length} done and checked, ${failed} failed, ${lines.length - failed - lines.filter((l) => l.startsWith(DONE)).length} not checked here.`);
  process.exit(failed ? 1 : 0);
}
