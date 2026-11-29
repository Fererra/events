import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import type { Database } from '../shared/infrastructure/db/database.js';

/**
 * Demo data for LOCAL runs only (dev:pglite, or docker compose / npm run dev with SEED_DEMO_DATA=true).
 *
 * Everything except the second admin goes through the public HTTP API (`app.inject`), so the
 * data passes the same validation, Argon2 hashing, state machine and domain events as real
 * requests. That also fills `event_stats` (Analytics) and user notifications.
 *
 * Idempotent: does nothing if at least one venue already exists.
 */

export const DEMO_USER_PASSWORD = 'user-password-123';
export const DEMO_ADMIN_PASSWORD = 'admin-password-123';

const DAY = 24 * 60 * 60 * 1000;

const USERS = [
  { surname: 'Коваленко', name: 'Олена', phone: '+380501112233', email: 'olena@example.com' },
  { surname: 'Шевченко', name: 'Андрій', phone: '+380672223344', email: 'andrii@example.com' },
  { surname: 'Бондаренко', name: 'Марія', phone: '+380933334455', email: 'maria@example.com' },
  { surname: 'Мельник', name: 'Тарас', phone: '+380504445566', email: 'taras@example.com' },
  { surname: 'Ткаченко', name: 'Ірина', phone: '+380965556677', email: 'iryna@example.com' },
  { surname: 'Кравчук', name: 'Дмитро', phone: '+380636667788', email: 'dmytro@example.com' },
] as const;

const MANAGER = {
  surname: 'Литвиненко',
  name: 'Оксана',
  phone: '+380991234567',
  email: 'manager@example.com',
} as const;

const VENUES = [
  {
    key: 'hall',
    name: 'Актова зала КПІ',
    address: 'Київ, просп. Берестейський, 37, корп. 1',
    capacity: 300,
  },
  { key: 'arena', name: 'Палац спорту', address: 'Київ, Спортивна пл., 1', capacity: 1000 },
  { key: 'loft', name: 'Арт-простір «Лофт»', address: 'Київ, вул. Кирилівська, 41', capacity: 120 },
  {
    key: 'lib',
    name: 'Конференц-зал бібліотеки КПІ',
    address: 'Київ, просп. Берестейський, 37, корп. 4',
    capacity: 60,
  },
  {
    key: 'club',
    name: 'Музичний клуб «Atlas»',
    address: 'Київ, вул. Січових Стрільців, 37',
    capacity: 800,
  },
] as const;

type VenueKey = (typeof VENUES)[number]['key'];
type Outcome = 'ACTIVE' | 'IN_PLANNING' | 'FINISHED' | 'CANCELLED';

interface EventSpec {
  key: string;
  title: string;
  description: string;
  organizer: string;
  venue: VenueKey;
  /** Days from now (negative = in the past) and duration in hours. */
  inDays: number;
  hours: number;
  tickets: { type: string; limit: number; price: number }[];
  outcome: Outcome;
}

