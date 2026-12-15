export interface LegacyChatDecision {
  readonly allowed: false;
  readonly code: 'HOID_GATEWAY_NOT_CONFIGURED';
  readonly message: string;
}
export function legacyChatDecision(): LegacyChatDecision;
