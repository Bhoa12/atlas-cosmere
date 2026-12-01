import { awaitHoidSessionOperation } from "./sessionOperation";
import type {
  HoidConversationTurnSession,
  HoidConversationTurnTicket,
} from "./conversationTurnSession";

/**
 * Compatibility wrapper for screen-owned conversation turns.
 *
 * The shared session boundary also supports recommendation request sessions,
 * so both user-facing workflows use the same exact-ticket and AbortSignal
 * semantics.
 */
export function awaitHoidConversationTurnOperation<T>(
  session: Pick<HoidConversationTurnSession, "isCurrent">,
  ticket: HoidConversationTurnTicket,
  operation: () => T | PromiseLike<T>,
): Promise<T> {
  return awaitHoidSessionOperation(session, ticket, operation);
}
