/**
 * Provider-neutral client gateway.
 * The client sends only the question. Identity, progress, edition and spoiler
 * authorization must be derived and enforced by the trusted server.
 */
export class HoidGatewayError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "HoidGatewayError";
    this.code = code;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function askHoid({
  message,
  endpoint,
  accessToken,
  fetchImpl = globalThis.fetch,
}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new HoidGatewayError("INVALID_MESSAGE", "Escribe una pregunta antes de continuar.");
  }
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint)) {
    throw new HoidGatewayError("BACKEND_NOT_CONFIGURED", "Hoid necesita un servidor seguro configurado. No se enviará la pregunta a un proveedor desde el dispositivo.");
  }
  if (typeof accessToken !== "string" || !accessToken.trim()) {
    throw new HoidGatewayError("AUTH_REQUIRED", "Inicia sesión para que Hoid pueda consultar tu progreso de lectura de forma fiable.");
  }
  if (typeof fetchImpl !== "function") {
    throw new HoidGatewayError("NETWORK_UNAVAILABLE", "No hay conexión disponible con el servidor de Hoid.");
  }

  let response;
  try {
    response = await fetchImpl(endpoint.replace(/\/$/, "") + "/v1/hoid/answers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + accessToken,
      },
      // Never send client-asserted progress or provider credentials.
      body: JSON.stringify({ message: message.trim() }),
    });
  } catch {
    throw new HoidGatewayError("NETWORK_ERROR", "No se pudo contactar con el servidor seguro de Hoid.");
  }

  if (!response || !response.ok) {
    throw new HoidGatewayError("SERVER_REJECTED", "El servidor no ha autorizado esta respuesta. No se mostrará una respuesta alternativa sin verificar.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new HoidGatewayError("INVALID_RESPONSE", "El servidor de Hoid devolvió una respuesta ilegible.");
  }

  if (!isRecord(payload) || typeof payload.answer !== "string" ||
      !Array.isArray(payload.citations) ||
      typeof payload.progressRevision !== "string" ||
      payload.spoilerAuthorization !== "passed") {
    throw new HoidGatewayError("UNVERIFIED_RESPONSE", "La respuesta no incluye las garantías obligatorias de progreso, evidencias y autorización antiespoilers.");
  }

  return Object.freeze({
    answer: payload.answer,
    citations: Object.freeze(payload.citations.slice()),
    progressRevision: payload.progressRevision,
  });
}
