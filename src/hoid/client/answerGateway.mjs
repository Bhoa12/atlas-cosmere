const ABSTAIN = Object.freeze({ status: "abstain", code: "answer_unavailable" });

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function createHoidAnswerGateway({ endpoint, getAccessToken, fetchImpl }) {
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint)) {
    throw new TypeError("A trusted HTTPS Hoid API endpoint is required");
  }
  if (typeof getAccessToken !== "function" || typeof fetchImpl !== "function") {
    throw new TypeError("Authenticated session and fetch adapters are required");
  }

  return Object.freeze({
    async ask(question) {
      if (typeof question !== "string" || question.trim().length === 0 || question.length > 8000) {
        return ABSTAIN;
      }

      try {
        const token = await getAccessToken();
        if (typeof token !== "string" || token.length === 0) return ABSTAIN;

        const response = await fetchImpl(endpoint.replace(/\/$/, "") + "/v1/hoid/answers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({ question: question.trim() })
        });

        if (!response || response.status !== 200 || typeof response.json !== "function") return ABSTAIN;
        const payload = await response.json();

        // Only a server-confirmed publication is renderable. Client progress,
        // model output, and partial drafts are never accepted as authorization.
        if (!isRecord(payload) || payload.status !== "published" ||
            typeof payload.answerId !== "string" || payload.answerId.length === 0 ||
            typeof payload.text !== "string" || payload.text.length === 0 ||
            typeof payload.policyVersion !== "string" || payload.policyVersion.length === 0) {
          return ABSTAIN;
        }

        return Object.freeze({
          status: "published",
          answerId: payload.answerId,
          text: payload.text,
          policyVersion: payload.policyVersion
        });
      } catch {
        return ABSTAIN;
      }
    }
  });
}
