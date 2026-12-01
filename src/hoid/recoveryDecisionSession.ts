/**
 * Ephemeral decision authority for one mounted Hoid recovery surface.
 *
 * A newer reader decision supersedes every pending load/resume operation.
 * Tickets are identity-branded in a private WeakMap and are never persisted.
 * Each ticket also owns a private-to-the-session cancellation controller;
 * consumers receive only its AbortSignal so shared session-operation guards
 * can settle promptly when recovery is superseded or the screen unmounts.
 */
export type HoidConversationRecoveryDecisionKind = "load" | "resume";

export type HoidConversationRecoveryDecisionTicket = Readonly<{
  generation: number;
  kind: HoidConversationRecoveryDecisionKind;
  signal: AbortSignal;
}>;

export type HoidConversationRecoveryDecisionSession = Readonly<{
  begin(kind: HoidConversationRecoveryDecisionKind): HoidConversationRecoveryDecisionTicket;
  invalidate(): number;
  isCurrent(ticket: unknown): boolean;
  currentGeneration(): number;
}>;

type TicketRecord = Readonly<{
  owner: object;
  generation: number;
  kind: HoidConversationRecoveryDecisionKind;
  signal: AbortSignal;
}>;

const ticketRecords = new WeakMap<object, TicketRecord>();

function nextGeneration(current: number): number {
  if (current >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Hoid recovery decision generation exhausted");
  }
  return current + 1;
}

/**
 * Create a mount-local generation authority.
 *
 * begin() aborts and supersedes the previously active operation. invalidate()
 * revokes every outstanding ticket and aborts its signal immediately.
 * isCurrent() accepts only the exact, non-aborted ticket object issued by this
 * session, not a structurally equivalent object.
 */
export function createHoidConversationRecoveryDecisionSession():
HoidConversationRecoveryDecisionSession {
  const owner = Object.freeze({});
  let generation = 0;
  let activeTicket: HoidConversationRecoveryDecisionTicket | null = null;
  let activeController: AbortController | null = null;

  const abortActive = (): void => {
    const controller = activeController;
    activeController = null;
    activeTicket = null;
    controller?.abort();
  };

  return Object.freeze({
    begin(kind: HoidConversationRecoveryDecisionKind) {
      if (kind !== "load" && kind !== "resume") {
        throw new TypeError("Unsupported Hoid recovery decision kind");
      }

      const next = nextGeneration(generation);
      abortActive();
      generation = next;

      const controller = new AbortController();
      const ticket = Object.freeze({ generation, kind, signal: controller.signal });
      ticketRecords.set(ticket, Object.freeze({
        owner,
        generation,
        kind,
        signal: controller.signal,
      }));
      activeTicket = ticket;
      activeController = controller;
      return ticket;
    },

    invalidate() {
      const next = nextGeneration(generation);
      abortActive();
      generation = next;
      return generation;
    },

    isCurrent(ticket: unknown) {
      if (ticket === null || typeof ticket !== "object") return false;
      const record = ticketRecords.get(ticket);
      return record !== undefined &&
        record.owner === owner &&
        record.generation === generation &&
        record.kind === activeTicket?.kind &&
        activeTicket === ticket &&
        record.signal.aborted === false;
    },

    currentGeneration() {
      return generation;
    },
  });
}
