import { awaitHoidOperationWithSignal, HoidOperationCancelledError } from "./abortableOperation";
import type {
  HoidConversationTurnSession,
  HoidConversationTurnTicket,
} from "./conversationTurnSession";

/**
 * Await one screen-owned operation only while its exact conversation ticket
 * remains current. Cancellation and supersession settle the UI promptly even
 * when a local adapter or storage read does not cooperate with AbortSignal.
 *
 * The underlying promise remains observed by awaitHoidOperationWithSignal;
 * late values and rejections cannot re-enter the conversation commit path.
 */
export async function awaitHoidConversationTurnOperation<T>(
  session: Pick<HoidConversationTurnSession, "isCurrent">,
  ticket: HoidConversationTurnTicket,
  operation: () => T | PromiseLike<T>,
): Promise<T> {
  if (!session.isCurrent(ticket) || ticket.signal.aborted) {
    throw new HoidOperationCancelledError();
  }

  const result = await awaitHoidOperationWithSignal(operation, ticket.signal);

  if (!session.isCurrent(ticket) || ticket.signal.aborted) {
    throw new HoidOperationCancelledError();
  }

  return result;
}
