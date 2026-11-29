import {
  isHoidConversationFollowUpDimension,
  type HoidConversationFollowUpDimension,
  type HoidInvestigationDomain,
} from "./investigationDomainTopics";
import {
  isHoidTopicDimensionAllowed,
  type HoidTopicDimensionId,
  type HoidTopicId,
} from "./topicTaxonomy";

/**
 * Maps answer/investigation domains to the editorial topic namespace.
 *
 * The bridge is metadata-only. It does not create assignments, approve claims,
 * authorize evidence, or unlock narrative content.
 */
export const HOID_INVESTIGATION_TOPIC_BY_DOMAIN: Readonly<
  Record<HoidInvestigationDomain, HoidTopicId>
> = Object.freeze({
  "character-evolution": "character-evolution",
  "magic-system": "magic-system",
  "entity-dossier": "entity-dossier",
  "entity-relationship": "entity-relationship",
  "entity-timeline": "entity-timeline",
});

const DOMAIN_BY_TOPIC: Readonly<Partial<Record<HoidTopicId, HoidInvestigationDomain>>> =
  Object.freeze({
    "character-evolution": "character-evolution",
    "magic-system": "magic-system",
    "entity-dossier": "entity-dossier",
    "entity-relationship": "entity-relationship",
    "entity-timeline": "entity-timeline",
  });

export type HoidInvestigationTopicAssignmentDimension = Readonly<{
  domain: HoidInvestigationDomain;
  topicId: HoidTopicId;
  dimensionId: HoidTopicDimensionId;
}>;

export type HoidInvestigationDimensionResolution = Readonly<{
  domain: HoidInvestigationDomain;
  dimension: HoidConversationFollowUpDimension;
}>;

/**
 * Resolve a follow-up dimension into the matching reviewed-topic taxonomy.
 * Root states such as overview/timeline are deliberately not assignable.
 */
export function resolveHoidInvestigationTopicAssignmentDimension(
  domainInput: unknown,
  dimensionInput: unknown,
): HoidInvestigationTopicAssignmentDimension | null {
  if (!isHoidConversationFollowUpDimension(domainInput, dimensionInput)) return null;

  const domain = domainInput as HoidInvestigationDomain;
  const topicId = HOID_INVESTIGATION_TOPIC_BY_DOMAIN[domain];
  const dimensionId = dimensionInput as HoidTopicDimensionId;
  if (!isHoidTopicDimensionAllowed(topicId, dimensionId)) return null;

  return Object.freeze({ domain, topicId, dimensionId });
}

/**
 * Resolve an editorial topic assignment back to a conversation dimension.
 * Unmapped taxonomy topics remain valid editorial topics, but cannot be
 * presented as one of the five investigation-domain follow-up families.
 */
export function resolveHoidInvestigationDimensionForTopic(
  topicInput: unknown,
  dimensionInput: unknown,
): HoidInvestigationDimensionResolution | null {
  if (typeof topicInput !== "string" || typeof dimensionInput !== "string") return null;
  const topicId = topicInput as HoidTopicId;
  const domain = DOMAIN_BY_TOPIC[topicId];
  if (!domain || !isHoidTopicDimensionAllowed(topicId, dimensionInput)) return null;
  if (!isHoidConversationFollowUpDimension(domain, dimensionInput)) return null;

  return Object.freeze({
    domain,
    dimension: dimensionInput as HoidConversationFollowUpDimension,
  });
}
