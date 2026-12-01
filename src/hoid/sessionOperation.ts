import {
  awaitHoidOperationWithSignal,
  HoidOperationCancelledError,
} from "./abortableOperation";

/** Minimal identity contract shared by screen-owned asynchronous sessions. */
export type HoidSessionOperationOwner = Readonly<{
  isCurrent(ticket: unknown): boolean;
}>;

/** Every supported session ticket owns one private AbortSignal. */
export type HoidSessionOperationTicket = Readonly<{
  signal: AbortSignal;
}>;

/**
 * Await one operation only while its exact session ticket remains current.
 *
 * This boundary is shared by narrative turns and recommendation requests.
 * It checks identity before dispatch and after completion, settles promptly
 * when cancellation or supersession occurs, and observes late adapter
 * rejections through awaitHoidOperationWithSignal.
 *
 * The operation callback receives no ticket or progress data. Callers may
 * close over only the data already authorized for that operation.
 */
export async function awaitHoidSessionOperation<T>(
  session: HoidSessionOperationOwner,
  ticket: HoidSessionOperationTicket,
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
