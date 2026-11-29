import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  DEMO_ADMIN_PASSWORD,
  DEMO_USER_PASSWORD,
  runDemoSeedIfEnabled,
  seedDemoData,
} from '../../src/dev/demo-seed.js';
import { createTestApp, type TestApp } from '../helpers/test-app.js';
import { bearer, login } from '../helpers/auth.js';

const ADMIN = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-password' };
const admin = { email: ADMIN.ADMIN_EMAIL, password: ADMIN.ADMIN_PASSWORD };

describe('demo seed (local runs, ES-46)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp(ADMIN);
    await t.app.ready();
  });
  afterAll(() => t.close());

  it('fills an empty database through the API', async () => {
    const summary = await seedDemoData(t.app, t.db, admin);
    expect(summary).toEqual({ skipped: false, users: 7, venues: 5, events: 9, registrations: 22 });

    const { accessToken } = await login(t.app, admin.email, admin.password);
    const events = (
      await t.app.inject({ method: 'GET', url: '/events?limit=50', headers: bearer(accessToken) })
    ).json();
    const byStatus = (s: string) =>
      events.items.filter((e: { status: string }) => e.status === s).length;
    expect([
      byStatus('ACTIVE'),
      byStatus('IN_PLANNING'),
      byStatus('FINISHED'),
      byStatus('CANCELLED'),
    ]).toEqual([5, 2, 1, 1]);

    const regs = (
      await t.app.inject({
        method: 'GET',
        url: '/admin/registrations',
        headers: bearer(accessToken),
      })
    ).json();
    expect(regs).toHaveLength(22);
    expect(regs.filter((r: { status: string }) => r.status === 'CANCELLED')).toHaveLength(2);
  });

  it('creates a second administrator and regular users with the documented passwords', async () => {
    const manager = await login(t.app, 'manager@example.com', DEMO_ADMIN_PASSWORD);
    const me = await t.app.inject({
      method: 'GET',
      url: '/me',
      headers: bearer(manager.accessToken),
    });
    expect(me.json().role).toBe('admin');

    const user = await login(t.app, 'dmytro@example.com', DEMO_USER_PASSWORD);
    await vi.waitFor(async () => {
      const res = await t.app.inject({
        method: 'GET',
        url: '/me/notifications',
        headers: bearer(user.accessToken),
      });
      const types = res.json().items.map((n: { type: string }) => n.type);
      expect(types).toEqual(
        expect.arrayContaining([
          'REGISTRATION_CANCELLED_BY_USER',
          'REGISTRATION_CANCELLED_BY_ADMIN',
        ]),
      );
    });
  });

  it('is idempotent: a non-empty database is left untouched', async () => {
    expect(await seedDemoData(t.app, t.db, admin)).toMatchObject({ skipped: true });
  });

  it('runDemoSeedIfEnabled: off by default, needs admin credentials, never throws', async () => {
    const info = vi.spyOn(t.app.log, 'info');
    const warn = vi.spyOn(t.app.log, 'warn');
    const error = vi.spyOn(t.app.log, 'error');

    await runDemoSeedIfEnabled(t.app, t.db, {
      seedDemoData: false,
      auth: { adminEmail: admin.email, adminPassword: admin.password },
    });
    expect(info).not.toHaveBeenCalled();

    await runDemoSeedIfEnabled(t.app, t.db, { seedDemoData: true, auth: {} });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ADMIN_EMAIL'));

    await runDemoSeedIfEnabled(t.app, t.db, {
      seedDemoData: true,
      auth: { adminEmail: admin.email, adminPassword: admin.password },
    });
    expect(info).toHaveBeenCalledWith('demo data: database is not empty, skipped');

    vi.spyOn(t.app, 'inject').mockRejectedValueOnce(new Error('boom'));
    await runDemoSeedIfEnabled(t.app, t.db, {
      seedDemoData: true,
      auth: { adminEmail: admin.email, adminPassword: admin.password },
    });
    expect(error).toHaveBeenCalledWith(expect.anything(), 'demo data seed failed');
    vi.restoreAllMocks();
  });
});
