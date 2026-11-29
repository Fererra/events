import type { RegistrationStatus } from '../../domain/registration.js';

/** Read-side projection for the admin registrations list (CQS query side). */
export interface AdminRegistrationView {
  id: string;
  status: RegistrationStatus;
  registeredAt: Date;
  event: { id: string; title: string; startsAt: Date; endsAt: Date; status: string };
  ticket: { id: string; type: string; price: number };
  user: { id: string; fullName: string; email: string };
}

export interface AdminRegistrationsFilter {
  eventId?: string;
  status?: RegistrationStatus;
}

/** Port: registrations of all users joined with event, ticket and user summaries. */
export interface IAdminRegistrationsReadModel {
  list(filter: AdminRegistrationsFilter): Promise<AdminRegistrationView[]>;
}
