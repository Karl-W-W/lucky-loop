/* Drives the running site in Chromium and MEASURES what the privacy page
 * promises. findPlaywright() returns null when this machine has none. */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function findPlaywright(root) {
  // createRequire, not import: NODE_PATH and global installs only work this way.
  for (const from of [import.meta.url, join(root, "package.json")]) {
    try {
      return createRequire(from)("playwright");
    } catch {}
  }
  return null;
}

const list = (items, max = 4) =>
  [...new Set(items)].slice(0, max).join("; ") + (new Set(items).size > max ? "; and more" : "");

export async function drive({ playwright, origin, pages, retired, pricing, impressum, outDir, now }) {
  mkdirSync(outDir, { recursive: true });
  const browser = await playwright.chromium.launch();
  const results = [];
  const add = (ok, what, showed) => results.push({ ok, what, showed });
  const texts = {};
  const seen = { requests: 0, foreign: [], console: [], broken: [], cookies: [], storage: [], fonts: [], hints: [] };
  const isLocal = (url) => !/^(https?|wss?):/.test(url) || new URL(url).host === new URL(origin).host;

  /* One fresh browser profile per call. Requests to other origins are recorded
   * and then blocked, so a verification run never contacts a third party. */
  async function open(viewport) {
    const context = await browser.newContext({ viewport });
    await context.clock.install(now ? { time: new Date(now) } : {}); // time runs on; provoke() can jump ahead
    context.on("request", (r) => {
      seen.requests += 1;
      if (!isLocal(r.url())) seen.foreign.push(r.url());
    });
    await context.route((url) => !isLocal(url.href), (route) => route.abort());
    context.on("response", async (r) => {
      if (isLocal(r.url()) && r.status() >= 400) seen.broken.push(`${r.status()} ${new URL(r.url()).pathname}`);
      if (r.request().resourceType() === "font") seen.fonts.push(r.url());
      if ((await r.allHeaders().catch(() => ({})))["set-cookie"]) seen.cookies.push(`Set-Cookie from ${r.url()}`);
    });
    const page = await context.newPage();
    // Blocked and failed requests also log an error; they are reported once, by address.
    page.on("console", (m) => m.type() === "error" && isLocal(m.location().url) && !/the server responded with a status of/.test(m.text()) && seen.console.push(`${new URL(page.url()).pathname}: ${m.text()}`));
    page.on("pageerror", (e) => seen.console.push(`${new URL(page.url()).pathname}: ${e.message}`));
    page.on("websocket", (w) => !isLocal(w.url()) && seen.foreign.push(w.url()));
    return { context, page };
  }

  /* Scroll like a reader, then wait: lazy and delayed scripts must get their chance. */
  async function settle(page) {
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => requestAnimationFrame(r));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(800);
  }

  /* Trackers often wait for a sign of life or for a few seconds to pass. Move,
   * type, click everything clickable without leaving the page, then jump ahead
   * two minutes so that every waiting timer fires. */
  async function provoke(page) {
    await page.mouse.move(200, 300);
    await page.mouse.move(210, 320);
    await page.keyboard.press("Tab");
    const n = await page.evaluate(() => {
      window.addEventListener("click", (e) => e.preventDefault(), true);
      window.addEventListener("submit", (e) => e.preventDefault(), true);
      const all = [...document.querySelectorAll("a, button, summary, [role=button], input[type=submit]")];
      for (const el of all) el.click();
      return all.length;
    });
    await page.clock.fastForward("02:00");
    await page.waitForTimeout(400);
    return n;
  }

  async function measurePrivacy(context, page) {
    const path = new URL(page.url()).pathname;
    for (const c of await context.cookies()) seen.cookies.push(`${c.name} (${c.domain}) on ${path}`);
    const found = await page.evaluate(async () => {
      const hints = [...document.querySelectorAll("link[rel][href]")]
        .filter((l) => /preconnect|dns-prefetch|prefetch|preload|stylesheet/.test(l.rel))
        .filter((l) => new URL(l.href).origin !== location.origin)
        .map((l) => `${l.rel} ${l.href}`);
      for (const f of document.querySelectorAll("form[action], [formaction], a[ping]")) {
        const to = f.getAttribute("ping") ?? f.getAttribute("formaction") ?? f.getAttribute("action");
        const url = new URL(to, location.href);
        if (/^http/.test(url.protocol) && url.origin !== location.origin) hints.push(`${f.tagName.toLowerCase()} sends to ${to}`);
      }
      const faces = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, ""));
      const used = getComputedStyle(document.querySelector("h1") ?? document.body).fontFamily.split(",")[0].replace(/["']/g, "").trim();
      return {
        hints,
        headlineFontLoaded: faces.includes(used),
        used,
        storage: [
          ...Object.keys(localStorage).map((k) => `localStorage ${k}`),
          ...Object.keys(sessionStorage).map((k) => `sessionStorage ${k}`),
          ...(await indexedDB.databases()).map((d) => `indexedDB ${d.name}`),
          ...(window.caches ? await caches.keys() : []).map((k) => `cache ${k}`),
          ...((await navigator.serviceWorker?.getRegistrations()) ?? []).map((s) => `service worker ${s.scope}`),
        ],
      };
    });
    seen.hints.push(...found.hints);
    seen.storage.push(...found.storage.map((s) => `${s} on ${path}`));
    return found;
  }

  try {
    const fontless = [];
    const badPages = [];
    const tooWide = [];
    const leftovers = [];
    let clicked = 0;
    for (const path of pages) {
      const name = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
      const { context, page } = await open({ width: 1280, height: 900 });
      const response = await page.goto(origin + path);
      await settle(page);
      const h1 = (await page.locator("h1").allInnerTexts()).join(" ").trim();
      if (response.status() !== 200 || new URL(page.url()).pathname !== path || !h1) {
        badPages.push(`${path} answered ${response.status()}, landed on ${new URL(page.url()).pathname}, headline "${h1}"`);
      }
      const { headlineFontLoaded, used } = await measurePrivacy(context, page);
      if (!headlineFontLoaded) fontless.push(`${path} asks for ${used}, which did not load`);
      texts[name] = await page.locator("body").innerText();
      writeFileSync(join(outDir, `${name}.txt`), texts[name]);
      // The legal gate knows fixed words. This also sees "[your street here]" and broken values.
      for (const m of texts[name].matchAll(/\[[^\]\n]*\]|\{\{|\bundefined\b|\bNaN\b|\bInvalid Date\b|\bLorem\b|\bTODO\b|_{3,}|\bplaceholder\b|\bPlatzhalter\b/gi)) leftovers.push(`${path} shows "${m[0].slice(0, 60)}"`);
      await page.screenshot({ path: join(outDir, `${name}.png`), fullPage: true });

      if (path === "/") {
        const card = page.locator("#pricing");
        const count = await card.count();
        const text = count ? await card.first().innerText() : "";
        const euros = (n) => `€${n.toLocaleString("en-GB")}`;
        const setupAt = text.indexOf(euros(pricing.setup.fromEur));
        const hostedAt = text.indexOf(euros(pricing.hosted.monthlyEur));
        const button = count ? await card.locator("a.ll-cta").first().getAttribute("href") : null;
        const wanted = pricing.paymentLink || `mailto:${impressum.email}`;
        const visible = count === 1 && (await card.isVisible());
        add(
          visible && setupAt >= 0 && hostedAt > setupAt && !!button?.startsWith(wanted),
          "The price card shows the prices from the data file, Setup before Hosted, and its button works",
          count
            ? `setup ${euros(pricing.setup.fromEur)} ${setupAt >= 0 ? "shown" : "MISSING"}, hosted ${euros(pricing.hosted.monthlyEur)} ${hostedAt >= 0 ? "shown" : "MISSING"}, order ${hostedAt > setupAt && setupAt >= 0 ? "right" : "WRONG"}, button goes to ${pricing.paymentLink ? "the payment link" : "e-mail"}${button?.startsWith(wanted) ? "" : ` - WRONG, it is ${button}`}`
            : "no price card on the home page",
        );
      }
      await page.setViewportSize({ width: 390, height: 844 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 0) tooWide.push(`${path} is ${over} pixels too wide`);
      await page.screenshot({ path: join(outDir, `${name}-phone.png`), fullPage: true });
      clicked += await provoke(page);
      await measurePrivacy(context, page);
      await context.close();
    }
    add(!leftovers.length, "No page shows a placeholder or a broken value", leftovers.length ? list(leftovers) : `${pages.length} pages read`);
    add(!badPages.length, "Every public page opens with a headline", badPages.length ? list(badPages) : `${pages.length} pages: ${pages.join(" ")}`);

    // A visitor's walk in ONE profile: whatever is set by moving around shows up here.
    const { context, page } = await open({ width: 1280, height: 900 });
    await page.goto(origin + "/");
    const lost = [];
    for (const path of pages.filter((p) => p !== "/")) {
      const link = page.locator(`footer a[href="${path}"]`).first();
      if (!(await link.count())) {
        lost.push(`no footer link to ${path}`);
        continue;
      }
      await link.click();
      await page.waitForURL(origin + path, { timeout: 10000 }).catch(() => lost.push(`click on ${path} landed on ${page.url()}`));
    }
    await settle(page);
    await measurePrivacy(context, page);
    add(!lost.length, "Clicking through the footer reaches every page", lost.length ? list(lost) : `${pages.length - 1} links clicked`);
    const stayed = [];
    for (const path of retired) {
      await page.goto(origin + path);
      if (new URL(page.url()).pathname !== "/") stayed.push(`${path} stayed on ${page.url()}`);
    }
    add(!stayed.length, "The old dashboard addresses open the home page in the browser", stayed.length ? list(stayed) : retired.join(" "));
    await measurePrivacy(context, page);
    await context.close();

    add(!tooWide.length, "No page is wider than a phone screen", tooWide.length ? list(tooWide) : `${pages.length} pages at 390 pixels`);
    add(!seen.console.length && !seen.broken.length, "No console errors and no broken files", list([...seen.broken, ...seen.console]) || "0 errors, 0 failed files");
    add(!seen.cookies.length, "Privacy promise measured: no cookies", list(seen.cookies) || "0 cookies, 0 Set-Cookie headers");
    add(!seen.storage.length, "Privacy promise measured: nothing kept in browser storage", list(seen.storage) || "0 entries");
    add(!seen.foreign.length && !seen.hints.length, "Privacy promise measured: no contact with any other server", list([...seen.foreign, ...seen.hints]) || `${seen.requests} requests, 0 to another origin, after loading, scrolling, ${clicked} clicks and a two-minute jump ahead`);
    const fontFiles = new Set(seen.fonts);
    add(
      fontFiles.size > 0 && [...fontFiles].every(isLocal) && !fontless.length,
      "Privacy promise measured: fonts come from the site itself",
      fontless.length ? list(fontless) : `${fontFiles.size} font files, ${[...fontFiles].filter((u) => !isLocal(u)).length} from elsewhere`,
    );
  } finally {
    await browser.close();
  }
  return { results, texts };
}
