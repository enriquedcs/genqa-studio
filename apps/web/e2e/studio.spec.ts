import { expect, test } from "@playwright/test";

/** GenQA Studio tests itself. The server runs with GENQA_PROVIDER=mock (see playwright.config.ts). */

test("home page lists the whole crew", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /run by a crew of agents/i })).toBeVisible();
  for (const slug of ["requirements", "static-testing", "test-architecture", "test-plan", "test-cases", "automation", "peer-review", "bug-reporter"]) {
    await expect(page.getByTestId(`module-${slug}`)).toBeVisible();
  }
});

test("the Requirements Analyst turns a requirement into stories and risks", async ({ page }) => {
  await page.goto("/modules/requirements");
  await page.getByRole("button", { name: "Run Requirements Analyst" }).click();
  const artifact = page.getByTestId("artifact-requirements-analyst");
  await expect(artifact.getByText("US-01", { exact: true })).toBeVisible();
  await expect(artifact.getByRole("cell", { name: "R-02", exact: true })).toBeVisible();
});

test("the Static Tester flags vague words found by code", async ({ page }) => {
  await page.goto("/modules/static-testing");
  await page.getByRole("button", { name: "Run Static Tester" }).click();
  const artifact = page.getByTestId("artifact-static-tester");
  await expect(artifact.getByText("Testability 62/100")).toBeVisible();
  await expect(artifact.getByRole("cell", { name: '"user-friendly"', exact: true })).toBeVisible();
});

test("the full pipeline produces Playwright code and a bug report", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Run pipeline" }).click();

  await expect(page.getByTestId("stage-bug-reporter")).toHaveAttribute("data-state", "done");
  await expect(page.getByRole("status")).toContainText("Completed");

  await page.getByTestId("stage-automation-engineer").click();
  await page.getByRole("tab", { name: "tests/login.spec.ts" }).click();
  await expect(page.getByTestId("code")).toContainText("TC-03 fifth failed attempt locks the account");

  await page.getByTestId("stage-bug-reporter").click();
  await expect(page.getByRole("heading", { name: /Account is not locked/ })).toBeVisible();
});

test("the API rejects an unknown agent", async ({ request }) => {
  const res = await request.post("/api/agents/fortune-teller", { data: { requirement: "x" } });
  expect(res.status()).toBe(404);
});
