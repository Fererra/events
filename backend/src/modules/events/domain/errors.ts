import { ConflictError } from '../../../shared/domain/errors.js';

export class InvalidEventStatusTransitionError extends ConflictError {
  constructor(message: string) {
    super('INVALID_STATUS_TRANSITION', message);
  }
}

/** Registrations are user history: an event that has any cannot be deleted (BUG-06). */
export class EventHasRegistrationsError extends ConflictError {
  constructor() {
    super('EVENT_HAS_REGISTRATIONS', 'Cannot delete an event that has registrations');
  }
}
