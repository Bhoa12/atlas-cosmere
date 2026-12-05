import type { KnowledgeItem } from "./contracts";
import { validProviderText } from "./providerOutput";

export interface HoidClaim { text: string; evidenceIds: string[]; }
export const DEFAULT_MAX_PROVIDER_CLAIMS = 128;
export const DEFAULT_MAX_PROVIDER_EVIDENCE_IDS = 32;
export const DEFAULT_MAX_PROVIDER_EVIDENCE_ID_LENGTH = 256;
export const DEFAULT_MAX_TOTAL_PROVIDER_CLAIM_TEXT_LENGTH = 48_000;
export interface HoidProviderResponse { answer: string; claims: HoidClaim[]; }

/** Validate provider claims against request-authorized evidence IDs. */
export function filterClaimsByAuthorizedIds(rawClaims: unknown, authorizedIds: ReadonlySet<string>): HoidClaim[] {
  try {
    if (!Array.isArray(rawClaims) || rawClaims.length > DEFAULT_MAX_PROVIDER_CLAIMS) return [];
    const claims: HoidClaim[] = [];
    const seenClaims = new Set<string>();
    let totalTextLength = 0;
    for (const raw of rawClaims) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const claim = raw as Partial<HoidClaim>;
      const text = validProviderText(claim.text);
      if (text === null) continue;
      if (!Array.isArray(claim.evidenceIds) || claim.evidenceIds.length === 0 || claim.evidenceIds.length > DEFAULT_MAX_PROVIDER_EVIDENCE_IDS) continue;
      if (!claim.evidenceIds.every((id) => typeof id === "string" && id.length > 0 && id.length <= DEFAULT_MAX_PROVIDER_EVIDENCE_ID_LENGTH && authorizedIds.has(id))) continue;
      const evidenceIds = [...new Set(claim.evidenceIds)].sort();
      const key = JSON.stringify([text, evidenceIds]);
      if (seenClaims.has(key)) continue;
      totalTextLength += text.length;
      if (totalTextLength > DEFAULT_MAX_TOTAL_PROVIDER_CLAIM_TEXT_LENGTH) return [];
      seenClaims.add(key);
      claims.push({ text, evidenceIds });
    }
    return claims;
  } catch {
    return [];
  }
}

/** Final boundary: discard free-form prose and fail closed on hostile envelopes. */
export function filterResponseByAuthorizedKnowledge(response: unknown, authorized: readonly KnowledgeItem[]): HoidProviderResponse {
  try {
    const allowedIds = new Set(authorized.map((item) => item.id));
    if (!response || typeof response !== "object" || Array.isArray(response)) return { answer: "", claims: [] };
    const value = response as Partial<HoidProviderResponse>;
    return { answer: "", claims: filterClaimsByAuthorizedIds(value.claims, allowedIds) };
  } catch {
    // Reading the provider-controlled claims property can itself throw.
    return { answer: "", claims: [] };
  }
}
