import { expect, test as base, type Page } from "@playwright/test";

const guestClass = {
  code: "COURSE42",
  name: "금융 수업 테스트",
  loginMethod: "qr",
  program: { audience: "adult", topics: ["invest"], startingCash: 1_230_000, durationMinutes: 55 },
};

const accountClass = { ...guestClass, code: "ACCOUNT42", loginMethod: "account" };

export const codeDialog = (page: Page) => page.getByRole("dialog", { name: "수업에 참여하기" });
export const codeButton = (page: Page) => page.getByRole("button", { name: "수업 코드로 입장", exact: true });

export async function submitCode(page: Page, code: string) {
  const dialog = codeDialog(page);
  await dialog.getByLabel("수업 코드", { exact: true }).fill(code);
  await dialog.getByRole("button", { name: "수업 확인하기" }).click();
}

type LocalEntry = {
  open: () => Promise<void>;
  documents: number;
  codes: string[];
  joins: unknown[];
  nextFault?: 404 | 409 | "network";
};

// Only tests requesting this fixture can impersonate a class or a challenge.
// Catch every local POST, including an unexpected submission after a reload.
export const test = base.extend<{ localEntry: LocalEntry }>({
  localEntry: async ({ page, baseURL }, use) => {
    if (!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)) {
      return base.skip(true, "가상 수업은 로컬에서만 실행");
    }
    const origin = new URL(baseURL).origin;
    const entry: LocalEntry = {
      documents: 0,
      codes: [],
      joins: [],
      async open() {
        await page.goto("/");
        await codeButton(page).click();
        await submitCode(page, guestClass.code);
        await expect(codeDialog(page)).toHaveCount(0);
        await expect(page.getByRole("button", { name: "스타일 꾸미기", exact: true })).toBeEnabled();
      },
    };
    await page.route((url) => url.origin === origin, async (route) => {
      const request = route.request();
      if (request.resourceType() === "document") entry.documents++;
      if (request.method() !== "POST") return route.continue();
      if (!request.headers()["next-action"]) return route.abort();
      const [input] = request.postDataJSON();
      const lookup = typeof input === "string";
      if (lookup) entry.codes.push(input);
      else entry.joins.push(input);
      const fault = entry.nextFault;
      entry.nextFault = undefined;
      if (fault === "network") return route.abort("connectionfailed");
      if (fault) {
        return route.fulfill({
          status: fault,
          headers: { "x-nextjs-action-not-found": "1" },
          contentType: "text/plain",
          body: "Server action not found.",
        });
      }
      const result = lookup
        ? [guestClass, accountClass].find((course) => course.code === input) ?? null
        : { success: false, error: "테스트 수업이 종료되었습니다." };
      // Next.js action result with no route tree patches.
      return route.fulfill({
        contentType: "text/x-component",
        body: `0:${JSON.stringify({ a: result, f: [] })}\n`,
      });
    });
    await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", (route) => route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(host, options) {
          const box = document.createElement("div");
          box.id = "local-widget";
          box.style.width = options.size === "compact" ? "150px" : "300px";
          host.append(box);
          options.callback("fixture-only");
          return box.id;
        },
        remove(id) { document.getElementById(id)?.remove(); }
      };`,
    }));
    await use(entry);
  },
});

export { expect };
