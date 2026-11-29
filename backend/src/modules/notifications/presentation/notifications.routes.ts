import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { currentUser } from '../../auth/index.js';
import { NOTIFICATION_TYPES } from '../domain/notification.js';
import type { ListMyNotificationsQuery } from '../application/queries/list-my-notifications.js';
import type {
  MarkAllNotificationsReadUseCase,
  MarkNotificationReadUseCase,
} from '../application/use-cases/mark-notifications-read.js';

const listQuerystring = {
  type: 'object',
  additionalProperties: false,
  properties: { unread: { type: 'boolean' } },
} as const;

const idParams = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string', format: 'uuid' } },
} as const;

const listResponse = {
  type: 'object',
  properties: {
    unreadCount: { type: 'integer' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string', enum: NOTIFICATION_TYPES },
          event: {
            type: 'object',
            properties: { id: { type: 'string' }, title: { type: 'string' } },
          },
          createdAt: { type: 'string' },
          readAt: { type: ['string', 'null'] },
        },
      },
    },
  },
} as const;

export function registerNotificationsRoutes(
  app: FastifyInstance,
  deps: {
    requireAuth: preHandlerAsyncHookHandler;
    list: ListMyNotificationsQuery;
    markRead: MarkNotificationReadUseCase;
    markAllRead: MarkAllNotificationsReadUseCase;
  },
): void {
  app.get<{ Querystring: { unread?: boolean } }>(
    '/me/notifications',
    {
      preHandler: deps.requireAuth,
      schema: { querystring: listQuerystring, response: { 200: listResponse } },
    },
    async (request) =>
      deps.list.execute(currentUser(request).userId, request.query.unread ?? false),
  );

  app.patch<{ Params: { id: string } }>(
    '/me/notifications/:id/read',
    { preHandler: deps.requireAuth, schema: { params: idParams } },
    async (request, reply) => {
      await deps.markRead.execute({
        notificationId: request.params.id,
        userId: currentUser(request).userId,
      });
      return reply.code(204).send();
    },
  );

  app.post(
    '/me/notifications/read-all',
    { preHandler: deps.requireAuth },
    async (request, reply) => {
      await deps.markAllRead.execute(currentUser(request).userId);
      return reply.code(204).send();
    },
  );
}
