import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const screenPath = fileURLToPath(new URL("../screens/HoidScreen.tsx", import.meta.url));
const hostPath = fileURLToPath(new URL("../screens/HoidTrustedScreenHost.tsx", import.meta.url));
const appPath = fileURLToPath(new URL("../../App.tsx", import.meta.url));

describe("Hoid screen trusted presentation wiring", () => {
  it("requires the trusted exact-unit v3 port before dispatching narrative questions", () => {
    const screen = readFileSync(screenPath, "utf8");
    // Route arbitration replaced the former early trusted-port guard.
    // The typed execution branch must still require the trusted host.
    expect(screen).toContain("resolveHoidConversationRouteExecution");
    expect(screen).toContain("routeExecution.route === 'conversation' && trustedConversationPort !== null");
    expect(screen).toContain("createHoidTrustedConversationApplicationAdapter({");
    expect(screen).toContain("trustedConversationApplicationAdapter.execute(");
    expect(screen).toContain("activeTrustedConversationDispatchRef.current = dispatch;");
    expect(screen).toContain("trustedConversationApplicationAdapter.invalidate();");
    expect(screen).not.toContain("trustedConversationPort.send({");
    expect(screen).toContain("createHoidEntityDossierApplicationAdapter({");
    expect(screen).toContain("entityDossierApplicationAdapter.execute(");
    expect(screen).toContain("activeEntityDossierDispatchRef.current = dispatch;");
    expect(screen).toContain("entityDossierApplicationAdapter.invalidate();");
    expect(screen).not.toContain("entityDossierConversation.answer({");
    expect(screen).toContain("createHoidEntityRelationshipApplicationAdapter({");
    expect(screen).toContain("entityRelationshipApplicationAdapter.execute(");
    expect(screen).toContain("activeEntityRelationshipDispatchRef.current = relationshipDispatch;");
    expect(screen).toContain("entityRelationshipApplicationAdapter.invalidate();");
    expect(screen).not.toContain("entityRelationshipConversation.answer({");
    expect(screen).toContain("createHoidCharacterEvolutionApplicationAdapter({");
    expect(screen).toContain("characterEvolutionApplicationAdapter.execute(");
    expect(screen).toContain("activeCharacterEvolutionDispatchRef.current = evolutionDispatch;");
    expect(screen).toContain("characterEvolutionApplicationAdapter.invalidate();");
    expect(screen).not.toContain("characterEvolutionExplanation.answer({");
    expect(screen).toContain("createHoidMagicSystemExplanationApplicationAdapter({");
    expect(screen).toContain("magicSystemApplicationAdapter.execute(");
    expect(screen).toContain("activeMagicSystemDispatchRef.current = magicDispatch;");
    expect(screen).toContain("magicSystemApplicationAdapter.invalidate();");
    expect(screen).toContain("systemName: routeExecution.intent.systemName");
    expect(screen).toContain("facet: routeExecution.intent.facet ?? null");
    expect(screen).not.toContain("magicSystemExplanation.answer({");
    expect(screen).toContain("trustedConversationPort?.resetContext");
    expect(screen).toContain("result.presentation.text");
    expect(screen).not.toContain("conversationGateway.answer(");
    expect(screen).not.toContain("trustedAnswerPort.present(");
    expect(screen).not.toContain("presentHoidExplanation(");
    expect(screen).toContain("createHoidNarrativeAnswerEnvelope({");
    expect(screen).toContain("answerEnvelope");
    expect(screen).toContain("if (!answerEnvelope && hasAnyProvenance)");
    expect(screen).toContain("createHoidConversationTurnEnvelope({");
    expect(screen).toContain("turnEnvelope");
    expect(screen).not.toContain("item.answerEnvelope");
    expect(screen).not.toContain("item.contextLinks");
    expect(screen).not.toContain("item.preguntasSugeridas");
    expect(screen).not.toContain("item.segmentos");
    expect(screen).not.toContain("item.citas");
    expect(screen).not.toContain("item.evidenciaTransversal");
  });

  it("routes topic recommendations through the signed presenter and keeps trust bindings outside React state", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("createHoidTrustedTopicRecommendationPresenter({");
    expect(screen).toContain("const topicRecommendationsTrustReady = trustedTopicRecommendationPresenter !== null");
    expect(screen).toContain("if (!topicRecommendationsTrustReady || !trustedAnswerPort || !trustedTopicRecommendationPresenter)");
    expect(screen).toContain("trustedTopicRecommendationPresenter.present({");

    // The UI stores only the minimized projection. Freshness and presenter
    // identity remain in an ephemeral ref and are checked on every render.
    expect(screen).toContain("const [topicRecommendations, setTopicRecommendations] = useState<HoidTopicInterestRecommendationEnvelope | null>(null);");
    expect(screen).toContain("projectHoidTopicRecommendationsForDisplay(");
    expect(screen).toContain("createHoidTopicInterestRecommendationEnvelope({");
    expect(screen).toContain("setTopicRecommendations(topicEnvelope)");
    expect(screen).toContain("topicRecommendations.progressScope.revision === liveProgressScope.revision");
    expect(screen).toContain("topicRecommendations.selectionFingerprint === currentTopicSelectionFingerprint");
    expect(screen).toContain("createHoidResumeReadingRecommendationEnvelope({");
    expect(screen).toContain("createHoidCuratedPathRecommendationEnvelope({");
    expect(screen).not.toContain("setCuratedPathProjection(result)");
    expect(screen).toContain("topicRecommendationBindingRef.current = Object.freeze({");
    expect(screen).toContain("topicRecommendationBinding.trustPort === trustedAnswerPort");
    expect(screen).toContain("setTopicRecommendations(topicEnvelope)");
    expect(screen).toContain("topicRecommendationBindingRef.current = null;");
    expect(screen).toContain("liveProgressScope?.revision, liveProgressScope?.fingerprint, progresoPersistenciaEstado, trustedAnswerPort, trustedConversationPort");
    expect(screen).toContain("trustedConversationPort?.dispose");
    expect(screen).not.toContain("setTopicRecommendationTrustPort(");
    expect(screen).not.toContain("const [topicRecommendationTrustPort");
    expect(screen).not.toContain("const [topicRecommendationRevision");
    expect(screen).not.toContain("const [topicRecommendationFingerprint");
    expect(screen).not.toContain("const topicRecommendationsTrustReady = false");
  });

  it("routes App through a screen-scoped bootstrap owner without inventing trust dependencies", () => {
    const app = readFileSync(appPath, "utf8");
    const host = readFileSync(hostPath, "utf8");
    expect(app).toContain("import { HoidTrustedScreenHost } from './src/screens/HoidTrustedScreenHost';");
    expect(app).toContain("<HoidTrustedScreenHost createBootstrap={null} />");
    expect(app).not.toContain("<HoidScreen ");

    // A mounted Hoid screen owns a fresh bootstrap. This matches HoidScreen's
    // existing disposal of the port it receives when the tab unmounts.
    expect(host).toContain("createBootstrap?.()");
    expect(host).toContain("ownedBootstrap?.dispose()");
    expect(host).toContain("trustedAnswerPort={null}");
    expect(host).toContain("trustedConversationPort={screenPort}");
  });
});


describe("Hoid curated recommendation explanation wiring", () => {
  it("uses the trusted screen outcome for conversation and panel messages", () => {
    const screen = readFileSync(screenPath, "utf8");
    expect(screen).toContain("projectHoidCuratedPathRecommendationScreenOutcome(\n            safeProjection,\n            readerPreferences,\n          )");
    expect(screen).toContain("projectHoidCuratedPathRecommendationScreenOutcome(result, readerPreferences).message");
    expect(screen).toContain("projectHoidCuratedPathRecommendationScreenOutcome(null, readerPreferences).message");
    expect(screen).not.toContain("Opciones de descubrimiento respaldadas por itinerarios editoriales firmados:");
    expect(screen).toContain("La selección es manual; no se abrirá ningún capítulo ni se modificará tu progreso.");
  });
});
