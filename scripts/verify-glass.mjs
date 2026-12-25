/** No credentials or production writes: all actions run in the local fixtures. */
import { observeConsole } from "./browser-diagnostics.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)(process.env.NIWA_PLAYWRIGHT_PATH || "playwright");
const base = process.env.NIWA_TEST_URL || "http://127.0.0.1:3000";
const out = ".artifacts/liquid-glass";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.NIWA_BROWSER_PATH ? { executablePath: process.env.NIWA_BROWSER_PATH } : { channel: "msedge" }) });
const errors = [], driverWarnings = [];
try {
  for (const width of [390, 320, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 768, reducedMotion: width === 320 ? "reduce" : "no-preference" });
    page.setDefaultTimeout(30000);
    observeConsole(page, errors, driverWarnings);
    const shot = async name => {
      await page.waitForTimeout(550);
      await page.screenshot({path: out + "/" + name + "-" + width + ".png"});
    };
    const button = name => page.getByRole("button", {name, exact: true});
    try {
      await page.goto(base + "/design-preview?lab=1", {waitUntil:"networkidle", timeout:60000});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot("home");
      console.log("rendered glass",width,await page.locator("[data-glass-ready]").count());
      await button("添加纪念日").click();
      const dialog = page.getByRole("dialog", {name:"添加纪念日"});
      await dialog.waitFor();
      await dialog.getByLabel("纪念日名称").fill("小屋的第一天");
      await shot("calendar");
      await dialog.getByRole("radio", {name:"仅这一次"}).click();
      await dialog.getByRole("combobox").click();
      await page.waitForFunction(() => {
        const option = document.querySelector('[role="option"]');
        return option && Number(getComputedStyle(option).opacity) > .9;
      });
      await shot("select");
      await page.getByRole("option",{name:"旅行"}).click();
      const day = dialog.locator('[role="spinbutton"]').last();
      await day.focus();
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(450);
      const data = await dialog.locator("form").evaluate(el => Object.fromEntries(new FormData(el)));
      console.log(data);
      assert.equal(data.event_type,"travel");
      assert.equal(data.repeat_type,"none");
      assert.equal(data.event_date,"2026-10-04");
      assert.match(data.return_to,/date=2026-10-04/);
      await button("关闭添加纪念日界面").click();
      await dialog.waitFor({state:"hidden"});
      await button("拆开今天的祝福").click();
      await page.getByText("下一个今天，也要一起过。♡").waitFor();
      await page.waitForTimeout(1150);
      await button("预览兑换确认").first().click();
      const slide = page.getByRole("slider", {name:"滑动申请兑换"});
      await slide.waitFor();
      await shot("redeem");
      const track = await slide.boundingBox();
      const y = track.y + track.height/2;
      await page.evaluate(() => {
        window.previewSubmits = 0;
        document.addEventListener("submit", () => window.previewSubmits++, true);
      });
      await page.mouse.move(track.x+22,y);
      await page.mouse.down();
      await page.mouse.move(track.x+track.width*0.24,y,{steps:4});
      await page.mouse.up();
      // A second gesture must start on the thumb after the partial drag springs back.
      await page.waitForFunction(() => {
        const track = document.querySelector('[role="slider"]');
        return track?.getAttribute("aria-valuenow") === "0" && !track.hasAttribute("data-glass-traveling");
      });
      assert.ok(await slide.isVisible());
      await page.mouse.move(track.x+22,y);
      await page.mouse.down();
      await page.mouse.move(track.x+track.width-3,y,{steps:14});
      await page.mouse.up();
      await page.locator('.feedback-stage[data-kind="redeem"]').waitFor();
      await page.getByText("已预览兑换申请", {exact:true}).first().waitFor({state:"attached"});
      await shot("toast");
      assert.equal(await page.evaluate(() => window.previewSubmits), 1);
      await button("查看完整更新内容").click();
      await page.getByText("小屋的每一次更新。").waitFor();
      await button("收起更新内容").click();
      await button("编辑愿望").click();
      await page.getByText("把小愿望收藏起来。").waitFor();
      await button("按日期查找").click();
      await button("选好啦").click();
      await button("2026-10-03").waitFor();
      await page.goto(base+"/login",{waitUntil:"networkidle",timeout:40000});
      const email = page.locator('input[name="email"]');
      await email.fill("sample@example.com");
      await button("清空邮箱").click();
      assert.equal(await email.inputValue(),"");
      await page.locator("input[type=password]").focus();
      await shot("login");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log("PASS",width);
    } catch(error) {
      await shot("failure");
      console.log((await page.locator("body").innerText()).slice(-420));
      throw error;
    } finally { await page.close(); }
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
