/**
 * Legacy mobile chat is deliberately fail-closed until an authenticated Hoid
 * server gateway is configured. Client-owned reading flags and provider keys
 * must never authorize narrative answers.
 */
export function legacyChatDecision() {
  return Object.freeze({
    allowed: false,
    code: 'HOID_GATEWAY_NOT_CONFIGURED',
    message: 'Hoid todavía no está conectado al servicio seguro. Tu progreso de lectura no se utilizará para autorizar respuestas desde el dispositivo.'
  });
}
