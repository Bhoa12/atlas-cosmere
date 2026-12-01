import type { HoidNarrativeDomain } from "./narrativeAnswerEnvelope";
import type { HoidCharacterEvolutionDimension } from "./entityEvolutionExplanationIntent";
import type { HoidMagicSystemFacet } from "./magicSystemExplanationIntent";

export type HoidInvestigationDomain = Exclude<HoidNarrativeDomain, "conversation">;

export type HoidInvestigationState = "overview" | "timeline";

export type HoidInvestigationTopic =
  | HoidInvestigationState
  | HoidCharacterEvolutionDimension
  | HoidMagicSystemFacet
  | "development"
  | "consequence"
  | "event"
  | "sequence"
  | "evidence";

export type HoidConversationFollowUpDimension =
  Exclude<HoidInvestigationTopic, HoidInvestigationState>;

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



/** Stable domain order shared by investigation coverage and recommendation planning. */
export const HOID_INVESTIGATION_DOMAINS: readonly HoidInvestigationDomain[] = Object.freeze([
  "character-evolution",
  "magic-system",
  "entity-dossier",
  "entity-relationship",
  "entity-timeline",
]);

/** One canonical domain guard shared by all investigation boundaries. */
export function isHoidInvestigationDomain(
  value: unknown,
): value is HoidInvestigationDomain {
  return typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(TOPICS_BY_DOMAIN, value);
}

/** Returns the canonical, ordered topic set for one investigation domain. */
export function getHoidInvestigationTopics(
  domain: unknown,
): readonly HoidInvestigationTopic[] {
  return isHoidInvestigationDomain(domain) ? TOPICS_BY_DOMAIN[domain] : Object.freeze([]);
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

/** Investigation roots are valid history topics only in their owning domains. */
export function isHoidInvestigationState(
  domain: unknown,
  state: unknown,
): state is HoidInvestigationState {
  if (!isHoidInvestigationDomain(domain)) return false;
  return (state === "overview" && domain === "entity-dossier") ||
    (state === "timeline" && domain === "entity-timeline");
}

/** Root states can be recorded, but never offered as follow-up dimensions. */
export function isHoidConversationFollowUpDimension(
  domain: unknown,
  dimension: unknown,
): dimension is HoidConversationFollowUpDimension {
  return isHoidInvestigationTopic(domain, dimension) &&
    !isHoidInvestigationState(domain, dimension);
}
