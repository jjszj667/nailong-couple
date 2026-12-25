/** Real UI, dev fixtures only. No login submissions or writes. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { observeConsole } from "./browser-diagnostics.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.NIWA_PLAYWRIGHT_PATH || "playwright");
const base = process.env.NIWA_TEST_URL || "http://127.0.0.1:3000";
const out = ".artifacts/lagoon";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.NIWA_BROWSER_PATH ? { executablePath: process.env.NIWA_BROWSER_PATH } : { channel: "msedge" }) });
const errors = [];
try {
  for (const width of [390, 1280, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width === 320 ? 660 : 844 }, hasTouch: true });
    observeConsole(page, errors, []);
    page.setDefaultTimeout(12000);
    const open = async path => {
      await page.goto(base + path, { waitUntil: "networkidle", timeout: 60000 });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    async function shot(name) {
      await page.waitForTimeout(1100);
      await page.screenshot({ path: out + "/" + name + width + ".png" });
    }
    async function dragLeft(el) {
      const { x, y, width, height } = await el.boundingBox();
      await page.mouse.move(x + width * .8, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + width * .2, y + height / 2, { steps: 5 });
      await page.mouse.up();
    }
    await open("/login");
    await shot("login");
    await page.getByRole("button", {name: "更新公告"}).click();
    await page.locator("dialog.release-notice[open]").waitFor();
    await shot("update");
    await page.getByRole("button", {name: "我知道了"}).click();
    await page.locator(".release-notice").waitFor({state:"hidden"});
    const initiallyNight = (await page.locator(".sky-switch").getAttribute("aria-checked")) === "true";
    await page.locator(".sky-switch").tap();
    await page.locator(`.motion-environment[data-night="${!initiallyNight}"]`).waitFor();
    if (initiallyNight) {
      await page.locator(".sky-switch").tap();
      await page.locator('.motion-environment[data-night="true"]').waitFor();
    }
    await shot("night");
    const password = page.locator("#login-password");
    await password.fill("demo-password");
    await page.getByRole("button", { name: "显示密码" }).tap();
    assert.equal(await password.getAttribute("type"), "text");
    await page.getByRole("button", { name: "隐藏密码" }).tap();
    assert.equal(await password.getAttribute("type"), "password");
    assert.equal(await password.inputValue(), "demo-password");
    await open("/design-preview");
    await page.locator('.motion-environment[data-night="true"]').waitFor();
    assert.equal(await page.locator(".app-header .sky-switch").count(), 0);
    const hero = page.locator(".hero-companion");
    await page.waitForSelector(".hero-companion[data-awake=true]");
    await hero.locator(".pose-toggle").tap();
    await page.waitForSelector(".hero-companion[data-awake=false]");
    const figure = hero.locator("button.nailong-figure");
    const pose = await hero.getAttribute("data-pose");
    await dragLeft(figure);
    await page.waitForFunction(previous => document.querySelector(".hero-companion")?.getAttribute("data-pose") !== previous, pose);
    assert.notEqual(await hero.getAttribute("data-pose"), pose);
    await figure.press("ArrowLeft");
    assert.equal(await hero.getAttribute("data-pose"), pose);
    await shot("starry-home");
    await page.locator(".home-actions .mood-link").tap();
    await page.waitForURL(url => url.hash === "#mood");
    await page.waitForTimeout(1100);
    await shot("mood");
    await page.getByRole("radio", { name: "开心", exact: true }).click();
    const note = page.locator(".mood-editor textarea");
    await note.fill("保存草稿");
    await page.getByRole("button", { name: "收起", exact: true }).click();
    assert.equal(await note.isVisible(), false);
    await page.getByRole("radio", { name: "开心", exact: true }).click();
    assert.equal(await note.inputValue(), "保存草稿");
    await page.getByRole("button", { name: "更多功能" }).click();
    const menu = page.getByRole("dialog", { name: "更多功能" });
    await menu.waitFor();
    assert.equal(await menu.getByRole("link", { name: "回忆相册" }).getAttribute("href"), "/memories");
    await shot("menu");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await open("/design-preview?lab=sky");
    const skyGroup = page.getByRole("radiogroup", { name: "天空场景模式" });
    await skyGroup.getByRole("radio", { name: "晴空" }).click();
    await page.locator('.motion-environment[data-night="false"]').waitFor();
    await shot("home");
    await skyGroup.getByRole("radio", { name: "随时间自动" }).click();
    assert.equal(await skyGroup.getByRole("radio", { name: "随时间自动" }).getAttribute("aria-checked"), "true");
    await page.close();
    console.log("PASS sky mode, password, pose, mood link, menu", width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
