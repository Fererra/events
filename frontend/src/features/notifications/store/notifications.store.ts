import { create } from 'zustand';

/** Unread counter shared by the header badge and the notifications page. */
interface NotificationsState {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
}

export const useNotificationsStore = create<NotificationsState>()((set) => ({
  unreadCount: 0,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
}));
