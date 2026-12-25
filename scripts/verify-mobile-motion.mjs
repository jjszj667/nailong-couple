/** Read-only fixture QA: never signs in or writes production business data. */
import { observeConsole } from "./browser-diagnostics.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NIWA_PLAYWRIGHT_PATH || "playwright");
const base = process.env.NIWA_TEST_URL || "http://127.0.0.1:3000";
const out = path.resolve(".artifacts/mobile-motion-20261004");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.NIWA_BROWSER_PATH ? { executablePath: process.env.NIWA_BROWSER_PATH } : { channel: "msedge" }) });
const results = { driverWarnings: [], cases: [], errors: [], limitations: ["Touch-capable Chromium emulation, not physical iOS / WeChat performance certification.", "Development fixtures only; no authenticated business writes."] };
async function record(name, work) { await work(); results.cases.push(name); console.log(`PASS ${name}`); }
try {
  for (const width of [320, 390, 430, 768]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 768, hasTouch: true, reducedMotion: "no-preference" });
    const page = await context.newPage();
    observeConsole(page, results.errors, results.driverWarnings);
    await page.goto(`${base}/design-preview?lab=1`, { waitUntil: "networkidle" });
    const hero = page.locator(".hero-companion");
    await hero.scrollIntoViewIfNeeded();
    await page.waitForSelector(".hero-companion[data-awake=true]");
    await record(`visible first-screen character moves without hover ${width}px`, async () => {
      assert.equal(await hero.getAttribute("data-awake"), "true");
      assert.equal(await hero.getAttribute("data-pose"), "cuddle");
      const art = hero.locator(".nailong-art");
      assert.equal(await art.evaluate(el => getComputedStyle(el).animationIterationCount), "infinite");
      assert.equal(await art.evaluate(el => getComputedStyle(el).animationPlayState), "running");
      const first = await art.evaluate(el => getComputedStyle(el).transform);
      await page.waitForTimeout(600);
      assert.notEqual(await art.evaluate(el => getComputedStyle(el).transform), first);
      await page.waitForFunction(() => {
        const image = document.querySelector(".hero-companion img");
        return image?.complete && image.naturalWidth > 0;
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(out, `arrival-${width}.png`) });
    });
    await record(`touch changes image, and manual pause works ${width}px`, async () => {
      await hero.getByRole("switch", { name: "自动轮播动作" }).tap();
      await page.waitForFunction(() => document.querySelector(".hero-companion")?.getAttribute("data-awake") === "false");
      assert.equal(await hero.getAttribute("data-awake"), "false");
      assert.equal(await hero.locator(".nailong-art").evaluate(el => getComputedStyle(el).animationPlayState), "paused");
      // Compare while paused so the six-second timer cannot race a touch on a slow GPU.
      const before = await hero.getAttribute("data-pose");
      await hero.locator(".nailong-figure").tap();
      assert.notEqual(await hero.getAttribute("data-pose"), before);
      if (before === "cuddle") assert.equal(await hero.getAttribute("data-pose"), "bubbles");
      await hero.getByRole("switch", { name: "自动轮播动作" }).tap();
      await page.waitForFunction(() => document.querySelector(".hero-companion")?.getAttribute("data-awake") === "true");
      assert.equal(await hero.getAttribute("data-awake"), "true");
    });
    await record(`six real transparent images and larger mobile feature hero ${width}px`, async () => {
      const gallery = page.getByRole("region", { name: "六种新增手机角色" });
      const images = gallery.locator("img");
      assert.equal(await images.count(), 6);
      for (const image of await images.all()) {
        await image.evaluate(el => el.closest(".soft-card").scrollIntoView({ block: "center", behavior: "instant" }));
        await page.waitForFunction(src => [...document.images].some(image => image.src === src && image.complete && image.naturalWidth === 512), await image.getAttribute("src").then(src => new URL(src, base).href));
      }
      assert.equal(new Set(await images.evaluateAll(nodes => nodes.map(node => node.getAttribute("src")))).size, 6);
      // IntersectionObserver may run a frame after the last image is decoded.
      await page.waitForFunction(() => {
        const hero = document.querySelector(".hero-companion");
        return hero?.getBoundingClientRect().bottom <= 0 && hero.dataset.awake === "false";
      }, null, { timeout: 2500 });
      assert.equal(await hero.getAttribute("data-awake"), "false");
      const feature = page.locator('[data-feature="checkin"] .feature-character').first();
      await feature.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('[data-feature="checkin"] .feature-character')?.closest(".feature-hero")?.classList.contains("is-revealed"));
      await feature.evaluate(el => Promise.all(el.closest(".feature-hero").getAnimations().map(animation => animation.finished)));
      assert.equal(await feature.getAttribute("data-pose"), "rice");
      assert.ok((await feature.boundingBox()).width >= 118);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await gallery.scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, `characters-${width}.png`) });
    });
    if (width === 390) {
      await hero.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
      await record("autoplay rotates; pause survives a full timer interval", async () => {
        const before = await hero.getAttribute("data-pose");
        await page.waitForTimeout(6400);
        assert.notEqual(await hero.getAttribute("data-pose"), before);
        await hero.getByRole("switch", { name: "自动轮播动作" }).tap();
        const paused = await hero.getAttribute("data-pose");
        await page.waitForTimeout(6400);
        assert.equal(await hero.getAttribute("data-pose"), paused);
        await hero.getByRole("switch", { name: "自动轮播动作" }).tap();
      });
      await record("reduced motion change stops live motion and automatic switching", async () => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.waitForFunction(() => document.documentElement.dataset.motion === "lite" &&
          document.querySelector(".hero-companion")?.getAttribute("data-awake") === "false", null, { timeout: 2500 });
        assert.equal(await hero.locator(".nailong-art").evaluate(el => getComputedStyle(el).animationName), "none");
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.waitForFunction(() => document.querySelector(".hero-companion")?.getAttribute("data-awake") === "true");
      });
      await record("system and saved motion preferences work together", async () => {
        for (const saved of ["lite", "full"]) {
          await page.evaluate(value => {
            localStorage.setItem("niwa-motion", value);
            window.dispatchEvent(new StorageEvent("storage", { key: "niwa-motion", newValue: value }));
          }, saved);
          for (const reducedMotion of ["reduce", "no-preference"]) {
            await page.emulateMedia({ reducedMotion });
            const expected = reducedMotion === "reduce" ? "lite" : saved;
            await page.waitForFunction(level =>
              document.documentElement.dataset.motion === level &&
              document.querySelector(".hero-companion")?.dataset.awake === String(level === "full"), expected);
          }
        }
      });
      await page.goto(`${base}/login`, { waitUntil: "networkidle" });
      await record("mobile login retains form and visible companion", async () => {
        assert.equal(await page.locator('input[type="email"]').count(), 1);
        assert.equal(await page.locator(".login-companion").isVisible(), true);
        assert.equal(await page.locator('input[autocomplete="current-password"]').count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: path.join(out, "login-390.png"), fullPage: true });
      });
    }
    await context.close();
  }
  assert.deepEqual(results.errors, []);
} catch (error) { results.failure = error.stack; throw error; }
finally { await writeFile(path.join(out, "results.json"), JSON.stringify(results, null, 2)); await browser.close(); }
