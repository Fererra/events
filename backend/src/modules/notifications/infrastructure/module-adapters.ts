import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { createEventReader, type EventReader } from '../../events/index.js';
import {
  createEventAttendeesReader,
  type EventAttendeesReader,
} from '../../registrations/index.js';
import type { IEventAttendees, IEventTitles } from '../application/ports/recipients.js';

/** Adapter over Events' public index.ts. */
export class EventsModuleTitles implements IEventTitles {
  private readonly reader: EventReader;

  constructor(db: DbExecutorProvider) {
    this.reader = createEventReader(db);
  }

  async titlesByIds(ids: readonly string[]): Promise<Map<string, string>> {
    const summaries = await this.reader.findSummariesByIds(ids);
    return new Map([...summaries].map(([id, s]) => [id, s.title]));
  }
}

/** Adapter over Registrations' public index.ts. */
export class RegistrationsModuleAttendees implements IEventAttendees {
  private readonly reader: EventAttendeesReader;

  constructor(db: DbExecutorProvider) {
    this.reader = createEventAttendeesReader(db);
  }

  activeUserIds(eventId: string): Promise<string[]> {
    return this.reader.listActiveUserIds(eventId);
  }
}
