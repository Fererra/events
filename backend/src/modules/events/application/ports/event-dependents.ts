/**
 * Port: data owned by other modules that hangs off an event.
 * Used by DeleteEventUseCase so deletion never leaves orphans (BUG-06).
 */
export interface IEventDependents {
  /** Registrations (active or cancelled) are user history and block deletion. */
  hasRegistrations(eventId: string): Promise<boolean>;
  /** Removes the event's ticket types in the current transaction. */
  removeTicketTypes(eventId: string): Promise<void>;
}
