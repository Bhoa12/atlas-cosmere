/**
 * Ephemeral decision authority for one mounted Hoid recovery surface.
 *
 * A newer reader decision supersedes every pending load/resume operation.
 * Tickets are identity-branded in a private WeakMap and are never persisted.
 */
export type HoidConversationRecoveryDecisionKind = "load" | "resume";

export type HoidConversationRecoveryDecisionTicket = Readonly<{
  generation: number;
  kind: HoidConversationRecoveryDecisionKind;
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
 * begin() invalidates the previously active operation. invalidate() revokes
 * every outstanding ticket immediately. isCurrent() accepts only the exact
 * ticket object issued by this session, not a structurally equivalent object.
 */
export function createHoidConversationRecoveryDecisionSession():
HoidConversationRecoveryDecisionSession {
  const owner = Object.freeze({});
  let generation = 0;
  let activeTicket: HoidConversationRecoveryDecisionTicket | null = null;

  return Object.freeze({
    begin(kind: HoidConversationRecoveryDecisionKind) {
      if (kind !== "load" && kind !== "resume") {
        throw new TypeError("Unsupported Hoid recovery decision kind");
      }
      generation = nextGeneration(generation);
      const ticket = Object.freeze({ generation, kind });
      ticketRecords.set(ticket, Object.freeze({ owner, generation, kind }));
      activeTicket = ticket;
      return ticket;
    },

    invalidate() {
      generation = nextGeneration(generation);
      activeTicket = null;
      return generation;
    },

    isCurrent(ticket: unknown) {
      if (ticket === null || typeof ticket !== "object") return false;
      const record = ticketRecords.get(ticket);
      return record !== undefined &&
        record.owner === owner &&
        record.generation === generation &&
        record.kind === activeTicket?.kind &&
        activeTicket === ticket;
    },

    currentGeneration() {
      return generation;
    },
  });
}