const EVENTS: EventSpec[] = [
  {
    key: 'it-conf',
    title: 'KPI IT Conference 2027',
    description:
      'Доповіді про архітектуру, хмарні сервіси та штучний інтелект від практиків індустрії.',
    organizer: 'ФІОТ КПІ',
    venue: 'hall',
    inDays: 14,
    hours: 8,
    tickets: [
      { type: 'Студентський', limit: 150, price: 0 },
      { type: 'Стандарт', limit: 120, price: 300 },
      { type: 'VIP', limit: 30, price: 900 },
    ],
    outcome: 'ACTIVE',
  },
  {
    key: 'jazz',
    title: 'Джазовий вечір',
    description: 'Живий джаз від київських гуртів у камерній атмосфері.',
    organizer: 'Jazz Kyiv',
    venue: 'loft',
    inDays: 5,
    hours: 3,
    tickets: [
      { type: 'Стандарт', limit: 80, price: 450 },
      { type: 'Столик на двох', limit: 20, price: 1200 },
    ],
    outcome: 'ACTIVE',
  },
  {
    key: 'hackathon',
    title: 'Хакатон «Smart City»',
    description: '24 години командної розробки рішень для міської інфраструктури.',
    organizer: 'Студрада КПІ',
    venue: 'lib',
    inDays: 21,
    hours: 24,
    tickets: [{ type: 'Учасник', limit: 3, price: 0 }],
    outcome: 'ACTIVE', // filled up by the seed: shows "sold out"
  },
  {
    key: 'rock',
    title: 'Рок-фестиваль «Весна»',
    description: 'Хедлайнери української рок-сцени та нові гурти.',
    organizer: 'Atlas Events',
    venue: 'club',
    inDays: 45,
    hours: 6,
    tickets: [
      { type: 'Фан-зона', limit: 500, price: 800 },
      { type: 'Танцпол', limit: 300, price: 600 },
    ],
    outcome: 'ACTIVE',
  },
  {
    key: 'volleyball',
    title: 'Фінал студентської ліги з волейболу',
    description: 'Вирішальний матч сезону між збірними факультетів.',
    organizer: 'Спортклуб КПІ',
    venue: 'arena',
    inDays: 9,
    hours: 2,
    tickets: [{ type: 'Трибуна', limit: 900, price: 50 }],
    outcome: 'ACTIVE',
  },
  {
    key: 'career',
    title: 'Ярмарок вакансій',
    description: 'Зустріч студентів із роботодавцями: стажування та перша робота.',
    organizer: 'Центр кар’єри КПІ',
    venue: 'hall',
    inDays: 30,
    hours: 5,
    tickets: [{ type: 'Відвідувач', limit: 250, price: 0 }],
    outcome: 'IN_PLANNING',
  },
  {
    key: 'standup',
    title: 'Стендап-вечір',
    description: 'Програма ще формується – квитки з’являться пізніше.',
    organizer: 'Loft Comedy',
    venue: 'loft',
    inDays: 60,
    hours: 2,
    tickets: [],
    outcome: 'IN_PLANNING',
  },
  {
    key: 'workshop',
    title: 'Воркшоп з UX-дизайну',
    description: 'Практичний воркшоп: від дослідження користувачів до прототипу.',
    organizer: 'Design Hub',
    venue: 'lib',
    inDays: -10,
    hours: 4,
    tickets: [{ type: 'Учасник', limit: 40, price: 200 }],
    outcome: 'FINISHED',
  },
  {
    key: 'film',
    title: 'Кіноніч під відкритим небом',
    description: 'Перенесено через погоду – подію скасовано.',
    organizer: 'Кіноклуб КПІ',
    venue: 'arena',
    inDays: 3,
    hours: 3,
    tickets: [{ type: 'Глядач', limit: 200, price: 100 }],
    outcome: 'CANCELLED',
  },
];

/** [user index, event key, ticket index] */
const REGISTRATIONS: [number, string, number][] = [
  [0, 'it-conf', 0],
  [1, 'it-conf', 1],
  [2, 'it-conf', 2],
  [3, 'it-conf', 0],
  [4, 'it-conf', 1],
  [0, 'jazz', 1],
  [2, 'jazz', 0],
  [5, 'jazz', 0],
  [1, 'hackathon', 0],
  [3, 'hackathon', 0],
  [4, 'hackathon', 0],
  [2, 'rock', 0],
  [5, 'rock', 1],
  [0, 'volleyball', 0],
  [1, 'volleyball', 0],
  [3, 'volleyball', 0],
  [0, 'workshop', 0],
  [2, 'workshop', 0],
  [4, 'workshop', 0],
  [5, 'workshop', 0],
  [1, 'film', 0],
  [3, 'film', 0],
];

type Inject = (
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  token?: string,
  body?: unknown,
) => Promise<Record<string, unknown>>;

export interface SeedSummary {
  skipped: boolean;
  users: number;
  venues: number;
  events: number;
  registrations: number;
}

