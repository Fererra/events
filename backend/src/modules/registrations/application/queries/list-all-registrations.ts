import type {
  AdminRegistrationsFilter,
  AdminRegistrationView,
  IAdminRegistrationsReadModel,
} from '../ports/admin-registrations-read-model.js';

export interface AdminRegistrationDto {
  id: string;
  status: AdminRegistrationView['status'];
  registeredAt: string;
  event: { id: string; title: string; startsAt: string; endsAt: string; status: string };
  ticket: { id: string; type: string; price: number };
  user: { id: string; fullName: string; email: string };
}

function toDto(v: AdminRegistrationView): AdminRegistrationDto {
  return {
    id: v.id,
    status: v.status,
    registeredAt: v.registeredAt.toISOString(),
    event: {
      id: v.event.id,
      title: v.event.title,
      startsAt: v.event.startsAt.toISOString(),
      endsAt: v.event.endsAt.toISOString(),
      status: v.event.status,
    },
    ticket: v.ticket,
    user: v.user,
  };
}

/**
 * Query (CQS, admin only): registrations of all users, newest first.
 * Lets an administrator find a registration to cancel (F13 / ES-25).
 */
export class ListAllRegistrationsQuery {
  constructor(private readonly readModel: IAdminRegistrationsReadModel) {}

  async execute(filter: AdminRegistrationsFilter = {}): Promise<AdminRegistrationDto[]> {
    return (await this.readModel.list(filter)).map(toDto);
  }
}
