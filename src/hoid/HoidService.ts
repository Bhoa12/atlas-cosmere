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
import { HoidAnswer, HoidAnswerRequest, HoidProvider } from './types';
import { validEditionBoundReadingPositions } from './editionProgressValidation';

export const DEFAULT_PROVIDER_TIMEOUT_MS = 10_000;

export class HoidService {
  constructor(
    private readonly provider?: HoidProvider,
    private readonly providerTimeoutMs = DEFAULT_PROVIDER_TIMEOUT_MS,
    private readonly catalog?: HoidKnowledgeCatalog,
    private readonly aliasDisclosurePort?: HoidAliasDisclosurePort,
  ) {}

  async answer(request: HoidAnswerRequest): Promise<HoidAnswer> {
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
      const contextDecision = await authorizeHoidContext(progressSnapshot, this.catalog, this.aliasDisclosurePort);
      if (!contextDecision.allowed) {
        return {
          blocked: true,
          reason: 'reading-position',
          text: 'Esa pregunta podría revelar información que todavía no has alcanzado. Cuando avances en la lectura, Hoid podrá explicarla con seguridad.'
        };
      }
      progressWitness = contextDecision.progressWitness;
    }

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
      );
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
        const aliasDecision = await authorizeHoidCatalogAliasMentions(
          answer,
          progressSnapshot.reading,
          this.catalog,
          this.aliasDisclosurePort,
        );
        if (aliasDecision.status !== "allowed" ||
          !sameHoidAliasProgressWitness(progressWitness, aliasDecision.progressWitness)) {
          return {
            blocked: true,
            reason: 'provider-output',
            text: 'La respuesta contiene un nombre o una autorización de progreso que no coincide con la revisión utilizada al iniciar la consulta.'
          };
        }
      }

      return redactProviderAnswer(answer, progressSnapshot);
    } catch {
      return {
        blocked: false,
        reason: 'provider-unavailable',
        text: 'La fuente de conocimiento no está disponible en este momento. Hoid no inventará una respuesta.'
      };
    }
  }
}
