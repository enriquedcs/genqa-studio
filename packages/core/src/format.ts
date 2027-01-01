/**
 * "As a registered user", never "As a a registered user": models sometimes
 * put the article (or "As a") inside the role.
 */
export function splitRole(role: string): { lead: "As a" | "As an"; role: string } {
  const bare = role.trim().replace(/^(as\s+)?(an?|the)\s+/i, "");
  return { lead: /^[aeiou]/i.test(bare) ? "As an" : "As a", role: bare };
}

export function asRole(role: string): string {
  const r = splitRole(role);
  return `${r.lead} ${r.role}`;
}
