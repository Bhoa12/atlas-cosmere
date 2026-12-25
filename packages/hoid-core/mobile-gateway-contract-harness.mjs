/**
 * Static audit of separate mobile Hoid proposals.
 * This intentionally imports no code from unmerged PR branches.
 */
const freeze = value => Object.freeze(value);
export const MOBILE_CANDIDATES = freeze({
  failClosed: freeze({
    pr: 683,
    head: "261e519603b4539a43278acfa460171d46bf0a00",
    request: null,
    tokenSource: null,
    response: null,
    behavior: "abstain"
  }),
  injectedGateway: freeze({
    pr: 638,
    head: "bcb661b57537499cd85e37fed434fa201a6466a5",
    request: freeze({ bodyKeys: freeze(["question"]), tokenSource: "injected-getAccessToken" }),
    response: freeze(["status", "answerId", "text", "policyVersion"]),
    behavior: "gateway-client"
  }),
  screenWiredGateway: freeze({
    pr: 759,
    head: "79dc26e5b769ed2bbe89a97a36a106092c8600d9",
    request: freeze({ bodyKeys: freeze(["message"]), tokenSource: "global-runtime-token" }),
    response: freeze(["answer", "citations", "progressRevision", "spoilerAuthorization"]),
    behavior: "screen-wired-client"
  })
});

export function compareMobileGatewayContracts(left, right) {
  const requestCompatible =
    JSON.stringify(left.request?.bodyKeys ?? null) === JSON.stringify(right.request?.bodyKeys ?? null) &&
    (left.request?.tokenSource ?? null) === (right.request?.tokenSource ?? null);
  const responseCompatible =
    JSON.stringify(left.response ?? null) === JSON.stringify(right.response ?? null);
  return freeze({
    requestCompatible,
    responseCompatible,
    compatible: requestCompatible && responseCompatible
  });
}
