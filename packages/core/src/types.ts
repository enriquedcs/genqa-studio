/**
 * The artifacts of the testing lifecycle.
 *
 * Each agent produces exactly one of these. They are plain data on purpose:
 * a human can read them, code can check them, and the next agent can use them.
 */

export type AgentId =
  | "requirements-analyst"
  | "static-tester"
  | "test-architect"
  | "test-planner"
  | "test-designer"
  | "automation-engineer"
  | "peer-reviewer"
  | "bug-reporter";

export type Level = 1 | 2 | 3;
export type Priority = "P1" | "P2" | "P3";
export type Severity = "critical" | "major" | "minor" | "trivial";

// ── 1. Requirements ────────────────────────────────────────────────────────
export interface UserStory {
  id: string; // US-01
  asA: string;
  iWant: string;
  soThat: string;
  acceptanceCriteria: string[]; // Given / When / Then
}

export interface Risk {
  id: string; // R-01
  description: string;
  likelihood: Level;
  impact: Level;
}

export interface RequirementsAnalysis {
  feature: string;
  summary: string;
  userStories: UserStory[];
  businessRules: string[];
  risks: Risk[];
  openQuestions: string[];
}

// ── 2. Static testing ──────────────────────────────────────────────────────
export type StaticFindingType = "ambiguity" | "missing" | "contradiction" | "untestable";

export interface StaticFinding {
  id: string; // ST-01
  type: StaticFindingType;
  reference: string; // a story id, rule, or quoted text
  issue: string;
  suggestion: string;
  /** "model" when the LLM found it, "code" when a deterministic rule did. */
  source: "model" | "code";
}

export interface StaticReview {
  testabilityScore: number; // 0..100
  findings: StaticFinding[];
}

// ── 3. Test architecture ───────────────────────────────────────────────────
export interface TestLayer {
  name: "unit" | "component" | "api" | "contract" | "e2e" | "visual" | "performance" | "security";
  purpose: string;
  tooling: string[];
  share: number; // percentage of the suite, all layers add up to 100
}

export interface TestArchitecture {
  layers: TestLayer[];
  patterns: string[]; // Page Object, fixtures, test data builders...
  testData: string;
  environments: string[];
  ciStages: string[];
  folderStructure: string;
}

// ── 4. Test plan ───────────────────────────────────────────────────────────
export interface TestPlan {
  objective: string;
  inScope: string[];
  outOfScope: string[];
  approach: string;
  riskPriorities: { riskId: string; priority: Priority; rationale: string }[];
  entryCriteria: string[];
  exitCriteria: string[];
  deliverables: string[];
  roles: { role: string; responsibility: string }[];
}

// ── 5. Test design ─────────────────────────────────────────────────────────
export type DesignTechnique =
  | "equivalence-partitioning"
  | "boundary-value"
  | "decision-table"
  | "state-transition"
  | "use-case"
  | "error-guessing";

export interface TestStep {
  action: string;
  expected: string;
}

export interface TestCase {
  id: string; // TC-01
  title: string;
  technique: DesignTechnique;
  priority: Priority;
  type: "positive" | "negative" | "edge";
  preconditions: string[];
  steps: TestStep[];
  testData: Record<string, string>;
  storyRefs: string[];
  riskRefs: string[];
  automate: boolean;
}

export interface TestSuite {
  cases: TestCase[];
}

// ── 6. Automation ──────────────────────────────────────────────────────────
export interface CodeFile {
  path: string;
  content: string;
}

export interface AutomationBundle {
  framework: "playwright";
  language: "typescript";
  files: CodeFile[];
  coveredCases: string[];
  notes: string[];
}

// ── 7. Peer review ─────────────────────────────────────────────────────────
export interface ReviewFinding {
  target: string; // TC-03, tests/login.spec.ts, plan...
  severity: "blocker" | "major" | "minor";
  issue: string;
  fix: string;
  source: "model" | "code";
}

export interface PeerReview {
  verdict: "approve" | "request-changes";
  summary: string;
  findings: ReviewFinding[];
}

// ── 8. Bug reporting ───────────────────────────────────────────────────────
export interface FailedRun {
  testTitle: string;
  error: string;
  log?: string;
  url?: string;
  browser?: string;
  build?: string;
}

export interface BugReport {
  title: string;
  severity: Severity;
  priority: Priority;
  environment: string;
  preconditions: string[];
  stepsToReproduce: string[];
  expected: string;
  actual: string;
  evidence: string[];
  suspectedArea: string;
  classification: "product-bug" | "test-bug" | "environment" | "flaky";
  labels: string[];
}

export interface ArtifactByAgent {
  "requirements-analyst": RequirementsAnalysis;
  "static-tester": StaticReview;
  "test-architect": TestArchitecture;
  "test-planner": TestPlan;
  "test-designer": TestSuite;
  "automation-engineer": AutomationBundle;
  "peer-reviewer": PeerReview;
  "bug-reporter": BugReport;
}
