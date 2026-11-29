/** Consumer-side ports to other modules (adapters live in infrastructure). */

/** Events module: event titles for message text. */
export interface IEventTitles {
  titlesByIds(ids: readonly string[]): Promise<Map<string, string>>;
}

/** Registrations module: who must be told that an event was cancelled. */
export interface IEventAttendees {
  activeUserIds(eventId: string): Promise<string[]>;
}

export interface IClock {
  now(): Date;
}

export interface IIdGenerator {
  next(): string;
}

export const systemClock: IClock = { now: () => new Date() };
export const uuidGenerator: IIdGenerator = { next: () => crypto.randomUUID() };
