import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { AuthStore } from './auth.store';

export interface NotificationItem {
  _id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationsStore {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);

  readonly items = signal<NotificationItem[]>([]);
  readonly unreadCount = signal(0);
  readonly unreadChatCount = computed(
    () =>
      this.items().filter(
        (n) =>
          !n.read &&
          (n.type === 'MESSAGE_RECEIVED' || n.type === 'ENQUIRY_RECEIVED'),
      ).length,
  );
  readonly pushSupported = signal(
    typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window,
  );
  readonly pushEnabled = signal(false);
  readonly pushBusy = signal(false);
  readonly pushStatus = signal('');

  private pollHandle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const authed = this.auth.isAuthenticated();
      if (authed) {
        this.refresh();
        this.syncExistingPushSubscription();
        if (!this.pollHandle) {
          this.pollHandle = setInterval(() => this.refresh(), 15000);
        }
      } else {
        this.items.set([]);
        this.unreadCount.set(0);
        if (this.pollHandle) {
          clearInterval(this.pollHandle);
          this.pollHandle = null;
        }
      }
    });
  }

  refresh(): void {
    if (!this.auth.isAuthenticated()) return;
    this.api
      .get<{ items: NotificationItem[]; unreadCount: number }>('/notifications/my')
      .subscribe({
        next: (res) => {
          this.items.set(res.items ?? []);
          this.unreadCount.set(res.unreadCount ?? 0);
        },
      });
  }

  markRead(id: string): void {
    this.items.update((list) =>
      list.map((item) => (item._id === id ? { ...item, read: true } : item)),
    );
    this.unreadCount.set(this.items().filter((i) => !i.read).length);
    this.api.patch(`/notifications/${id}/read`, {}).subscribe();
  }

  markAllRead(): void {
    this.items.update((list) => list.map((item) => ({ ...item, read: true })));
    this.unreadCount.set(0);
    this.api.patch('/notifications/read-all', {}).subscribe();
  }

  private async syncExistingPushSubscription(): Promise<void> {
    if (!this.pushSupported()) return;
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      const existing = await reg.pushManager.getSubscription();
      if (existing && Notification.permission === 'granted') {
        this.pushEnabled.set(true);
        this.uploadSubscription(existing);
      }
    } catch {
      // Ignore SW registration failure on unsupported origins
    }
  }

  async enablePushNotifications(): Promise<void> {
    if (!this.pushSupported() || this.pushBusy()) return;
    this.pushBusy.set(true);
    this.pushStatus.set('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        this.pushStatus.set('Permission blocked in browser settings.');
        this.pushBusy.set(false);
        return;
      }

      const reg = await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;

      const keyRes = await new Promise<{ publicKey: string }>((resolve, reject) => {
        this.api
          .get<{ publicKey: string }>('/notifications/vapid-public-key')
          .subscribe({ next: resolve, error: reject });
      });

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(keyRes.publicKey) as BufferSource,
      });

      this.uploadSubscription(sub);
      this.pushEnabled.set(true);
      this.pushStatus.set('Background & mobile alerts enabled!');
    } catch {
      this.pushStatus.set('Could not enable push on this browser.');
    } finally {
      this.pushBusy.set(false);
    }
  }

  private uploadSubscription(sub: PushSubscription): void {
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.['p256dh'] || !json.keys?.['auth']) return;
    this.api
      .post('/notifications/subscribe', {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys['p256dh'], auth: json.keys['auth'] },
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      })
      .subscribe();
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}
