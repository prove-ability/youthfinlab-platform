// Run against an admin Worker without credentials or external requests.
import assert from "node:assert/strict";
import { chromium, webkit } from "@playwright/test";

const url = new URL("/handler/sign-in", process.argv[2]);
const response = await fetch(url, { redirect: "error" });
assert.equal(response.status, 200);
const html = await response.text();

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    for (const [system, saved, expected] of [
      ["light", null, "light"],
      ["dark", "system", "dark"],
      ["dark", "light", "light"],
      ["light", "dark", "dark"],
    ]) {
      const page = await browser.newPage({ colorScheme: system });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      if (saved) {
        await page.addInitScript(
          (value) => localStorage.setItem("yfl-admin-theme", value),
          saved,
        );
      }
      // Hydration can hide a broken first paint. Only run the server's inline scripts.
      await page.route("**/*", (route) =>
        route.request().url() === url.href &&
        route.request().isNavigationRequest()
          ? route.fulfill({ contentType: "text/html", body: html })
          : route.abort(),
      );
      await page.goto(url.href);
      assert.deepEqual(errors, []);
      assert.equal(
        await page
          .locator("html")
          .evaluate((el) =>
            el.classList.contains("dark")
              ? "dark"
              : el.classList.contains("light")
                ? "light"
                : null,
          ),
        expected,
      );
      assert.equal(
        await page
          .locator("#--stack-theme-mode")
          .getAttribute("data-stack-theme"),
        expected,
      );
      console.log(engine.name(), system, saved, expected, "PASS");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
