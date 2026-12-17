import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
(async () => {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  try {
    for (const allow of [true, false]) {
      const p = await b.newPage({
        viewport: { width: allow ? 390 : 1440, height: 860 },
        colorScheme: allow ? "dark" : "light",
      });
      p.setDefaultTimeout(5500);
      let events = [],
        tags = 0,
        payloads = [];
      await p.route("**/*", async (route) => {
        const r = route.request(),
          u = new URL(r.url());
        if (u.hostname === "www.googletagmanager.com") {
          tags++;
          return route.fulfill({
            contentType: "application/javascript",
            body: "/* intercepted */",
          });
        }
        if (u.hostname !== "127.0.0.1") return route.abort();
        if (u.pathname === "/api/education-inquiry") {
          payloads.push(r.postDataJSON());
          return route.fulfill({
            status: payloads.length === 1 ? 500 : 200,
            json: { success: payloads.length > 1 },
          });
        }
        if (r.method() !== "GET") return route.abort();
        return route.continue();
      });
      p.on("pageerror", (e) => console.log("error", e.message.slice(0, 100)));
      const base = "http://127.0.0.1:14365";
      await p.goto(base + "/analytics-device");
      await p.getByRole("button", { name: "내부 01" }).click();
      await p.reload();
      await p.getByText("현재 유형 · 내부 01").waitFor();
      for (const [label, value] of [
        ["개발·테스트", "test"],
        ["등록 해제", "external"],
        ["내부 02", "internal_02"],
      ]) {
        await p.getByRole("button", { name: label }).click();
        assert.equal(
          await p.evaluate(
            () => localStorage.getItem("yfl-visitor-v1") || "external"
          ),
          value
        );
      }
      assert.equal(tags, 0);
      await p.goto(
        base + "/blog?utm_source=instagram&utm_campaign=profile&contact=PRIVATE"
      );
      const consent = p.getByRole("button", {
        exact: true,
        name: allow ? "동의" : "거부",
      });
      await consent.waitFor();
      assert.equal(tags, 0);
      await consent.click();
      await p.locator('footer a[href="/education-inquiry"]').click();
      await p.waitForURL("**/education-inquiry");
      await p.locator("form button[type=submit]").click();
      await p.locator("#name").fill("PRIVATE");
      await p.locator("#organization").fill("ORGPRIVATE");
      await p.locator("#phoneNumber").fill("01000000000");
      for (let n of ["budget", "target"])
        await p
          .locator("input[name=" + n + "]")
          .first()
          .check();
      await p.locator("#details").fill("SECRETVALUE");
      await p.locator("#agreement").check();
      const submit = p.locator("form button[type=submit]");
      for (let i = 0; i < 2; i++) {
        const dialog = p.waitForEvent("dialog").then(async (d) => {
          console.log(d.message());
          await d.dismiss();
        });
        await Promise.all([submit.click(), dialog]);
      }
      await p.getByText("접수 완료", { exact: true }).waitFor();
      events = await p.evaluate(() =>
        Array.from(window.dataLayer || [], (x) => Array.from(x))
      );
      for (const event of events.filter((x) => x[0] === "event"))
        assert.equal(event[2].visitor_type, "internal_02");
      console.log({
        allow,
        tags,
        events: events.map((x) => x[1]).filter((x) => typeof x === "string"),
        visit: payloads[1].visit,
      });
      for (const name of [
        "inquiry_click",
        "inquiry_validation_error",
        "inquiry_start",
        "inquiry_submit",
      ])
        assert.equal(
          events.filter((x) => x[1] === name).length,
          +allow * (name === "inquiry_submit" ? 2 : 1),
          name
        );
      assert.equal(payloads.length, 2);
      assert.equal(tags, +allow);
      if (allow) {
        const init = events.findIndex(([name]) => name === "set");
        assert.ok(
          init >= 0 && init < events.findIndex(([name]) => name === "js")
        );
        assert.equal(events[init][1].page_location, base + "/blog");
        assert.equal(events[init][1].send_page_view, false);
      }
      assert.equal(
        events.filter((x) => x[1] === "generate_lead").length,
        +allow
      );
      assert.equal(
        events.filter((x) => x[1] === "inquiry_error").length,
        +allow
      );
      assert.equal(
        events.filter((x) => x[1] === "page_view").length,
        2 * Number(allow)
      );
      assert.doesNotMatch(
        JSON.stringify(events),
        /PRIVATE|SECRETVALUE|0100000|utm_source/
      );
      assert.equal(payloads[1].visit?.source, allow ? "instagram" : undefined);
      await p.goto(base + "/customer-support");
      await p.waitForLoadState("networkidle");
      for (const [protocol, name] of [
        ["tel", "contact_phone_click"],
        ["mailto", "contact_email_click"],
      ]) {
        await p
          .locator('a[href^="' + protocol + ':"]')
          .first()
          .evaluate((a) => {
            a.addEventListener("click", (e) => e.preventDefault(), {
              once: true,
            });
            a.click();
          });
        assert.equal(
          await p.evaluate(
            (n) => (window.dataLayer || []).filter((x) => x[1] === n).length,
            name
          ),
          +allow,
          name
        );
      }
      if (allow) {
        await p.getByRole("button", { name: "방문 분석 설정" }).click();
        await p.getByRole("button", { name: "거부", exact: true }).click();
        await p.waitForFunction(
          () =>
            sessionStorage.getItem("yfl-visit-v1") === null &&
            localStorage.getItem("yfl-analysis-v1") === "no"
        );
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
