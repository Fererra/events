export interface ApiErrorBody {
  code: string;
  message: string;
  details?: { field: string; message: string }[];
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: { field: string; message: string }[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function toApiError(status: number, body: unknown): ApiError {
  const b = body as Partial<ApiErrorBody> | null;
  if (b && typeof b === 'object' && typeof b.code === 'string') {
    return new ApiError(
      status,
      b.code,
      b.message ?? b.code,
      Array.isArray(b.details) ? b.details : [],
    );
  }
  if (status === 429) return new ApiError(status, 'TOO_MANY_REQUESTS', 'Too many requests');
  return new ApiError(status, status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR', `HTTP ${status}`);
}

/**
 * User-facing texts for every error code the backend returns (see docs/api-errors.md, F25).
 * Unknown codes fall back to a generic message.
 */
const MESSAGES: Record<string, string> = {
  // Generic / HTTP layer
  VALIDATION_ERROR: 'Please check the highlighted fields and try again.',
  ROUTE_NOT_FOUND: 'Resource not found.',
  INTERNAL_ERROR: 'Something went wrong on our side. Please try again later.',
  NETWORK_ERROR: 'Cannot reach the server. Check your internet connection and try again.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment and try again.',

  // Auth
  UNAUTHORIZED: 'Please sign in to continue.',
  INVALID_TOKEN: 'Your session is no longer valid. Please sign in again.',
  TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  INVALID_REFRESH_TOKEN: 'Your session has expired. Please sign in again.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  FORBIDDEN: 'You do not have permission to do this.',
  EMAIL_TAKEN: 'This email is already registered. Try signing in instead.',
  EMAIL_INVALID: 'Enter a valid email address.',
  PASSWORD_INVALID: 'Password must be between 8 and 128 characters.',
  SURNAME_INVALID: 'Enter a valid surname.',
  NAME_INVALID: 'Enter a valid name.',
  PHONE_INVALID: 'Enter a valid phone number, e.g. +380501234567.',
  USER_NOT_FOUND: 'Your account was not found. Please sign in again.',

  // Venues
  VENUE_NOT_FOUND: 'Venue not found.',
  VENUE_NAME_INVALID: 'Enter a venue name (up to 200 characters).',
  VENUE_ADDRESS_INVALID: 'Enter a venue address (up to 300 characters).',
  CAPACITY_INVALID: 'Capacity must be a positive whole number.',
  ADDRESS_TAKEN: 'A venue with this address already exists.',
  VENUE_HAS_EVENTS: 'This venue cannot be deleted because it has scheduled events.',
  CAPACITY_BELOW_ALLOCATED_TICKETS:
    'Capacity cannot be lower than the tickets already allocated for scheduled events at this venue.',

  // Events
  EVENT_NOT_FOUND: 'Event not found.',
  EVENT_TITLE_INVALID: 'Enter an event title.',
  EVENT_DESCRIPTION_INVALID: 'Enter an event description.',
  EVENT_ORGANIZER_INVALID: 'Enter an organizer name.',
  EVENT_PERIOD_INVALID: 'End date and time must be later than start date and time.',
  INVALID_STATUS_TRANSITION:
    'This status change is not allowed. An event needs at least one ticket type before it can be set to Active.',
  EVENT_HAS_REGISTRATIONS: 'This event cannot be deleted because people have registered for it.',

  // Tickets
  TICKET_NOT_FOUND: 'Selected ticket type was not found.',
  TICKET_TYPE_INVALID: 'Enter a ticket type name.',
  TICKET_TYPE_TAKEN: 'A ticket type with this name already exists for this event.',
  TICKET_LIMIT_INVALID: 'Ticket limit must be a positive whole number.',
  TICKET_PRICE_INVALID: 'Ticket price must be zero or a positive number.',
  TICKET_CAPACITY_EXCEEDED: 'The total ticket limit cannot exceed the venue capacity.',

  // Registrations
  TICKETS_SOLD_OUT: 'Tickets of this type are sold out. Please choose another type.',
  EVENT_REGISTRATION_CLOSED: 'Registration is only available for active events.',
  REGISTRATION_NOT_FOUND: 'Registration not found.',
  REGISTRATION_ALREADY_CANCELLED: 'This registration has already been cancelled.',

  // Notifications
  NOTIFICATION_NOT_FOUND: 'Notification not found.',

  // Analytics
  PERIOD_INVALID: '"From" date must not be later than "To" date.',
};

const FIELD_LABELS: Record<string, string> = {
  email: 'Email',
  password: 'Password',
  name: 'Name',
  surname: 'Surname',
  phone: 'Phone',
  address: 'Address',
  capacity: 'Capacity',
  description: 'Description',
  startsAt: 'Start date & time',
  endsAt: 'End date & time',
  organizer: 'Organizer',
  title: 'Title',
  venueId: 'Venue',
  type: 'Ticket type',
  limit: 'Ticket limit',
  price: 'Price',
  status: 'Status',
};

export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(0, 'UNKNOWN_ERROR', error instanceof Error ? error.message : 'Unknown error');
}

export function errorText(error: unknown): string {
  const e = normalizeError(error);
  return MESSAGES[e.code] ?? 'Something went wrong. Please try again.';
}

export function fieldErrors(error: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of normalizeError(error).details) out[d.field] = d.message;
  return out;
}