export async function seedDemoData(
  app: FastifyInstance,
  database: Database,
  admin: { email: string; password: string },
): Promise<SeedSummary> {
  const call: Inject = async (method, url, token, body) => {
    const res = await app.inject({
      method,
      url,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
    });
    if (res.statusCode >= 400) {
      throw new Error(`Demo seed: ${method} ${url} → ${res.statusCode} ${res.body}`);
    }
    return res.body ? (res.json() as Record<string, unknown>) : {};
  };
  const login = async (email: string, password: string) =>
    (await call('POST', '/auth/login', undefined, { email, password })).accessToken as string;

  const existing = await call('GET', '/venues?limit=1');
  if ((existing.total as number) > 0) {
    return { skipped: true, users: 0, venues: 0, events: 0, registrations: 0 };
  }

  const adminToken = await login(admin.email, admin.password);

  // Users (+ a second administrator: there is no API to grant the role, so it is promoted in SQL).
  for (const u of [...USERS, MANAGER]) {
    const password = u === MANAGER ? DEMO_ADMIN_PASSWORD : DEMO_USER_PASSWORD;
    await call('POST', '/auth/register', undefined, { ...u, password });
  }
  await database.execute(sql`update users set role = 'admin' where email = ${MANAGER.email}`);
  const userTokens = await Promise.all(USERS.map((u) => login(u.email, DEMO_USER_PASSWORD)));

  const venueIds = new Map<VenueKey, string>();
  for (const { key, ...venue } of VENUES) {
    venueIds.set(key, (await call('POST', '/venues', adminToken, venue)).id as string);
  }

  const now = Date.now();
  const eventIds = new Map<string, string>();
  const ticketIds = new Map<string, string[]>();
  for (const e of EVENTS) {
    const startsAt = new Date(now + e.inDays * DAY);
    startsAt.setUTCHours(16, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + e.hours * 60 * 60 * 1000);
    const id = (
      await call('POST', '/events', adminToken, {
        title: e.title,
        description: e.description,
        organizer: e.organizer,
        venueId: venueIds.get(e.venue),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })
    ).id as string;
    eventIds.set(e.key, id);
    const tickets: string[] = [];
    for (const t of e.tickets) {
      tickets.push((await call('POST', `/events/${id}/tickets`, adminToken, t)).id as string);
    }
    ticketIds.set(e.key, tickets);
    if (e.outcome !== 'IN_PLANNING') {
      await call('PATCH', `/events/${id}/status`, adminToken, { status: 'ACTIVE' });
    }
  }

  const registrationIds: string[] = [];
  for (const [user, eventKey, ticket] of REGISTRATIONS) {
    const res = await call(
      'POST',
      `/events/${eventIds.get(eventKey)}/registrations`,
      userTokens[user],
      {
        ticketTypeId: ticketIds.get(eventKey)![ticket],
      },
    );
    registrationIds.push(res.id as string);
  }

  // Cancellations: one by the user, one by an administrator (→ notifications + analytics).
  await call('DELETE', `/registrations/${registrationIds[7]}`, userTokens[5]);
  await call('DELETE', `/admin/registrations/${registrationIds[12]}`, adminToken);

  // Final statuses for the past and the cancelled event.
  for (const e of EVENTS) {
    if (e.outcome === 'FINISHED' || e.outcome === 'CANCELLED') {
      await call('PATCH', `/events/${eventIds.get(e.key)}/status`, adminToken, {
        status: e.outcome,
      });
    }
  }

  return {
    skipped: false,
    users: USERS.length + 1,
    venues: VENUES.length,
    events: EVENTS.length,
    registrations: REGISTRATIONS.length,
  };
}

/** Runs the seed after `app.ready()` when enabled; logs the outcome and never crashes the server. */
export async function runDemoSeedIfEnabled(
  app: FastifyInstance,
  database: Database,
  config: { seedDemoData: boolean; auth: { adminEmail?: string; adminPassword?: string } },
): Promise<void> {
  if (!config.seedDemoData) return;
  const { adminEmail, adminPassword } = config.auth;
  if (!adminEmail || !adminPassword) {
    app.log.warn('SEED_DEMO_DATA=true needs ADMIN_EMAIL and ADMIN_PASSWORD; demo data skipped');
    return;
  }
  try {
    const summary = await seedDemoData(app, database, {
      email: adminEmail,
      password: adminPassword,
    });
    if (summary.skipped) {
      app.log.info('demo data: database is not empty, skipped');
    } else {
      app.log.info(
        {
          ...summary,
          userPassword: DEMO_USER_PASSWORD,
          adminEmails: [adminEmail, 'manager@example.com'],
        },
        'demo data seeded',
      );
    }
  } catch (err) {
    app.log.error({ err }, 'demo data seed failed');
  }
}
