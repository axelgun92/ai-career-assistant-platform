import { expect, test, type Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { promisify } from "node:util";
import path from "node:path";
import { build } from "esbuild";

// New Opportunity automatic field extraction (November 30, 2026): pasting a
// raw posting fills in the fields it states; the user reviews, corrects and
// saves; the opportunity is stored with the posting's title and company.

const execFileAsync = promisify(execFile);
const helper = path.resolve("tests/support/e2e-evaluation-helper.ts");
const compiledHelper = path.resolve(`database/.e2e-extraction-helper-${process.env.TEST_WORKER_INDEX ?? "0"}.mjs`);
const instrumentl = readFileSync("tests/fixtures/manual-postings/instrumentl-customer-enablement-manager.txt", "utf8");
const opportunityIds: string[] = [];
const token = randomUUID().slice(0, 8);

test.beforeAll(async () => {
  await build({
    entryPoints: [helper],
    outfile: compiledHelper,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    external: ["@prisma/*", "pg", "dotenv", "zod"],
    logLevel: "silent",
  });
});

test.afterAll(async () => {
  for (const opportunityId of new Set(opportunityIds.splice(0))) {
    await execFileAsync(process.execPath, [compiledHelper, "cleanup", opportunityId, ""], { cwd: process.cwd(), env: process.env });
  }
  await execFileAsync(process.execPath, [compiledHelper, "cleanup-company", "Instrumentl", `e2e-${token}`], { cwd: process.cwd(), env: process.env });
  await unlink(compiledHelper).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
});

async function pastePosting(page: Page, text: string) {
  const area = page.getByLabel("Raw opportunity or job-description text");
  await area.fill(text);
  await page.getByRole("button", { name: "Fill in details from the posting" }).click();
}

test("pasting a posting fills in what it states; the user reviews, corrects and saves", async ({ page }) => {
  await page.goto("/opportunities/new");
  await pastePosting(page, `${instrumentl}\nPosting reference e2e-${token}.`);

  await expect(page.getByLabel("Title (optional)")).toHaveValue("Customer Enablement Manager");
  await expect(page.getByLabel("Company (optional)")).toHaveValue("Instrumentl");
  await expect(page.getByLabel("Compensation text (optional)")).toHaveValue(/\$70,000–\$85,000 USD/);
  await expect(page.getByLabel("Salary currency")).toHaveValue("USD");
  // Not stated in the posting: left as "Not stated".
  await expect(page.getByLabel("Work arrangement")).toHaveValue("");
  await expect(page.getByLabel("Residency requirement")).toHaveValue("");
  await expect(page.getByText("Filled in 4 fields from the posting")).toBeVisible();
  await expect(page.locator('[data-extracted="title"]')).toContainText("We’re hiring a Customer Enablement Manager");
  await expect(page.locator(".extraction-also-read")).toContainText("Additional compensation");
  await expect(page.locator(".extraction-also-read")).toContainText("equity");

  // A correction is the user's: the mark goes, and reading again keeps it.
  await page.getByLabel("Company (optional)").fill("Instrumentl");
  await page.getByLabel("Title (optional)").fill("Customer Enablement Manager");
  await page.getByLabel("Location (optional)").fill("United States");
  await page.getByRole("button", { name: "Fill in details from the posting" }).click();
  await expect(page.getByLabel("Location (optional)")).toHaveValue("United States");

  await page.getByRole("button", { name: "Save opportunity" }).click();
  await expect(page).toHaveURL(/\/opportunities\/[0-9a-f-]{36}(\?.*)?$/);
  opportunityIds.push(new URL(page.url()).pathname.split("/").pop()!);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Customer Enablement Manager");
  await expect(page.getByText("Untitled opportunity")).toHaveCount(0);
  await expect(page.getByText("Unknown company")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Instrumentl");
});

test("phone width: the filled-in form has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/opportunities/new");
  await pastePosting(page, instrumentl);
  await expect(page.getByLabel("Title (optional)")).toHaveValue("Customer Enablement Manager");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
