/**
 * Notifications module — public API (ES-45).
 * In-app notifications about registrations and event cancellations, fed
 * asynchronously by domain events (LR1 §6: "модулі автентифікації, сповіщень та аналітики").
 *
 * Other modules may import ONLY from this file (enforced by ESLint).
 */
import type { AppModule } from '../../shared/module.js';
import { authGuards } from '../auth/index.js';
import { NotificationDispatcher } from './application/handlers/notification-dispatcher.js';
import type { IEventAttendees, IEventTitles } from './application/ports/recipients.js';
import { systemClock, uuidGenerator } from './application/ports/recipients.js';
import { ListMyNotificationsQuery } from './application/queries/list-my-notifications.js';
import {
  MarkAllNotificationsReadUseCase,
  MarkNotificationReadUseCase,
} from './application/use-cases/mark-notifications-read.js';
import { DrizzleNotificationRepository } from './infrastructure/drizzle-notification-repository.js';
import {
  EventsModuleTitles,
  RegistrationsModuleAttendees,
} from './infrastructure/module-adapters.js';
import { registerNotificationsRoutes } from './presentation/notifications.routes.js';

export type { NotificationType } from './domain/notification.js';
export type {
  MyNotificationsDto,
  NotificationDto,
} from './application/queries/list-my-notifications.js';

/** Factory so tests can supply custom adapters when needed. */
export function createNotificationsModule(
  overrides: { titles?: IEventTitles; attendees?: IEventAttendees } = {},
): AppModule {
  return {
    name: 'notifications',
    register(app, ctx) {
      const repo = new DrizzleNotificationRepository(ctx.db);
      const titles = overrides.titles ?? new EventsModuleTitles(ctx.db);
      const attendees = overrides.attendees ?? new RegistrationsModuleAttendees(ctx.db);

      new NotificationDispatcher(
        repo,
        titles,
        attendees,
        ctx.uow,
        systemClock,
        uuidGenerator,
      ).subscribe(ctx.eventBus);

      registerNotificationsRoutes(app, {
        requireAuth: authGuards(ctx.config).requireAuth,
        list: new ListMyNotificationsQuery(repo),
        markRead: new MarkNotificationReadUseCase(repo, ctx.uow, systemClock),
        markAllRead: new MarkAllNotificationsReadUseCase(repo, ctx.uow, systemClock),
      });
    },
  };
}

export const notificationsModule: AppModule = createNotificationsModule();
