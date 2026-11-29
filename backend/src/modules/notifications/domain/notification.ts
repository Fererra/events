export const NOTIFICATION_TYPES = [
  'REGISTRATION_CONFIRMED',
  'REGISTRATION_CANCELLED_BY_USER',
  'REGISTRATION_CANCELLED_BY_ADMIN',
  'EVENT_CANCELLED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationProps {
  id: string;
  userId: string;
  type: NotificationType;
  eventId: string;
  /** Snapshot of the event title, so the notification stays readable if the event changes. */
  eventTitle: string;
  createdAt: Date;
  readAt: Date | null;
}

/** An in-app message to one user about something that happened to their registration / event. */
export class Notification {
  private constructor(private props: NotificationProps) {}

  static create(input: Omit<NotificationProps, 'readAt'>): Notification {
    return new Notification({ ...input, readAt: null });
  }

  static restore(props: NotificationProps): Notification {
    return new Notification({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string {
    return this.props.userId;
  }
  get type(): NotificationType {
    return this.props.type;
  }
  get eventId(): string {
    return this.props.eventId;
  }
  get eventTitle(): string {
    return this.props.eventTitle;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get readAt(): Date | null {
    return this.props.readAt;
  }

  isRead(): boolean {
    return this.props.readAt !== null;
  }

  /** Idempotent: keeps the first read time. */
  markRead(now: Date): void {
    if (!this.props.readAt) this.props.readAt = now;
  }
}
