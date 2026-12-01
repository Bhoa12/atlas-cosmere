import { awaitHoidOperationWithSignal } from './abortableOperation';
import { validProviderText } from './providerOutput';
import { validHoidQuestion } from './requestValidation';
import { HoidKnowledgeCatalog } from './catalog';
import { authorizeHoidContext } from './contextPolicy';
import {
  authorizeHoidCatalogAliasMentions,
  sameHoidAliasProgressWitness,
  type HoidAliasDisclosurePort,
  type HoidAliasDisclosureProgressWitness,
} from "./aliasDisclosureBoundary";
import { buildAuthorizedKnowledgeContext } from './authorizedKnowledgeContext';
import { snapshotProviderRequest } from './providerRequestSnapshot';
import { invokeWithProviderDeadline } from './providerTimeout';
import { guardQuestion, redactProviderAnswer } from './spoilerGuard';
import { HoidAnswer, HoidAnswerCallOptions, HoidAnswerRequest, HoidProvider } from './types';
import { validEditionBoundReadingPositions } from './editionProgressValidation';

export const DEFAULT_PROVIDER_TIMEOUT_MS = 10_000;

function cancelledAnswer(): HoidAnswer {
  return {
    blocked: false,
    reason: 'request-cancelled',
    text: 'Consulta cancelada. Hoid ha descartado cualquier resultado parcial o tardío.',
  };
}

export class HoidService {
  constructor(
    private readonly provider?: HoidProvider,
    private readonly providerTimeoutMs = DEFAULT_PROVIDER_TIMEOUT_MS,
    private readonly catalog?: HoidKnowledgeCatalog,
    private readonly aliasDisclosurePort?: HoidAliasDisclosurePort,
  ) {}

  async answer(request: HoidAnswerRequest, options?: HoidAnswerCallOptions): Promise<HoidAnswer> {
    const callerSignal = options?.signal;
    if (callerSignal?.aborted) return cancelledAnswer();

    if (request === null || typeof request !== 'object' || Array.isArray(request)) {
      return {
        blocked: true,
        reason: 'input-invalid',
        text: 'La solicitud contiene datos de entrada no válidos. Hoid no los interpretará ni los enviará a ninguna fuente externa.'
      };
    }

    const question = validHoidQuestion(request.question);
    const reading = validEditionBoundReadingPositions(request.reading);
    if (question === null || reading === null) {
      return {
        blocked: true,
        reason: 'input-invalid',
        text: 'La pregunta o el progreso de lectura no pueden procesarse de forma segura. Hoid no enviará datos ambiguos a ninguna fuente externa.'
      };
    }

    const normalizedRequest: HoidAnswerRequest = { ...request, question, reading };
    const blocked = guardQuestion(normalizedRequest);
    if (blocked) return blocked;
    const progressSnapshot = snapshotProviderRequest(normalizedRequest);

    let progressWitness: HoidAliasDisclosureProgressWitness | null = null;
    if (this.catalog) {
      let contextDecision: Awaited<ReturnType<typeof authorizeHoidContext>>;
      try {
        contextDecision = await awaitHoidOperationWithSignal(
          () => authorizeHoidContext(progressSnapshot, this.catalog!, this.aliasDisclosurePort),
          callerSignal,
        );
      } catch {
        return callerSignal?.aborted
          ? cancelledAnswer()
          : {
              blocked: false,
              reason: 'provider-unavailable',
              text: 'No se pudo verificar el contexto editorial. Hoid no inventará una respuesta.',
            };
      }
      if (callerSignal?.aborted) return cancelledAnswer();
      if (!contextDecision.allowed) {
        return {
          blocked: true,
          reason: 'reading-position',
          text: 'Esa pregunta podría revelar información que todavía no has alcanzado. Cuando avances en la lectura, Hoid podrá explicarla con seguridad.'
        };
      }
      progressWitness = contextDecision.progressWitness;
    }

    if (callerSignal?.aborted) return cancelledAnswer();
    if (!this.provider) {
      return {
        blocked: false,
        reason: 'provider-unavailable',
        text: 'No hay una fuente de IA configurada para responder con seguridad. Atlas no enviará esta pregunta a ningún servicio externo hasta que exista una integración verificada.'
      };
    }

    try {
      const providerRequest = snapshotProviderRequest({
        ...progressSnapshot,
        ...(this.catalog ? { knowledgeContext: buildAuthorizedKnowledgeContext(this.catalog, progressSnapshot.reading) } : {}),
      }, { includeAuthorizedKnowledgeContext: true });
      const invocation = await invokeWithProviderDeadline(
        signal => this.provider!.answer(providerRequest, Object.freeze({ signal })),
        this.providerTimeoutMs,
        callerSignal,
      );
      if (invocation.status === "aborted") return cancelledAnswer();
      if (invocation.status !== "completed") {
        return {
          blocked: false,
          reason: 'provider-unavailable',
          text: 'La fuente de conocimiento no está disponible en este momento. No inventaré una respuesta ni expondré tu pregunta a otro servicio.'
        };
      }
      const rawAnswer: unknown = invocation.value;
      if (rawAnswer === null) {
        return {
          blocked: false,
          reason: 'provider-unavailable',
          text: 'La fuente de conocimiento no está disponible en este momento. No inventaré una respuesta ni expondré tu pregunta a otro servicio.'
        };
      }

      if (callerSignal?.aborted) return cancelledAnswer();
      const answer = validProviderText(rawAnswer);
      if (answer === null) {
        return {
          blocked: true,
          reason: 'provider-output',
          text: 'La respuesta recibida no puede validarse de forma segura. No mostraré contenido incompleto o inesperado.'
        };
      }

      if (this.catalog) {
        if (this.catalog.lockedMatches(answer, progressSnapshot.reading).length > 0) {
          return {
            blocked: true,
            reason: 'provider-output',
            text: 'La respuesta podría revelar información que todavía no has alcanzado. Prefiero mantener ese misterio sellado hasta que avances en la lectura.'
          };
        }
        const aliasDecision = await awaitHoidOperationWithSignal(
          () => authorizeHoidCatalogAliasMentions(
            answer,
            progressSnapshot.reading,
            this.catalog!,
            this.aliasDisclosurePort,
          ),
          callerSignal,
        );
        if (callerSignal?.aborted) return cancelledAnswer();
        if (aliasDecision.status !== "allowed" ||
          !sameHoidAliasProgressWitness(progressWitness, aliasDecision.progressWitness)) {
          return {
            blocked: true,
            reason: 'provider-output',
            text: 'La respuesta contiene un nombre o una autorización de progreso que no coincide con la revisión utilizada al iniciar la consulta.'
          };
        }
      }

      if (callerSignal?.aborted) return cancelledAnswer();
      return redactProviderAnswer(answer, progressSnapshot);
    } catch {
      return callerSignal?.aborted
        ? cancelledAnswer()
        : {
            blocked: false,
            reason: 'provider-unavailable',
            text: 'La fuente de conocimiento no está disponible en este momento. Hoid no inventará una respuesta.'
          };
    }
  }
}
