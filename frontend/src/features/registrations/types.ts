import type { EventStatus } from '../events/types';

export type RegistrationStatus = 'ACTIVE' | 'CANCELLED';

/** GET /events/:id/tickets item (ES-22). */
export interface TicketType {
  id: string;
  eventId: string;
  type: string;
  limit: number;
  price: number;
  remaining: number;
  createdAt: string;
}

/** POST /events/:eventId/registrations response (ES-23). */
export interface EventRegistration {
  id: string;
  userId: string;
  eventId: string;
  ticketTypeId: string;
  status: RegistrationStatus;
  registeredAt: string;
}

/** GET /me/registrations item (ES-26). */
export interface MyRegistration {
  id: string;
  event: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    status?: EventStatus;
  };
  ticket: {
    type: string;
    price: number;
  };
  status: RegistrationStatus;
  registeredAt: string;
}

export interface CreateTicketTypeInput {
  type: string;
  limit: number;
  price: number;
}

/** GET /admin/registrations item (ES-25). */
export interface AdminRegistration extends MyRegistration {
  event: MyRegistration['event'] & { status: EventStatus };
  ticket: MyRegistration['ticket'] & { id: string };
  user: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface EventTicketSummary {
  typesCount: number;
  totalLimit: number;
  totalRemaining: number;
}
