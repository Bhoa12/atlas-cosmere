export type HoidCitation = Readonly<{ sourceId: string; workId: string; editionId: string; unitId: string }>;
export class HoidGatewayError extends Error { code: string; }
export function askHoid(options: {
  message: string;
  endpoint?: string;
  accessToken?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<Readonly<{ answer: string; citations: readonly HoidCitation[]; progressRevision: string }>>;
