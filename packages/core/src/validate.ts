/**
 * Tiny, dependency-free validation helpers.
 *
 * The rule of the studio: the model proposes, code checks, the human decides.
 * These helpers are the "code checks" part for the shape of each artifact.
 */

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid agent output:\n- ${issues.join("\n- ")}`);
    this.name = "ValidationError";
  }
}

export class Checker {
  readonly issues: string[] = [];

  object(value: unknown, path: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      this.issues.push(`${path} must be an object`);
      return {};
    }
    return value as Record<string, unknown>;
  }

  string(obj: Record<string, unknown>, key: string, path: string): string {
    const v = obj[key];
    if (typeof v !== "string" || v.trim() === "") {
      this.issues.push(`${path}.${key} must be a non-empty string`);
      return "";
    }
    return v;
  }

  number(obj: Record<string, unknown>, key: string, path: string, min: number, max: number): number {
    const v = obj[key];
    if (typeof v !== "number" || Number.isNaN(v) || v < min || v > max) {
      this.issues.push(`${path}.${key} must be a number between ${min} and ${max}`);
      return min;
    }
    return v;
  }

  boolean(obj: Record<string, unknown>, key: string, path: string): boolean {
    const v = obj[key];
    if (typeof v !== "boolean") {
      this.issues.push(`${path}.${key} must be a boolean`);
      return false;
    }
    return v;
  }

  oneOf<T extends string>(obj: Record<string, unknown>, key: string, path: string, allowed: readonly T[]): T {
    const v = obj[key];
    if (typeof v !== "string" || !allowed.includes(v as T)) {
      this.issues.push(`${path}.${key} must be one of: ${allowed.join(", ")}`);
      return allowed[0];
    }
    return v as T;
  }

  array(obj: Record<string, unknown>, key: string, path: string, opts: { min?: number } = {}): unknown[] {
    const v = obj[key];
    if (!Array.isArray(v)) {
      this.issues.push(`${path}.${key} must be an array`);
      return [];
    }
    if (opts.min !== undefined && v.length < opts.min) {
      this.issues.push(`${path}.${key} must have at least ${opts.min} item(s)`);
    }
    return v;
  }

  strings(obj: Record<string, unknown>, key: string, path: string, opts: { min?: number } = {}): string[] {
    const arr = this.array(obj, key, path, opts);
    arr.forEach((item, i) => {
      if (typeof item !== "string") this.issues.push(`${path}.${key}[${i}] must be a string`);
    });
    return arr as string[];
  }

  done<T>(value: T): T {
    if (this.issues.length > 0) throw new ValidationError(this.issues);
    return value;
  }
}

/**
 * Models wrap JSON in prose or ```json fences more often than we would like.
 * Take the first balanced JSON object out of the text.
 */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  if (start === -1) throw new ValidationError(["the answer contains no JSON object"]);

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(candidate.slice(start, i + 1));
        } catch (err) {
          throw new ValidationError([`the JSON could not be parsed: ${(err as Error).message}`]);
        }
      }
    }
  }
  throw new ValidationError(["the JSON object is not closed"]);
}
