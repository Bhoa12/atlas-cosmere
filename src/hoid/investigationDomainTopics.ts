import type { HoidNarrativeDomain } from "./narrativeAnswerEnvelope";
import type { HoidCharacterEvolutionDimension } from "./entityEvolutionExplanationIntent";
import type { HoidMagicSystemFacet } from "./magicSystemExplanationIntent";

export type HoidInvestigationDomain = Exclude<HoidNarrativeDomain, "conversation">;

export type HoidInvestigationTopic =
  | "overview"
  | HoidCharacterEvolutionDimension
  | HoidMagicSystemFacet
  | "timeline"
  | "development"
  | "consequence"
  | "event"
  | "sequence"
  | "evidence";

export type HoidConversationFollowUpDimension =
  Exclude<HoidInvestigationTopic, "overview" | "timeline">;

const TOPICS_BY_DOMAIN: Readonly<
  Record<HoidInvestigationDomain, readonly HoidInvestigationTopic[]>
> = Object.freeze({
  "character-evolution": Object.freeze([
    "perspective",
    "knowledge",
    "capability",
    "affiliation",
    "relationship",
    "status",
    "motivation",
    "cause",
  ] as const),
  "magic-system": Object.freeze([
    "principle",
    "rule",
    "limitation",
    "cost",
    "application",
    "exception",
    "interaction",
  ] as const),
  "entity-dossier": Object.freeze([
    "overview",
    "knowledge",
    "capability",
    "affiliation",
    "status",
    "motivation",
  ] as const),
  "entity-relationship": Object.freeze([
    "relationship",
    "cause",
    "development",
    "consequence",
  ] as const),
  "entity-timeline": Object.freeze([
    "timeline",
    "event",
    "sequence",
    "evidence",
  ] as const),
});

/** One canonical domain guard shared by all investigation boundaries. */
export function isHoidInvestigationDomain(
  value: unknown,
): value is HoidInvestigationDomain {
  return typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(TOPICS_BY_DOMAIN, value);
}

/** One canonical taxonomy shared by the conversation envelope and session history. */
export function isHoidInvestigationTopic(
  domain: unknown,
  topic: unknown,
): topic is HoidInvestigationTopic {
  if (!isHoidInvestigationDomain(domain)) return false;
  return TOPICS_BY_DOMAIN[domain]
    .includes(topic as HoidInvestigationTopic);
}

/** Overview and the timeline root are investigation states, not follow-up dimensions. */
export function isHoidConversationFollowUpDimension(
  domain: unknown,
  dimension: unknown,
): dimension is HoidConversationFollowUpDimension {
  return dimension !== "overview" &&
    dimension !== "timeline" &&
    isHoidInvestigationTopic(domain, dimension);
}
