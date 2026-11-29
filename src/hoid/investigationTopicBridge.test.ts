import { describe, expect, it } from "vitest";
import {
  isHoidConversationFollowUpDimension,
} from "./investigationDomainTopics";
import {
  HOID_APPROVED_TOPIC_ASSIGNMENTS,
  HOID_TOPIC_TAXONOMY,
  isHoidTopicDimensionAllowed,
} from "./topicTaxonomy";
import {
  HOID_INVESTIGATION_TOPIC_BY_DOMAIN,
  resolveHoidInvestigationDimensionForTopic,
  resolveHoidInvestigationTopicAssignmentDimension,
} from "./investigationTopicBridge";

const DOMAIN_CASES = [
  {
    domain: "character-evolution",
    topicId: "character-evolution",
    dimensions: [
      "perspective", "knowledge", "capability", "affiliation",
      "relationship", "status", "motivation", "cause",
    ],
  },
  {
    domain: "magic-system",
    topicId: "magic-system",
    dimensions: [
      "principle", "rule", "limitation", "cost",
      "application", "exception", "interaction",
    ],
  },
  {
    domain: "entity-dossier",
    topicId: "entity-dossier",
    dimensions: ["knowledge", "capability", "affiliation", "status", "motivation"],
  },
  {
    domain: "entity-relationship",
    topicId: "entity-relationship",
    dimensions: ["relationship", "cause", "development", "consequence"],
  },
  {
    domain: "entity-timeline",
    topicId: "entity-timeline",
    dimensions: ["event", "sequence", "evidence"],
  },
] as const;

describe("Hoid investigation/editorial topic bridge", () => {
  it("maps every follow-up dimension to exactly one matching editorial topic dimension", () => {
    for (const item of DOMAIN_CASES) {
      expect(HOID_INVESTIGATION_TOPIC_BY_DOMAIN[item.domain]).toBe(item.topicId);
      for (const dimension of item.dimensions) {
        expect(isHoidConversationFollowUpDimension(item.domain, dimension)).toBe(true);
        expect(isHoidTopicDimensionAllowed(item.topicId, dimension)).toBe(true);
        expect(resolveHoidInvestigationTopicAssignmentDimension(item.domain, dimension)).toEqual({
          domain: item.domain,
          topicId: item.topicId,
          dimensionId: dimension,
        });
      }
    }
  });

  it("round-trips every mapped topic dimension without changing its domain", () => {
    for (const item of DOMAIN_CASES) {
      for (const dimension of item.dimensions) {
        expect(resolveHoidInvestigationDimensionForTopic(item.topicId, dimension)).toEqual({
          domain: item.domain,
          dimension,
        });
      }
    }
  });


  it("returns a follow-up dimension type rather than a wider editorial dimension", () => {
    const resolved = resolveHoidInvestigationTopicAssignmentDimension("magic-system", "rule");
    expect(resolved).toEqual({
      domain: "magic-system",
      topicId: "magic-system",
      dimensionId: "rule",
    });
  });

  it("rejects state roots, cross-domain dimensions and unmapped topic families", () => {
    expect(resolveHoidInvestigationTopicAssignmentDimension("entity-dossier", "overview")).toBeNull();
    expect(resolveHoidInvestigationTopicAssignmentDimension("entity-timeline", "timeline")).toBeNull();
    expect(resolveHoidInvestigationTopicAssignmentDimension("magic-system", "knowledge")).toBeNull();
    expect(resolveHoidInvestigationTopicAssignmentDimension("entity-relationship", "capability")).toBeNull();
    expect(resolveHoidInvestigationTopicAssignmentDimension("unknown", "event")).toBeNull();

    expect(resolveHoidInvestigationDimensionForTopic("investiture-system", "mechanism")).toBeNull();
    expect(resolveHoidInvestigationDimensionForTopic("entity-timeline", "motivation")).toBeNull();
    expect(resolveHoidInvestigationDimensionForTopic("unknown-topic", "event")).toBeNull();
  });

  it("keeps the bridge and editorial taxonomy metadata-only and production assignments inactive", () => {
    const topicIds = new Set(HOID_TOPIC_TAXONOMY.map(topic => topic.id));
    for (const topicId of Object.values(HOID_INVESTIGATION_TOPIC_BY_DOMAIN)) {
      expect(topicIds.has(topicId)).toBe(true);
    }
    expect(HOID_APPROVED_TOPIC_ASSIGNMENTS).toEqual([]);
  });
});
