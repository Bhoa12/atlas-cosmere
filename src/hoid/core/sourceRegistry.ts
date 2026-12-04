/**
 * Provider-neutral source registry primitives.
 * Stores catalog metadata and access receipts only; never EPUB text or passages.
 */

export type SourceAccess = "unknown" | "available" | "unavailable";
export type SourceInspection = "none" | "metadata" | "reading-structure";

export interface SourceRegistryEntry {
  readonly sourceId: string;
  readonly workId: string;
  readonly editionId: string;
  readonly manifestRevision: string;
  readonly access: SourceAccess;
  readonly inspection: SourceInspection;
  /** Digest of the inspected artifact/manifest, not of extracted prose. */
  readonly artifactDigest?: string;
  /** Receipt identifier created by the trusted host after an actual access attempt. */
  readonly accessReceiptId?: string;
  readonly checkedAt?: string;
}

export type RegistryValidation =
  | { readonly ok: true; readonly entry: SourceRegistryEntry }
  | { readonly ok: false; readonly reason: "malformed" | "inconsistent-state" };

/** Validate data crossing the host boundary; reject accessors and unexpected fields. */
export function validateSourceRegistryEntry(input: unknown): RegistryValidation {
  try {
    if (input === null || typeof input !== "object" || Array.isArray(input)) {
      return { ok: false, reason: "malformed" };
    }
    const proto = Object.getPrototypeOf(input);
    if (proto !== Object.prototype && proto !== null) return { ok: false, reason: "malformed" };
    const allowed = ["sourceId", "workId", "editionId", "manifestRevision", "access", "inspection",
      "artifactDigest", "accessReceiptId", "checkedAt"];
    const keys = Reflect.ownKeys(input);
    if (keys.some(k => typeof k !== "string" || !allowed.includes(k))) return { ok: false, reason: "malformed" };
    const v: Record<string, unknown> = Object.create(null);
    for (const key of keys as string[]) {
      const d = Object.getOwnPropertyDescriptor(input, key);
      if (!d || !("value" in d)) return { ok: false, reason: "malformed" };
      v[key] = d.value;
    }
    const required = ["sourceId", "workId", "editionId", "manifestRevision", "access", "inspection"];
    if (required.some(k => typeof v[k] !== "string" || !(v[k] as string).trim())) {
      return { ok: false, reason: "malformed" };
    }
    if (!["unknown", "available", "unavailable"].includes(v.access as string) ||
        !["none", "metadata", "reading-structure"].includes(v.inspection as string)) {
      return { ok: false, reason: "malformed" };
    }
    for (const k of ["artifactDigest", "accessReceiptId", "checkedAt"]) {
      if (v[k] !== undefined && (typeof v[k] !== "string" || !(v[k] as string).trim())) {
        return { ok: false, reason: "malformed" };
      }
    }
    if (v.access === "unknown") {
      if (v.accessReceiptId !== undefined || v.checkedAt !== undefined || v.inspection !== "none") {
        return { ok: false, reason: "inconsistent-state" };
      }
    } else {
      if (v.accessReceiptId === undefined || v.checkedAt === undefined) {
        return { ok: false, reason: "inconsistent-state" };
      }
      if (v.access === "available" && v.artifactDigest === undefined) {
        return { ok: false, reason: "inconsistent-state" };
      }
      if (v.access === "unavailable" && v.inspection !== "none") {
        return { ok: false, reason: "inconsistent-state" };
      }
    }
    if (v.inspection === "reading-structure" && v.access !== "available") {
      return { ok: false, reason: "inconsistent-state" };
    }
    return { ok: true, entry: Object.freeze({ ...v }) as SourceRegistryEntry };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

/** A registry entry is usable for retrieval only after host-confirmed availability. */
export function isRetrievalEligible(entry: SourceRegistryEntry): boolean {
  return entry.access === "available" &&
    entry.inspection === "reading-structure" &&
    Boolean(entry.artifactDigest && entry.accessReceiptId && entry.checkedAt);
}
