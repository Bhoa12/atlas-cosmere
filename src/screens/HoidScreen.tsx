import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useCosmere } from '../context/CosmereContext';
import { createHoidEditorialRuntime, getHoidEditorialRegistryStatus } from '../hoid/editorialRegistry';
import { createHoidCursorEvidenceRuntime, projectHoidCursorProgressSnapshot } from '../hoid/cursorEvidenceRuntime';
import { fingerprintHoidCursorProgressProjection } from '../hoid/knowledgeGraph';
import { createHoidConversationGateway } from '../hoid/conversationGateway';
import { createProductionHoidEntityDossierGateway } from '../hoid/entityDossierGateway';
import { classifyHoidEntityDossierIntent } from '../hoid/entityDossierIntent';
import { createHoidEntityDossierConversationAdapter } from '../hoid/entityDossierConversation';
import {
  createHoidEntityDossierApplicationAdapter,
  type HoidEntityDossierApplicationDispatch,
} from '../hoid/entityDossierApplicationAdapter';
import {
  createHoidEntityRelationshipApplicationAdapter,
  type HoidEntityRelationshipApplicationDispatch,
} from '../hoid/entityRelationshipApplicationAdapter';
import { createHoidEntityRelationshipConversationAdapter } from '../hoid/entityRelationshipConversation';
import { classifyHoidEntityRelationshipIntent } from '../hoid/entityRelationshipIntent';
import { createHoidEntityProgressTimelineAdapter } from '../hoid/entityProgressTimeline';
import {
  createHoidEntityProgressTimelineApplicationAdapter,
  type HoidEntityProgressTimelineApplicationDispatch,
} from '../hoid/entityProgressTimelineApplicationAdapter';
import { classifyHoidEntityProgressTimelineIntent } from '../hoid/entityProgressTimelineIntent';
import {
  createHoidMagicSystemExplanationAdapter,
  createHoidMagicSystemFactIndex,
  HOID_MAGIC_SYSTEM_FACT_ANNOTATIONS,
  type HoidMagicSystemFollowUpQuestion,
} from '../hoid/magicSystemExplanation';
import { classifyHoidMagicSystemExplanationIntent } from '../hoid/magicSystemExplanationIntent';
import {
  createHoidMagicSystemExplanationApplicationAdapter,
  type HoidMagicSystemExplanationApplicationDispatch,
} from '../hoid/magicSystemExplanationApplicationAdapter';
import {
  createHoidCharacterEvolutionExplanationAdapter,
  createHoidCharacterEvolutionIndex,
  HOID_CHARACTER_EVOLUTION_ANNOTATIONS,
  type HoidCharacterInvestigationSuggestion,
} from '../hoid/entityEvolutionExplanation';
import { classifyHoidCharacterEvolutionIntent } from '../hoid/entityEvolutionExplanationIntent';
import {
  createHoidCharacterEvolutionApplicationAdapter,
  type HoidCharacterEvolutionApplicationDispatch,
} from '../hoid/entityEvolutionExplanationApplicationAdapter';
import {
  createHoidInvestigationSession,
  type HoidInvestigationDomain,
  type HoidInvestigationTopic,
} from '../hoid/investigationSession';
import {
  createProductionHoidInvestigationContextConversationAdapter,
} from '../hoid/investigationContextConversation';
import type { HoidInvestigationContextReadyPresentation } from '../hoid/investigationContextPresentation';
import {
  createHoidConversationTurnEnvelope,
  type HoidConversationTurnEnvelope,
  type HoidConversationTurnFollowUp,
  resolveHoidConversationFollowUpDraft,
} from '../hoid/conversationTurnEnvelope';
import {
  type HoidDisplayCitation,
  type HoidDisplayCrossBookEvidenceSummary,
  type HoidDisplaySegment,
} from '../hoid/answerDisplayProjection';
import {
  createHoidNarrativeAnswerEnvelope,
  resolveHoidNarrativeDomain,
  type HoidNarrativeAnswerEnvelope,
} from '../hoid/narrativeAnswerEnvelope';
import type { HoidExplanationDepth } from '../hoid/explanationDepth';
import {
  labelHoidSegmentCitationHeading,
  projectHoidEpistemicGuideForDisplay,
} from '../hoid/epistemicSummaryPresentation';
import {
  isHoidTrustedScreenAnswerPort,
  type HoidTrustedScreenAnswerPort,
} from '../hoid/trustedScreenAnswer';
import {
  isHoidTrustedConversationScreenPort,
  type HoidTrustedConversationScreenPort,
} from '../hoid/trustedConversationScreenPort';
import {
  isHoidTrustedCuratedPathRecommendationScreenPort,
  type HoidTrustedCuratedPathRecommendationScreenPort,
} from '../hoid/trustedCuratedPathRecommendationScreenPort';
import {
  isHoidTrustedAdaptiveReadingRecommendationScreenPort,
  type HoidTrustedAdaptiveReadingRecommendationScreenPort,
} from '../hoid/trustedAdaptiveReadingRecommendationScreenPort';
import {
  projectHoidAdaptiveReadingRecommendationsForConversation,
} from '../hoid/adaptiveReadingRecommendationConversationProjection';
import { createHoidTrustedTopicRecommendationPresenter } from '../hoid/trustedTopicRecommendations';
import type { HoidNarrativeLayout } from '../hoid/narrativeComposition';


import { classifyHoidConversationIntent } from '../hoid/conversationIntent';
import {
  resolveHoidConversationRouteExecution,
  type HoidConversationRouteExecutionInput,
} from '../hoid/conversationRouteExecution';
import {
  createHoidTrustedConversationApplicationAdapter,
  type HoidTrustedConversationApplicationDispatch,
} from '../hoid/trustedConversationApplicationAdapter';
import { resolveHoidRereadRequest } from '../hoid/rereadRequest';
import type { HoidConversationContext } from '../hoid/conversationContext';
import type { HoidTypedConversationContext } from '../hoid/typedConversationContext';
import type { HoidConversationScopeBinding } from '../hoid/conversationScopeBinding';
import { createHoidConversationTurnSession } from '../hoid/conversationTurnSession';
import { awaitHoidConversationTurnOperation } from '../hoid/conversationTurnOperation';
import { createHoidRecommendationRequestSession } from '../hoid/recommendationRequestSession';
import { awaitHoidSessionOperation } from '../hoid/sessionOperation';
import { awaitHoidOperationWithSignal } from '../hoid/abortableOperation';
import {
  createHoidEditionBoundRecommendationPresentation,
  type HoidEditionBoundRecommendationPresentation,
} from '../hoid/editionBoundRecommendationPresentation';
import { validateHoidEditionBoundRecommendationFreshness } from '../hoid/editionBoundRecommendationFreshness';
import { prepareHoidRecommendationNavigationHandoff } from '../hoid/editionBoundRecommendationNavigation';
import { HOID_TOPIC_TAXONOMY, type HoidTopicId } from '../hoid/topicTaxonomy';
import { HOID_SOURCE_BIBLIOGRAPHY } from '../hoid/bibliography';
import {
  toggleHoidAnswerScopeBook,
  type HoidAnswerScopeMode,
} from '../hoid/answerScopeSelection';
import { resolveHoidReadingFocus } from '../hoid/readingFocus';
import { resolveHoidReadingFocusConversationScope } from '../hoid/readingFocusConversationScope';
import type { HoidConversationReadingContextDisplayV3 } from '../hoid/conversationReadingContextDisplay';

import { createHoidTopicInterestContext } from '../hoid/topicInterestContext';
import {
  createHoidTopicInterestRecommendationGateway,
} from '../hoid/topicInterestRecommendationsGateway';
import { createHoidApprovedClaimAnswerPort } from '../hoid/topicApprovedClaimAnswerPort';
import { HoidEpubImportPanel } from '../components/HoidEpubImportPanel';
import { HoidEpubEditorialSourceAccessPanel } from '../components/HoidEpubEditorialSourceAccessPanel';
import { HoidSourceCoveragePanel } from '../components/HoidSourceCoveragePanel';
import { HoidReadingCataloguePanel } from '../components/HoidReadingCataloguePanel';
import { HoidReadingScopeBoundaryPanel } from '../components/HoidReadingScopeBoundaryPanel';
import { HoidEditorialSummaryReviewQueuePanel } from '../components/HoidEditorialSummaryReviewQueuePanel';
import { HoidEditorialReviewWorkspacePanel } from '../components/HoidEditorialReviewWorkspacePanel';
import {
  createHoidEditorialReviewSubmissionPort,
} from '../hoid/editorialReviewWorkflow';
import type {
  HoidEditorialReviewReceiptSnapshot,
  HoidEditorialReviewReceiptStorePort,
} from '../hoid/editorialReviewReceiptStore';
import type { HoidEditorialSourceDocumentAccessPort } from '../hoid/editorialClaimPromotionPreflight';
import {
  openHoidRecommendationChapter,
  type HoidRecommendationReaderPort,
} from '../hoid/recommendationReaderPort';
import {
  projectHoidEditionRecommendationsForDisplay,
  projectHoidTopicRecommendationsForDisplay,
} from '../hoid/recommendationDisplayProjection';
import {
  createHoidCuratedPathRecommendationEnvelope,
  createHoidRecommendationAbstentionEnvelope,
  createHoidResumeReadingRecommendationEnvelope,
  createHoidTopicInterestRecommendationEnvelope,
  fingerprintHoidTopicSelection,
  type HoidCuratedPathRecommendationEnvelope,
  type HoidRecommendationAbstentionEnvelope,
  type HoidResumeReadingRecommendationEnvelope,
  type HoidTopicInterestRecommendationEnvelope,
} from '../hoid/recommendationEnvelope';
import { createHoidConversationContinuitySnapshot } from '../hoid/conversationContinuitySnapshot';
import {
  createHoidConversationRecoveryCoordinator,
  type HoidConversationRecoveryRestorePlan,
  type HoidConversationRecoveryStorePort,
} from '../hoid/conversationRecoveryCheckpoint';
import {
  createHoidConversationRecoveryDecisionSession,
} from '../hoid/recoveryDecisionSession';
import {
  createHoidCuratedPathProjectionBinding,
  isHoidCuratedPathProjectionBindingCurrent,
  type HoidCuratedPathProjectionBinding,
} from '../hoid/curatedPathProjectionBinding';
import {
  rankHoidCuratedPathRecommendationsForReader,
  getDefaultHoidReaderRecommendationPreferences,
  type HoidReaderRecommendationPreferences,
  type HoidReaderRecommendationPreferencesStorePort,
} from '../hoid/readerRecommendationPreferences';
import { projectHoidCuratedPathRecommendationScreenOutcome } from '../hoid/curatedPathRecommendationExplanation';
import {
  HoidReaderPreferencesEditor,
  type HoidReaderPreferencesStoreStatus,
} from '../components/HoidReaderPreferencesEditor';

import {
  HOID_STATIC_GREETING_ID,
  HOID_STATIC_GREETING_KIND,
  HOID_STATIC_GREETING_TEXT,
  canCommitHoidProgressScopedResponse,
  filterVisibleHoidMessages,
  pruneStaleHoidMessages,
  type HoidConversationProgressScope,
} from '../hoid/conversationHistoryPolicy';

const editorialRuntime = createHoidEditorialRuntime();
const hoidRuntime = editorialRuntime ? createHoidCursorEvidenceRuntime(editorialRuntime) : null;
const topicApprovedClaimAnswerPort = createHoidApprovedClaimAnswerPort(editorialRuntime);

interface Mensaje {
  id: string;
  emisor: 'usuario' | 'hoid';
  texto: string;
  kind?: typeof HOID_STATIC_GREETING_KIND;
  progressScope?: HoidConversationProgressScope;
  turnEnvelope?: HoidConversationTurnEnvelope;
}

function formatHoidCitationLocation(
  title: string,
  chapter: number,
  chapterOrdinal: number,
  chapterLabelAmbiguous: boolean,
): string {
  return chapterLabelAmbiguous
    ? `${title} · capítulo ${chapter} · entrada ${chapterOrdinal} del índice`
    : `${title} · capítulo ${chapter}`;
}

function formatHoidRecoveryResearchIntent(
  domain: HoidInvestigationDomain,
  topic: HoidInvestigationTopic,
): string {
  const domains: Readonly<Record<HoidInvestigationDomain, string>> = {
    "character-evolution": "evolución de personaje",
    "magic-system": "sistema de magia",
    "entity-dossier": "expediente de entidad",
    "entity-relationship": "relaciones",
    "entity-timeline": "cronología",
  };
  const topics: Readonly<Record<HoidInvestigationTopic, string>> = {
    overview: "visión general",
    perspective: "perspectiva",
    knowledge: "conocimiento",
    capability: "capacidades",
    affiliation: "afiliaciones",
    relationship: "relaciones",
    status: "estado",
    motivation: "motivaciones",
    cause: "causas",
    principle: "principios",
    rule: "reglas",
    limitation: "limitaciones",
    cost: "costes",
    application: "aplicaciones",
    exception: "excepciones",
    interaction: "interacciones",
    timeline: "cronología",
    development: "desarrollo",
    consequence: "consecuencias",
    event: "acontecimientos",
    sequence: "orden documental",
    evidence: "evidencias",
  };
  return domains[domain] + " · " + topics[topic];
}

