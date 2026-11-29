import { describe, expect, it } from "vitest";
import {
  isHoidConversationFollowUpDimension,
  isHoidInvestigationDomain,
  isHoidInvestigationState,
  isHoidInvestigationTopic,
} from "./investigationDomainTopics";

describe("Hoid investigation domain topic taxonomy", () => {
  it("keeps every follow-up dimension inside its owning narrative domain", () => {
    const validCases = [
      ["character-evolution", "perspective"],
      ["character-evolution", "knowledge"],
      ["magic-system", "principle"],
      ["magic-system", "interaction"],
      ["entity-dossier", "capability"],
      ["entity-dossier", "affiliation"],
      ["entity-relationship", "cause"],
      ["entity-relationship", "consequence"],
      ["entity-timeline", "event"],
      ["entity-timeline", "sequence"],
      ["entity-timeline", "evidence"],
    ] as const;

    for (const [domain, topic] of validCases) {
      expect(isHoidInvestigationTopic(domain, topic)).toBe(true);
      expect(isHoidConversationFollowUpDimension(domain, topic)).toBe(true);
    }
  });

  it("recognizes only the five supported investigation domains", () => {
    for (const domain of [
      "character-evolution",
      "magic-system",
      "entity-dossier",
      "entity-relationship",
      "entity-timeline",
    ]) expect(isHoidInvestigationDomain(domain)).toBe(true);
    expect(isHoidInvestigationDomain("conversation")).toBe(false);
    expect(isHoidInvestigationDomain("unknown")).toBe(false);
  });

  it("rejects cross-domain dimensions and unknown domains", () => {
    expect(isHoidInvestigationTopic("entity-dossier", "rule")).toBe(false);
    expect(isHoidInvestigationTopic("entity-relationship", "capability")).toBe(false);
    expect(isHoidInvestigationTopic("entity-timeline", "knowledge")).toBe(false);
    expect(isHoidInvestigationTopic("conversation", "knowledge")).toBe(false);
    expect(isHoidInvestigationTopic("unknown", "event")).toBe(false);
    expect(isHoidConversationFollowUpDimension("magic-system", "timeline")).toBe(false);
    expect(isHoidConversationFollowUpDimension("entity-timeline", "overview")).toBe(false);
  });

  it("binds overview and timeline roots to their owning investigation domains", () => {
    expect(isHoidInvestigationState("entity-dossier", "overview")).toBe(true);
    expect(isHoidInvestigationState("entity-timeline", "timeline")).toBe(true);
    expect(isHoidInvestigationState("character-evolution", "overview")).toBe(false);
    expect(isHoidInvestigationState("magic-system", "overview")).toBe(false);
    expect(isHoidInvestigationState("entity-dossier", "timeline")).toBe(false);
    expect(isHoidInvestigationState("entity-timeline", "overview")).toBe(false);

    expect(isHoidInvestigationTopic("entity-dossier", "overview")).toBe(true);
    expect(isHoidInvestigationTopic("entity-timeline", "timeline")).toBe(true);
    expect(isHoidConversationFollowUpDimension("entity-dossier", "overview")).toBe(false);
    expect(isHoidConversationFollowUpDimension("entity-timeline", "timeline")).toBe(false);
  });
});
