import type { AgentId } from "@genqa/core";
import {
  Bug,
  ClipboardText,
  Eyes,
  Flask,
  MagnifyingGlass,
  MapTrifold,
  Robot,
  TreeStructure,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";

/** One outline icon per agent (Phosphor), instead of emoji: same weight, same size, readable everywhere. */
const ICONS: Record<AgentId, Icon> = {
  "requirements-analyst": ClipboardText,
  "static-tester": MagnifyingGlass,
  "test-architect": TreeStructure,
  "test-planner": MapTrifold,
  "test-designer": Flask,
  "automation-engineer": Robot,
  "peer-reviewer": Eyes,
  "bug-reporter": Bug,
};

/** Decorative: always shown next to the agent's name, so it is hidden from screen readers. */
export function AgentIcon({ agentId, size = 20 }: { agentId: AgentId; size?: number }) {
  const Glyph = ICONS[agentId];
  return <Glyph size={size} weight="duotone" aria-hidden="true" focusable="false" />;
}
