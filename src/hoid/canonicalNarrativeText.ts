/**
 * Shared canonicality guard for text that can reach a provider or the reader.
 * Reject instead of rewriting so fingerprints and attestations bind exact text.
 */
export function isHoidCanonicalNarrativeText(value: unknown, maximum: number): value is string {
  return Number.isSafeInteger(maximum) &&
    maximum > 0 &&
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maximum &&
    value === value.trim() &&
    value === value.normalize("NFC") &&
    !/[\p{Cc}\p{Cf}]/u.test(value);
}
