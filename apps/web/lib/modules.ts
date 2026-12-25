import type { AgentId } from "@genqa/core";

/** What the studio shows for each agent. Kept free of runtime imports so client components can use it. */
export interface StudioModule {
  slug: string;
  agentId: AgentId;
  title: string;
  tagline: string;
  icon: string;
  lifecycle: string; // the testing fundamental this module teaches
  chapter: number; // the book chapter that teaches it
  input: "requirement" | "failure";
}

export const MODULES: StudioModule[] = [
  {
    slug: "requirements",
    agentId: "requirements-analyst",
    chapter: 4,
    title: "Requirements Analyst",
    tagline: "Turn a raw requirement into user stories, Given/When/Then criteria and a risk map.",
    icon: "📋",
    lifecycle: "Requirements analysis",
    input: "requirement",
  },
  {
    slug: "static-testing",
    agentId: "static-tester",
    chapter: 5,
    title: "Static Tester",
    tagline: "Find ambiguity, gaps and contradictions before a single line of code exists.",
    icon: "🔍",
    lifecycle: "Static testing",
    input: "requirement",
  },
  {
    slug: "test-architecture",
    agentId: "test-architect",
    chapter: 6,
    title: "Test Architect",
    tagline: "Decide the test pyramid, tooling, patterns, data and CI stages.",
    icon: "🏛️",
    lifecycle: "Test architecture",
    input: "requirement",
  },
  {
    slug: "test-plan",
    agentId: "test-planner",
    chapter: 7,
    title: "Test Planner",
    tagline: "A risk-based plan: scope, priorities, entry and exit criteria.",
    icon: "🗺️",
    lifecycle: "Test planning",
    input: "requirement",
  },
  {
    slug: "test-cases",
    agentId: "test-designer",
    chapter: 8,
    title: "Test Designer",
    tagline: "Test cases from real design techniques, traceable to stories and risks.",
    icon: "🧪",
    lifecycle: "Test design",
    input: "requirement",
  },
  {
    slug: "automation",
    agentId: "automation-engineer",
    chapter: 9,
    title: "Automation Engineer",
    tagline: "Playwright + TypeScript tests with Page Objects, checked by quality gates.",
    icon: "🤖",
    lifecycle: "Test automation",
    input: "requirement",
  },
  {
    slug: "peer-review",
    agentId: "peer-reviewer",
    chapter: 10,
    title: "Peer Reviewer",
    tagline: "A second opinion on test cases and code, like a pull request review.",
    icon: "🧐",
    lifecycle: "Reviews",
    input: "requirement",
  },
  {
    slug: "bug-reporter",
    agentId: "bug-reporter",
    chapter: 11,
    title: "Bug Reporter",
    tagline: "Turn a failed test into a clear, reproducible bug report.",
    icon: "🐞",
    lifecycle: "Defect management",
    input: "failure",
  },
];

export const moduleBySlug = (slug: string) => MODULES.find((m) => m.slug === slug);
export const moduleByAgent = (id: AgentId) => MODULES.find((m) => m.agentId === id);

export const SAMPLE_REQUIREMENT = `Feature: Login

Registered users log in with their email and password.
The login should be fast and user-friendly.
After 5 failed attempts the account is locked for 15 minutes.
If "Remember me" is checked, the session lasts 30 days.`;

export const SAMPLE_FAILURE = {
  testTitle: "TC-03 fifth failed attempt locks the account",
  error: `Error: expect(locator).toContainText(expected)
Expected substring: "locked for 15 minutes"
Received string:    "Email or password is incorrect"
POST /auth/login responded HTTP 401`,
  log: "attachments: trace.zip, screenshot-tc03.png",
  url: "https://staging.example.com/login",
  browser: "chromium 131",
  build: "2026.12.08-rc1",
};
