/**
 * Tickets module — public API.
 * Ticket types with limit and price.
 *
 * Other modules may import ONLY from this file (enforced by ESLint).
 */
import type { DbExecutorProvider } from '../../shared/infrastructure/db/database.js';
import type { AppModule } from '../../shared/module.js';
import { DrizzleTicketTypeRepository } from './infrastructure/drizzle-ticket-type-repository.js';
import { registerTicketsRoutes } from './presentation/tickets.routes.js';
import { createTicketsContainer, type TicketsModuleOverrides } from './tickets.container.js';

export type { TicketTypeDto } from './application/ticket-dto.js';
export type { TicketTypeWithRemainingDto } from './application/queries/list-event-tickets.js';
export type { ISoldTicketsCounter } from './application/ports/sold-tickets-counter.js';

/** Minimal ticket type projection exposed to sibling modules (LR2: TicketInfo). */
export interface TicketInfo {
  id: string;
  eventId: string;
  type: string;
  limit: number;
  price: number;
}

export interface TicketReader {
  hasAnyForEvent(eventId: string): Promise<boolean>;
  /** Row lock (`FOR UPDATE`) inside a UnitOfWork — prevents ticket overselling (ES-23). */
  findByIdForUpdate(ticketTypeId: string): Promise<TicketInfo | null>;
  findByIds(ids: readonly string[]): Promise<Map<string, TicketInfo>>;
  /** Sum of ticket limits per event (events without tickets are absent). */
  sumLimitsByEvents(eventIds: readonly string[]): Promise<Map<string, number>>;
}

/** Public cross-module command: removes all ticket types of an event (used on event deletion). */
export interface TicketCleaner {
  deleteByEvent(eventId: string): Promise<void>;
}

export function createTicketCleaner(db: DbExecutorProvider): TicketCleaner {
  const repo = new DrizzleTicketTypeRepository(db);
  return { deleteByEvent: (eventId: string) => repo.deleteByEvent(eventId) };
}

/** Public cross-module reader over ticket_types (joins the active UoW transaction). */
export function createTicketReader(db: DbExecutorProvider): TicketReader {
  const repo = new DrizzleTicketTypeRepository(db);
  const toInfo = (ticket: {
    id: string;
    eventId: string;
    type: string;
    limit: number;
    price: number;
  }): TicketInfo => ({
    id: ticket.id,
    eventId: ticket.eventId,
    type: ticket.type,
    limit: ticket.limit,
    price: ticket.price,
  });

  return {
    hasAnyForEvent: (eventId: string) => repo.hasAnyForEvent(eventId),
    sumLimitsByEvents: (eventIds: readonly string[]) => repo.sumLimitsByEvents(eventIds),
    async findByIdForUpdate(ticketTypeId: string): Promise<TicketInfo | null> {
      const ticket = await repo.findByIdForUpdate(ticketTypeId);
      return ticket ? toInfo(ticket) : null;
    },
    async findByIds(ids: readonly string[]): Promise<Map<string, TicketInfo>> {
      const list = await repo.findByIds(ids);
      return new Map(list.map((t) => [t.id, toInfo(t)]));
    },
  };
}

export function createTicketsModule(overrides: TicketsModuleOverrides = {}): AppModule {
  return {
    name: 'tickets',
    register(app, ctx) {
      const container = createTicketsContainer(ctx, overrides);
      registerTicketsRoutes(app, container);
    },
  };
}

export const ticketsModule: AppModule = createTicketsModule();
