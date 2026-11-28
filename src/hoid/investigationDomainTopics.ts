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
  ]),
  "magic-system": Object.freeze([
    "principle",
    "rule",
    "limitation",
    "cost",
    "application",
    "exception",
    "interaction",
  ]),
  "entity-dossier": Object.freeze([
    "overview",
    "knowledge",
    "capability",
    "affiliation",
    "status",
    "motivation",
  ]),
  "entity-relationship": Object.freeze([
    "relationship",
    "cause",
    "development",
    "consequence",
  ]),
  "entity-timeline": Object.freeze([
    "timeline",
    "event",
    "sequence",
    "evidence",
  ]),
});

/** One canonical taxonomy shared by the conversation envelope and session history. */
export function isHoidInvestigationTopic(
  domain: unknown,
  topic: unknown,
): topic is HoidInvestigationTopic {
  if (
    typeof domain !== "string" ||
    !Object.prototype.hasOwnProperty.call(TOPICS_BY_DOMAIN, domain)
  ) return false;
  return TOPICS_BY_DOMAIN[domain as HoidInvestigationDomain]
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
