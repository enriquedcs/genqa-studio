/**
 * Deterministic answers for the mock provider, one per agent, all about the
 * same example feature (examples/requirements/login.md).
 *
 * They let you run the whole studio — and every test in this repo — without an
 * API key. They are also what the book's exercises compare a real model against.
 */
import type { AgentId } from "../types";

const loginSpec = `import { test, expect } from "../fixtures/test";

test.describe("Login", () => {
  test("TC-01 valid credentials open the dashboard", async ({ loginPage, page }) => {
    await loginPage.goto();
    await loginPage.login(process.env.TEST_USER_EMAIL ?? "ana@example.com", process.env.TEST_USER_PASSWORD ?? "");
    await expect(page).toHaveURL(/\\/dashboard/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });

  test("TC-02 wrong password shows a generic error", async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login("ana@example.com", "wrong-password");
    await expect(loginPage.error).toHaveText("Email or password is incorrect");
  });

  test("TC-03 fifth failed attempt locks the account", async ({ loginPage }) => {
    await loginPage.goto();
    for (let attempt = 1; attempt <= 5; attempt++) {
      await loginPage.login("locked@example.com", "wrong-password");
    }
    await expect(loginPage.error).toContainText("locked for 15 minutes");
  });

  test("TC-05 invalid email format is rejected before submit", async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.email.fill("ana@");
    await loginPage.submit.click();
    await expect(loginPage.page.getByText("Enter a valid email")).toBeVisible();
  });
});
`;

const loginPage = `import { Locator, Page } from "@playwright/test";

export class LoginPage {
  readonly email: Locator;
  readonly password: Locator;
  readonly rememberMe: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(readonly page: Page) {
    this.email = page.getByLabel("Email");
    this.password = page.getByLabel("Password");
    this.rememberMe = page.getByLabel("Remember me");
    this.submit = page.getByRole("button", { name: "Log in" });
    this.error = page.getByRole("alert");
  }

  async goto() {
    await this.page.goto("/login");
  }

  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
`;

const fixtures = `import { test as base } from "@playwright/test";
import { LoginPage } from "../pages/login.page";

export const test = base.extend<{ loginPage: LoginPage }>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
});
export { expect } from "@playwright/test";
`;

