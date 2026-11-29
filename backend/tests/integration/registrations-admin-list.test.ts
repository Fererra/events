import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, login, registerAndLogin } from '../helpers/auth.js';
import { createTestApp, type TestApp } from '../helpers/test-app.js';

const ADMIN = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-password' };

describe('GET /admin/registrations', () => {
  let t: TestApp;
  let admin: string;
  let alice: { id: string; token: string };
  let bob: { id: string; token: string };
  let eventA: string;
  let eventB: string;
  let aliceRegId: string;

  const post = (url: string, token: string, payload: object) =>
    t.app.inject({ method: 'POST', url, headers: bearer(token), payload });

  const publishedEvent = async (title: string, venueId: string) => {
    const ev = await post('/events', admin, {
      title,
      description: 'Admin list',
      startsAt: '2026-12-26T17:00:00Z',
      endsAt: '2026-12-26T21:00:00Z',
      organizer: 'KPI',
      venueId,
    });
    const eventId = ev.json<{ id: string }>().id;
    const tk = await post(`/events/${eventId}/tickets`, admin, {
      type: 'Standard',
      limit: 10,
      price: 300,
    });
    await t.app.inject({
      method: 'PATCH',
      url: `/events/${eventId}/status`,
      headers: bearer(admin),
      payload: { status: 'ACTIVE' },
    });
    return { eventId, ticketTypeId: tk.json<{ id: string }>().id };
  };

  beforeAll(async () => {
    t = await createTestApp(ADMIN);
    await t.app.ready();
    ({ accessToken: admin } = await login(t.app, ADMIN.ADMIN_EMAIL, ADMIN.ADMIN_PASSWORD));
    const a = await registerAndLogin(t.app, 'alice@example.com');
    const b = await registerAndLogin(t.app, 'bob@example.com');
    alice = { id: a.user.id, token: a.accessToken };
    bob = { id: b.user.id, token: b.accessToken };

    const venue = await post('/venues', admin, {
      name: 'List Hall',
      address: 'Kyiv, List St 1',
      capacity: 100,
    });
    const venueId = venue.json<{ id: string }>().id;
    const a1 = await publishedEvent('Event A', venueId);
    const b1 = await publishedEvent('Event B', venueId);
    eventA = a1.eventId;
    eventB = b1.eventId;

    aliceRegId = (
      await post(`/events/${eventA}/registrations`, alice.token, { ticketTypeId: a1.ticketTypeId })
    ).json<{ id: string }>().id;
    await post(`/events/${eventB}/registrations`, bob.token, { ticketTypeId: b1.ticketTypeId });
    await t.app.inject({
      method: 'DELETE',
      url: `/registrations/${aliceRegId}`,
      headers: bearer(alice.token),
    });
  });
  afterAll(() => t.close());

  const list = (query = '', token = admin) =>
    t.app.inject({ method: 'GET', url: `/admin/registrations${query}`, headers: bearer(token) });

  it('returns registrations of all users with event, ticket and user details', async () => {
    const res = await list();
    expect(res.statusCode).toBe(200);
    const body = res.json<Array<{ id: string; user: { id: string } }>>();
    expect(body).toHaveLength(2);
    expect(new Set(body.map((r) => r.user.id))).toEqual(new Set([alice.id, bob.id]));
    expect(body.find((r) => r.id === aliceRegId)).toMatchObject({
      status: 'CANCELLED',
      event: { id: eventA, title: 'Event A', status: 'ACTIVE' },
      ticket: { type: 'Standard', price: 300 },
      user: { id: alice.id, email: 'alice@example.com', fullName: expect.any(String) },
    });
  });

  it('filters by event and by status', async () => {
    const byEvent = (await list(`?eventId=${eventB}`)).json<Array<{ event: { id: string } }>>();
    expect(byEvent.map((r) => r.event.id)).toEqual([eventB]);
    const active = (await list('?status=ACTIVE')).json<Array<{ user: { id: string } }>>();
    expect(active.map((r) => r.user.id)).toEqual([bob.id]);
  });

  it('is admin-only: user → 403, guest → 401', async () => {
    expect((await list('', alice.token)).statusCode).toBe(403);
    expect((await t.app.inject({ method: 'GET', url: '/admin/registrations' })).statusCode).toBe(
      401,
    );
  });

  it('rejects invalid filters → 400', async () => {
    expect((await list('?status=PENDING')).statusCode).toBe(400);
    expect((await list('?eventId=not-a-uuid')).statusCode).toBe(400);
  });
});
