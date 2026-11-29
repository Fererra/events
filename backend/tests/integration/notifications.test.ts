import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, login, registerAndLogin } from '../helpers/auth.js';
import { createTestApp, type TestApp } from '../helpers/test-app.js';

const ADMIN = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-password' };

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5));
};

interface NotificationsBody {
  unreadCount: number;
  items: {
    id: string;
    type: string;
    event: { id: string; title: string };
    readAt: string | null;
  }[];
}

describe('Notifications (ES-45)', () => {
  let t: TestApp;
  let admin: string;
  let alice: string;
  let bob: string;

  const req = (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    url: string,
    token: string,
    payload?: object,
  ) => t.app.inject({ method, url, headers: bearer(token), ...(payload && { payload }) });

  const inbox = async (token: string, query = '') =>
    (await req('GET', `/me/notifications${query}`, token)).json<NotificationsBody>();

  const activeEvent = async (title: string) => {
    const venue = await req('POST', '/venues', admin, {
      name: `Hall ${title}`,
      address: `Kyiv, Notify St ${title}`,
      capacity: 100,
    });
    const ev = await req('POST', '/events', admin, {
      title,
      description: 'Notifications',
      startsAt: '2026-12-26T17:00:00Z',
      endsAt: '2026-12-26T21:00:00Z',
      organizer: 'KPI',
      venueId: venue.json<{ id: string }>().id,
    });
    const eventId = ev.json<{ id: string }>().id;
    const tk = await req('POST', `/events/${eventId}/tickets`, admin, {
      type: 'Standard',
      limit: 10,
      price: 100,
    });
    await req('PATCH', `/events/${eventId}/status`, admin, { status: 'ACTIVE' });
    return { eventId, ticketTypeId: tk.json<{ id: string }>().id };
  };

  const registerFor = async (eventId: string, ticketTypeId: string, token: string) =>
    (await req('POST', `/events/${eventId}/registrations`, token, { ticketTypeId })).json<{
      id: string;
    }>().id;

  beforeAll(async () => {
    t = await createTestApp(ADMIN);
    await t.app.ready();
    ({ accessToken: admin } = await login(t.app, ADMIN.ADMIN_EMAIL, ADMIN.ADMIN_PASSWORD));
    ({ accessToken: alice } = await registerAndLogin(t.app, 'alice@example.com'));
    ({ accessToken: bob } = await registerAndLogin(t.app, 'bob@example.com'));
  });
  afterAll(() => t.close());

  it('confirms a registration and reports own and admin cancellations', async () => {
    const { eventId, ticketTypeId } = await activeEvent('Jazz');
    const first = await registerFor(eventId, ticketTypeId, alice);
    await settle();
    expect((await inbox(alice)).items[0]).toMatchObject({
      type: 'REGISTRATION_CONFIRMED',
      event: { id: eventId, title: 'Jazz' },
      readAt: null,
    });

    await req('DELETE', `/registrations/${first}`, alice);
    const second = await registerFor(eventId, ticketTypeId, alice);
    await req('DELETE', `/admin/registrations/${second}`, admin);
    await settle();

    const types = (await inbox(alice)).items.map((n) => n.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'REGISTRATION_CONFIRMED',
        'REGISTRATION_CANCELLED_BY_USER',
        'REGISTRATION_CANCELLED_BY_ADMIN',
      ]),
    );
  });

  it('notifies every user with an active registration when the event is cancelled', async () => {
    const { eventId, ticketTypeId } = await activeEvent('Expo');
    await registerFor(eventId, ticketTypeId, alice);
    await registerFor(eventId, ticketTypeId, bob);
    await settle();

    await req('PATCH', `/events/${eventId}/status`, admin, { status: 'CANCELLED' });
    await settle();

    for (const token of [alice, bob]) {
      const items = (await inbox(token)).items.filter((n) => n.event.id === eventId);
      expect(items.map((n) => n.type)).toContain('EVENT_CANCELLED');
    }
  });

  it('counts unread, marks one and all as read, and filters unread only', async () => {
    const before = await inbox(bob);
    expect(before.unreadCount).toBeGreaterThan(0);

    const target = before.items[0]!;
    expect((await req('PATCH', `/me/notifications/${target.id}/read`, bob)).statusCode).toBe(204);
    const afterOne = await inbox(bob);
    expect(afterOne.unreadCount).toBe(before.unreadCount - 1);
    expect(afterOne.items.find((n) => n.id === target.id)?.readAt).not.toBeNull();

    expect((await req('POST', '/me/notifications/read-all', bob)).statusCode).toBe(204);
    expect((await inbox(bob)).unreadCount).toBe(0);
    expect((await inbox(bob, '?unread=true')).items).toEqual([]);
  });

  it('only the owner can see or mark their notifications', async () => {
    const aliceItem = (await inbox(alice)).items[0]!;
    expect((await inbox(bob)).items.some((n) => n.id === aliceItem.id)).toBe(false);

    const foreign = await req('PATCH', `/me/notifications/${aliceItem.id}/read`, bob);
    expect(foreign.statusCode).toBe(404);
    expect(foreign.json().code).toBe('NOTIFICATION_NOT_FOUND');

    expect((await t.app.inject({ method: 'GET', url: '/me/notifications' })).statusCode).toBe(401);
  });
});
