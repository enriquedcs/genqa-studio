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
  await page.getByLabel("Step by step: stop after each agent for my approval").uncheck();
  await page.getByRole("button", { name: "Run pipeline" }).click();

  await expect(page.getByTestId("stage-bug-reporter")).toHaveAttribute("data-state", "done");
  await expect(page.getByRole("status")).toContainText("Completed");

  await page.getByTestId("stage-automation-engineer").click();
  await page.getByRole("tab", { name: "tests/login.spec.ts" }).click();
  await expect(page.getByTestId("code")).toContainText("TC-03 fifth failed attempt locks the account");

  await page.getByTestId("stage-bug-reporter").click();
  await expect(page.getByRole("heading", { name: /Account is not locked/ })).toBeVisible();
});

test("step by step, the crew waits at the gate for a human decision", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Run pipeline" }).click();

  const gate = page.getByRole("region", { name: "Human gate" });
  await expect(gate).toBeVisible();
  await expect(page.getByTestId("stage-requirements-analyst")).toHaveAttribute("data-state", "done");
  await expect(page.getByTestId("stage-static-tester")).toHaveAttribute("data-state", "pending");

  await expect(page.getByTestId("token-total")).toContainText("Tokens so far");
  await gate.getByRole("button", { name: "Approve and continue" }).click();
  await expect(page.getByTestId("stage-requirements-analyst")).toHaveAttribute("data-state", "approved");
  await expect(page.getByTestId("stage-static-tester")).toHaveAttribute("data-state", "done");
  await expect(page.getByTestId("artifact-static-tester")).toBeVisible();

  await gate.getByRole("button", { name: "Reject and stop" }).click();
  await expect(page.getByTestId("stage-static-tester")).toHaveAttribute("data-state", "rejected");
  await expect(page.getByTestId("stage-test-architect")).toHaveAttribute("data-state", "pending");
  await expect(page.getByRole("status")).toContainText("Stopped at the gate");
});

test("the Test Designer shows the traceability matrix", async ({ page }) => {
  await page.goto("/modules/test-cases");
  await page.getByRole("button", { name: "Run Test Designer" }).click();
  const matrix = page.getByTestId("traceability-matrix");
  await expect(matrix).toBeVisible();
  await expect(matrix.getByRole("row", { name: /US-02/ })).toContainText("TC-03");
});

test("the one-page plan exports only after review, as Markdown and Word", async ({ page }) => {
  await page.goto("/plan");
  await page.getByLabel("Project or feature").fill("Login");
  await page.getByLabel("Release or version").fill("2.4");
  await page.getByLabel("Test lead who approves").fill("Ana López");
  await page.getByLabel("What we will test").fill("Lockout and sessions first; web only");
  await page.getByRole("button", { name: "Generate plan" }).click();

  const preview = page.getByTestId("plan-preview");
  await expect(preview).toContainText("Test plan: Login");
  await expect(preview).toContainText("Lockout and sessions first; web only");
  await expect(preview).toContainText("ST-C01");

  const exportButton = page.getByRole("button", { name: "Export plan" });
  await expect(exportButton).toBeDisabled();
  await page.getByLabel("I reviewed this plan with my team and approve it for export").check();

  await page.getByLabel("Export format").selectOption("md");
  const md = await Promise.all([page.waitForEvent("download"), exportButton.click()]).then(([d]) => d);
  expect(md.suggestedFilename()).toBe("login-test-plan.md");
  const text = await md.createReadStream().then(async (s) => { let t = ""; for await (const c of s) t += c; return t; });
  expect(text).toContain("Reviewed and approved by **Ana López**");

  await page.getByLabel("Export format").selectOption("docx");
  const docx = await Promise.all([page.waitForEvent("download"), exportButton.click()]).then(([d]) => d);
  expect(docx.suggestedFilename()).toBe("login-test-plan.docx");
});

test("the API rejects an unknown agent", async ({ request }) => {
  const res = await request.post("/api/agents/fortune-teller", { data: { requirement: "x" } });
  expect(res.status()).toBe(404);
});
