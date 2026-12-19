import { test, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { COMPANY } from "../packages/brand/src/index";

const read = (path: string) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");
const manifest = (path: string) => JSON.parse(read(path + "/package.json"));

test("approved sprout bytes and legacy public URL stay unchanged", () => {
  for (const path of [
    "packages/brand/assets/sprout-felt.webp",
    "apps/homepage/public/brand/sprout-felt-v1.webp",
  ]) {
    const bytes = readFileSync(new URL("../" + path, import.meta.url));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      "fa7e74c329ee20071c92e1411c5ae4942533ecc5efb8244b4379f8bd05a61cd0",
    );
  }
});

test("company identity and destinations retain their published values", () => {
  expect(COMPANY).toEqual({
    name: "유스핀랩",
    englishName: "YouthFinLab",
    wordmark: "youthfinlab",
    url: "https://www.youthfinlab.com",
    email: "contact@youthfinlab.com",
    instagram: "https://www.instagram.com/youthfinlab/",
    instagramHandle: "@youthfinlab",
    naverBlog: "https://blog.naver.com/youthfinlab",
    registrationNumber: "281-22-02031",
    representative: "고진주",
    address: "서울특별시 강남구 테헤란로 70길 12, 402",
    womenEnterpriseCertificate: "제0118-2024-33844호",
  });
});

test("extracted tokens preserve their pre-refactor values and layer boundaries", () => {
  const baseline = JSON.parse(read("tests/fixtures/brand-tokens.json"));
  for (const name of ["platform", "homepage"]) {
    const css = read(`packages/brand/src/${name}.css`);
    const values = Object.fromEntries(
      [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [
        m[1],
        m[2].trim(),
      ]),
    );
    expect(values).toEqual(baseline[name]);
    expect(css.includes("@layer base")).toBe(name === "homepage");
  }
});

test("workspace graph includes all brand consumers without coupling homepage to game packages", () => {
  const packages = new Map<string, ReturnType<typeof manifest>>();
  for (const dir of ["apps", "packages"])
    for (const name of readdirSync(new URL("../" + dir, import.meta.url))) {
      const pkg = manifest(`${dir}/${name}`);
      packages.set(pkg.name, pkg);
    }
  const dependsOn = (
    name: string,
    target: string,
    seen = new Set<string>(),
  ): boolean => {
    if (seen.has(name)) return false;
    seen.add(name);
    const p = packages.get(name);
    return Object.keys({ ...p?.dependencies, ...p?.devDependencies }).some(
      (d) => d === target || (packages.has(d) && dependsOn(d, target, seen)),
    );
  };
  for (const app of [
    "admin",
    "stock-sim",
    "finance-sim",
    "youthfinlab-homepage",
  ])
    expect(dependsOn(app, "@repo/brand")).toBe(true);
  // The homepage shares cn with the other apps. Keep game-only modules out.
  expect(dependsOn("youthfinlab-homepage", "@repo/utils")).toBe(true);
  for (const gamePackage of ["@repo/db", "@repo/ui", "@repo/hooks"])
    expect(dependsOn("youthfinlab-homepage", gamePackage)).toBe(false);
  expect(manifest("packages/brand").dependencies).toBeUndefined();
});
