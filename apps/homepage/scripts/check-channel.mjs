import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mode of ["ok", "401", "blocked"]) {
    const p = await browser.newPage();
    let requests = 0;
    await p.route("https://**/*", (r) => {
      if (r.request().url().includes("channel.io")) requests++;
      return r.abort();
    });
    if (mode !== "blocked")
      await p.addInitScript((mode) => {
        window.calls = [];
        window.ChannelIO = (cmd, opts, cb) => {
          window.calls.push(cmd);
          if (cmd === "boot")
            setTimeout(() => cb(mode === "401" ? { status: 401 } : null), 80);
        };
      }, mode);
    await p.goto("http://127.0.0.1:14365/customer-support", {
      waitUntil: "networkidle",
    });
    assert.equal(requests, 0);
    assert.deepEqual(await p.evaluate(() => window.calls || []), []);
    const floating = p.locator("#custom-button-2");
    const support = p.getByRole("button", { name: "실시간 상담하기" });
    if (mode === "ok") {
      await floating.click();
      await p.waitForFunction(() => window.calls.includes("showMessenger"));
      await support.click();
      assert.deepEqual(await p.evaluate(() => window.calls), [
        "boot",
        "showMessenger",
        "showMessenger",
      ]);
    } else {
      await (mode === "401" ? support : floating).click();
      await p.waitForURL("**/education-inquiry", { timeout: 11000 });
      await p.locator("#name").waitFor();
    }
    console.log("PASS channel", mode);
    await p.close();
  }
} finally {
  await browser.close();
}
