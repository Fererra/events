# API та модуль Notifications (ES-45)

Модуль сповіщень із зони відповідальності FullStack-розробника (ЛР1 §6: «модулі автентифікації, сповіщень та аналітики»). Користувач отримує в застосунку повідомлення про власні реєстрації та про скасування подій, на які він зареєстрований.

## Як формуються сповіщення

```
Registrations ──RegistrationCreated──────┐
Registrations ──RegistrationCancelled────┼──► Domain Event Bus ──► NotificationDispatcher ──► notifications
Events ─────────EventCancelled───────────┘    (після COMMIT,         (власна транзакція)
                                               асинхронно)
```

| Доменна подія | Кому | Тип сповіщення |
|---|---|---|
| `RegistrationCreated` | власнику реєстрації | `REGISTRATION_CONFIRMED` |
| `RegistrationCancelled` (`cancelledBy: owner`) | власнику | `REGISTRATION_CANCELLED_BY_USER` |
| `RegistrationCancelled` (`cancelledBy: admin`) | власнику | `REGISTRATION_CANCELLED_BY_ADMIN` |
| `EventCancelled` | **усім** користувачам з активною реєстрацією на подію (через `registrations/index.ts`) | `EVENT_CANCELLED` |

- Як і Analytics, модуль лише **підписується** на події: Registrations та Events про нього не знають.
- Обробка виконується після COMMIT і асинхронно: збій модуля логується й не впливає на реєстрацію чи зміну статусу події.
- Назва події зберігається копією (`event_title`), тож сповіщення лишається зрозумілим навіть після видалення події.
- Таблиця `notifications` належить модулю; зовнішніх ключів на інші модулі немає.

## Ендпоінти (тільки власні сповіщення, `requireAuth`)

| Метод | Шлях | Опис |
|---|---|---|
| GET | `/me/notifications?unread=true` | Останні 50 сповіщень (новіші спочатку) і кількість непрочитаних |
| PATCH | `/me/notifications/:id/read` | Позначити одне прочитаним → `204`; чуже або неіснуюче → `404 NOTIFICATION_NOT_FOUND` |
| POST | `/me/notifications/read-all` | Позначити всі прочитаними → `204` |

```http
GET /me/notifications
Authorization: Bearer <access>

200 {
  "unreadCount": 1,
  "items": [
    {
      "id": "…",
      "type": "EVENT_CANCELLED",
      "event": { "id": "…", "title": "KPI Jazz Night" },
      "createdAt": "2026-11-29T10:00:00.000Z",
      "readAt": null
    }
  ]
}
```

## Веб-інтерфейс

- У шапці — посилання «Notifications» з лічильником непрочитаних.
- Сторінка `/notifications`: перелік сповіщень із посиланням на подію, «Mark as read» для кожного і «Mark all as read».

## Тести

`backend/tests/integration/notifications.test.ts`: підтвердження реєстрації, скасування власником і адміністратором, розсилка всім учасникам при скасуванні події, лічильник і позначення прочитаним, доступ лише до власних сповіщень (`404` для чужих, `401` без токена).