export const HoidScreen: React.FC<{
  trustedAnswerPort?: HoidTrustedScreenAnswerPort | null;
  trustedConversationPort?: HoidTrustedConversationScreenPort | null;
  /** Host-owned, branded port; each presentation reloads and revalidates its complete signed route context. */
  trustedCuratedPathRecommendationPort?: HoidTrustedCuratedPathRecommendationScreenPort | null;
  /** Host-owned adaptive port backed by the authoritative cursor ledger. */
  trustedAdaptiveReadingRecommendationScreenPort?: HoidTrustedAdaptiveReadingRecommendationScreenPort | null;
  readerPreferencesStore?: HoidReaderRecommendationPreferencesStorePort | null;
  readerPreferencesStoreStatus?: HoidReaderPreferencesStoreStatus;
  conversationRecoveryStore?: HoidConversationRecoveryStorePort | null;
  conversationRecoveryStoreStatus?: "loading" | "ready" | "unavailable";
  editorialReviewReceipts?: readonly unknown[] | null;
  editorialReviewReceiptStatus?: "loading" | "ready" | "unavailable";
  editorialReviewReceiptStore?: HoidEditorialReviewReceiptStorePort | null;
  onEditorialReviewReceiptSnapshot?: (snapshot: HoidEditorialReviewReceiptSnapshot) => void;
}> = ({
  trustedAnswerPort: trustedAnswerPortInput = null,
  trustedConversationPort: trustedConversationPortInput = null,
  trustedCuratedPathRecommendationPort: curatedPathRecommendationPortInput = null,
  trustedAdaptiveReadingRecommendationScreenPort: adaptiveRecommendationScreenPortInput = null,
  readerPreferencesStore = null,
  readerPreferencesStoreStatus = 'unavailable',
  conversationRecoveryStore = null,
  conversationRecoveryStoreStatus = "unavailable",
  editorialReviewReceipts = null,
  editorialReviewReceiptStatus = "unavailable",
  editorialReviewReceiptStore = null,
  onEditorialReviewReceiptSnapshot,
}) => {
  // A caller-supplied object with a compatible shape is not a trust grant.
  // The signed presenter capability gates topic recommendations; the exact-unit
  // conversation capability independently gates narrative answer dispatch.
  const trustedAnswerPort = isHoidTrustedScreenAnswerPort(trustedAnswerPortInput)
    ? trustedAnswerPortInput
    : null;
  const trustedConversationPort = isHoidTrustedConversationScreenPort(trustedConversationPortInput)
    ? trustedConversationPortInput
    : null;
  const trustedCuratedPathRecommendationPort =
    isHoidTrustedCuratedPathRecommendationScreenPort(curatedPathRecommendationPortInput)
      ? curatedPathRecommendationPortInput
      : null;
  const trustedAdaptiveReadingRecommendationScreenPort =
    isHoidTrustedAdaptiveReadingRecommendationScreenPort(adaptiveRecommendationScreenPortInput)
      ? adaptiveRecommendationScreenPortInput
      : null;
  const conversationRecoveryCoordinator = useMemo(
    () => conversationRecoveryStore
      ? createHoidConversationRecoveryCoordinator(conversationRecoveryStore)
      : null,
    [conversationRecoveryStore],
  );
  const {
    getHoidCursorProgressSnapshot,
    refreshHoidCursorProgressSnapshot,
    subscribeHoidCursorProgressChanges,
    progresoPersistenciaEstado,
  } = useCosmere();
  const progressReaderRef = useRef(getHoidCursorProgressSnapshot);
  progressReaderRef.current = getHoidCursorProgressSnapshot;
  const progressRefreshRef = useRef(refreshHoidCursorProgressSnapshot);
  progressRefreshRef.current = refreshHoidCursorProgressSnapshot;
  const progressSubscriptionRef = useRef(subscribeHoidCursorProgressChanges);
  progressSubscriptionRef.current = subscribeHoidCursorProgressChanges;
  const refreshEditorialReviewProgress = useCallback(async () => {
    try {
      return await progressRefreshRef.current();
    } catch {
      return null;
    }
  }, []);
  const editorialReviewSubmissionPort = useMemo(() => {
    if (!editorialReviewReceiptStore) return null;
    return createHoidEditorialReviewSubmissionPort({
      store: editorialReviewReceiptStore,
      getFreshProgress: refreshEditorialReviewProgress,
      onSnapshot: onEditorialReviewReceiptSnapshot,
    });
  }, [editorialReviewReceiptStore, refreshEditorialReviewProgress, onEditorialReviewReceiptSnapshot]);
  const [investigationContextConversation] = useState(() =>
    createProductionHoidInvestigationContextConversationAdapter(
      () => progressReaderRef.current(),
    ),
  );
  // Ephemeral ID-only context: never persisted to SQLite, messages or providers.
  const conversationContextRef = useRef<HoidConversationContext | null>(null);
  const typedConversationContextRef = useRef<HoidTypedConversationContext | null>(null);
  const conversationScopeBindingRef = useRef<HoidConversationScopeBinding | null>(null);
  const [conversationTurnSession] = useState(() => createHoidConversationTurnSession());
  const activeTrustedConversationDispatchRef = useRef<HoidTrustedConversationApplicationDispatch | null>(null);
  const activeEntityDossierDispatchRef = useRef<HoidEntityDossierApplicationDispatch | null>(null);
  const activeEntityRelationshipDispatchRef = useRef<HoidEntityRelationshipApplicationDispatch | null>(null);
  const activeEntityProgressTimelineDispatchRef = useRef<HoidEntityProgressTimelineApplicationDispatch | null>(null);
  const activeCharacterEvolutionDispatchRef = useRef<HoidCharacterEvolutionApplicationDispatch | null>(null);
  const activeMagicSystemDispatchRef = useRef<HoidMagicSystemExplanationApplicationDispatch | null>(null);
  const [entityDossierApplicationAdapter] = useState(() =>
    createHoidEntityDossierApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeEntityDossierDispatchRef.current,
    }),
  );
  const [entityRelationshipApplicationAdapter] = useState(() =>
    createHoidEntityRelationshipApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeEntityRelationshipDispatchRef.current,
    }),
  );
  const [entityProgressTimelineApplicationAdapter] = useState(() =>
    createHoidEntityProgressTimelineApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeEntityProgressTimelineDispatchRef.current,
    }),
  );
  const [characterEvolutionApplicationAdapter] = useState(() =>
    createHoidCharacterEvolutionApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeCharacterEvolutionDispatchRef.current,
    }),
  );
  const [magicSystemApplicationAdapter] = useState(() =>
    createHoidMagicSystemExplanationApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeMagicSystemDispatchRef.current,
    }),
  );
  const [trustedConversationApplicationAdapter] = useState(() =>
    createHoidTrustedConversationApplicationAdapter({
      readProgress: async () => {
        const current = await progressRefreshRef.current();
        const projection = current ? projectHoidCursorProgressSnapshot(current) : null;
        if (projection?.status !== 'ready') throw new Error('Current reading progress is unavailable');
        return Object.freeze({
          revision: projection.revision,
          fingerprint: fingerprintHoidCursorProgressProjection(projection),
        });
      },
      getCurrentDispatch: () => activeTrustedConversationDispatchRef.current,
    }),
  );
  const [recommendationRequestSession] = useState(() => createHoidRecommendationRequestSession());
  // Curated-path loading and reader navigation are separate single-owner sessions.
  // They share the exact-ticket cancellation boundary without sharing capabilities.
  const [curatedPathRequestSession] = useState(() => createHoidRecommendationRequestSession());
  const [readerNavigationSession] = useState(() => createHoidRecommendationRequestSession());
  const [investigationSession] = useState(() => createHoidInvestigationSession());
  const conversationGateway = hoidRuntime
    ? createHoidConversationGateway({
        runtime: hoidRuntime,
        getCurrentProgress: () => progressReaderRef.current(),
        refreshCurrentProgress: () => progressRefreshRef.current(),
        subscribeToProgressChanges: listener => progressSubscriptionRef.current(listener),
      })
    : null;
  const entityDossierGateway = createProductionHoidEntityDossierGateway(
    () => progressReaderRef.current(),
  );
  const entityDossierConversation = entityDossierGateway
    ? createHoidEntityDossierConversationAdapter({
        gateway: entityDossierGateway,
        refreshCurrentProgress: () => progressRefreshRef.current(),
      })
    : null;
  const entityRelationshipConversation = entityDossierGateway
    ? createHoidEntityRelationshipConversationAdapter({
        gateway: entityDossierGateway,
        refreshCurrentProgress: () => progressRefreshRef.current(),
      })
    : null;
  const entityProgressTimeline = entityDossierGateway
    ? createHoidEntityProgressTimelineAdapter({
        gateway: entityDossierGateway,
        refreshCurrentProgress: () => progressRefreshRef.current(),
      })
    : null;
  const magicSystemFactIndex = createHoidMagicSystemFactIndex(
    HOID_MAGIC_SYSTEM_FACT_ANNOTATIONS,
  );
  const magicSystemExplanation = entityDossierGateway && magicSystemFactIndex
    ? createHoidMagicSystemExplanationAdapter({
        gateway: entityDossierGateway,
        factIndex: magicSystemFactIndex,
        refreshCurrentProgress: () => progressRefreshRef.current(),
      })
    : null;
  const characterEvolutionIndex = createHoidCharacterEvolutionIndex(
    HOID_CHARACTER_EVOLUTION_ANNOTATIONS,
  );
  const characterEvolutionExplanation = entityDossierGateway && characterEvolutionIndex
    ? createHoidCharacterEvolutionExplanationAdapter({
        gateway: entityDossierGateway,
        index: characterEvolutionIndex,
        refreshCurrentProgress: () => progressRefreshRef.current(),
      })
    : null;
  const topicInterestGateway = createHoidTopicInterestRecommendationGateway({
    getCurrentProgress: () => progressReaderRef.current(),
    refreshCurrentProgress: (signal?: AbortSignal) => awaitHoidOperationWithSignal(
      () => progressRefreshRef.current(),
      signal,
    ),
    ...(topicApprovedClaimAnswerPort
      ? { answerApprovedClaims: topicApprovedClaimAnswerPort }
      : {}),
  });

  const trustedTopicRecommendationPresenter = trustedAnswerPort && topicApprovedClaimAnswerPort
    ? createHoidTrustedTopicRecommendationPresenter({
        loadApprovedClaims: topicApprovedClaimAnswerPort,
        trustedAnswerPort,
        refreshCurrentProgress: (signal?: AbortSignal) => awaitHoidOperationWithSignal(
          () => progressRefreshRef.current(),
          signal,
        ),
      })
    : null;

  // Topic recommendations remain unavailable until the host injects the same signed presenter used by narrative answers.
  const topicRecommendationsTrustReady = trustedTopicRecommendationPresenter !== null;

  const [cargando, setCargando] = useState(false);
  const [canCancelAnswer, setCanCancelAnswer] = useState(false);
  const [cargandoRecomendaciones, setCargandoRecomendaciones] = useState(false);
  const [trustedReadingContext, setTrustedReadingContext] = useState<HoidConversationReadingContextDisplayV3 | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    {
      id: HOID_STATIC_GREETING_ID,
      emisor: 'hoid',
      kind: HOID_STATIC_GREETING_KIND,
      texto: HOID_STATIC_GREETING_TEXT
    }
  ]);
  const [input, setInput] = useState('');
  const [explanationDepth, setExplanationDepth] = useState<HoidExplanationDepth>('detailed');
  const [recommendationPresentation, setRecommendationPresentation] = useState<HoidResumeReadingRecommendationEnvelope | null>(null);
  // Full edition-bound targets stay outside React state. The UI receives only
  // the display projection; navigation resolves the private target from this ref
  // and revalidates it against live progress immediately before opening.
  const recommendationPresentationRef = useRef<HoidEditionBoundRecommendationPresentation | null>(null);
  const recommendationDisplayProjectionRef = useRef<HoidResumeReadingRecommendationEnvelope | null>(null);
  const clearRecommendationPresentation = () => {
    recommendationPresentationRef.current = null;
    recommendationDisplayProjectionRef.current = null;
    setRecommendationPresentation(null);
  };
  const commitRecommendationPresentation = (
    trustedPresentation: Exclude<HoidEditionBoundRecommendationPresentation, { status: "unavailable" }>,
  ): boolean => {
    const display = projectHoidEditionRecommendationsForDisplay(trustedPresentation);
    const envelope = display
      ? createHoidResumeReadingRecommendationEnvelope({
          display,
          progressScope: {
            revision: trustedPresentation.progressRevision,
            fingerprint: trustedPresentation.progressFingerprint,
          },
        })
      : null;
    if (!envelope) {
      clearRecommendationPresentation();
      return false;
    }
    recommendationPresentationRef.current = trustedPresentation;
    recommendationDisplayProjectionRef.current = envelope;
    setRecommendationPresentation(envelope);
    return true;
  };
  const [recommendationMessage, setRecommendationMessage] = useState('');
  const [recommendationSelectedBookId, setRecommendationSelectedBookId] = useState<string | null>(null);
  const [readerPortState, setReaderPortState] = useState<Readonly<{
    port: HoidRecommendationReaderPort;
    workId: string;
  }> | null>(null);
  const [editorialSourceAccessState, setEditorialSourceAccessState] = useState<Readonly<{
    port: HoidEditorialSourceDocumentAccessPort;
    workId: string;
  }> | null>(null);
  const [readerOpening, setReaderOpening] = useState(false);
  const [readerMessage, setReaderMessage] = useState('');

  const [curatedPathProjection, setCuratedPathProjection] = useState<
    HoidCuratedPathRecommendationEnvelope | HoidRecommendationAbstentionEnvelope | null
  >(null);
  // The trusted capability stays in a private WeakMap-backed binding, never in React state.
  const curatedPathProjectionBindingRef = useRef<HoidCuratedPathProjectionBinding | null>(null);
  const [readerPreferences, setReaderPreferences] = useState<HoidReaderRecommendationPreferences>(
    getDefaultHoidReaderRecommendationPreferences(),
  );
  const [curatedPathLoading, setCuratedPathLoading] = useState(false);
  const [curatedPathMessage, setCuratedPathMessage] = useState('');
  const curatedPathRequestGenerationRef = useRef(0);
  const commitCuratedPathProjection = (
    projection: HoidCuratedPathRecommendationEnvelope | HoidRecommendationAbstentionEnvelope | null,
    port: HoidTrustedCuratedPathRecommendationScreenPort | null,
    progressScope: HoidConversationProgressScope | null,
    generation: number,
  ): boolean => {
    if (!projection || !port || !progressScope) {
      curatedPathProjectionBindingRef.current = null;
      setCuratedPathProjection(null);
      return false;
    }
    const binding = createHoidCuratedPathProjectionBinding({
      port,
      progressScope,
      generation,
    });
    if (!binding) {
      curatedPathProjectionBindingRef.current = null;
      setCuratedPathProjection(null);
      return false;
    }
    curatedPathProjectionBindingRef.current = binding;
    setCuratedPathProjection(projection);
    return true;
  };
  const handleReaderPortChange = useCallback((
    port: HoidRecommendationReaderPort | null,
    workId: string | null,
  ) => {
    // A reader capability change invalidates any open request, even when a
    // replacement reader is immediately available for another work.
    const hadActiveOpen = readerNavigationSession.isActive();
    readerNavigationSession.invalidate();
    setReaderOpening(false);
    setReaderPortState(port && workId ? Object.freeze({ port, workId }) : null);
    setReaderMessage(
      hadActiveOpen
        ? 'El lector local ha cambiado. Se ha cancelado la apertura anterior.'
        : '',
    );
  }, [readerNavigationSession]);
  const handleEditorialSourceAccessPortChange = useCallback((
    port: HoidEditorialSourceDocumentAccessPort | null,
    workId: string | null,
  ) => {
    setEditorialSourceAccessState(port && workId ? Object.freeze({ port, workId }) : null);
  }, []);
  const [selectedTopicIds, setSelectedTopicIds] = useState<readonly HoidTopicId[]>([]);
  const [researchIntent, setResearchIntent] = useState<Readonly<{
    domain: HoidInvestigationDomain;
    topic: HoidInvestigationTopic;
  }> | null>(null);
  const [conversationRecoveryUiState, setConversationRecoveryUiState] = useState<
    | Readonly<{ status: "loading" | "unavailable" | "settled" }>
    | Readonly<{ status: "pending"; plan: HoidConversationRecoveryRestorePlan }>
  >(() => Object.freeze({
    status: conversationRecoveryStoreStatus === "unavailable" ? "unavailable" : "loading",
  }));
  const [recoveryDecisionSession] = useState(() =>
    createHoidConversationRecoveryDecisionSession(),
  );
  const recoveryDecisionCommittedRef = useRef(false);
  const recoverySettledScopeRef = useRef<HoidConversationProgressScope | null>(null);
  const recoverySaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [topicRecommendations, setTopicRecommendations] = useState<HoidTopicInterestRecommendationEnvelope | null>(null);
  const topicRecommendationBindingRef = useRef<Readonly<{
    revision: number;
    fingerprint: string;
    selectionKey: string;
    trustPort: HoidTrustedScreenAnswerPort;
  }> | null>(null);
  const clearTopicRecommendationBinding = () => {
    topicRecommendationBindingRef.current = null;
  };
  const [topicRecommendationMessage, setTopicRecommendationMessage] = useState('');
  const [answerScopeMode, setAnswerScopeMode] = useState<HoidAnswerScopeMode>('automatic');
  const [answerScopeBookIds, setAnswerScopeBookIds] = useState<readonly string[]>([]);
  const [selectedReadingFocusBookId, setSelectedReadingFocusBookId] = useState<string | null>(null);
  const [answerScopeMessage, setAnswerScopeMessage] = useState('Ámbito automático: si hay una sola obra activa, Hoid limitará la respuesta a ella. Si hay varias, tendrás que elegir el foco; para comparar, activa «Comparar 2–4».');

  const liveProgress = progressReaderRef.current();
  const liveProjection = liveProgress ? projectHoidCursorProgressSnapshot(liveProgress) : null;
  const liveProgressScope: HoidConversationProgressScope | null = liveProjection?.status === 'ready'
    ? {
        revision: liveProjection.revision,
        fingerprint: fingerprintHoidCursorProgressProjection(liveProjection),
      }
    : null;
  const activeRecoveryBookIdsKey = liveProgress?.positions
    .map(position => position.bookId)
    .sort()
    .join("\\n") ?? "";

  useEffect(() => () => {
    recoveryDecisionSession.invalidate();
  }, [recoveryDecisionSession]);

  useEffect(() => {
    let active = true;
    const ticket = recoveryDecisionSession.begin("load");
    recoverySettledScopeRef.current = null;

    if (recoveryDecisionCommittedRef.current) {
      if (liveProgressScope) recoverySettledScopeRef.current = liveProgressScope;
      setConversationRecoveryUiState(Object.freeze({ status: "settled" }));
      return () => {
        active = false;
        if (recoveryDecisionSession.isCurrent(ticket)) recoveryDecisionSession.invalidate();
      };
    }

    if (conversationRecoveryStoreStatus === "loading") {
      setConversationRecoveryUiState(Object.freeze({ status: "loading" }));
      return () => { active = false; };
    }
    if (conversationRecoveryStoreStatus !== "ready" || !conversationRecoveryCoordinator) {
      setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
      return () => { active = false; };
    }
    if (progresoPersistenciaEstado !== "ready" || !liveProgressScope) {
      setConversationRecoveryUiState(Object.freeze({ status: "loading" }));
      return () => { active = false; };
    }

    setConversationRecoveryUiState(Object.freeze({ status: "loading" }));
    const context = Object.freeze({
      currentProgressScope: liveProgressScope,
      activeBookIds: activeRecoveryBookIdsKey.length > 0
        ? activeRecoveryBookIdsKey.split("\\n")
        : [],
    });
    void awaitHoidSessionOperation(
      recoveryDecisionSession,
      ticket,
      () => conversationRecoveryCoordinator.restore(context),
    ).then(result => {
      if (!active || !recoveryDecisionSession.isCurrent(ticket) ||
          recoveryDecisionCommittedRef.current) return;
      if (
        result.status === "ready" ||
        result.status === "progress-changed" ||
        result.status === "scope-pruned"
      ) {
        setConversationRecoveryUiState(Object.freeze({ status: "pending", plan: result }));
      } else if (result.status === "empty") {
        recoveryDecisionCommittedRef.current = true;
        recoverySettledScopeRef.current = liveProgressScope;
        setConversationRecoveryUiState(Object.freeze({ status: "settled" }));
      } else {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
      }
    }).catch(() => {
      if (active && recoveryDecisionSession.isCurrent(ticket) &&
          !recoveryDecisionCommittedRef.current) {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
      }
    });

    return () => {
      active = false;
      if (recoveryDecisionSession.isCurrent(ticket)) recoveryDecisionSession.invalidate();
    };
  }, [
    recoveryDecisionSession,
    conversationRecoveryCoordinator,
    conversationRecoveryStoreStatus,
    progresoPersistenciaEstado,
    liveProgressScope?.revision,
    liveProgressScope?.fingerprint,
    activeRecoveryBookIdsKey,
  ]);

  useEffect(() => {
    if (
      conversationRecoveryStoreStatus !== "ready" ||
      !conversationRecoveryCoordinator ||
      conversationRecoveryUiState.status !== "settled" ||
      !liveProgressScope ||
      !recoverySettledScopeRef.current ||
      recoverySettledScopeRef.current.revision !== liveProgressScope.revision ||
      recoverySettledScopeRef.current.fingerprint !== liveProgressScope.fingerprint
    ) return;

    const hasReaderIntent =
      selectedReadingFocusBookId !== null ||
      selectedTopicIds.length > 0 ||
      (answerScopeMode === "single-work" && answerScopeBookIds.length === 1) ||
      (answerScopeMode === "cross-work" && answerScopeBookIds.length >= 2) ||
      researchIntent !== null ||
      explanationDepth !== "detailed";
    const checkpointInput = Object.freeze({
      schemaVersion: 1,
      progressScope: liveProgressScope,
      answerScope: Object.freeze({
        mode: answerScopeMode,
        bookIds: answerScopeMode === "automatic" ? [] : answerScopeBookIds,
      }),
      selectedTopicIds,
      ...(researchIntent ? { investigationIntent: researchIntent } : {}),
      explanationDepth,
      ...(selectedReadingFocusBookId && answerScopeMode !== "cross-work"
        ? { readingFocusBookId: selectedReadingFocusBookId }
        : {}),
    });
    recoverySaveQueueRef.current = recoverySaveQueueRef.current
      .then(async () => {
        // Do not create a meaningless checkpoint on first launch. Returning to
        // a fully default state clears the previous intent instead.
        if (hasReaderIntent) {
          await conversationRecoveryCoordinator.save(checkpointInput);
        } else {
          await conversationRecoveryCoordinator.clear();
        }
      })
      .catch(() => undefined);
  }, [
    conversationRecoveryStoreStatus,
    conversationRecoveryCoordinator,
    conversationRecoveryUiState.status,
    liveProgressScope?.revision,
    liveProgressScope?.fingerprint,
    answerScopeMode,
    answerScopeBookIds,
    selectedReadingFocusBookId,
    selectedTopicIds,
    researchIntent,
    explanationDepth,
  ]);

  const focusSelectionBookId = answerScopeMode === 'single-work' && answerScopeBookIds.length === 1
    ? answerScopeBookIds[0]
    : selectedReadingFocusBookId;
  const readingFocusResolution = liveProgress && progresoPersistenciaEstado === 'ready'
    ? resolveHoidReadingFocus({
        progress: liveProgress,
        ...(focusSelectionBookId ? { selectedBookId: focusSelectionBookId } : {}),
      })
    : { status: 'unavailable' as const, reason: 'invalid-progress' as const };

  useEffect(() => {
    if (!selectedReadingFocusBookId || !liveProgress || progresoPersistenciaEstado !== 'ready') return;
    const currentSelection = resolveHoidReadingFocus({
      progress: liveProgress,
      selectedBookId: selectedReadingFocusBookId,
    });
    if (
      currentSelection.status === 'unavailable' &&
      currentSelection.reason === 'selected-work-not-active'
    ) {
      setSelectedReadingFocusBookId(null);
      setAnswerScopeMessage('Ámbito automático: si hay una sola obra activa, Hoid limitará la respuesta a ella. Si hay varias, tendrás que elegir el foco; para comparar, activa «Comparar 2–4».');
    }
  }, [
    selectedReadingFocusBookId,
    liveProgressScope?.revision,
    liveProgressScope?.fingerprint,
    progresoPersistenciaEstado,
  ]);

  useEffect(() => {
    curatedPathRequestGenerationRef.current += 1;
    curatedPathRequestSession.invalidate();
    curatedPathProjectionBindingRef.current = null;
    setCuratedPathProjection(null);
    setCuratedPathLoading(false);
    setCuratedPathMessage('');
  }, [
    liveProgressScope?.revision,
    liveProgressScope?.fingerprint,
    progresoPersistenciaEstado,
    trustedCuratedPathRecommendationPort,
  ]);

  useEffect(() => {
    conversationTurnSession.invalidate();
    trustedConversationApplicationAdapter.invalidate();
    activeTrustedConversationDispatchRef.current = null;
    entityDossierApplicationAdapter.invalidate();
    activeEntityDossierDispatchRef.current = null;
    entityRelationshipApplicationAdapter.invalidate();
    activeEntityRelationshipDispatchRef.current = null;
    entityProgressTimelineApplicationAdapter.invalidate();
    activeEntityProgressTimelineDispatchRef.current = null;
    characterEvolutionApplicationAdapter.invalidate();
    activeCharacterEvolutionDispatchRef.current = null;
    magicSystemApplicationAdapter.invalidate();
    activeMagicSystemDispatchRef.current = null;
    trustedConversationPort?.resetContext();
    recommendationRequestSession.invalidate();
    const hadActiveReaderOpen = readerNavigationSession.isActive();
    readerNavigationSession.invalidate();
    if (hadActiveReaderOpen) {
      setReaderMessage('El progreso ha cambiado. Se ha cancelado la apertura anterior; vuelve a solicitarla.');
    }
    investigationSession.reset();
    setResearchIntent(null);
    setCargandoRecomendaciones(false);
    setCanCancelAnswer(false);
    setCargando(false);
    conversationContextRef.current = null;
    typedConversationContextRef.current = null;
    conversationScopeBindingRef.current = null;
    setTrustedReadingContext(null);
    clearRecommendationPresentation();
    setRecommendationMessage('');
    setRecommendationSelectedBookId(null);
    setReaderOpening(false);
    setTopicRecommendations(null);
    clearTopicRecommendationBinding();
    setTopicRecommendationMessage('');
  }, [liveProgressScope?.revision, liveProgressScope?.fingerprint, progresoPersistenciaEstado, trustedAnswerPort, trustedConversationPort, entityDossierApplicationAdapter, entityRelationshipApplicationAdapter, entityProgressTimelineApplicationAdapter, characterEvolutionApplicationAdapter, magicSystemApplicationAdapter]);

  useEffect(() => () => {
    conversationTurnSession.invalidate();
    trustedConversationApplicationAdapter.invalidate();
    activeTrustedConversationDispatchRef.current = null;
    entityDossierApplicationAdapter.invalidate();
    activeEntityDossierDispatchRef.current = null;
    entityRelationshipApplicationAdapter.invalidate();
    activeEntityRelationshipDispatchRef.current = null;
    entityProgressTimelineApplicationAdapter.invalidate();
    activeEntityProgressTimelineDispatchRef.current = null;
    characterEvolutionApplicationAdapter.invalidate();
    activeCharacterEvolutionDispatchRef.current = null;
    magicSystemApplicationAdapter.invalidate();
    activeMagicSystemDispatchRef.current = null;
    recommendationRequestSession.invalidate();
    curatedPathRequestSession.invalidate();
    readerNavigationSession.invalidate();
    investigationSession.reset();
    recommendationPresentationRef.current = null;
    recommendationDisplayProjectionRef.current = null;
    curatedPathRequestGenerationRef.current += 1;
  }, []);

  useEffect(() => () => {
    trustedConversationPort?.dispose();
  }, [trustedConversationPort]);

  // Filter immediately during render, then prune stale assistant text from state.
  useEffect(() => {
    setMensajes(previous => pruneStaleHoidMessages(previous, liveProgressScope));
  }, [liveProgressScope?.revision, liveProgressScope?.fingerprint, progresoPersistenciaEstado]);

  const settleRecoveryForFreshReaderDecision = () => {
    recoveryDecisionSession.invalidate();
    recoveryDecisionCommittedRef.current = true;
    if (liveProgressScope) recoverySettledScopeRef.current = liveProgressScope;
    setConversationRecoveryUiState(Object.freeze({ status: "settled" }));
  };

  const resetConversationForAnswerScopeChange = (preserveRecoveryDecision = false) => {
    if (!preserveRecoveryDecision) settleRecoveryForFreshReaderDecision();
    investigationSession.reset();
    setResearchIntent(null);
    conversationContextRef.current = null;
    typedConversationContextRef.current = null;
    conversationScopeBindingRef.current = null;
    setTrustedReadingContext(null);
    conversationTurnSession.invalidate();
    trustedConversationApplicationAdapter.invalidate();
    activeTrustedConversationDispatchRef.current = null;
    entityDossierApplicationAdapter.invalidate();
    activeEntityDossierDispatchRef.current = null;
    entityRelationshipApplicationAdapter.invalidate();
    activeEntityRelationshipDispatchRef.current = null;
    entityProgressTimelineApplicationAdapter.invalidate();
    activeEntityProgressTimelineDispatchRef.current = null;
    characterEvolutionApplicationAdapter.invalidate();
    activeCharacterEvolutionDispatchRef.current = null;
    magicSystemApplicationAdapter.invalidate();
    activeMagicSystemDispatchRef.current = null;
    trustedConversationPort?.resetContext();
    setCanCancelAnswer(false);
    setCargando(false);
    setMensajes([{
      id: HOID_STATIC_GREETING_ID,
      emisor: 'hoid',
      kind: HOID_STATIC_GREETING_KIND,
      texto: HOID_STATIC_GREETING_TEXT,
    }]);
  };

  const resumeConversationRecovery = async () => {
    if (!conversationRecoveryCoordinator || cargando) return;
    const ticket = recoveryDecisionSession.begin("resume");
    try {
      const refreshedProgress = await awaitHoidSessionOperation(
        recoveryDecisionSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!recoveryDecisionSession.isCurrent(ticket)) return;
      const refreshedProjection = refreshedProgress
        ? projectHoidCursorProgressSnapshot(refreshedProgress)
        : null;
      if (!refreshedProgress || refreshedProjection?.status !== "ready") {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
        return;
      }

      const refreshedScope = Object.freeze({
        revision: refreshedProjection.revision,
        fingerprint: fingerprintHoidCursorProgressProjection(refreshedProjection),
      });
      const result = await awaitHoidSessionOperation(
        recoveryDecisionSession,
        ticket,
        () => conversationRecoveryCoordinator.restore(Object.freeze({
          currentProgressScope: refreshedScope,
          activeBookIds: refreshedProgress.positions.map(position => position.bookId),
        })),
      );
      if (!recoveryDecisionSession.isCurrent(ticket)) return;

      const latestProgress = progressReaderRef.current();
      if (!recoveryDecisionSession.isCurrent(ticket)) return;
      const latestProjection = latestProgress
        ? projectHoidCursorProgressSnapshot(latestProgress)
        : null;
      const latestScope = latestProjection?.status === "ready"
        ? {
            revision: latestProjection.revision,
            fingerprint: fingerprintHoidCursorProgressProjection(latestProjection),
          }
        : null;
      if (
        !latestScope ||
        latestScope.revision !== refreshedScope.revision ||
        latestScope.fingerprint !== refreshedScope.fingerprint
      ) {
        setConversationRecoveryUiState(Object.freeze({ status: "loading" }));
        return;
      }
      if (
        result.status !== "ready" &&
        result.status !== "progress-changed" &&
        result.status !== "scope-pruned"
      ) {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
        return;
      }
      if (!result.requiresExplicitResume) {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
        return;
      }

      if (!recoveryDecisionSession.isCurrent(ticket)) return;
      resetConversationForAnswerScopeChange(true);
      setAnswerScopeMode(result.answerScope.mode);
      setAnswerScopeBookIds(result.answerScope.bookIds);
      setSelectedReadingFocusBookId(result.readingFocusBookId ?? null);
      setSelectedTopicIds(result.selectedTopicIds);
      setResearchIntent(result.investigationIntent ?? null);
      setExplanationDepth(result.explanationDepth);
      const restoredIntentLabel = result.investigationIntent
        ? " Último enfoque recordado: " +
          formatHoidRecoveryResearchIntent(result.investigationIntent.domain, result.investigationIntent.topic) + "."
        : "";
      setAnswerScopeMessage(
        (result.status === "progress-changed"
          ? "Se han recuperado tus intereses temáticos y la profundidad de explicación. El progreso cambió; el foco y el ámbito anteriores se han descartado."
          : result.status === "scope-pruned"
            ? "Se han recuperado las preferencias compatibles. El ámbito anterior se ha reducido y debe revisarse antes de investigar."
            : "Contexto de lectura recuperado. Hoid volverá a validar cada consulta contra el progreso actual.") +
          restoredIntentLabel,
      );
      recoveryDecisionCommittedRef.current = true;
      recoverySettledScopeRef.current = refreshedScope;
      setConversationRecoveryUiState(Object.freeze({ status: "settled" }));
    } catch {
      if (recoveryDecisionSession.isCurrent(ticket)) {
        setConversationRecoveryUiState(Object.freeze({ status: "unavailable" }));
      }
    }
  };

  const dismissConversationRecovery = () => {
    settleRecoveryForFreshReaderDecision();
    setAnswerScopeMessage("Se ha iniciado una conversación nueva. Las preferencias actuales se guardarán localmente.");
  };

  const selectReadingFocus = (bookId: string) => {
    if (cargando || progresoPersistenciaEstado !== 'ready') return;
    const currentProgress = progressReaderRef.current();
    if (!currentProgress) return;
    const resolved = resolveHoidReadingFocus({
      progress: currentProgress,
      selectedBookId: bookId,
    });
    if (resolved.status !== 'ready') return;

    setSelectedReadingFocusBookId(bookId);
    setAnswerScopeMode('automatic');
    setAnswerScopeBookIds([]);
    setAnswerScopeMessage('Foco elegido explícitamente. En modo Automático, las explicaciones narrativas quedarán limitadas a esta obra y su progreso actual.');
    resetConversationForAnswerScopeChange();
  };

  const clearReadingFocusSelection = () => {
    if (cargando) return;
    setSelectedReadingFocusBookId(null);
    setAnswerScopeMessage('Ámbito automático: si hay una sola obra activa, Hoid limitará la respuesta a ella. Si hay varias, tendrás que elegir el foco; para comparar, activa «Comparar 2–4».');
    resetConversationForAnswerScopeChange();
  };

  const changeAnswerScopeMode = (mode: HoidAnswerScopeMode) => {
    if (cargando || mode === answerScopeMode) return;
    const nextIds = mode === 'automatic'
      ? []
      : mode === 'single-work'
        ? answerScopeBookIds.slice(0, 1)
        : answerScopeBookIds.slice(0, 4);
    setSelectedReadingFocusBookId(null);
    setAnswerScopeMode(mode);
    setAnswerScopeBookIds(nextIds);
    setAnswerScopeMessage(mode === 'automatic'
      ? 'Ámbito automático: si hay una sola obra activa, Hoid limitará la respuesta a ella. Si hay varias, tendrás que elegir el foco; para comparar, activa «Comparar 2–4».'
      : mode === 'single-work'
        ? 'Selecciona exactamente una obra que ya tenga progreso activo y estructura de capítulos verificada.'
        : 'Selecciona entre dos y cuatro obras activas. Cada una debe tener progreso verificable y evidencias autorizadas; si falta una, Hoid se abstendrá.');
    resetConversationForAnswerScopeChange();
  };

  const toggleAnswerScopeBook = (bookId: string) => {
    if (cargando || answerScopeMode === 'automatic') return;
    const next = toggleHoidAnswerScopeBook(
      { mode: answerScopeMode, bookIds: answerScopeBookIds },
      bookId,
    );
    if (next.bookIds.join('\n') === answerScopeBookIds.join('\n')) return;
    setSelectedReadingFocusBookId(null);
    setAnswerScopeBookIds(next.bookIds);
    setAnswerScopeMessage(answerScopeMode === 'single-work'
      ? 'La respuesta narrativa quedará limitada a la obra seleccionada si mantiene progreso activo y estructura verificada.'
      : next.bookIds.length < 2
        ? 'Selecciona al menos dos obras activas para comparar.'
        : next.bookIds.length === 4
          ? 'Has alcanzado el máximo de cuatro obras.'
          : 'Cada obra seleccionada deberá tener progreso activo y evidencias desbloqueadas.');
    resetConversationForAnswerScopeChange();
  };

  const cancelarRespuesta = () => {
    if (!conversationTurnSession.cancelCurrent()) return;
    // The investigation ticket is a second, local commit fence. Cancelling the
    // answer also revokes its authority to record history or expose follow-ups.
    investigationSession.cancelCurrent();
    setCanCancelAnswer(false);
  };

  const enviarMensaje = async () => {
    if (!input.trim() || cargando || progresoPersistenciaEstado !== 'ready') return;
    settleRecoveryForFreshReaderDecision();
    const ticket = conversationTurnSession.begin();
    const investigationTicket = investigationSession.begin();
    const textoUsuario = input.trim();
    const nuevoMsgUsuario: Mensaje = { id: Date.now().toString(), emisor: 'usuario', texto: textoUsuario };
    setMensajes(prev => [...prev, nuevoMsgUsuario]);
    setTrustedReadingContext(null);
    setInput('');
    setCargando(true);
    setCanCancelAnswer(true);
    let requestScope: HoidConversationProgressScope | null = null;
    let completedInvestigation: Readonly<{
      subjectLabel: string;
      domain: HoidInvestigationDomain;
      topic: HoidInvestigationTopic;
      progressRevision: number;
      progressFingerprint: string;
    }> | null = null;
    const commitCancelledTurn = () => {
      if (investigationSession.isCurrent(investigationTicket)) {
        investigationSession.cancelCurrent();
      }
      if (!conversationTurnSession.isCurrent(ticket)) return;
      conversationContextRef.current = null;
      typedConversationContextRef.current = null;
      conversationScopeBindingRef.current = null;
      activeTrustedConversationDispatchRef.current = null;
      activeEntityDossierDispatchRef.current = null;
      activeEntityRelationshipDispatchRef.current = null;
      activeEntityProgressTimelineDispatchRef.current = null;
      activeCharacterEvolutionDispatchRef.current = null;
      activeMagicSystemDispatchRef.current = null;
      setTrustedReadingContext(null);
      setMensajes(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        emisor: 'hoid',
        texto: 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.',
      }]);
    };

    try {
      const currentProgress = await awaitHoidConversationTurnOperation(
        conversationTurnSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!conversationTurnSession.isCurrent(ticket)) return;
      if (ticket.signal.aborted) { commitCancelledTurn(); return; }
      if (!currentProgress) {
        setMensajes(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          emisor: 'hoid',
          texto: 'No puedo verificar el progreso actual. La respuesta queda bloqueada para evitar spoilers.',
        }]);
        return;
      }
      const requestProjection = projectHoidCursorProgressSnapshot(currentProgress);
      if (requestProjection.status !== 'ready') {
        setMensajes(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          emisor: 'hoid',
          texto: 'No puedo verificar el progreso actual. La respuesta queda bloqueada para evitar spoilers.',
        }]);
        return;
      }
      requestScope = {
        revision: requestProjection.revision,
        fingerprint: fingerprintHoidCursorProgressProjection(requestProjection),
      };
      const intentPlan = classifyHoidConversationIntent(textoUsuario);
      const dossierIntent = classifyHoidEntityDossierIntent(textoUsuario);
      const relationshipIntent = classifyHoidEntityRelationshipIntent(textoUsuario);
      const timelineIntent = classifyHoidEntityProgressTimelineIntent(textoUsuario);
      const magicSystemIntent = classifyHoidMagicSystemExplanationIntent(textoUsuario);
      const characterEvolutionIntent = classifyHoidCharacterEvolutionIntent(textoUsuario);
      const answerScopeSelection = resolveHoidReadingFocusConversationScope({
        progress: currentProgress,
        answerScopeMode,
        answerScopeBookIds,
        ...(selectedReadingFocusBookId ? { selectedFocusBookId: selectedReadingFocusBookId } : {}),
      });
      const investigationBookScope = answerScopeSelection.status === 'ready'
        ? answerScopeSelection.scope
        : null;
      const routeInput: HoidConversationRouteExecutionInput = {
        intentPlan,
        dossierIntent,
        relationshipIntent,
        timelineIntent,
        magicSystemIntent,
        characterEvolutionIntent,
        answerScope: answerScopeSelection,
        trustedConversationAvailable: trustedConversationPort !== null,
      };
      const routeExecution = resolveHoidConversationRouteExecution(routeInput);
      let respuesta: string;
      let trustedConversationTurnPresented = false;
      let trustedConversationTurnId: string | null = null;
      let citas: readonly HoidDisplayCitation[] | undefined;
      let segmentos: readonly HoidDisplaySegment[] | undefined;
      let formato: HoidNarrativeLayout | undefined;
      let evidenciaTransversal: HoidDisplayCrossBookEvidenceSummary | undefined;
      let preguntasSugeridas: readonly HoidConversationTurnFollowUp[] | undefined;
      let magicFollowUpSuggestions: readonly HoidMagicSystemFollowUpQuestion[] | undefined;
      let investigationContextPresentation: HoidInvestigationContextReadyPresentation | undefined;
      // Even neutral fallback text is scoped to the request snapshot. Stale
      // results and cancelled work explicitly clear this scope below.
      let responseScope: HoidConversationProgressScope | null = requestScope;

      if (routeExecution.status !== 'ready' || routeExecution.route === 'invalid-request') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'No he podido validar la pregunta. No la enviaré a ningún proveedor ni ampliaré el contexto.';
      } else if (routeExecution.route === 'dossier-invalid') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'No he podido validar el nombre solicitado. No enviaré esta consulta a ningún proveedor.';
      } else if (routeExecution.route === 'dossier-needs-name') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'Indica el nombre exacto del personaje, lugar, organización, objeto o concepto que quieres consultar.';
      } else if (routeExecution.route === 'relationship-invalid') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'No he podido separar de forma inequívoca los dos nombres. No enviaré esta consulta a ningún proveedor.';
      } else if (routeExecution.route === 'relationship-needs-names') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'Indica los dos nombres exactos cuya relación quieres consultar.';
      } else if (routeExecution.route === 'timeline-invalid') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'No he podido validar el nombre de la entidad para su recorrido de lectura. No enviaré esta consulta a ningún proveedor.';
      } else if (routeExecution.route === 'timeline-needs-name') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'Indica el nombre exacto del personaje o entidad cuya evolución documental quieres consultar.';
      } else if (
        routeExecution.status === 'ready' && routeExecution.route === 'relationship-intent-mismatch'
      ) {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        respuesta = 'He detectado una pregunta sobre relaciones, pero no puedo separar dos nombres exactos. Reformúlala como «Relación entre A y B». No la enviaré a ningún proveedor.';
      } else if (routeExecution.route === 'reread-request') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        const reread = resolveHoidRereadRequest(textoUsuario, currentProgress);
        if (reread.status === 'ready') {
          responseScope = {
            revision: reread.progressRevision,
            fingerprint: reread.progressFingerprint,
          };
          respuesta = `Relectura disponible: ${reread.title}.\n\nLa obra figura como terminada en tu progreso y su manifiesto verifica el capítulo 1. Puedes iniciar la relectura desde ahí mediante selección manual en Atlas. No abriré el EPUB ni modificaré tu progreso.`;
        } else if (reread.status === 'needs-clarification') {
          respuesta = reread.reason === 'multiple-works-mentioned'
            ? 'Has mencionado varias obras. Para evitar elegir por ti, dime el título exacto de una sola obra que quieras releer.'
            : 'Dime el título exacto de una obra del catálogo que quieras releer.';
        } else if (reread.status === 'not-completed') {
          responseScope = {
            revision: reread.progressRevision,
            fingerprint: reread.progressFingerprint,
          };
          respuesta = reread.reason === 'in-progress'
            ? `${reread.title} todavía figura en curso, no como terminada. Tu cursor está en el capítulo ${reread.currentChapter}; el progreso llega hasta ${reread.completedThroughChapter ?? 'ningún capítulo'}. Puedo ayudarte a continuar desde ese punto, pero no la clasificaré como relectura.`
            : `${reread.title} no tiene un progreso de finalización registrado. No asumiré que ya la has leído ni iniciaré una relectura.`;
        } else if (reread.status === 'blocked') {
          respuesta = reread.reason === 'segmentation-unverified'
            ? 'No puedo verificar la estructura del capítulo inicial de esa edición. La relectura queda bloqueada y no inventaré un destino.'
            : 'No puedo verificar tu progreso actual. La relectura queda bloqueada para evitar una posición incorrecta.';
        } else {
          respuesta = 'No he podido validar la solicitud de relectura. No la enviaré a ningún proveedor.';
        }
      } else if (routeExecution.route === 'curated-discovery') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        if (trustedAdaptiveReadingRecommendationScreenPort) {
          const adaptiveResult = await awaitHoidConversationTurnOperation(
            conversationTurnSession,
            ticket,
            () => trustedAdaptiveReadingRecommendationScreenPort.present(ticket.signal),
          );
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          const outcome = projectHoidAdaptiveReadingRecommendationsForConversation(adaptiveResult);
          respuesta = outcome.message;
        } else if (trustedCuratedPathRecommendationPort) {
          // Compatibility fallback for hosts that have not yet adopted the cursor-backed adaptive port.
          const safeProjection = await awaitHoidConversationTurnOperation(
            conversationTurnSession,
            ticket,
            () => trustedCuratedPathRecommendationPort.present(ticket.signal),
          );
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          const outcome = projectHoidCuratedPathRecommendationScreenOutcome(
            safeProjection,
            readerPreferences,
          );
          respuesta = outcome.status === 'available'
            ? outcome.message + '\n\n' + outcome.items.map(item =>
                '• ' + item.workTitle + ' — ' + item.pathTitle + '\n' +
                item.whyNow + '\n' +
                'La selección es manual; no se abrirá ningún capítulo ni se modificará tu progreso.',
              ).join('\n\n')
            : outcome.message;
        } else {
          respuesta = 'Las recomendaciones adaptativas no están disponibles. No inferiré una posición ni un orden de lectura.';
        }
      } else if (routeExecution.route === 'reading-progress') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (!conversationGateway) {
          respuesta = 'El runtime de progreso no está disponible. No mostraré una posición estimada.';
        } else {
          const result = await awaitHoidConversationTurnOperation(
            conversationTurnSession,
            ticket,
            () => conversationGateway.readingContext({ progress: currentProgress }),
          );
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (result.status === 'ready') {
            responseScope = {
              revision: result.progressRevision,
              fingerprint: result.progressFingerprint,
            };
            const positions = result.context.positions;
            respuesta = positions.length === 0
              ? 'No hay obras iniciadas en el progreso guardado.'
              : 'Este es tu progreso de lectura registrado:\n\n'
                + positions.map(position => position.status === 'completed'
                  ? `• ${position.title}: obra marcada como terminada.`
                  : `• ${position.title}: estás en el capítulo ${position.currentChapter}; completado hasta ${position.completedThroughChapter ?? 'ningún capítulo'}.`
                ).join('\n')
                + `\n\nTienes ${result.context.startedCount} obras con progreso registrado de ${result.context.catalogSize}. Hay ${result.context.trackableUnstartedCount} obras sin empezar con estructura verificada y ${result.context.untrackedWorkCount} obras cuya segmentación todavía no está verificada. Esto describe únicamente tu posición registrada, no es un resumen narrativo.`;
          } else {
            respuesta = result.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras consultaba tu posición. He descartado el resultado; vuelve a preguntarme.'
              : 'No puedo verificar el progreso actual. No mostraré una posición de lectura estimada.';
          }
        }
      } else if (routeExecution.route === 'catalogue-recommendation') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        const presentation = createHoidEditionBoundRecommendationPresentation(
          currentProgress,
          3,
        );
        if (presentation.status === 'ready') {
          responseScope = {
            revision: presentation.progressRevision,
            fingerprint: presentation.progressFingerprint,
          };
          respuesta = presentation.items.length === 0
            ? 'No hay obras en curso que retomar ni obras sin empezar en el catálogo actual.'
            : presentation.items.map(item => `${item.heading}\n${item.detail}`).join('\n\n')
              + '\n\nEstas explicaciones utilizan únicamente tu progreso y los manifiestos de lectura. No establecen una cronología canónica ni desbloquean información narrativa.';
        } else if (presentation.status === 'selection-required') {
          responseScope = {            revision: presentation.progressRevision,
            fingerprint: presentation.progressFingerprint,
          };
          respuesta = `${presentation.heading}\n${presentation.detail}\n\n`
            + presentation.choices.map(choice =>
              `• ${choice.title} · capítulo actual ${choice.currentChapter} · completado hasta ${choice.completedThroughChapter ?? 'ningún capítulo'}`,
            ).join('\n')
            + '\n\nAbre el panel «Retomar y descubrir» y selecciona la obra que quieres continuar.';
        } else {
          respuesta = presentation.reason === 'invalid-progress'
            ? 'No puedo verificar el progreso actual. No mostraré recomendaciones.'
            : 'No puedo generar una recomendación válida con esos parámetros.';
        }
      } else if (routeExecution.route === 'scope-selection-required') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        respuesta = 'Tienes varias obras activas. Elige el foco en el panel «Foco de lectura» antes de una explicación narrativa. No seleccionaré por orden, recencia ni serie.';
      } else if (routeExecution.route === 'scope-unavailable') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        respuesta = routeExecution.resolution.reason === 'no-active-work'
          ? 'No hay una obra activa en tu progreso. Inicia una lectura verificada o selecciona una obra con progreso antes de pedir una explicación narrativa.'
          : routeExecution.resolution.reason === 'selected-work-not-active'
            ? 'La obra elegida no tiene un progreso activo registrado. Selecciona una obra iniciada o actualiza tu progreso.'
            : routeExecution.resolution.reason === 'chapter-structure-unavailable'
              ? 'No puedo verificar la estructura de capítulos de la edición seleccionada. La explicación queda bloqueada para evitar spoilers.'
              : routeExecution.resolution.reason === 'invalid-scope'
                ? 'El ámbito de lectura no es válido. Comprueba la selección de una obra o de dos a cuatro obras activas.'
                : 'No puedo verificar el progreso y el foco de lectura. La respuesta queda bloqueada para evitar spoilers.';
      } else if (routeExecution.route === 'relationship') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (!entityRelationshipConversation) {
          responseScope = requestScope;
          respuesta = 'Las explicaciones de relaciones entre entidades no están disponibles. No recurriré a un proveedor alternativo.';
        } else {
          const relationshipDispatch: HoidEntityRelationshipApplicationDispatch = Object.freeze({
            adapter: entityRelationshipConversation,
            question: textoUsuario,
            leftEntityName: routeExecution.intent.leftEntityName,
            rightEntityName: routeExecution.intent.rightEntityName,
            progress: currentProgress,
            depth: explanationDepth,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeEntityRelationshipDispatchRef.current = relationshipDispatch;
          let relationshipResult: Awaited<ReturnType<typeof entityRelationshipApplicationAdapter.execute>>;
          try {
            relationshipResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => entityRelationshipApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: relationshipDispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeEntityRelationshipDispatchRef.current === relationshipDispatch) {
              activeEntityRelationshipDispatchRef.current = null;
            }
          }
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (relationshipResult.status === 'ready') {
            responseScope = {
              revision: relationshipResult.progressRevision,
              fingerprint: relationshipResult.progressFingerprint,
            };
            respuesta = relationshipResult.presentation.text;
            citas = relationshipResult.presentation.citations;
            segmentos = relationshipResult.presentation.segments;
            formato = relationshipResult.presentation.layout;
            completedInvestigation = {
              subjectLabel: routeExecution.intent.leftEntityName + ' ↔ ' + routeExecution.intent.rightEntityName,
              domain: 'entity-relationship',
              topic: 'relationship',
              progressRevision: relationshipResult.progressRevision,
              progressFingerprint: relationshipResult.progressFingerprint,
            };
          } else if (relationshipResult.status === 'not-found') {
            responseScope = requestScope;
            respuesta = 'No hay una relación editorial aprobada que pueda mostrar para esos nombres y tu foco de lectura. No confirmaré si la relación no existe o si alguna evidencia todavía está bloqueada.';
          } else if (relationshipResult.status === 'unavailable') {
            responseScope = requestScope;
            respuesta = relationshipResult.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras verificaba la relación. He descartado el resultado; vuelve a formular la consulta.'
              : relationshipResult.reason === 'cancelled'
                ? 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.'
                : relationshipResult.reason === 'invalid-progress'
                  ? 'No puedo verificar el progreso actual. La explicación de la relación queda bloqueada.'
                  : relationshipResult.reason === 'invalid-scope'
                    ? 'El foco de lectura no es válido. No mostraré relaciones fuera de las obras seleccionadas.'
                    : relationshipResult.reason === 'budget-exceeded'
                      ? 'La explicación supera el presupuesto de detalle seleccionado. No recortaré afirmaciones ni evidencias.'
                      : 'No hay una explicación de relación verificable para esta consulta. No recurriré a un proveedor ni inferiré conexiones.';
          } else {
            responseScope = requestScope;
            respuesta = 'No he podido validar la consulta de relación. No la enviaré a ningún proveedor.';
          }
        }
      } else if (routeExecution.route === 'timeline') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (!entityProgressTimeline) {
          responseScope = requestScope;
          respuesta = 'Los recorridos progresivos de entidades no están disponibles. No recurriré a un proveedor alternativo.';
        } else {
          const timelineDispatch: HoidEntityProgressTimelineApplicationDispatch = Object.freeze({
            adapter: entityProgressTimeline,
            question: textoUsuario,
            entityName: routeExecution.intent.entityName,
            progress: currentProgress,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeEntityProgressTimelineDispatchRef.current = timelineDispatch;
          let timelineResult: Awaited<ReturnType<typeof entityProgressTimelineApplicationAdapter.execute>>;
          try {
            timelineResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => entityProgressTimelineApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: timelineDispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeEntityProgressTimelineDispatchRef.current === timelineDispatch) {
              activeEntityProgressTimelineDispatchRef.current = null;
            }
          }
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (timelineResult.status === 'ready') {
            responseScope = {
              revision: timelineResult.progressRevision,
              fingerprint: timelineResult.progressFingerprint,
            };
            respuesta = timelineResult.presentation.text;
            citas = timelineResult.presentation.citations;
            segmentos = timelineResult.presentation.segments;
            formato = timelineResult.presentation.layout;
            completedInvestigation = {
              subjectLabel: timelineResult.entity.label,
              domain: 'entity-timeline',
              topic: 'timeline',
              progressRevision: timelineResult.progressRevision,
              progressFingerprint: timelineResult.progressFingerprint,
            };
          } else if (timelineResult.status === 'not-found') {
            responseScope = requestScope;
            respuesta = 'No hay un recorrido editorial aprobado que pueda mostrar para esa entidad y tu foco de lectura. No confirmaré si faltan datos o si alguna evidencia todavía está bloqueada.';
          } else if (timelineResult.status === 'unavailable') {
            responseScope = requestScope;
            respuesta = timelineResult.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras preparaba el recorrido. He descartado el resultado; vuelve a preguntarme.'
              : timelineResult.reason === 'cancelled'
                ? 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.'
                : timelineResult.reason === 'invalid-progress'
                  ? 'No puedo verificar el progreso actual. El recorrido queda bloqueado para evitar spoilers.'
                  : timelineResult.reason === 'invalid-scope'
                    ? 'El foco de lectura no es válido. No mostraré información fuera de las obras seleccionadas.'
                    : timelineResult.reason === 'budget-exceeded'
                      ? 'El recorrido supera el presupuesto seguro de evidencias. No recortaré afirmaciones ni fuentes.'
                      : 'No hay un recorrido verificable para esta consulta. No recurriré a un proveedor ni inferiré una cronología.';
          } else if (timelineResult.status === 'needs-name') {
            responseScope = requestScope;
            respuesta = 'Indica el nombre exacto de la entidad que quieres consultar.';
          } else {
            responseScope = requestScope;
            respuesta = 'No he podido validar el recorrido. No enviaré esta consulta a ningún proveedor.';
          }
        }
      } else if (
        routeExecution.status === 'ready' && routeExecution.route === 'character-evolution'
      ) {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (routeExecution.intent.status === 'needs-name') {
          responseScope = requestScope;
          respuesta = 'Indica el nombre exacto del personaje cuya evolución documental quieres consultar.';
        } else if (routeExecution.intent.status === 'invalid') {
          responseScope = requestScope;
          respuesta = 'No puedo validar esa consulta de evolución. No enviaré la pregunta a ningún proveedor.';
        } else if (!characterEvolutionExplanation) {
          responseScope = requestScope;
          respuesta = 'Los expedientes de evolución de personajes no están disponibles. No recurriré a un proveedor alternativo.';
        } else {
          const evolutionDispatch: HoidCharacterEvolutionApplicationDispatch = Object.freeze({
            adapter: characterEvolutionExplanation,
            question: textoUsuario,
            characterName: routeExecution.intent.characterName,
            dimension: routeExecution.intent.dimension ?? null,
            progress: currentProgress,
            depth: explanationDepth,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeCharacterEvolutionDispatchRef.current = evolutionDispatch;
          let evolutionResult: Awaited<ReturnType<typeof characterEvolutionApplicationAdapter.execute>>;
          try {
            evolutionResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => characterEvolutionApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: evolutionDispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeCharacterEvolutionDispatchRef.current === evolutionDispatch) {
              activeCharacterEvolutionDispatchRef.current = null;
            }
          }
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (evolutionResult.status === 'ready') {
            responseScope = {
              revision: evolutionResult.progressRevision,
              fingerprint: evolutionResult.progressFingerprint,
            };
            respuesta = 'Evolución documental de ' + evolutionResult.characterLabel
              + ' (evidencias agrupadas por obra y dimensión; el orden refleja disponibilidad de lectura, no cronología interna ni causalidad):\\n\\n'
              + evolutionResult.presentation.text;
            preguntasSugeridas = evolutionResult.followUpQuestions;
            completedInvestigation = {
              subjectLabel: evolutionResult.characterLabel,
              domain: 'character-evolution',
              topic: routeExecution.intent.dimension ?? 'overview',
              progressRevision: evolutionResult.progressRevision,
              progressFingerprint: evolutionResult.progressFingerprint,
            };
            citas = evolutionResult.presentation.citations;
            segmentos = evolutionResult.presentation.segments;
            formato = evolutionResult.presentation.layout;
          } else if (evolutionResult.status === 'not-found') {
            responseScope = requestScope;
            respuesta = 'No hay un expediente de evolución aprobado que pueda mostrar para ese personaje y tu foco de lectura. No confirmaré si faltan datos o si alguna evidencia todavía está bloqueada.';
          } else if (evolutionResult.status === 'unavailable') {
            responseScope = requestScope;
            respuesta = evolutionResult.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras preparaba la evolución. He descartado el resultado; vuelve a preguntarme.'
              : evolutionResult.reason === 'cancelled'
                ? 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.'
                : evolutionResult.reason === 'invalid-progress'
                  ? 'No puedo verificar tu progreso actual. La explicación queda bloqueada para evitar spoilers.'
                  : evolutionResult.reason === 'invalid-scope'
                    ? 'El foco de lectura no es válido. No mostraré información fuera de las obras seleccionadas.'
                    : evolutionResult.reason === 'budget-exceeded'
                      ? 'La evolución supera el presupuesto seguro de evidencias. No recortaré afirmaciones ni fuentes.'
                      : 'No hay una evolución verificable para esta consulta. No recurriré a un proveedor ni inferiré cambios.';
          } else if (evolutionResult.status === 'needs-name') {
            responseScope = requestScope;
            respuesta = 'Indica el nombre exacto del personaje cuya evolución quieres consultar.';
          } else {
            responseScope = requestScope;
            respuesta = 'No he podido validar la consulta de evolución. No enviaré esta pregunta a ningún proveedor.';
          }
        }
      } else if (
        routeExecution.status === 'ready' && routeExecution.route === 'magic-system'
      ) {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (routeExecution.intent.status === 'needs-name') {
          responseScope = requestScope;
          respuesta = 'Indica el nombre exacto del sistema de magia que quieres consultar.';
        } else if (routeExecution.intent.status === 'invalid') {
          responseScope = requestScope;
          respuesta = 'No puedo validar esa consulta de magia. No enviaré la pregunta a ningún proveedor.';
        } else if (!magicSystemExplanation) {
          responseScope = requestScope;
          respuesta = 'Las explicaciones de sistemas de magia no están disponibles. No recurriré a un proveedor alternativo.';
        } else {
          const magicDispatch: HoidMagicSystemExplanationApplicationDispatch = Object.freeze({
            adapter: magicSystemExplanation,
            question: textoUsuario,
            systemName: routeExecution.intent.systemName,
            facet: routeExecution.intent.facet ?? null,
            progress: currentProgress,
            depth: explanationDepth,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeMagicSystemDispatchRef.current = magicDispatch;
          let magicResult: Awaited<ReturnType<typeof magicSystemApplicationAdapter.execute>>;
          try {
            magicResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => magicSystemApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: magicDispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeMagicSystemDispatchRef.current === magicDispatch) {
              activeMagicSystemDispatchRef.current = null;
            }
          }
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (magicResult.status === 'ready') {
            responseScope = {
              revision: magicResult.progressRevision,
              fingerprint: magicResult.progressFingerprint,
            };
            respuesta = 'Sistema de magia: ' + magicResult.systemLabel + '\n\n' + magicResult.presentation.text;
            citas = magicResult.presentation.citations;
            segmentos = magicResult.presentation.segments;
            formato = magicResult.presentation.layout;
            magicFollowUpSuggestions = magicResult.followUpQuestions;
            completedInvestigation = {
              subjectLabel: magicResult.systemLabel,
              domain: 'magic-system',
              topic: routeExecution.intent.status === 'ready'
                ? routeExecution.intent.facet ?? 'overview'
                : 'overview',
              progressRevision: magicResult.progressRevision,
              progressFingerprint: magicResult.progressFingerprint,
            };
          } else if (magicResult.status === 'not-found') {
            responseScope = requestScope;
            respuesta = 'No hay una explicación editorial aprobada que pueda mostrar para ese sistema y tu foco de lectura. No confirmaré si faltan datos o si alguna evidencia sigue bloqueada.';
          } else if (magicResult.status === 'unavailable') {
            responseScope = requestScope;
            respuesta = magicResult.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras preparaba la explicación. He descartado el resultado; vuelve a preguntarme.'
              : magicResult.reason === 'cancelled'
                ? 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.'
                : magicResult.reason === 'invalid-progress'
                  ? 'No puedo verificar tu progreso actual. La explicación queda bloqueada para evitar spoilers.'
                  : magicResult.reason === 'invalid-scope'
                    ? 'El foco de lectura no es válido. No mostraré información fuera de las obras seleccionadas.'
                    : magicResult.reason === 'budget-exceeded'
                      ? 'La explicación supera el presupuesto seguro de evidencias. No recortaré afirmaciones ni fuentes.'
                      : 'No hay una explicación verificable para esta consulta. No recurriré a un proveedor ni inferiré reglas.';
          } else if (magicResult.status === 'needs-name') {
            responseScope = requestScope;
            respuesta = 'Indica el nombre exacto del sistema de magia que quieres consultar.';
          } else {
            responseScope = requestScope;
            respuesta = 'No he podido validar la consulta de magia. No enviaré la pregunta a ningún proveedor.';
          }
        }
      } else if (routeExecution.route === 'dossier') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        if (!entityDossierConversation) {
          responseScope = requestScope;
          respuesta = 'Los expedientes narrativos no están disponibles en este momento. No recurriré a un proveedor alternativo.';
        } else if (!requestScope) {
          responseScope = null;
          respuesta = 'No puedo verificar el progreso actual. El expediente queda bloqueado para evitar spoilers.';
        } else {
          const dispatch: HoidEntityDossierApplicationDispatch = Object.freeze({
            adapter: entityDossierConversation,
            question: textoUsuario,
            entityName: routeExecution.intent.entityName,
            progress: currentProgress,
            depth: explanationDepth,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeEntityDossierDispatchRef.current = dispatch;
          let dossierResult: Awaited<ReturnType<typeof entityDossierApplicationAdapter.execute>>;
          try {
            dossierResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => entityDossierApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: dispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeEntityDossierDispatchRef.current === dispatch) {
              activeEntityDossierDispatchRef.current = null;
            }
          }
          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }
          if (dossierResult.status === 'ready') {
            responseScope = {
              revision: dossierResult.progressRevision,
              fingerprint: dossierResult.progressFingerprint,
            };
            respuesta = dossierResult.presentation.text;
            citas = dossierResult.presentation.citations;
            segmentos = dossierResult.presentation.segments;
            formato = dossierResult.presentation.layout;
            completedInvestigation = {
              subjectLabel: routeExecution.intent.entityName,
              domain: 'entity-dossier',
              topic: 'overview',
              progressRevision: dossierResult.progressRevision,
              progressFingerprint: dossierResult.progressFingerprint,
            };
          } else if (dossierResult.status === 'not-found') {
            responseScope = requestScope;
            respuesta = 'No hay un expediente aprobado que pueda mostrar para ese nombre y tu foco de lectura. No puedo confirmar si el dato no existe o si todavía no está desbloqueado.';
          } else if (dossierResult.status === 'unavailable') {
            responseScope = requestScope;
            respuesta = dossierResult.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado mientras preparaba el expediente. He descartado el resultado; vuelve a formular la consulta.'
              : dossierResult.reason === 'cancelled'
                ? 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.'
                : dossierResult.reason === 'invalid-progress'
                  ? 'No puedo verificar el progreso actual. El expediente queda bloqueado para evitar spoilers.'
                  : dossierResult.reason === 'invalid-scope'
                    ? 'El foco de lectura no es válido. No mostraré información fuera de las obras seleccionadas.'
                    : dossierResult.reason === 'budget-exceeded'
                      ? 'El expediente supera el presupuesto de detalle seleccionado. No recortaré afirmaciones ni evidencias dependientes.'
                      : 'No hay un expediente narrativo verificable para esta consulta. No recurriré a un proveedor ni completaré datos mediante suposiciones.';
          } else if (dossierResult.status === 'needs-name') {
            responseScope = requestScope;
            respuesta = 'Indica el nombre exacto de la entidad que quieres consultar.';
          } else {
            responseScope = requestScope;
            respuesta = 'No he podido validar la consulta de expediente. No la enviaré a ningún proveedor.';
          }
        }
      } else if (routeExecution.route === 'invalid-intent') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        respuesta = 'No he podido validar la pregunta. No la enviaré a ningún proveedor ni ampliaré el contexto.';
      } else if (routeExecution.route === 'trusted-host-unavailable') {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        respuesta = 'La presentación narrativa está desactivada porque el host todavía no ha provisionado la composición exact-unit v3 y su registro editorial firmado. Puedo consultar tu progreso y las recomendaciones de catálogo sin revelar contenido narrativo.';
      } else if (routeExecution.route === 'conversation' && trustedConversationPort !== null) {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;

        if (!requestScope) {
          responseScope = null;
          respuesta = 'No puedo verificar el progreso actual. La respuesta queda bloqueada para evitar spoilers.';
        } else {
          const dispatch: HoidTrustedConversationApplicationDispatch = Object.freeze({
            port: trustedConversationPort,
            question: textoUsuario,
            depth: explanationDepth,
            isCurrent: () => conversationTurnSession.isCurrent(ticket) && !ticket.signal.aborted,
          });
          activeTrustedConversationDispatchRef.current = dispatch;

          let applicationResult: Awaited<ReturnType<typeof trustedConversationApplicationAdapter.execute>>;
          try {
            applicationResult = await awaitHoidConversationTurnOperation(
              conversationTurnSession,
              ticket,
              () => trustedConversationApplicationAdapter.execute(
                routeInput,
                requestScope,
                {
                  signal: ticket.signal,
                  isCurrent: dispatch.isCurrent,
                },
              ),
            );
          } finally {
            if (activeTrustedConversationDispatchRef.current === dispatch) {
              activeTrustedConversationDispatchRef.current = null;
            }
          }

          if (!conversationTurnSession.isCurrent(ticket)) return;
          if (ticket.signal.aborted) { commitCancelledTurn(); return; }

          if (applicationResult.status === 'completed') {
            const result = applicationResult.value;
            if (result.status === 'ready') {
              trustedConversationTurnPresented = true;
              trustedConversationTurnId = result.turnId;
              responseScope = {
                revision: result.progressRevision,
                fingerprint: result.progressFingerprint,
              };
              respuesta = result.presentation.text;
              citas = result.presentation.citations;
              segmentos = result.presentation.segments;
              formato = result.presentation.layout;
              evidenciaTransversal = result.crossBookEvidence ?? undefined;
            } else if (result.status === 'needs-clarification') {
              responseScope = requestScope;
              respuesta = result.reason === 'ambiguous-entity'
                ? 'No puedo identificar con seguridad el referente. Repite los nombres de los personajes para evitar una suposición.'
                : 'No hay un contexto anterior vigente para resolver esa pregunta. Vuelve a mencionar los personajes.';
            } else if (result.status === 'cancelled') {
              responseScope = null;
              respuesta = 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.';
            } else {
              responseScope = requestScope;
              respuesta = result.reason === 'progress-changed'
                ? 'Tu progreso de lectura ha cambiado mientras preparaba la respuesta. He descartado el resultado; vuelve a formular la pregunta.'
                : result.reason === 'progress-unavailable'
                  ? 'No puedo verificar el progreso actual. La respuesta queda bloqueada para evitar spoilers.'
                  : result.reason === 'invalid-request'
                    ? 'No he podido validar la pregunta. No la enviaré a ningún proveedor.'
                    : result.reason === 'host-blocked' &&
                        (result.hostReason === 'evidence-locked' || result.hostReason === 'trust-source-unavailable')
                      ? 'No hay afirmaciones editoriales verificadas y autorizadas para esta pregunta y tu progreso. Hoid no inventará una explicación.'
                      : 'No hay una respuesta verificable disponible. No recurriré a un proveedor alternativo ni completaré la respuesta mediante suposiciones.';
            }
          } else if (applicationResult.reason === 'cancelled') {
            responseScope = null;
            respuesta = 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.';
          } else if (
            applicationResult.reason === 'stale-before-execution' ||
            applicationResult.reason === 'stale-after-execution'
          ) {
            responseScope = null;
            respuesta = 'Tu progreso de lectura ha cambiado mientras preparaba la respuesta. He descartado el resultado; vuelve a formular la pregunta.';
          } else if (
            applicationResult.reason === 'invalid-progress' ||
            applicationResult.reason === 'progress-unavailable'
          ) {
            responseScope = null;
            respuesta = 'No puedo verificar el progreso actual. La respuesta queda bloqueada para evitar spoilers.';
          } else {
            responseScope = requestScope;
            respuesta = 'No hay una respuesta verificable disponible. No recurriré a un proveedor alternativo ni completaré la respuesta mediante suposiciones.';
          }
        }
      } else {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        responseScope = requestScope;
        respuesta = 'La ruta conversacional no pudo vincularse a un contexto tipado y verificado. No ejecutaré ningún adaptador.';
      }

      // The v3 session rechecks trust and progress before and after delivery. This final
      // comparison closes the remaining interval before React commits the text.
      const latestProgress = await awaitHoidConversationTurnOperation(
        conversationTurnSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!conversationTurnSession.isCurrent(ticket)) return;
      if (ticket.signal.aborted) { commitCancelledTurn(); return; }
      const latestProjection = latestProgress
        ? projectHoidCursorProgressSnapshot(latestProgress)
        : null;
      const latestScope: HoidConversationProgressScope | null = latestProjection?.status === 'ready'
        ? {
            revision: latestProjection.revision,
            fingerprint: fingerprintHoidCursorProgressProjection(latestProjection),
          }
        : null;
      if (requestScope && responseScope && !canCommitHoidProgressScopedResponse(requestScope, responseScope, latestScope)) {
        respuesta = 'Tu progreso ha cambiado mientras preparaba la respuesta. He descartado el resultado para proteger tu lectura.';
        responseScope = null;
        // A stale response must lose every citation/provenance field before the
        // neutral notice is committed as an unscoped chat message.
        citas = undefined;
        segmentos = undefined;
        formato = undefined;
        evidenciaTransversal = undefined;
        preguntasSugeridas = undefined;
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
      }

      if (ticket.signal.aborted) {
        respuesta = 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.';
        responseScope = null;
        citas = undefined;
        segmentos = undefined;
        formato = undefined;
        evidenciaTransversal = undefined;
        preguntasSugeridas = undefined;
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
      }

      if (
        completedInvestigation &&
        investigationBookScope &&
        requestScope &&
        responseScope &&
        latestScope &&
        !ticket.signal.aborted &&
        responseScope.revision === completedInvestigation.progressRevision &&
        responseScope.fingerprint === completedInvestigation.progressFingerprint &&
        canCommitHoidProgressScopedResponse(requestScope, responseScope, latestScope)
      ) {
        const recorded = investigationSession.recordCompleted(investigationTicket, {
          subjectLabel: completedInvestigation.subjectLabel,
          domain: completedInvestigation.domain,
          topic: completedInvestigation.topic,
          progressRevision: completedInvestigation.progressRevision,
          progressFingerprint: completedInvestigation.progressFingerprint,
          bookScope: investigationBookScope,
          answerCitations: citas ?? [],
        });
        if (recorded) {
          setResearchIntent(Object.freeze({
            domain: completedInvestigation.domain,
            topic: completedInvestigation.topic,
          }));
        }
        if (recorded && completedInvestigation.domain === 'character-evolution') {
          preguntasSugeridas = investigationSession.filterSuggestions<HoidCharacterInvestigationSuggestion>(investigationTicket, {
            subjectLabel: completedInvestigation.subjectLabel,
            domain: completedInvestigation.domain,
            progressRevision: completedInvestigation.progressRevision,
            progressFingerprint: completedInvestigation.progressFingerprint,
            bookScope: investigationBookScope,
            answerCitations: citas ?? [],
            suggestions: preguntasSugeridas ?? [],
          });
        } else if (recorded && completedInvestigation.domain === 'magic-system') {
          const visibleMagicFollowUps = investigationSession.filterSuggestions<HoidMagicSystemFollowUpQuestion>(investigationTicket, {
            subjectLabel: completedInvestigation.subjectLabel,
            domain: completedInvestigation.domain,
            progressRevision: completedInvestigation.progressRevision,
            progressFingerprint: completedInvestigation.progressFingerprint,
            bookScope: investigationBookScope,
            answerCitations: citas ?? [],
            suggestions: magicFollowUpSuggestions ?? [],
          });
          preguntasSugeridas = visibleMagicFollowUps.map(suggestion => Object.freeze({
            dimension: suggestion.topic,
            question: suggestion.question,
            citations: suggestion.citations,
          }));
        } else if (!recorded) {
          preguntasSugeridas = undefined;
          magicFollowUpSuggestions = undefined;
        }
        if (recorded && investigationContextConversation) {
          const contextPresentation = investigationContextConversation.present({
            progress: latestProgress,
            history: investigationSession.getHistory(),
            bookScope: investigationBookScope,
          });
          if (contextPresentation.status === 'ready' && contextPresentation.links.length > 0) {
            investigationContextPresentation = contextPresentation;
          }
        }
      }

      let answerEnvelope: HoidNarrativeAnswerEnvelope | undefined;
      const hasAnyProvenance = Boolean(
        (citas && citas.length > 0) || segmentos || formato || evidenciaTransversal,
      );
      const hasPartialSegments = (segmentos === undefined) !== (formato === undefined);
      if (
        responseScope &&
        citas &&
        citas.length > 0 &&
        !hasPartialSegments &&
        (!evidenciaTransversal || segmentos)
      ) {
        const domain = routeExecution.status === 'ready'
          ? resolveHoidNarrativeDomain(routeExecution.route)
          : null;
        const bookScope = routeExecution.status === 'ready' && 'scope' in routeExecution
          ? routeExecution.scope
          : null;
        answerEnvelope = domain
          ? createHoidNarrativeAnswerEnvelope({
              domain,
              progressScope: responseScope,
              bookScope,
              displayText: respuesta,
              citations: citas,
              ...(segmentos && formato ? { segments: segmentos, layout: formato } : {}),
              ...(evidenciaTransversal ? { crossBookEvidence: evidenciaTransversal } : {}),
            }) ?? undefined
          : undefined;
      }
      if (!answerEnvelope && hasAnyProvenance) {
        respuesta = 'No puedo validar la procedencia completa de esta respuesta. He descartado el contenido narrativo y sus citas.';
        responseScope = requestScope;
        citas = undefined;
        segmentos = undefined;
        formato = undefined;
        evidenciaTransversal = undefined;
        preguntasSugeridas = undefined;
        investigationContextPresentation = undefined;
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
      }

      let turnEnvelope: HoidConversationTurnEnvelope | undefined;
      if (answerEnvelope) {
        turnEnvelope = createHoidConversationTurnEnvelope({
          answer: answerEnvelope,
          ...(preguntasSugeridas && preguntasSugeridas.length > 0
            ? { followUpQuestions: preguntasSugeridas }
            : {}),
          ...(investigationContextPresentation
            ? { investigationContext: investigationContextPresentation }
            : {}),
        }) ?? undefined;
        if (!turnEnvelope) {
          respuesta = 'No puedo validar la coherencia de procedencia, progreso y contexto de esta respuesta. He descartado el turno completo.';
          responseScope = requestScope;
          answerEnvelope = undefined;
          citas = undefined;
          segmentos = undefined;
          formato = undefined;
          evidenciaTransversal = undefined;
          preguntasSugeridas = undefined;
          investigationContextPresentation = undefined;
          conversationContextRef.current = null;
          typedConversationContextRef.current = null;
          conversationScopeBindingRef.current = null;
        }
      }

      let nextTrustedReadingContext: HoidConversationReadingContextDisplayV3 | null = null;
      if (trustedConversationTurnPresented && trustedConversationTurnId !== null &&
        answerEnvelope && turnEnvelope && trustedConversationPort && citas && citas.length > 0) {
        const bookIds = [...new Set(citas.map(citation => citation.sourceBookId))].sort();
        if (bookIds.length > 0) {
          const bookScope = bookIds.length === 1
            ? { mode: 'single-work' as const, bookIds }
            : { mode: 'cross-work' as const, bookIds };
          nextTrustedReadingContext = trustedConversationPort.getReadingContextSnapshot(bookScope, trustedConversationTurnId);
        }
      }
      setTrustedReadingContext(nextTrustedReadingContext);
      setMensajes(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        emisor: 'hoid',
        texto: respuesta,
        ...(responseScope ? { progressScope: responseScope } : {}),
        ...(turnEnvelope ? { turnEnvelope } : {}),
      }]);
    } catch {
      if (!conversationTurnSession.isCurrent(ticket)) return;
      if (ticket.signal.aborted) {
        commitCancelledTurn();
      } else {
        conversationContextRef.current = null;
        typedConversationContextRef.current = null;
        conversationScopeBindingRef.current = null;
        setMensajes(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          emisor: 'hoid',
          texto: 'No puedo responder de forma verificable en este momento. No enviaré la pregunta a un proveedor no configurado ni completaré la respuesta mediante suposiciones.',
          ...(requestScope ? { progressScope: requestScope } : {}),
        }]);
      }
    } finally {
      if (conversationTurnSession.finish(ticket)) {
        setCanCancelAnswer(false);
        setCargando(false);
      }
    }
  };

  // Cross-work discovery stays withheld until a separately reviewed reading-path catalogue exists.
  // This screen may only resume a validated cursor already present in the reader's progress ledger.
  const cargarRecomendaciones = async (activeBookId?: string) => {
    if (cargandoRecomendaciones || progresoPersistenciaEstado !== 'ready') return;
    const ticket = recommendationRequestSession.begin();
    if (!ticket) return;

    conversationTurnSession.invalidate();
    trustedConversationPort?.resetContext();
    setCanCancelAnswer(false);
    setCargando(false);
    conversationContextRef.current = null;
    typedConversationContextRef.current = null;
    conversationScopeBindingRef.current = null;
    setCargandoRecomendaciones(true);
    clearRecommendationPresentation();
    setRecommendationMessage('');
    setRecommendationSelectedBookId(activeBookId ?? null);

    try {
      const currentProgress = await awaitHoidSessionOperation(
        recommendationRequestSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      const projection = currentProgress
        ? projectHoidCursorProgressSnapshot(currentProgress)
        : null;
      if (!currentProgress || projection?.status !== 'ready') {
        setRecommendationMessage('No puedo verificar el progreso actual. No mostraré recomendaciones.');
        return;
      }

      const presentation = createHoidEditionBoundRecommendationPresentation(
        currentProgress,
        3,
        activeBookId,
      );
      if (presentation.status === 'unavailable') {
        setRecommendationMessage(
          presentation.reason === 'invalid-active-work'
            ? 'La obra seleccionada ya no tiene un cursor abierto. Actualiza las recomendaciones y vuelve a elegir.'
            : 'No puedo verificar el progreso, el manifiesto o los parámetros. No mostraré recomendaciones.',
        );
        return;
      }

      // The synchronous adapter is still followed by a fresh authoritative read.
      // This closes the interval between calculation and committing React state.
      const latestProgress = await awaitHoidSessionOperation(
        recommendationRequestSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      const latestProjection = latestProgress
        ? projectHoidCursorProgressSnapshot(latestProgress)
        : null;
      const freshness = latestProjection?.status === 'ready'
        ? validateHoidEditionBoundRecommendationFreshness(presentation, latestProjection)
        : 'invalid-progress';
      if (freshness !== 'current') {
        setRecommendationMessage(
          freshness === 'stale'
            ? 'Tu progreso ha cambiado. Vuelve a solicitar las recomendaciones.'
            : 'No puedo verificar la presentación o el progreso actual. No mostraré recomendaciones.',
        );
        return;
      }

      if (!commitRecommendationPresentation(presentation)) {
        setRecommendationMessage('No puedo reducir la recomendación a metadatos de presentación seguros. No mostraré resultados.');
        return;
      }
      setRecommendationMessage(presentation.status === 'selection-required'
        ? 'Hay varias obras en curso. Selecciona explícitamente cuál quieres reanudar.'
        : presentation.status === 'no-safe-next-work'
          ? presentation.detail
          : 'Se ha preparado una recomendación para reanudar tu lectura actual, vinculada al progreso y al manifiesto de su edición.');
    } catch {
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      clearRecommendationPresentation();
      setRecommendationMessage('No puedo verificar el progreso o el catálogo. No mostraré recomendaciones.');
    } finally {
      if (recommendationRequestSession.finish(ticket)) {
        setCargandoRecomendaciones(false);
      }
    }
  };

  const toggleTopicInterest = (topicId: HoidTopicId) => {
    settleRecoveryForFreshReaderDecision();
    recommendationRequestSession.invalidate();
    setCargandoRecomendaciones(false);
    setSelectedTopicIds(previous => previous.includes(topicId)
      ? previous.filter(item => item !== topicId)
      : [...previous, topicId]);
    setTopicRecommendations(null);
    clearTopicRecommendationBinding();
    setTopicRecommendationMessage('');
  };

  const cargarRecomendacionesTematicas = async () => {
    if (cargandoRecomendaciones) return;
    const ticket = recommendationRequestSession.begin();
    if (!ticket) return;

    conversationTurnSession.invalidate();
    setCanCancelAnswer(false);
    setCargando(false);
    conversationContextRef.current = null;
    typedConversationContextRef.current = null;
    conversationScopeBindingRef.current = null;
    setTopicRecommendations(null);
    clearTopicRecommendationBinding();
    setTopicRecommendationMessage('');
    setCargandoRecomendaciones(true);
    const selectedTopicSnapshot = Object.freeze([...selectedTopicIds]);

    try {
      if (!topicRecommendationsTrustReady || !trustedAnswerPort || !trustedTopicRecommendationPresenter) {
        setTopicRecommendationMessage('Las recomendaciones temáticas están temporalmente bloqueadas hasta que cada afirmación pase por la autoridad editorial Ed25519 del host.');
        return;
      }
      if (selectedTopicSnapshot.length === 0) {
        setTopicRecommendationMessage('Selecciona al menos un tema de interés explícito.');
        return;
      }
      if (progresoPersistenciaEstado !== 'ready' || !topicInterestGateway) {
        setTopicRecommendationMessage('El progreso o el servicio de recomendaciones no está disponible. No mostraré resultados.');
        return;
      }

      const currentProgress = await awaitHoidSessionOperation(
        recommendationRequestSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      const projection = currentProgress ? projectHoidCursorProgressSnapshot(currentProgress) : null;
      if (!currentProgress || projection?.status !== 'ready') {
        setTopicRecommendationMessage('No puedo verificar el progreso actual. No mostraré recomendaciones temáticas.');
        return;
      }
      const progressIdentity = {
        revision: projection.revision,
        fingerprint: fingerprintHoidCursorProgressProjection(projection),
      };
      const context = createHoidTopicInterestContext(selectedTopicSnapshot, progressIdentity);
      if (!context) {
        setTopicRecommendationMessage('La selección temática no es válida. No mostraré recomendaciones.');
        return;
      }

      const result = await awaitHoidSessionOperation(
        recommendationRequestSession,
        ticket,
        () => topicInterestGateway.recommend({
          progress: currentProgress,
          context,
          limit: 5,
        }, ticket.signal),
      );
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      if (result.status === 'ready') {
        const verified = await awaitHoidSessionOperation(
          recommendationRequestSession,
          ticket,
          () => trustedTopicRecommendationPresenter.present({
            items: result.items,
            progress: currentProgress,
            progressRevision: result.progressRevision,
            progressFingerprint: result.progressFingerprint,
          }, ticket.signal),
        );
        if (!recommendationRequestSession.isCurrent(ticket)) return;
        if (verified.status !== 'ready') {
          setTopicRecommendations(null);
          clearTopicRecommendationBinding();
          setTopicRecommendationMessage(
            verified.reason === 'progress-changed'
              ? 'Tu progreso ha cambiado. Vuelve a buscar para recalcular las autorizaciones.'
              : 'No puedo verificar las afirmaciones y sus firmas editoriales. No mostraré recomendaciones temáticas.',
          );
          return;
        }

        const latestProgress = await awaitHoidSessionOperation(
          recommendationRequestSession,
          ticket,
          () => progressRefreshRef.current(),
        );
        if (!recommendationRequestSession.isCurrent(ticket)) return;
        const latestProjection = latestProgress
          ? projectHoidCursorProgressSnapshot(latestProgress)
          : null;
        if (
          latestProjection?.status !== 'ready' ||
          latestProjection.revision !== result.progressRevision ||
          fingerprintHoidCursorProgressProjection(latestProjection) !== result.progressFingerprint
        ) {
          setTopicRecommendations(null);
          clearTopicRecommendationBinding();
          setTopicRecommendationMessage('Tu progreso ha cambiado. Vuelve a buscar para recalcular las autorizaciones.');
          return;
        }
        const topicDisplayItems = projectHoidTopicRecommendationsForDisplay(
          verified.items,
          {
            revision: verified.progressRevision,
            fingerprint: verified.progressFingerprint,
          },
        );
        const topicEnvelope = topicDisplayItems
          ? createHoidTopicInterestRecommendationEnvelope({
              display: topicDisplayItems,
              progressScope: {
                revision: verified.progressRevision,
                fingerprint: verified.progressFingerprint,
              },
              selectedTopicIds: selectedTopicSnapshot,
            })
          : null;
        if (!topicEnvelope) {
          setTopicRecommendations(null);
          clearTopicRecommendationBinding();
          setTopicRecommendationMessage('No puedo reducir las recomendaciones temáticas a un contrato de presentación seguro. No mostraré resultados.');
          return;
        }
        setTopicRecommendations(topicEnvelope);
        topicRecommendationBindingRef.current = Object.freeze({
          revision: verified.progressRevision,
          fingerprint: verified.progressFingerprint,
          selectionKey: selectedTopicSnapshot.join('\n'),
          trustPort: trustedAnswerPort,
        });
        setTopicRecommendationMessage(
          verified.items.length === 0
            ? 'No hay coincidencias temáticas aprobadas para esta selección.'
            : 'Estas recomendaciones utilizan afirmaciones firmadas, asociaciones editoriales aprobadas y evidencias ya desbloqueadas.',
        );
      } else if (result.status === 'none') {
        clearTopicRecommendationBinding();
        setTopicRecommendationMessage(
          'Todavía no hay asociaciones temáticas aprobadas y seguras para estos intereses. No inferiré recomendaciones por semejanza.',
        );
      } else {
        clearTopicRecommendationBinding();
        setTopicRecommendationMessage(
          result.reason === 'progress-changed' || result.reason === 'context-stale'
            ? 'Tu progreso ha cambiado. Vuelve a buscar para recalcular las autorizaciones.'
            : 'No puedo verificar las asociaciones temáticas o sus evidencias. No mostraré recomendaciones.',
        );
      }
    } catch {
      if (!recommendationRequestSession.isCurrent(ticket)) return;
      setTopicRecommendations(null);
      clearTopicRecommendationBinding();
      setTopicRecommendationMessage('No puedo verificar las recomendaciones temáticas. No mostraré resultados alternativos.');
    } finally {
      if (recommendationRequestSession.finish(ticket)) {
        setCargandoRecomendaciones(false);
      }
    }
  };

  const cancelarRecomendaciones = () => {
    if (!recommendationRequestSession.cancelCurrent()) return;
    setCargandoRecomendaciones(false);
    clearRecommendationPresentation();
    setRecommendationSelectedBookId(null);
    setRecommendationMessage('Solicitud cancelada. No mostraré resultados parciales.');
    setTopicRecommendations(null);
    clearTopicRecommendationBinding();
    setTopicRecommendationMessage('');
  };

  // A recommendation view model is visible only for its exact validated progress revision and fingerprint.
  const privateRecommendationPresentation = recommendationPresentationRef.current;
  const recommendationsAreCurrent =
    recommendationPresentation !== null &&
    recommendationPresentation.kind === 'resume-reading' &&
    recommendationDisplayProjectionRef.current === recommendationPresentation &&
    privateRecommendationPresentation !== null &&
    liveProjection?.status === 'ready' &&
    recommendationPresentation.progressScope.revision === liveProjection.revision &&
    recommendationPresentation.progressScope.fingerprint === fingerprintHoidCursorProgressProjection(liveProjection) &&
    validateHoidEditionBoundRecommendationFreshness(
      privateRecommendationPresentation,
      liveProjection,
    ) === 'current';
  const describeRecommendationNavigation = (
    target: unknown,
    progressRevision: number,
    progressFingerprint: string,
  ): string => {
    const handoff = prepareHoidRecommendationNavigationHandoff(
      target,
      liveProgress,
      progressRevision,
      progressFingerprint,
      recommendationSelectedBookId ?? undefined,
    );
    if (handoff.status !== 'ready') {
      return 'Destino no disponible: el progreso o el manifiesto han cambiado. Actualiza las recomendaciones.';
    }
    if (handoff.handoff.locatorStatus !== 'verified') {
      return `Cursor revalidado · capítulo ${handoff.handoff.cursor.chapterNumber}; no hay localizador verificado. No se abrirá una ruta inventada.`;
    }
    const readerReady = readerPortState?.workId === handoff.handoff.cursor.bookId;
    return readerReady
      ? `Destino revalidado contra el progreso y la edición · capítulo ${handoff.handoff.cursor.chapterNumber}. Lector EPUB local disponible.`
      : `Destino revalidado contra el progreso y la edición · capítulo ${handoff.handoff.cursor.chapterNumber}. Importa y verifica el EPUB de esta obra para abrirlo localmente.`;
  };

  const describeRecommendationNavigationForDisplay = (sourceId: string): string => {
    const trusted = recommendationPresentationRef.current;
    if (
      recommendationDisplayProjectionRef.current !== recommendationPresentation ||
      !trusted ||
      trusted.status !== 'ready'
    ) return 'Destino no disponible: actualiza las recomendaciones para volver a verificarlo.';
    const item = trusted.items.find(candidate => candidate.sourceId === sourceId);
    if (!item) return 'Destino no disponible: no existe una recomendación privada asociada a esta obra.';
    return describeRecommendationNavigation(
      item.target,
      trusted.progressRevision,
      trusted.progressFingerprint,
    );
  };

  const openRecommendationInReader = async (
    target: unknown,
    sourceId: string,
    progressRevision: number,
    progressFingerprint: string,
  ) => {
    const activeReader = readerPortState;
    if (!activeReader || activeReader.workId !== sourceId || readerOpening) {
      setReaderMessage('Importa y verifica el EPUB de esta obra antes de abrir el capítulo.');
      return;
    }
    const ticket = readerNavigationSession.begin();
    if (!ticket) return;
    setReaderOpening(true);
    setReaderMessage('Revalidando el progreso y preparando el capítulo local…');
    try {
      const result = await awaitHoidSessionOperation(
        readerNavigationSession,
        ticket,
        () => openHoidRecommendationChapter(
          {
            reader: activeReader.port,
            refreshCurrentProgress: () => progressRefreshRef.current(),
          },
          {
            target,
            expectedProgressRevision: progressRevision,
            expectedProgressFingerprint: progressFingerprint,
            selectedActiveBookId: recommendationSelectedBookId ?? undefined,
            signal: ticket.signal,
          },
        ),
      );
      if (!readerNavigationSession.isCurrent(ticket)) return;
      if (result.status === 'opened') {
        setReaderMessage(
          `Capítulo ${result.target.cursor.chapterNumber} abierto localmente. El progreso no se ha modificado.`,
        );
      } else if (result.reason === 'stale-progress') {
        setReaderMessage('El progreso cambió durante la apertura. Se ha descartado el contenido; actualiza las recomendaciones.');
      } else if (result.reason === 'cancelled') {
        setReaderMessage('Apertura cancelada. No se ha modificado el progreso.');
      } else if (result.reason === 'superseded') {
        setReaderMessage('Se ha iniciado una apertura más reciente. Se ha descartado este resultado anterior.');
      } else {
        setReaderMessage('No se ha podido abrir el capítulo con seguridad. Comprueba la edición local y vuelve a intentarlo.');
      }
    } catch {
      if (!readerNavigationSession.isCurrent(ticket)) return;
      setReaderMessage('La apertura local ha fallado de forma segura.');
    } finally {
      if (readerNavigationSession.finish(ticket)) setReaderOpening(false);
    }
  };

  const openRecommendationFromDisplay = (sourceId: string) => {
    const trusted = recommendationPresentationRef.current;
    if (
      recommendationDisplayProjectionRef.current !== recommendationPresentation ||
      !trusted ||
      trusted.status !== 'ready'
    ) {
      setReaderMessage('La recomendación ya no está vigente. Actualiza el catálogo antes de abrirla.');
      return;
    }
    const item = trusted.items.find(candidate => candidate.sourceId === sourceId);
    if (
      !item ||
      item.target.kind !== 'edition-cursor' ||
      item.target.locatorStatus !== 'verified'
    ) {
      setReaderMessage('No existe un destino EPUB verificado para esta recomendación.');
      return;
    }
    void openRecommendationInReader(
      item.target,
      item.sourceId,
      trusted.progressRevision,
      trusted.progressFingerprint,
    );
  };

  const cancelReaderOpen = () => {
    if (!readerNavigationSession.cancelCurrent()) return;
    setReaderOpening(false);
    setReaderMessage('Apertura cancelada. No se ha modificado el progreso.');
  };

  const cargarItinerariosCurados = async () => {
    if (curatedPathLoading) return;
    if (!trustedCuratedPathRecommendationPort) {
      curatedPathProjectionBindingRef.current = null;
      setCuratedPathProjection(null);
      setCuratedPathMessage(
        'Los itinerarios editoriales no están conectados. Hoid no inventará un orden de lectura.',
      );
      return;
    }
    if (progresoPersistenciaEstado !== 'ready' || liveProgressScope === null) {
      curatedPathProjectionBindingRef.current = null;
      setCuratedPathProjection(null);
      setCuratedPathMessage(
        'No se puede validar el progreso actual. Los itinerarios permanecen ocultos.',
      );
      return;
    }

    const requestScope = Object.freeze({
      revision: liveProgressScope.revision,
      fingerprint: liveProgressScope.fingerprint,
    });
    const ticket = curatedPathRequestSession.begin();
    if (!ticket) return;
    const generation = ++curatedPathRequestGenerationRef.current;
    curatedPathProjectionBindingRef.current = null;
    setCuratedPathLoading(true);
    setCuratedPathProjection(null);
    setCuratedPathMessage('');

    try {
      // The branded host port loads a fresh validation context itself. The UI
      // cannot supply a catalogue, progress cursor, signatures or evidence IDs.
      const result = await awaitHoidSessionOperation(
        curatedPathRequestSession,
        ticket,
        () => trustedCuratedPathRecommendationPort.present(ticket.signal),
      );
      if (
        !curatedPathRequestSession.isCurrent(ticket) ||
        generation !== curatedPathRequestGenerationRef.current
      ) return;

      // Bind the display envelope to a second authoritative progress read.
      const latestProgress = await awaitHoidSessionOperation(
        curatedPathRequestSession,
        ticket,
        () => progressRefreshRef.current(),
      );
      if (
        !curatedPathRequestSession.isCurrent(ticket) ||
        generation !== curatedPathRequestGenerationRef.current
      ) return;
      const latestProjection = latestProgress
        ? projectHoidCursorProgressSnapshot(latestProgress)
        : null;
      const latestScope = latestProjection?.status === 'ready'
        ? {
            revision: latestProjection.revision,
            fingerprint: fingerprintHoidCursorProgressProjection(latestProjection),
          }
        : null;
      if (
        !latestScope ||
        latestScope.revision !== requestScope.revision ||
        latestScope.fingerprint !== requestScope.fingerprint
      ) {
        commitCuratedPathProjection(createHoidRecommendationAbstentionEnvelope({
          kind: 'curated-path',
          progressScope: requestScope,
          reason: 'progress-changed',
        }), trustedCuratedPathRecommendationPort, requestScope, generation);
        setCuratedPathMessage('Tu progreso ha cambiado. Los itinerarios anteriores se han descartado.');
        return;
      }

      if (result.status === 'ready') {
        const envelope = createHoidCuratedPathRecommendationEnvelope({
          display: result,
          progressScope: requestScope,
        });
        if (!envelope) {
          commitCuratedPathProjection(createHoidRecommendationAbstentionEnvelope({
            kind: 'curated-path',
            progressScope: requestScope,
            reason: 'invalid-projection',
          }), trustedCuratedPathRecommendationPort, requestScope, generation);
          setCuratedPathMessage(projectHoidCuratedPathRecommendationScreenOutcome(null, readerPreferences).message);
          return;
        }
        if (!commitCuratedPathProjection(
          envelope,
          trustedCuratedPathRecommendationPort,
          requestScope,
          generation,
        )) {
          setCuratedPathMessage(projectHoidCuratedPathRecommendationScreenOutcome(null, readerPreferences).message);
          return;
        }
        setCuratedPathMessage(projectHoidCuratedPathRecommendationScreenOutcome(result, readerPreferences).message);
      } else {
        commitCuratedPathProjection(createHoidRecommendationAbstentionEnvelope({
          kind: 'curated-path',
          progressScope: requestScope,
          reason: 'trust-unavailable',
        }), trustedCuratedPathRecommendationPort, requestScope, generation);
        setCuratedPathMessage(projectHoidCuratedPathRecommendationScreenOutcome(result, readerPreferences).message);
      }
    } catch {
      if (
        !curatedPathRequestSession.isCurrent(ticket) ||
        ticket.signal.aborted ||
        generation !== curatedPathRequestGenerationRef.current
      ) return;
      commitCuratedPathProjection(createHoidRecommendationAbstentionEnvelope({
        kind: 'curated-path',
        progressScope: requestScope,
        reason: 'unavailable',
      }), trustedCuratedPathRecommendationPort, requestScope, generation);
      setCuratedPathMessage(
        projectHoidCuratedPathRecommendationScreenOutcome(null, readerPreferences).message,
      );
    } finally {
      if (
        curatedPathRequestSession.finish(ticket) &&
        generation === curatedPathRequestGenerationRef.current
      ) {
        setCuratedPathLoading(false);
      }
    }
  };

  const cancelarItinerariosCurados = () => {
    curatedPathRequestSession.cancelCurrent();
    const generation = ++curatedPathRequestGenerationRef.current;
    setCuratedPathLoading(false);
    commitCuratedPathProjection(
      liveProgressScope
        ? createHoidRecommendationAbstentionEnvelope({
            kind: 'curated-path',
            progressScope: liveProgressScope,
            reason: 'cancelled',
          })
        : null,
      trustedCuratedPathRecommendationPort,
      liveProgressScope,
      generation,
    );
    setCuratedPathMessage('Consulta cancelada. No se ha modificado el progreso.');
  };

  const curatedPathBindingIsCurrent = progresoPersistenciaEstado === 'ready' &&
    isHoidCuratedPathProjectionBindingCurrent(
      curatedPathProjectionBindingRef.current,
      trustedCuratedPathRecommendationPort,
      liveProgressScope,
      curatedPathRequestGenerationRef.current,
    );
  const curatedPathIsCurrent =
    curatedPathBindingIsCurrent &&
    curatedPathProjection?.status === 'ready' &&
    curatedPathProjection.kind === 'curated-path' &&
    liveProgressScope !== null &&
    curatedPathProjection.progressScope.revision === liveProgressScope.revision &&
    curatedPathProjection.progressScope.fingerprint === liveProgressScope.fingerprint;
  const rankedCuratedPathProjection = curatedPathIsCurrent && curatedPathProjection?.status === 'ready'
    ? rankHoidCuratedPathRecommendationsForReader(curatedPathProjection.display, readerPreferences)
    : null;
  const visibleMessages = filterVisibleHoidMessages(mensajes, liveProgressScope);
  const topicRecommendationBinding = topicRecommendationBindingRef.current;
  const currentTopicSelectionFingerprint = fingerprintHoidTopicSelection(selectedTopicIds);
  const topicRecommendationsAreCurrent =
    topicRecommendationsTrustReady &&
    topicRecommendations?.status === 'ready' &&
    topicRecommendations.kind === 'topic-interest' &&
    currentTopicSelectionFingerprint !== null &&
    topicRecommendations.selectionFingerprint === currentTopicSelectionFingerprint &&
    topicRecommendationBinding !== null &&
    liveProgressScope !== null &&
    topicRecommendations.progressScope.revision === liveProgressScope.revision &&
    topicRecommendations.progressScope.fingerprint === liveProgressScope.fingerprint &&
    topicRecommendationBinding.revision === liveProgressScope.revision &&
    topicRecommendationBinding.fingerprint === liveProgressScope.fingerprint &&
    topicRecommendationBinding.selectionKey === selectedTopicIds.join('\n') &&
    topicRecommendationBinding.trustPort === trustedAnswerPort;
  const latestVisibleTurn = [...visibleMessages].reverse().find(
    message => message.emisor === 'hoid' && message.turnEnvelope !== undefined,
  )?.turnEnvelope;
  const continuityRecommendationCandidates = [
    ...(recommendationsAreCurrent && recommendationPresentation
      ? [recommendationPresentation]
      : []),
    ...(topicRecommendationsAreCurrent && topicRecommendations
      ? [topicRecommendations]
      : []),
    ...(curatedPathProjection !== null && curatedPathBindingIsCurrent
      ? [curatedPathProjection]
      : []),
  ];
  // This ephemeral snapshot is the shared render gate; it is never persisted.
  const conversationContinuitySnapshot = liveProgressScope
    ? createHoidConversationContinuitySnapshot({
        progressScope: liveProgressScope,
        ...(latestVisibleTurn ? { turn: latestVisibleTurn } : {}),
        ...(continuityRecommendationCandidates.length > 0
          ? { recommendations: continuityRecommendationCandidates }
          : {}),
      })
    : null;
  const resumeRecommendationInContinuity =
    conversationContinuitySnapshot?.recommendations?.some(
      recommendation => recommendation === recommendationPresentation,
    ) ?? false;
  const topicRecommendationInContinuity =
    conversationContinuitySnapshot?.recommendations?.some(
      recommendation => recommendation === topicRecommendations,
    ) ?? false;
  const curatedPathInContinuity =
    conversationContinuitySnapshot?.recommendations?.some(
      recommendation => recommendation === curatedPathProjection,
    ) ?? false;
  const activeConversationScopeBinding = conversationScopeBindingRef.current;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>HOID (SAGAZ) • MODO SEGURO</Text>
          <Text style={styles.headerSub}>
            {progresoPersistenciaEstado === 'loading'
              ? 'Cargando progreso de lectura seguro…'
              : progresoPersistenciaEstado === 'unavailable'
                ? 'Progreso no disponible · consultas bloqueadas'
                : getHoidEditorialRegistryStatus() === 'empty'
                  ? 'Sin afirmaciones editoriales verificadas · runtime estricto'
                  : 'Registro editorial disponible · runtime estricto'}
          </Text>
        </View>
      </View>

      {conversationRecoveryUiState.status === "pending" && (
        <View style={styles.recoveryPanel}>
          <Text style={styles.recoveryTitle}>RECUPERAR CONTEXTO ANTERIOR</Text>
          <Text style={styles.recoveryNote}>
            {conversationRecoveryUiState.plan.status === "progress-changed"
              ? "Tu progreso ha cambiado desde la última sesión. Solo se podrán recuperar los intereses temáticos."
              : conversationRecoveryUiState.plan.status === "scope-pruned"
                ? "Algunas obras ya no pertenecen al ámbito activo. Se recuperarán únicamente las selecciones compatibles."
                : "Hay preferencias de lectura guardadas en este dispositivo. Se volverán a validar antes de aplicarlas."}
          </Text>
          <View style={styles.recoveryActions}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => { void resumeConversationRecovery(); }}
              style={styles.recoveryButton}
            >
              <Text style={styles.recoveryButtonText}>Revalidar y recuperar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={dismissConversationRecovery}
              style={styles.recoveryDismissButton}
            >
              <Text style={styles.recoveryDismissButtonText}>Empezar de nuevo</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <HoidEpubImportPanel
        onReaderPortChange={handleReaderPortChange}
        onEditorialSourceAccessPortChange={handleEditorialSourceAccessPortChange}
      />
      <HoidEpubEditorialSourceAccessPanel
        port={editorialSourceAccessState?.port ?? null}
        workId={editorialSourceAccessState?.workId ?? null}
      />

      <HoidReaderPreferencesEditor
        store={readerPreferencesStore}
        storeStatus={readerPreferencesStoreStatus}
        onPreferencesChange={setReaderPreferences}
      />

      <View style={styles.readingFocusPanel}>
        <Text style={styles.recommendationTitle}>FOCO DE LECTURA</Text>
        <Text style={styles.recommendationNote}>
          En modo Automático, una única obra activa limita las explicaciones a ese libro. Si tienes varias, elige explícitamente el foco. Comparar obras requiere el modo «Comparar 2–4».
        </Text>
        {progresoPersistenciaEstado !== 'ready' ? (
          <Text style={styles.recommendationMessage}>El progreso no está disponible; no se puede establecer un foco fiable.</Text>
        ) : answerScopeMode === 'cross-work' ? (
          <Text style={styles.recommendationMessage}>La conversación usa una comparación explícita. Cada obra seleccionada se valida por separado y conserva su propio límite de lectura.</Text>
        ) : readingFocusResolution.status === 'ready' ? (
          <View style={styles.recommendationItem}>
            <Text style={styles.recommendationItemText}>{readingFocusResolution.focus.title}</Text>
            <Text style={styles.recommendationItemMeta}>
              {readingFocusResolution.focus.status === 'completed'
                ? 'Obra marcada como terminada en el progreso.'
                : `Capítulo actual ${readingFocusResolution.focus.currentChapter} · completado hasta ${readingFocusResolution.focus.completedThroughChapter ?? 'ningún capítulo'}.`}
            </Text>
            <Text style={styles.recommendationNote}>
              {readingFocusResolution.focus.manifestCoverage === 'verified-numeric-chapters'
                ? `Estructura verificada · ${readingFocusResolution.focus.numberedChapterCount} capítulos numerados.`
                : `Estructura parcial verificada hasta antes del primer capítulo ambiguo · ${readingFocusResolution.focus.numberedChapterCount} capítulos numerados seguros.`}
            </Text>
            {answerScopeMode === 'automatic' && selectedReadingFocusBookId !== null && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Volver a elegir el foco de lectura"
                disabled={cargando}
                onPress={clearReadingFocusSelection}
                style={[styles.scopeResetButton, cargando && styles.disabledButton]}
              >
                <Text style={styles.scopeResetButtonText}>Cambiar foco</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : readingFocusResolution.status === 'selection-required' ? (
          <View style={styles.recommendationSelection}>
            <Text style={styles.recommendationItemMeta}>Hay varias obras activas. Selecciona cuál debe orientar las explicaciones narrativas:</Text>
            {readingFocusResolution.choices.map(choice => (
              <TouchableOpacity
                key={choice.bookId}
                accessibilityRole="button"
                accessibilityLabel={`Usar ${choice.title} como foco de lectura`}
                accessibilityState={{ disabled: cargando || choice.chapterTracking !== 'verified' }}
                disabled={cargando || choice.chapterTracking !== 'verified'}
                onPress={() => selectReadingFocus(choice.bookId)}
                style={[
                  styles.recommendationChoice,
                  (cargando || choice.chapterTracking !== 'verified') && styles.disabledButton,
                ]}
              >
                <Text style={styles.recommendationItemText}>{choice.title}</Text>
                <Text style={styles.recommendationItemMeta}>
                  {choice.status === 'completed'
                    ? 'Obra marcada como terminada'
                    : `Capítulo actual ${choice.currentChapter} · completado hasta ${choice.completedThroughChapter ?? 'ningún capítulo'}`}
                  {choice.chapterTracking !== 'verified' ? ' · estructura no verificada' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Text style={styles.recommendationMessage}>
            {readingFocusResolution.reason === 'no-active-work'
              ? 'Todavía no hay una obra iniciada en el progreso guardado.'
              : readingFocusResolution.reason === 'chapter-structure-unavailable'
                ? 'La edición activa no dispone de una estructura de capítulos verificada.'
                : readingFocusResolution.reason === 'selected-work-not-active'
                  ? 'La obra seleccionada ya no está activa. Elige otra obra con progreso registrado.'
                  : 'No puedo verificar el progreso actual. No estableceré un foco aproximado.'}
          </Text>
        )}
      </View>

      <HoidReadingScopeBoundaryPanel
        progressSnapshot={liveProgress}
        progressAvailable={progresoPersistenciaEstado === 'ready'}
        answerScopeMode={answerScopeMode}
        answerScopeBookIds={answerScopeBookIds}
      />

      <HoidSourceCoveragePanel
        selectedBookId={
          answerScopeMode === 'cross-work'
            ? null
            : readingFocusResolution.status === 'ready'
              ? readingFocusResolution.focus.bookId
              : null
        }
      />

      <HoidReadingCataloguePanel
        progressSnapshot={liveProgress}
        progressScope={liveProgressScope}
        progressAvailable={progresoPersistenciaEstado === 'ready'}
      />

      <HoidEditorialSummaryReviewQueuePanel
        progressSnapshot={liveProgress}
        receipts={editorialReviewReceipts ?? []}
        receiptsStatus={editorialReviewReceiptStatus}
      />

      <HoidEditorialReviewWorkspacePanel
        progressSnapshot={liveProgress}
        receipts={editorialReviewReceipts ?? []}
        receiptsStatus={editorialReviewReceiptStatus}
        reviewPort={editorialReviewSubmissionPort}
      />

      <View style={styles.recommendationPanel}>
        <View style={styles.recommendationHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.recommendationTitle}>RETOMAR LECTURA</Text>
            <Text style={styles.recommendationNote}>
              Hoid solo reanuda obras que ya tienes en curso. No elegirá una obra nueva por orden bibliográfico ni por una cronología no revisada.
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={progresoPersistenciaEstado !== 'ready' || cargandoRecomendaciones}
            style={[
              styles.recommendationButton,
              (progresoPersistenciaEstado !== 'ready' || cargandoRecomendaciones) && styles.disabledButton,
            ]}
            onPress={() => { void cargarRecomendaciones(); }}
          >
            <Text style={styles.recommendationButtonText}>Actualizar</Text>
          </TouchableOpacity>
        </View>
        {cargandoRecomendaciones && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <ActivityIndicator color="#818cf8" style={{ marginRight: 12 }} />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancelar recomendaciones"
              onPress={cancelarRecomendaciones}
              style={styles.readerCancelButton}
            >
              <Text style={styles.readerCancelButtonText}>Cancelar recomendaciones</Text>
            </TouchableOpacity>
          </View>
        )}
        {recommendationMessage.length > 0 && (
          <Text style={styles.recommendationMessage}>{recommendationMessage}</Text>
        )}
        {readerMessage.length > 0 && (
          <Text style={styles.readerMessage}>{readerMessage}</Text>
        )}
        {readerOpening && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={cancelReaderOpen}
            style={styles.readerCancelButton}
          >
            <Text style={styles.readerCancelButtonText}>Cancelar apertura</Text>
          </TouchableOpacity>
        )}
        {resumeRecommendationInContinuity && recommendationPresentation?.display.status === 'selection-required' && (
          <View style={styles.recommendationSelection}>
            <Text style={styles.recommendationItemText}>{recommendationPresentation.display.heading}</Text>
            <Text style={styles.recommendationItemMeta}>{recommendationPresentation.display.detail}</Text>
            {recommendationPresentation.display.choices.map(choice => (
              <TouchableOpacity
                key={choice.sourceId}
                accessibilityRole="button"
                accessibilityLabel={`Reanudar ${choice.title}, capítulo ${choice.currentChapter}`}
                disabled={cargandoRecomendaciones}
                onPress={() => { void cargarRecomendaciones(choice.sourceId); }}
                style={[styles.recommendationChoice, cargandoRecomendaciones && styles.disabledButton]}
              >
                <Text style={styles.recommendationItemText}>
                  {choice.title} · capítulo actual {choice.currentChapter}
                </Text>
                <Text style={styles.recommendationItemMeta}>{choice.detail}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {resumeRecommendationInContinuity && recommendationPresentation?.display.status === 'ready' && recommendationPresentation.display.items.map(item => (
          <View key={item.sourceId} style={styles.recommendationItem}>
            <Text style={styles.recommendationItemText}>{item.heading}</Text>
            <Text style={styles.recommendationItemMeta}>{item.detail}</Text>
            <Text style={styles.recommendationTarget}>
              {item.navigation === 'catalog-only'
                ? 'Solo catálogo · no existe un destino por capítulo verificado.'
                : describeRecommendationNavigationForDisplay(item.sourceId)}
            </Text>
            {item.navigation === 'verified' && readerPortState?.workId === item.sourceId && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${item.heading} en el lector EPUB local`}
                disabled={readerOpening}
                onPress={() => openRecommendationFromDisplay(item.sourceId)}
                style={[styles.readerOpenButton, readerOpening && styles.disabledButton]}
              >
                <Text style={styles.readerOpenButtonText}>
                  {readerOpening ? 'Abriendo…' : 'Abrir capítulo en lector'}
                </Text>
              </TouchableOpacity>
            )}
            {item.navigation === 'verified' && readerPortState?.workId !== item.sourceId && (
              <Text style={styles.readerHint}>
                Importa y verifica la edición EPUB de esta obra para abrir el capítulo localmente.
              </Text>
            )}
            {item.navigation === 'cursor-only' && (
              <Text style={styles.readerHint}>
                El cursor está verificado, pero esta edición no tiene un localizador de capítulo aprobado para apertura.
              </Text>
            )}
          </View>
        ))}
      </View>


      <View style={styles.curatedPathPanel}>
        <Text style={styles.recommendationTitle}>ITINERARIOS EDITORIALES DEL COSMERE</Text>
        <Text style={styles.recommendationNote}>
          Solo se mostrarán rutas con dos revisiones independientes, evidencias firmadas y dependencias compatibles con tu progreso.
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Consultar itinerarios editoriales seguros"
          accessibilityState={{
            disabled: !trustedCuratedPathRecommendationPort ||
              progresoPersistenciaEstado !== 'ready' ||
              curatedPathLoading,
          }}
          disabled={!trustedCuratedPathRecommendationPort ||
            progresoPersistenciaEstado !== 'ready' ||
            curatedPathLoading}
          onPress={() => { void cargarItinerariosCurados(); }}
          style={[
            styles.recommendationButton,
            (!trustedCuratedPathRecommendationPort ||
              progresoPersistenciaEstado !== 'ready' ||
              curatedPathLoading) && styles.disabledButton,
          ]}
        >
          <Text style={styles.recommendationButtonText}>
            {curatedPathLoading ? 'Verificando…' : 'Consultar rutas aprobadas'}
          </Text>
        </TouchableOpacity>
        {!trustedCuratedPathRecommendationPort && (
          <Text style={styles.recommendationMessage}>
            Itinerarios no disponibles: falta conectar la autoridad editorial de rutas. No se utilizará el orden de la bibliografía como sustituto.
          </Text>
        )}
        {curatedPathMessage.length > 0 && (
          <Text style={styles.recommendationMessage}>{curatedPathMessage}</Text>
        )}
        {curatedPathLoading && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <ActivityIndicator color="#818cf8" style={{ marginRight: 10 }} />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancelar consulta de itinerarios"
              onPress={cancelarItinerariosCurados}
              style={styles.readerCancelButton}
            >
              <Text style={styles.readerCancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        )}
        {curatedPathInContinuity && curatedPathProjection?.status === 'withheld' && (
          <Text style={styles.recommendationNote}>
            {curatedPathProjection.text}
          </Text>
        )}
        {curatedPathInContinuity &&
          rankedCuratedPathProjection?.status === 'ready' &&
          rankedCuratedPathProjection.items.map(item => (
            <View key={item.key} style={styles.curatedPathItem}>
              <Text style={styles.recommendationItemText}>{item.workTitle}</Text>
              <Text style={styles.recommendationItemMeta}>{item.pathTitle}</Text>
              <Text style={styles.bubbleText}>{item.whyNow}</Text>
              <Text style={styles.recommendationNote}>
                Selección manual requerida en Atlas. Esta recomendación no abre capítulos ni modifica el progreso.
              </Text>
            </View>
          ))}
        {curatedPathInContinuity &&
          rankedCuratedPathProjection?.status === 'withheld' && (
            <Text style={styles.recommendationMessage}>
              No se han podido aplicar las preferencias. Se han ocultado las recomendaciones de esta vista.
            </Text>
          )}
      </View>

      <View style={styles.answerScopePanel}>
        <Text style={styles.recommendationTitle}>ÁMBITO DE RESPUESTA NARRATIVA</Text>
        <Text style={styles.recommendationNote}>
          Limita las evidencias por obra. Elegir un libro no desbloquea capítulos; cada fuente sigue su propio progreso.
        </Text>
        <View style={styles.answerScopeModeRow}>
          {([
            { value: 'automatic', label: 'Automático' },
            { value: 'single-work', label: 'Una obra' },
            { value: 'cross-work', label: 'Comparar 2–4' },
          ] as const).map(option => {
            const selected = answerScopeMode === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: cargando }}
                disabled={cargando}
                onPress={() => changeAnswerScopeMode(option.value)}
                style={[
                  styles.answerScopeMode,
                  selected && styles.answerScopeModeSelected,
                  cargando && styles.disabledButton,
                ]}
              >
                <Text style={[styles.topicChipText, selected && styles.topicChipTextSelected]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {answerScopeMode !== 'automatic' && (
          <View>
            <Text style={styles.answerScopeHint}>
              {answerScopeMode === 'single-work'
                ? 'Selecciona una obra del catálogo:'
                : `Obras seleccionadas: ${answerScopeBookIds.length}/4`}
            </Text>
            <ScrollView
              style={styles.answerScopeScroll}
              contentContainerStyle={styles.topicChipRow}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              {HOID_SOURCE_BIBLIOGRAPHY.map(work => {
                const selected = answerScopeBookIds.includes(work.id);
                const atLimit = answerScopeMode === 'cross-work' && answerScopeBookIds.length >= 4 && !selected;
                const disabled = cargando || atLimit;
                return (
                  <TouchableOpacity
                    key={work.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled }}
                    accessibilityLabel={`${selected ? 'Quitar' : 'Seleccionar'} ${work.title} para el ámbito narrativo`}
                    disabled={disabled}
                    onPress={() => toggleAnswerScopeBook(work.id)}
                    style={[
                      styles.topicChip,
                      selected && styles.topicChipSelected,
                      disabled && styles.disabledButton,
                    ]}
                  >
                    <Text style={[styles.topicChipText, selected && styles.topicChipTextSelected]}>
                      {work.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
        <Text style={styles.answerScopeMessage}>{answerScopeMessage}</Text>
        {activeConversationScopeBinding && (
          <Text style={styles.recommendationNote}>
            Ámbito de conversación: {activeConversationScopeBinding.works.map(work => {
              const title = HOID_SOURCE_BIBLIOGRAPHY.find(item => item.id === work.bookId)?.title ?? 'Obra verificada';
              return `${title} · capítulos ${work.chapters.join(', ')}`;
            }).join('; ')} (capítulos citados en la última respuesta). El progreso actual sigue limitando cada obra.
          </Text>
        )}
        <TouchableOpacity
          style={styles.scopeResetButton}
          onPress={() => resetConversationForAnswerScopeChange()}
          accessibilityRole="button"
          accessibilityLabel="Iniciar un tema nuevo y reiniciar el ámbito conversacional"
        >
          <Text style={styles.scopeResetButtonText}>Nuevo tema</Text>
        </TouchableOpacity>
        <Text style={styles.recommendationNote}>
          Este ámbito solo afecta a explicaciones narrativas; el progreso y las recomendaciones de catálogo mantienen sus propios contratos.
        </Text>
      </View>

      {trustedReadingContext && (
        <View style={styles.answerScopePanel}>
          <Text style={styles.recommendationTitle}>CONTEXTO EXACT-UNIT DE LA ÚLTIMA RESPUESTA</Text>
          {trustedReadingContext.positions.map(position => (
            <View key={position.bookId} style={{ marginTop: 8 }}>
              <Text style={styles.recommendationItemText}>{position.title}</Text>
              {position.status === 'in-progress' ? (
                <>
                  <Text style={styles.recommendationItemMeta}>
                    {position.currentUnit.labelAmbiguous
                      ? `Capítulo ${position.currentUnit.chapterNumber} · entrada ${position.currentUnit.ordinal} del índice`
                      : `Capítulo ${position.currentUnit.chapterNumber}`}
                  </Text>
                  <Text style={styles.recommendationNote}>
                    {position.completedThroughOrdinal === null
                      ? 'No hay unidades anteriores registradas como completadas.'
                      : `Progreso confirmado hasta la unidad ordinal ${position.completedThroughOrdinal}.`}
                    {' '}La unidad actual (ordinal {position.currentUnit.ordinal}) sigue siendo el siguiente límite de lectura.
                  </Text>
                </>
              ) : (
                <Text style={styles.recommendationNote}>La obra está marcada como completada en el progreso guardado.</Text>
              )}
            </View>
          ))}
          <Text style={styles.recommendationNote}>
            Proyección local de metadatos de lectura. No concede permisos ni desbloquea afirmaciones narrativas.
          </Text>
        </View>
      )}

      <View style={styles.topicInterestPanel}>
        <Text style={styles.recommendationTitle}>TEMAS QUE TE INTERESAN</Text>
        <Text style={styles.recommendationNote}>
          Selección explícita y temporal. Los resultados narrativos permanecerán cerrados hasta disponer de presentación firmada.
        </Text>
        <View style={styles.topicChipRow}>
          {HOID_TOPIC_TAXONOMY.map(topic => {
            const selected = selectedTopicIds.includes(topic.id);
            return (
              <TouchableOpacity
                key={topic.id}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: cargandoRecomendaciones }}
                disabled={cargandoRecomendaciones}
                onPress={() => toggleTopicInterest(topic.id)}
                style={[styles.topicChip, selected && styles.topicChipSelected, cargandoRecomendaciones && styles.disabledButton]}
              >
                <Text style={[styles.topicChipText, selected && styles.topicChipTextSelected]}>
                  {topic.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={progresoPersistenciaEstado !== 'ready' || cargandoRecomendaciones || !topicInterestGateway || !topicRecommendationsTrustReady}
          style={[
            styles.recommendationButton,
            (progresoPersistenciaEstado !== 'ready' || cargandoRecomendaciones || !topicInterestGateway || !topicRecommendationsTrustReady) && styles.disabledButton,
          ]}
          onPress={cargarRecomendacionesTematicas}
        >
          <Text style={styles.recommendationButtonText}>Buscar por temas seleccionados</Text>
        </TouchableOpacity>
        {topicRecommendationMessage.length > 0 && (
          <Text style={styles.recommendationMessage}>{topicRecommendationMessage}</Text>
        )}
        {topicRecommendationInContinuity && topicRecommendations?.status === 'ready' && topicRecommendations.display.map(item => (
          <View key={item.sourceId} style={styles.topicRecommendationItem}>
            <Text style={styles.recommendationItemText}>{item.title}</Text>
            {item.matches.map(match => (
              <View key={match.key} style={styles.provenanceSegment}>
                <Text style={styles.recommendationItemMeta}>
                  {match.topicLabel} · {match.dimensionLabel}
                </Text>
                <Text style={styles.bubbleText}>{match.reasonText}</Text>
                {match.citations.map((citation, citationIndex) => (
                  <Text key={citation.sourceBookId + ':' + citation.chapter + ':' + citationIndex} style={styles.citationText}>
                    {formatHoidCitationLocation(citation.title, citation.chapter, citation.chapterOrdinal, citation.chapterLabelAmbiguous)}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ))}
      </View>

      <FlatList
        data={visibleMessages}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.chatList}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.emisor === 'usuario' ? styles.userBubble : styles.hoidBubble]}>
            <Text style={styles.bubbleAuthor}>{item.emisor === 'usuario' ? 'TÚ' : 'HOID'}</Text>
            {item.turnEnvelope?.answer.crossBookEvidence && (
              <View style={styles.citationBlock}>
                <Text style={styles.citationHeading}>
                  EVIDENCIA TRANSVERSAL · {item.turnEnvelope?.answer.crossBookEvidence.workCount} OBRAS
                </Text>
                {item.turnEnvelope?.answer.crossBookEvidence.works.map(work => (
                  <Text key={work.sourceBookId} style={styles.citationText}>
                    {work.title} · capítulos {work.chapters.join(', ')}
                  </Text>
                ))}
              </View>
            )}
            {(() => {
              const answer = item.turnEnvelope?.answer;
              if (!answer) return null;
              const guide = projectHoidEpistemicGuideForDisplay(answer);
              if (!guide) return null;
              return (
                <View style={styles.epistemicGuidePanel}>
                  <Text style={styles.epistemicGuideHeading}>{guide.heading}</Text>
                  {guide.rows.map(row => (
                    <View key={row.kind} style={styles.epistemicGuideRow}>
                      <Text style={styles.epistemicGuideLabel}>{row.label} · {row.count}</Text>
                      <Text style={styles.epistemicGuideText}>{row.explanation}</Text>
                    </View>
                  ))}
                  <Text style={styles.epistemicGuideNote}>{guide.note}</Text>
                </View>
              );
            })()}
            {item.turnEnvelope?.answer.segments && item.turnEnvelope?.answer.layout ? (
              <View>
                {item.turnEnvelope?.answer.segments.map((segmento, index) => (
                  <View key={segmento.claimId} style={styles.provenanceSegment}>
                    {item.turnEnvelope?.answer.layout === 'grouped' && index % 3 === 0 && (
                      <Text style={styles.provenanceHeading}>Bloque {Math.floor(index / 3) + 1}</Text>
                    )}
                    {segmento.epistemicLabel && (
                      <Text style={styles.recommendationItemMeta}>{segmento.epistemicLabel}</Text>
                    )}
                    <Text style={styles.bubbleText}>
                      {item.turnEnvelope?.answer.layout === 'numbered' ? `${index + 1}. ` : item.turnEnvelope?.answer.layout === 'grouped' ? '• ' : ''}
                      {segmento.text}
                    </Text>
                    <View style={styles.segmentCitationBlock}>
                      <Text style={styles.citationHeading}>
                        {labelHoidSegmentCitationHeading(segmento.epistemicKind)}
                      </Text>
                      {(() => {
                        const trace = item.turnEnvelope?.answer.crossBookEvidence?.segments.find(
                          entry => entry.claimId === segmento.claimId,
                        );
                        return trace
                          ? trace.works.map(work => (
                              <Text key={work.sourceBookId} style={styles.citationText}>
                                {work.title} · capítulos {work.chapters.join(', ')}
                              </Text>
                            ))
                          : segmento.citations.map((cita, citationIndex) => (
                              <Text key={`${cita.sourceBookId}:${cita.chapter}:${citationIndex}`} style={styles.citationText}>
                                {formatHoidCitationLocation(cita.title, cita.chapter, cita.chapterOrdinal, cita.chapterLabelAmbiguous)}
                              </Text>
                            ));
                      })()}
                    </View>
                  </View>
                ))}
              </View>
            ) : item.turnEnvelope?.answer ? (
              <View>
                <Text style={styles.bubbleText}>{item.turnEnvelope?.answer.displayText}</Text>
                <View style={styles.segmentCitationBlock}>
                  <Text style={styles.citationHeading}>FUENTES DE LA RESPUESTA</Text>
                  {item.turnEnvelope?.answer.citations.map((citation, index) => (
                    <Text key={`${citation.sourceBookId}:${citation.chapterOrdinal}:${index}`} style={styles.citationText}>
                      {formatHoidCitationLocation(citation.title, citation.chapter, citation.chapterOrdinal, citation.chapterLabelAmbiguous)}
                    </Text>
                  ))}
                </View>
              </View>
            ) : (
              <Text style={styles.bubbleText}>{item.texto}</Text>
            )}
            {item.turnEnvelope?.followUpQuestions && item.turnEnvelope?.followUpQuestions.length > 0 && (
              <View style={styles.citationBlock}>
                <Text style={styles.citationHeading}>PREGUNTAS DE SEGUIMIENTO DISPONIBLES</Text>
                {item.turnEnvelope?.followUpQuestions.map((suggestion, suggestionIndex) => (
                  <View key={suggestion.dimension + ':' + suggestionIndex} style={{ marginBottom: 10 }}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Preparar pregunta para Hoid: ${suggestion.question}`}
                      accessibilityHint="Rellena el cuadro de texto sin enviar la pregunta."
                      disabled={cargando || progresoPersistenciaEstado !== 'ready'}
                      onPress={() => {
                        const draft = resolveHoidConversationFollowUpDraft(
                          item.turnEnvelope,
                          suggestion,
                          !cargando && progresoPersistenciaEstado === 'ready',
                        );
                        if (draft !== null) setInput(draft);
                      }}
                      style={[
                        styles.followUpSuggestion,
                        (cargando || progresoPersistenciaEstado !== 'ready') && styles.disabledButton,
                      ]}
                    >
                      <Text style={styles.followUpSuggestionText}>{suggestion.question}</Text>
                      <Text style={styles.followUpSuggestionHint}>PREPARAR PREGUNTA</Text>
                    </TouchableOpacity>
                    {suggestion.citations.map((citation, citationIndex) => (
                      <Text
                        key={citation.sourceBookId + ':' + citation.chapter + ':' + citationIndex}
                        style={styles.citationText}
                      >
                        {formatHoidCitationLocation(
                          citation.title,
                          citation.chapter,
                          citation.chapterOrdinal,
                          citation.chapterLabelAmbiguous,
                        )}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            )}
            {item.turnEnvelope?.investigationContext?.links && item.turnEnvelope?.investigationContext?.links.length > 0 && (
              <View style={styles.citationBlock}>
                <Text style={styles.citationHeading}>CONEXIONES ENTRE INVESTIGACIONES</Text>
                {item.turnEnvelope?.investigationContext?.links.map((link, linkIndex) => {
                  const contextIsCurrent = item.progressScope !== undefined &&
                    liveProgressScope !== null &&
                    item.progressScope.revision === liveProgressScope.revision &&
                    item.progressScope.fingerprint === liveProgressScope.fingerprint;
                  return (
                    <View key={link.leftLabel + ':' + link.rightLabel + ':' + linkIndex} style={{ marginBottom: 12 }}>
                      <Text style={styles.provenanceHeading}>
                        {link.leftLabel} ↔ {link.rightLabel}
                      </Text>
                      <Text style={styles.bubbleText}>{link.explanation}</Text>
                      {link.sources.map((source, sourceIndex) => (
                        <Text
                          key={source.bookId + ':' + source.chapter + ':' + source.role + ':' + sourceIndex}
                          style={styles.citationText}
                        >
                          {source.bookTitle} · capítulo {source.chapter} · {source.role === 'relationship' ? 'evidencia de relación' : 'evidencia del nombre'}
                        </Text>
                      ))}
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Preparar pregunta sobre la conexión entre ${link.leftLabel} y ${link.rightLabel}`}
                        accessibilityHint="Rellena el cuadro de texto sin enviar la pregunta."
                        disabled={!contextIsCurrent || cargando || progresoPersistenciaEstado !== 'ready'}
                        onPress={() => {
                          if (!contextIsCurrent || cargando || progresoPersistenciaEstado !== 'ready') return;
                          setInput(link.followUpQuestion);
                        }}
                        style={[
                          styles.followUpSuggestion,
                          (!contextIsCurrent || cargando || progresoPersistenciaEstado !== 'ready') && styles.disabledButton,
                        ]}
                      >
                        <Text style={styles.followUpSuggestionText}>{link.followUpQuestion}</Text>
                        <Text style={styles.followUpSuggestionHint}>PREPARAR PREGUNTA</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

          </View>
        )}
      />

      {cargando && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 8 }}>
          <ActivityIndicator color="#818cf8" style={{ marginRight: 12 }} />
          {canCancelAnswer && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancelar respuesta de Hoid"
              onPress={cancelarRespuesta}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#1e293b' }}
            >
              <Text style={{ color: '#e2e8f0', fontWeight: '600' }}>Cancelar</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.inputContainer}>
        <View style={styles.depthControlHeader}>
          <Text style={styles.depthLabel}>PROFUNDIDAD DE RESPUESTA</Text>
          <Text style={styles.depthNote}>La profundidad nunca desbloquea capítulos ni evidencias.</Text>
        </View>
        <View style={styles.depthOptions}>
          {([
            { value: 'brief', label: 'Breve' },
            { value: 'detailed', label: 'Detallada' },
            { value: 'comparative', label: 'Comparativa' },
          ] as const).map(option => {
            const selected = explanationDepth === option.value;
            const disabled = progresoPersistenciaEstado !== 'ready' || cargando;
            return (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => {
                  settleRecoveryForFreshReaderDecision();
                  setExplanationDepth(option.value);
                }}
                style={[
                  styles.depthOption,
                  selected && styles.depthOptionSelected,
                  disabled && styles.disabledButton,
                ]}
              >
                <Text style={[styles.depthOptionText, selected && styles.depthOptionTextSelected]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Pregúntale a Hoid..."
            placeholderTextColor="#64748b"
            value={input}
            editable={progresoPersistenciaEstado === 'ready'}
            onChangeText={setInput}
          />
          <TouchableOpacity disabled={progresoPersistenciaEstado !== 'ready' || cargando} style={[styles.sendButton, (progresoPersistenciaEstado !== 'ready' || cargando) && styles.disabledButton]} onPress={enviarMensaje}>
            <Text style={styles.sendButtonText}>➔</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#0f172a', borderBottomWidth: 1, borderColor: '#1e293b' },
  headerTitle: { color: '#f8fafc', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  headerSub: { color: '#818cf8', fontSize: 11, marginTop: 2 },
  recommendationPanel: { padding: 12, backgroundColor: '#101a2e', borderBottomWidth: 1, borderColor: '#1e293b' },
  readingFocusPanel: { padding: 12, backgroundColor: '#101827', borderBottomWidth: 1, borderColor: '#334155' },
  recoveryPanel: { padding: 12, backgroundColor: '#172033', borderBottomWidth: 1, borderColor: '#6366f1' },
  recoveryTitle: { color: '#e0e7ff', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  recoveryNote: { color: '#cbd5e1', fontSize: 11, lineHeight: 16, marginTop: 6 },
  recoveryActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  recoveryButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#3730a3' },
  recoveryButtonText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  recoveryDismissButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#64748b' },
  recoveryDismissButtonText: { color: '#cbd5e1', fontSize: 10, fontWeight: '700' },
  curatedPathPanel: { padding: 12, backgroundColor: '#101827', borderBottomWidth: 1, borderColor: '#334155' },
  curatedPathItem: { paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#334155', marginTop: 8 },
  recommendationHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recommendationTitle: { color: '#e2e8f0', fontSize: 11, fontWeight: '900', letterSpacing: 1.1 },
  recommendationNote: { color: '#94a3b8', fontSize: 10, marginTop: 3 },
  recommendationButton: { backgroundColor: '#312e81', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  recommendationButtonText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  recommendationMessage: { color: '#cbd5e1', fontSize: 11, lineHeight: 16, marginTop: 8 },
  answerScopePanel: { padding: 12, backgroundColor: '#111a2d', borderBottomWidth: 1, borderColor: '#334155' },
  answerScopeModeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  answerScopeMode: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14, borderWidth: 1, borderColor: '#475569', backgroundColor: '#111827' },
  answerScopeModeSelected: { borderColor: '#818cf8', backgroundColor: '#312e81' },
  answerScopeHint: { color: '#cbd5e1', fontSize: 10, marginTop: 10 },
  answerScopeScroll: { maxHeight: 142, marginTop: 4 },
  answerScopeMessage: { color: '#c7d2fe', fontSize: 10, lineHeight: 15, marginTop: 8 },
  scopeResetButton: { alignSelf: 'flex-start', marginTop: 7, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: '#64748b', backgroundColor: '#111827' },
  scopeResetButtonText: { color: '#c7d2fe', fontSize: 10, fontWeight: '700' },
  topicInterestPanel: { padding: 12, backgroundColor: '#0d1526', borderBottomWidth: 1, borderColor: '#1e293b' },
  topicChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9, marginBottom: 10 },
  topicChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#475569', backgroundColor: '#111827' },
  topicChipSelected: { borderColor: '#818cf8', backgroundColor: '#312e81' },
  topicChipText: { color: '#cbd5e1', fontSize: 10 },
  topicChipTextSelected: { color: '#ffffff', fontWeight: '700' },
  topicRecommendationItem: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#26344d', marginTop: 8 },
  recommendationItem: { paddingVertical: 7, borderTopWidth: 1, borderTopColor: '#26344d', marginTop: 7 },
  recommendationSelection: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#26344d' },
  recommendationChoice: { paddingVertical: 8, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#26344d', marginTop: 5, borderRadius: 8 },
  recommendationTarget: { color: '#a5b4fc', fontSize: 10, lineHeight: 15, marginTop: 5 },
  readerMessage: { color: '#86efac', fontSize: 10, lineHeight: 15, marginTop: 7 },
  readerOpenButton: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#14532d', borderWidth: 1, borderColor: '#4ade80' },
  readerOpenButtonText: { color: '#dcfce7', fontSize: 10, fontWeight: '800' },
  readerHint: { color: '#94a3b8', fontSize: 9, lineHeight: 14, marginTop: 6 },
  readerCancelButton: { alignSelf: 'flex-start', marginTop: 7, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#7f1d1d' },
  readerCancelButtonText: { color: '#fee2e2', fontSize: 9, fontWeight: '800' },
  recommendationItemText: { color: '#f8fafc', fontSize: 12, fontWeight: '700' },
  recommendationItemMeta: { color: '#94a3b8', fontSize: 10, marginTop: 2 },
  disabledButton: { opacity: 0.45 },
  chatList: { padding: 16, paddingBottom: 20 },
  bubble: { padding: 14, borderRadius: 14, marginBottom: 12, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#0284c7' },
  hoidBubble: { alignSelf: 'flex-start', backgroundColor: '#1e1b4b', borderWidth: 1, borderColor: '#4338ca' },
  bubbleAuthor: { fontSize: 9, fontWeight: '900', color: '#cbd5e1', marginBottom: 4 },
  bubbleText: { color: '#ffffff', fontSize: 13, lineHeight: 19 },
  epistemicGuidePanel: { marginTop: 10, padding: 9, borderRadius: 10, backgroundColor: '#111827', borderWidth: 1, borderColor: '#475569' },
  epistemicGuideHeading: { color: '#c7d2fe', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  epistemicGuideRow: { marginTop: 7 },
  epistemicGuideLabel: { color: '#e0e7ff', fontSize: 10, fontWeight: '800' },
  epistemicGuideText: { color: '#cbd5e1', fontSize: 10, lineHeight: 15, marginTop: 2 },
  epistemicGuideNote: { color: '#94a3b8', fontSize: 9, lineHeight: 14, marginTop: 8 },
  provenanceSegment: { marginTop: 8 },
  provenanceHeading: { color: '#a5b4fc', fontSize: 10, fontWeight: '800', marginBottom: 4 },
  segmentCitationBlock: { marginTop: 6, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#3730a3' },
  citationBlock: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#3730a3' },
  citationHeading: { color: '#a5b4fc', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  citationText: { color: '#c7d2fe', fontSize: 10, lineHeight: 15, marginTop: 3 },
  followUpSuggestion: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#6366f1', backgroundColor: '#171b3d', marginTop: 7 },
  followUpSuggestionText: { color: '#e0e7ff', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  followUpSuggestionHint: { color: '#a5b4fc', fontSize: 9, fontWeight: '800', letterSpacing: 0.7, marginTop: 5 },
  inputContainer: { flexDirection: 'column', padding: 12, backgroundColor: '#0f172a', borderTopWidth: 1, borderColor: '#1e293b' },
  depthControlHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  depthLabel: { color: '#c7d2fe', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  depthNote: { color: '#94a3b8', fontSize: 9 },
  depthOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7, marginBottom: 9 },
  depthOption: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#475569', backgroundColor: '#111827' },
  depthOptionSelected: { borderColor: '#818cf8', backgroundColor: '#312e81' },
  depthOptionText: { color: '#cbd5e1', fontSize: 10 },
  depthOptionTextSelected: { color: '#ffffff', fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, backgroundColor: '#090d16', color: '#ffffff', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#334155', fontSize: 13 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#4f46e5', justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  sendButtonText: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' }
});