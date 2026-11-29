import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { bearer, login, registerAndLogin } from '../helpers/auth.js';
import { createTestApp, rowsOf, type TestApp } from '../helpers/test-app.js';

const ADMIN = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-password' };

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5));
};

describe('Cross-module invariants (BUG-05, BUG-06)', () => {
  let t: TestApp;
  let admin: string;
  let user: string;
  let n = 0;

  const req = (
    method: 'POST' | 'PATCH' | 'DELETE' | 'GET',
    url: string,
    token = admin,
    payload?: object,
  ) => t.app.inject({ method, url, headers: bearer(token), ...(payload && { payload }) });

  const venue = async (capacity: number) => {
    n++;
    const res = await req('POST', '/venues', admin, {
      name: `Hall ${n}`,
      address: `Kyiv, Invariant St ${n}`,
      capacity,
    });
    return res.json<{ id: string }>().id;
  };

  const eventWithTicket = async (venueId: string, limit: number) => {
    const ev = await req('POST', '/events', admin, {
      title: `Event ${++n}`,
      description: 'Invariants',
      startsAt: '2026-12-26T17:00:00Z',
      endsAt: '2026-12-26T21:00:00Z',
      organizer: 'KPI',
      venueId,
    });
    const eventId = ev.json<{ id: string }>().id;
    const tk = await req('POST', `/events/${eventId}/tickets`, admin, {
      type: 'Standard',
      limit,
      price: 100,
    });
    return { eventId, ticketTypeId: tk.json<{ id: string }>().id };
  };

  const setStatus = (eventId: string, status: string) =>
    req('PATCH', `/events/${eventId}/status`, admin, { status });

  beforeAll(async () => {
    t = await createTestApp(ADMIN);
    await t.app.ready();
    ({ accessToken: admin } = await login(t.app, ADMIN.ADMIN_EMAIL, ADMIN.ADMIN_PASSWORD));
    ({ accessToken: user } = await registerAndLogin(t.app, 'user@example.com'));
  });
  afterAll(() => t.close());

  describe('BUG-05: venue capacity vs. allocated tickets', () => {
    it('rejects shrinking capacity below the tickets of a scheduled event → 409', async () => {
      const venueId = await venue(500);
      await eventWithTicket(venueId, 400);

      const res = await req('PATCH', `/venues/${venueId}`, admin, { capacity: 50 });
      expect(res.statusCode).toBe(409);
      expect(res.json().code).toBe('CAPACITY_BELOW_ALLOCATED_TICKETS');

      const ok = await req('PATCH', `/venues/${venueId}`, admin, { capacity: 400 });
      expect(ok.statusCode).toBe(200);
    });

    it('ignores tickets of finished or cancelled events', async () => {
      const venueId = await venue(500);
      const { eventId } = await eventWithTicket(venueId, 400);
      await setStatus(eventId, 'CANCELLED');

      const res = await req('PATCH', `/venues/${venueId}`, admin, { capacity: 50 });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('BUG-06: deleting events never leaves orphans or erases history', () => {
    it('an event with registrations cannot be deleted; user history stays intact', async () => {
      const venueId = await venue(100);
      const { eventId, ticketTypeId } = await eventWithTicket(venueId, 10);
      await setStatus(eventId, 'ACTIVE');
      expect(
        (await req('POST', `/events/${eventId}/registrations`, user, { ticketTypeId })).statusCode,
      ).toBe(201);
      await setStatus(eventId, 'CANCELLED');

      const del = await req('DELETE', `/events/${eventId}`);
      expect(del.statusCode).toBe(409);
      expect(del.json().code).toBe('EVENT_HAS_REGISTRATIONS');

      const mine = (await req('GET', '/me/registrations', user)).json<
        { event: { id: string } }[]
      >();
      expect(mine.map((r) => r.event.id)).toContain(eventId);
    });

    it('an event without registrations is deleted together with its tickets and stats', async () => {
      const venueId = await venue(100);
      const { eventId } = await eventWithTicket(venueId, 10);
      await setStatus(eventId, 'CANCELLED'); // EventCancelled → event_stats row
      await settle();

      expect((await req('DELETE', `/events/${eventId}`)).statusCode).toBe(204);
      await settle();

      const count = async (table: string) =>
        rowsOf<{ n: number }>(
          await t.db.execute(
            sql.raw(`select count(*)::int as n from ${table} where event_id = '${eventId}'`),
          ),
        )[0]?.n;
      expect(await count('ticket_types')).toBe(0);
      expect(await count('event_stats')).toBe(0);
      expect(await count('registrations')).toBe(0);
    });
  });
});