export const MOCK_FIXTURES: Record<AgentId, unknown> = {
  "requirements-analyst": {
    feature: "Login",
    summary:
      "Registered users sign in with email and password, can stay signed in with 'Remember me', and are locked out after repeated failures.",
    userStories: [
      {
        id: "US-01",
        asA: "registered user",
        iWant: "to log in with my email and password",
        soThat: "I can reach my dashboard",
        acceptanceCriteria: [
          "Given a registered user, When they submit a valid email and password, Then they land on the dashboard",
          "Given a registered user, When they submit a wrong password, Then they see 'Email or password is incorrect' without revealing which field was wrong",
        ],
      },
      {
        id: "US-02",
        asA: "account owner",
        iWant: "my account to lock after repeated failed attempts",
        soThat: "nobody can guess my password",
        acceptanceCriteria: [
          "Given 4 failed attempts, When the user fails a 5th time, Then the account is locked for 15 minutes",
          "Given a locked account, When 15 minutes have passed, Then the user can log in again",
        ],
      },
      {
        id: "US-03",
        asA: "returning user",
        iWant: "to stay signed in on my device",
        soThat: "I do not type my password every day",
        acceptanceCriteria: [
          "Given 'Remember me' is checked, When the user logs in, Then the session lasts 30 days",
          "Given 'Remember me' is not checked, When the browser is closed, Then the session ends",
        ],
      },
    ],
    businessRules: [
      "Email must be a valid address format",
      "5 consecutive failed attempts lock the account for 15 minutes",
      "'Remember me' keeps the session for 30 days",
    ],
    risks: [
      { id: "R-01", description: "Valid users cannot log in (revenue and support impact)", likelihood: 2, impact: 3 },
      { id: "R-02", description: "Brute-force attacks succeed because the lockout does not trigger", likelihood: 2, impact: 3 },
      { id: "R-03", description: "Error messages reveal whether an email is registered", likelihood: 2, impact: 2 },
      { id: "R-04", description: "'Remember me' session outlives 30 days or survives logout", likelihood: 1, impact: 2 },
    ],
    openQuestions: [
      "What does 'fast' mean for the login response time?",
      "Does the lockout counter reset after a successful login?",
      "Is there a 'Forgot password' flow in scope?",
    ],
  },

  "static-tester": {
    testabilityScore: 62,
    findings: [
      {
        id: "ST-01",
        type: "untestable",
        reference: "The login should be fast",
        issue: "No response-time target is given.",
        suggestion: "State a target such as 'p95 login response under 800 ms with 200 concurrent users'.",
      },
      {
        id: "ST-02",
        type: "missing",
        reference: "Lockout rule",
        issue: "It is not defined whether a successful login resets the failed-attempt counter.",
        suggestion: "Add: 'A successful login resets the failed-attempt counter to 0'.",
      },
      {
        id: "ST-03",
        type: "missing",
        reference: "US-02",
        issue: "The requirement does not say what message a locked user sees.",
        suggestion: "Specify the exact message, e.g. 'Your account is locked for 15 minutes'.",
      },
    ],
  },

  "test-architect": {
    layers: [
      { name: "unit", purpose: "Lockout counter, email validation and session expiry rules", tooling: ["Vitest"], share: 45 },
      { name: "api", purpose: "POST /auth/login status codes, lockout and cookie flags", tooling: ["Playwright APIRequestContext"], share: 30 },
      { name: "e2e", purpose: "Critical user journeys in the browser", tooling: ["Playwright Test", "TypeScript"], share: 20 },
      { name: "security", purpose: "Brute force and user enumeration probes", tooling: ["OWASP ZAP baseline"], share: 5 },
    ],
    patterns: [
      "Page Object Model for UI screens",
      "Playwright fixtures to inject page objects and authenticated state",
      "API seeding of users instead of UI setup",
      "Test data builders with unique emails per test for parallel runs",
    ],
    testData:
      "Create users through the API before each test with unique emails; a dedicated locked@example.com user is reset by an API call; no shared mutable accounts.",
    environments: ["local (docker compose)", "staging (nightly full suite)", "production (smoke, read-only)"],
    ciStages: ["lint + typecheck", "unit", "api", "e2e smoke on PR", "full e2e + security nightly"],
    folderStructure: "tests/\n  e2e/\n    pages/\n    fixtures/\n    tests/\n  api/\n  unit/",
  },

  "test-planner": {
    objective: "Give the team evidence that login is correct, secure against brute force and does not leak account existence.",
    inScope: ["Email/password login", "Account lockout", "Remember me session", "Error messages"],
    outOfScope: ["Forgot password", "Social login", "Performance load testing (target not defined yet)"],
    approach:
      "Risk-based: unit and API tests carry the rules, Playwright e2e covers the three user journeys, a security probe covers enumeration and brute force. Agents draft, a human test lead approves each artifact.",
    riskPriorities: [
      { riskId: "R-01", priority: "P1", rationale: "Exposure 6: every user depends on login." },
      { riskId: "R-02", priority: "P1", rationale: "Exposure 6: security incident if the lockout fails." },
      { riskId: "R-03", priority: "P2", rationale: "Exposure 4: privacy issue, lower likelihood with generic messages." },
      { riskId: "R-04", priority: "P3", rationale: "Exposure 2: limited impact, covered by unit tests." },
    ],
    entryCriteria: [
      "Static findings ST-01 to ST-03 answered by the product owner",
      "Staging has the login build deployed with seeded test users",
    ],
    exitCriteria: [
      "100% of P1 test cases pass",
      "At least 95% of all test cases pass",
      "0 open critical or major defects",
    ],
    deliverables: ["Test cases", "Playwright suite", "Peer review report", "Bug reports", "Test summary"],
    roles: [
      { role: "Test lead (human)", responsibility: "Approves each agent artifact and the release decision" },
      { role: "GenQA agents", responsibility: "Draft analysis, plan, cases, code and bug reports" },
      { role: "Developers", responsibility: "Fix defects and keep unit tests green" },
    ],
  },

  "test-designer": {
    cases: [
      {
        id: "TC-01",
        title: "Valid credentials open the dashboard",
        technique: "use-case",
        priority: "P1",
        type: "positive",
        preconditions: ["User ana@example.com exists and is active"],
        steps: [
          { action: "Open /login", expected: "The login form shows Email, Password and 'Log in'" },
          { action: "Enter ana@example.com and the valid password and click 'Log in'", expected: "The URL is /dashboard and the 'Dashboard' heading is visible" },
        ],
        testData: { email: "ana@example.com" },
        storyRefs: ["US-01"],
        riskRefs: ["R-01"],
        automate: true,
      },
      {
        id: "TC-02",
        title: "Wrong password shows a generic error",
        technique: "equivalence-partitioning",
        priority: "P2",
        type: "negative",
        preconditions: ["User ana@example.com exists"],
        steps: [
          { action: "Log in with ana@example.com and 'wrong-password'", expected: "The alert reads 'Email or password is incorrect'" },
        ],
        testData: { email: "ana@example.com", password: "wrong-password" },
        storyRefs: ["US-01"],
        riskRefs: ["R-03"],
        automate: true,
      },
      {
        id: "TC-03",
        title: "Fifth failed attempt locks the account",
        technique: "boundary-value",
        priority: "P1",
        type: "edge",
        preconditions: ["User locked@example.com exists with 0 failed attempts"],
        steps: [
          { action: "Fail the login 4 times", expected: "The generic error is shown and the account is not locked" },
          { action: "Fail the login a 5th time", expected: "The alert says the account is locked for 15 minutes" },
        ],
        testData: { email: "locked@example.com", attempts: "5" },
        storyRefs: ["US-02"],
        riskRefs: ["R-02"],
        automate: true,
      },
      {
        id: "TC-04",
        title: "Remember me keeps the session after the browser restarts",
        technique: "state-transition",
        priority: "P3",
        type: "positive",
        preconditions: ["User ana@example.com exists"],
        steps: [
          { action: "Log in with 'Remember me' checked", expected: "The session cookie expires in 30 days" },
          { action: "Close and reopen the browser, open /dashboard", expected: "The dashboard opens without asking for credentials" },
        ],
        testData: { email: "ana@example.com" },
        storyRefs: ["US-03"],
        riskRefs: ["R-04"],
        automate: false,
      },
      {
        id: "TC-05",
        title: "Invalid email format is rejected before submit",
        technique: "equivalence-partitioning",
        priority: "P2",
        type: "negative",
        preconditions: [],
        steps: [{ action: "Enter 'ana@' as email and click 'Log in'", expected: "The message 'Enter a valid email' is shown and no request is sent" }],
        testData: { email: "ana@" },
        storyRefs: ["US-01"],
        riskRefs: ["R-01"],
        automate: true,
      },
    ],
  },

  "automation-engineer": {
    framework: "playwright",
    language: "typescript",
    files: [
      { path: "pages/login.page.ts", content: loginPage },
      { path: "fixtures/test.ts", content: fixtures },
      { path: "tests/login.spec.ts", content: loginSpec },
    ],
    coveredCases: ["TC-01", "TC-02", "TC-03", "TC-05"],
    notes: [
      "TC-03 needs an API hook to reset locked@example.com before each run.",
      "TC-04 stays manual: it needs a real browser restart.",
    ],
  },

  "peer-reviewer": {
    verdict: "approve",
    summary: "Good coverage of the P1 risks with traceable cases. Two gaps should be closed before release.",
    findings: [
      {
        target: "TC-03",
        severity: "major",
        issue: "The case checks the 5th attempt but not that the 4th attempt leaves the account unlocked in code.",
        fix: "Assert the generic error after the 4th attempt in the automated test too.",
      },
      {
        target: "suite",
        severity: "minor",
        issue: "No case checks that the lock expires after 15 minutes (US-02, criterion 2).",
        fix: "Add an API-level test that moves the clock or uses a short lock duration in staging.",
      },
    ],
  },

  "bug-reporter": {
    title: "[Login] Account is not locked after the 5th failed attempt",
    severity: "critical",
    priority: "P1",
    environment: "staging, Chromium 131, build 2026.12.08-rc1",
    preconditions: ["User locked@example.com exists with 0 failed attempts"],
    stepsToReproduce: [
      "Open /login",
      "Log in with locked@example.com and the password 'wrong-password' five times",
      "Observe the message after the 5th attempt",
    ],
    expected: "US-02: after the 5th failed attempt the account is locked for 15 minutes and the alert says so.",
    actual: "The 5th attempt shows the generic error again and a 6th attempt is still accepted by the server (HTTP 401, not 423).",
    evidence: ["Attachment: trace.zip"],
    suspectedArea: "Auth service, failed-attempt counter",
    classification: "product-bug",
    labels: ["login", "security", "lockout"],
  },
};
