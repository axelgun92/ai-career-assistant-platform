import { expect, test } from "@playwright/test";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { promisify } from "node:util";
import path from "node:path";
import { build } from "esbuild";

// Language eligibility (Amendment L, WP-L2): saving language preferences on
// Profile → Work eligibility, and an opportunity page showing the posting
// language, the language requirements and the language note. The global
// eligibility row is restored afterwards. No provider, no evaluation.

test.describe.configure({ mode: "serial" });
const execFileAsync = promisify(execFile);
const helper = path.resolve("tests/support/e2e-evaluation-helper.ts");
const compiledHelper = path.resolve("database/.e2e-language-helper.mjs");
const opportunityIds: string[] = [];
const token = randomUUID().slice(0, 8);
let saved: { authorizedRegions: string[]; citizenshipRegions: string[]; languageProfile: unknown } | null = null;

test.beforeAll(async ({ request }) => {
  await build({ entryPoints: [helper], outfile: compiledHelper, bundle: true, platform: "node", format: "esm", target: "node20", external: ["@prisma/*", "pg", "dotenv", "zod"], logLevel: "silent" });
  saved = await (await request.get("/api/eligibility")).json();
});

test.afterAll(async ({ request }) => {
  if (saved) {
    await request.put("/api/eligibility", {
      data: { authorizedRegions: saved.authorizedRegions.join(", "), citizenshipRegions: saved.citizenshipRegions.join(", "), languageProfile: saved.languageProfile ?? null },
    });
  }
  for (const id of opportunityIds) await execFileAsync(process.execPath, [compiledHelper, "cleanup", id, ""], { cwd: process.cwd(), env: process.env });
  await unlink(compiledHelper).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
});

test("language preferences are saved with work eligibility and shown again", async ({ page, request }) => {
  await request.put("/api/eligibility", { data: { authorizedRegions: "US", citizenshipRegions: "US", languageProfile: null } });
  await page.goto("/profile");
  const section = page.locator(".work-eligibility").first();
  await section.getByRole("button", { name: "Set language preferences" }).click();
  const languages = section.getByRole("group", { name: "Languages", exact: true });
  await expect(languages.getByLabel("Languages a job description may be written in")).toHaveValues(["en"]);
  await section.getByRole("button", { name: "Add a language" }).click();
  await languages.getByRole("group", { name: "English" }).getByRole("checkbox", { name: "Native speaker" }).check();
  await languages.getByLabel("Reject jobs whose description is clearly written only in other languages").check();
  await languages.getByLabel("Reject jobs that require a language I do not have at the required level").check();
  await section.getByRole("button", { name: "Save work eligibility" }).click();
  await expect(section.getByRole("status")).toHaveText("Saved.");

  await page.reload();
  const reloaded = page.locator(".work-eligibility").first();
  await expect(reloaded.getByRole("group", { name: "English" }).getByRole("checkbox", { name: "Native speaker" })).toBeChecked();
  await expect(reloaded.getByRole("button", { name: "Remove English" })).toBeVisible();
  const stored = await (await request.get("/api/eligibility")).json();
  expect(stored).toMatchObject({
    authorizedRegions: ["US"],
    languageProfile: { acceptedJdLanguages: ["en"], languages: [{ code: "en", native: true, proficiency: null }], rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true },
  });
});

test("an opportunity shows its posting language, requirements and the language note", async ({ page }) => {
  await page.goto("/opportunities/new");
  await page
    .getByLabel("Raw opportunity or job-description text")
    .fill(
      [
        "Responsable Customer Success (H/F)",
        "Vous accompagnez nos clients PME dans l'adoption de notre plateforme SaaS, pilotez les renouvellements et animez les revues d'activité trimestrielles.",
        "Profil recherché : au moins trois ans d'expérience en customer success dans une entreprise SaaS, un excellent relationnel et le sens de l'organisation.",
        `Référence ${token}.`,
      ].join("\n\n"),
    );
  await page.getByLabel("Title (optional)").fill(`Responsable Customer Success ${token}`);
  await page.getByLabel("Company (optional)").fill(`Langue ${token}`);
  await page.getByRole("button", { name: "Save opportunity" }).click();
  await expect(page).toHaveURL(/\/opportunities\/[0-9a-f-]{36}(\?.*)?$/);
  opportunityIds.push(new URL(page.url()).pathname.split("/").pop()!);

  await expect(page.locator(".language-eligibility-note")).toContainText("Outside your language preferences.");
  await page.getByText("Normalized opportunity and source details").click();
  const row = (label: string) => page.locator("dl > div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) }).locator("dd");
  await expect(row("Posting language")).toContainText("French (complete version");
  await expect(row("Language requirements")).toContainText("None stated");
});
