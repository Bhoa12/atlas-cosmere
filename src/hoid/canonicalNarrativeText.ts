/**
 * Shared canonicality guard for text that can reach a provider or the reader.
 * Reject instead of rewriting so fingerprints and attestations bind exact text.
 */
export function isHoidCanonicalNarrativeText(
  value: unknown,
  maximum: number,
  allowLayoutWhitespace = false,
): value is string {
  if (
    !Number.isSafeInteger(maximum) ||
    maximum < 1 ||
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > maximum ||
    value !== value.trim() ||
    value !== value.normalize("NFC")
  ) return false;

  // Provider-bound questions/candidates use the strict default. Editorial and
  // reader-facing prose may retain LF/TAB layout separators, but no other Cc,
  // Cf or invisible combining grapheme joiner is accepted.
  const textToScan = allowLayoutWhitespace ? value.replace(/[\\t\\n]/gu, "") : value;
  return !/[\\p{Cc}\\p{Cf}\\u034F]/u.test(textToScan);
}
