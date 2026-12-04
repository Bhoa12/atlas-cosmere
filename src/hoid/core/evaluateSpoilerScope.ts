/**
 * Pure, provider-neutral spoiler scope evaluator.
 * It consumes only host-validated snapshots; it never accesses storage, clocks,
 * model providers, or source text. Public decisions intentionally omit locators.
 */

export type SpoilerMode = "strict-progress" | "user-authorized-range" | "spoiler-free-general";
export type SpoilerDecision =
  | { readonly outcome: "permit"; readonly reason: "within-scope"; readonly snapshotRevision: string }
  | { readonly outcome: "reject"; readonly reason: "beyond-progress"; readonly snapshotRevision: string }
  | { readonly outcome: "abstain"; readonly reason: "invalid-input" | "scope-mismatch" | "unknown-section"; readonly snapshotRevision: string };

export interface SpoilerSnapshot {
  readonly workId: string;
  readonly editionId: string;
  readonly manifestRevision: string;
  readonly sectionIds: readonly string[];
  readonly completedSectionOrdinal: number;
  readonly mode: SpoilerMode;
  readonly authorizedRange?: {
    readonly workId: string;
    readonly editionId: string;
    readonly manifestRevision: string;
    readonly startOrdinal: number;
    readonly endOrdinal: number;
  };
  readonly policyRevision: string;
  readonly snapshotRevision: string;
}

export interface CandidateEvidence {
  readonly evidenceId: string;
  readonly workId: string;
  readonly editionId: string;
  readonly manifestRevision: string;
  readonly sectionId: string;
}

export interface SpoilerCandidate {
  readonly evidence: readonly CandidateEvidence[];
  /** True only for a host-classified metadata-only response, never model-declared. */
  readonly metadataOnly: boolean;
}

type RecordValue = Record<string, unknown>;

function ownDataRecord(value: unknown, expected: readonly string[]): RecordValue | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== expected.length || keys.some(k => typeof k !== "string" || !expected.includes(k))) return null;
  const result: RecordValue = Object.create(null);
  for (const key of expected) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) return null;
    result[key] = descriptor.value;
  }
  return result;
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Fail closed for malformed runtime values, including throwing proxy traps. */
export function evaluateSpoilerScope(snapshotInput: unknown, candidateInput: unknown): SpoilerDecision {
  let revision = "unavailable";
  try {
    const s = ownDataRecord(snapshotInput, [
      "workId", "editionId", "manifestRevision", "sectionIds", "completedSectionOrdinal",
      "mode", "authorizedRange", "policyRevision", "snapshotRevision",
    ]);
    if (!s || !nonEmptyString(s.workId) || !nonEmptyString(s.editionId) ||
        !nonEmptyString(s.manifestRevision) || !nonEmptyString(s.policyRevision) ||
        !nonEmptyString(s.snapshotRevision) || !Array.isArray(s.sectionIds) ||
        !Number.isSafeInteger(s.completedSectionOrdinal) || (s.completedSectionOrdinal as number) < 0 ||
        !["strict-progress", "user-authorized-range", "spoiler-free-general"].includes(String(s.mode))) {
      return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
    }
    revision = s.snapshotRevision;
    const sections = s.sectionIds as unknown[];
    if (sections.length === 0 || sections.some(x => !nonEmptyString(x)) ||
        new Set(sections).size !== sections.length ||
        (s.completedSectionOrdinal as number) >= sections.length) {
      return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
    }

    const c = ownDataRecord(candidateInput, ["evidence", "metadataOnly"]);
    if (!c || !Array.isArray(c.evidence) || typeof c.metadataOnly !== "boolean" ||
        (c.evidence.length === 0 && !(c.metadataOnly === true && s.mode === "spoiler-free-general")) || c.evidence.length > 256) {
      return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
    }

    if (s.mode === "user-authorized-range") {
      const r = ownDataRecord(s.authorizedRange, [
        "workId", "editionId", "manifestRevision", "startOrdinal", "endOrdinal",
      ]);
      if (!r || r.workId !== s.workId || r.editionId !== s.editionId ||
          r.manifestRevision !== s.manifestRevision ||
          !Number.isSafeInteger(r.startOrdinal) || !Number.isSafeInteger(r.endOrdinal) ||
          (r.startOrdinal as number) < 0 || (r.endOrdinal as number) < (r.startOrdinal as number) ||
          (r.endOrdinal as number) >= sections.length ||
          (r.endOrdinal as number) > (s.completedSectionOrdinal as number)) {
        return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
      }
    } else if (s.authorizedRange !== undefined) {
      return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
    }

    if (s.mode === "spoiler-free-general" && c.metadataOnly) {
      return { outcome: "permit", reason: "within-scope", snapshotRevision: revision };
    }
    if (c.metadataOnly && c.evidence.length !== 0) {
      return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
    }

    const seen = new Set<string>();
    for (const raw of c.evidence as unknown[]) {
      const e = ownDataRecord(raw, ["evidenceId", "workId", "editionId", "manifestRevision", "sectionId"]);
      if (!e || ![e.evidenceId, e.workId, e.editionId, e.manifestRevision, e.sectionId].every(nonEmptyString) ||
          seen.has(e.evidenceId as string)) {
        return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
      }
      seen.add(e.evidenceId as string);
      if (e.workId !== s.workId || e.editionId !== s.editionId || e.manifestRevision !== s.manifestRevision) {
        return { outcome: "abstain", reason: "scope-mismatch", snapshotRevision: revision };
      }
      const ordinal = sections.indexOf(e.sectionId);
      if (ordinal < 0) return { outcome: "abstain", reason: "unknown-section", snapshotRevision: revision };
      if (ordinal > (s.completedSectionOrdinal as number)) {
        return { outcome: "reject", reason: "beyond-progress", snapshotRevision: revision };
      }
      if (s.mode === "user-authorized-range") {
        const r = s.authorizedRange as RecordValue;
        if (ordinal < (r.startOrdinal as number) || ordinal > (r.endOrdinal as number)) {
          return { outcome: "reject", reason: "beyond-progress", snapshotRevision: revision };
        }
      }
    }
    return { outcome: "permit", reason: "within-scope", snapshotRevision: revision };
  } catch {
    return { outcome: "abstain", reason: "invalid-input", snapshotRevision: revision };
  }
}
