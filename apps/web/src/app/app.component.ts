import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { ApiService } from './core/services/api.service';
import { AuthStore } from './core/services/auth.store';
import { NotificationItem, NotificationsStore } from './core/services/notifications.store';

interface RootCarryoverItem {
  tutorId: string;
  tutorName: string;
  batchId: string;
  batchName: string;
  nextClassLevel: string;
  studentName: string;
  myDecision: 'YES' | 'NO' | null;
}

@Component({
  selector: 'tf-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  template: `
    <header class="topbar">
      <div class="wrap nav">
        <a routerLink="/" class="brand" (click)="closeMenu()">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none" class="brand-svg">
              <rect width="64" height="64" rx="14" fill="#1e3a8a" />
              <path d="M16 21h18v5H27.5v20h-5.5V26H16v-5z" fill="#ffffff" />
              <path d="M37 21h12v5h-6.5v5.5H48v4.8h-5.5V46H37V21z" fill="#ffffff" />
              <circle cx="50" cy="16" r="4.5" fill="#10b981" />
            </svg>
          </span>
          <span>Tutor<span class="brand-accent">Finder</span></span>
        </a>
        <nav class="navlinks" aria-label="Main navigation">
          @if (!isTutor()) {
            <a routerLink="/find-tutors" routerLinkActive="active">Find Tutors</a>
          }
          <a routerLink="/community" routerLinkActive="active">Community</a>
          @if (!auth.isAuthenticated()) {
            <a routerLink="/register" [queryParams]="{ role: 'TUTOR' }" routerLinkActive="active">Become a Tutor</a>
          } @else if (isTutor()) {
            <a
              [routerLink]="auth.user()?.tutorProfileId ? ['/tutor', auth.user()!.tutorProfileId!] : '/tutor/onboarding'"
              routerLinkActive="active"
            >
              Tutor Profile
            </a>
          }
          @if (auth.isAuthenticated()) {
            <a routerLink="/messages" routerLinkActive="active">
              Enquiries &amp; Chat
              @if (notifications.unreadChatCount() > 0) {
                <span class="nav-chat-badge">{{ notifications.unreadChatCount() }}</span>
              }
            </a>
          }
          @if (auth.isAuthenticated() && !isTutor()) {
            <a [routerLink]="dashboardLink()" routerLinkActive="active">Dashboard</a>
          }
        </nav>
        <div class="navright">
          @if (auth.isAuthenticated()) {
            <a
              routerLink="/messages"
              class="notif-bell-btn"
              aria-label="Chat"
              title="Enquiries & Chat"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="nav-icon" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              @if (notifications.unreadChatCount() > 0) {
                <span class="notif-badge">{{ notifications.unreadChatCount() }}</span>
              }
            </a>
            <button
              type="button"
              class="notif-bell-btn"
              aria-label="Notifications"
              (click)="toggleNotifs()"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="nav-icon" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              @if (notifications.unreadCount() > 0) {
                <span class="notif-badge">{{ notifications.unreadCount() }}</span>
              }
            </button>
            <span class="user-pill">{{ auth.user()?.fullName }}</span>
            <button type="button" class="btn btn-outline" (click)="logout()">Log out</button>
          } @else {
            <a routerLink="/login" class="btn btn-outline">Log in</a>
            <a routerLink="/register" class="btn btn-primary">Sign up</a>
          }
        </div>
        <div class="mobile-right-actions">
          @if (auth.isAuthenticated()) {
            <a
              routerLink="/messages"
              class="notif-bell-btn"
              aria-label="Chat"
              title="Enquiries & Chat"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="nav-icon" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              @if (notifications.unreadChatCount() > 0) {
                <span class="notif-badge">{{ notifications.unreadChatCount() }}</span>
              }
            </a>
            <button
              type="button"
              class="notif-bell-btn"
              aria-label="Notifications"
              (click)="toggleNotifs()"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="nav-icon" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              @if (notifications.unreadCount() > 0) {
                <span class="notif-badge">{{ notifications.unreadCount() }}</span>
              }
            </button>
          }
          <button
            type="button"
            class="mobile-menu-btn"
            [attr.aria-expanded]="mobileMenuOpen()"
            aria-label="Toggle navigation menu"
            (click)="toggleMenu()"
          >
            {{ mobileMenuOpen() ? '✕' : '☰' }}
          </button>
        </div>
      </div>
    </header>

    @if (notifOpen() && auth.isAuthenticated()) {
      <div class="notif-panel-wrap">
        <div class="wrap notif-panel-host">
          <div class="notif-panel card" role="dialog" aria-label="Notifications">
            <div class="notif-head">
              <strong>Notifications</strong>
              <div class="notif-head-actions">
                @if (notifications.unreadCount() > 0) {
                  <button type="button" class="notif-link-btn" (click)="notifications.markAllRead()">
                    Mark all read
                  </button>
                }
                <button type="button" class="notif-close-btn" (click)="notifOpen.set(false)">✕</button>
              </div>
            </div>

            @if (notifications.pushSupported() && !notifications.pushEnabled()) {
              <div class="push-prompt">
                <div>
                  <strong>Get alerts even when app is closed</strong>
                  <p class="muted-sm">Receive mobile &amp; desktop notifications for enquiries, seats &amp; chats.</p>
                </div>
                <button
                  type="button"
                  class="btn btn-primary push-enable-btn"
                  [disabled]="notifications.pushBusy()"
                  (click)="notifications.enablePushNotifications()"
                >
                  {{ notifications.pushBusy() ? 'Enabling...' : 'Enable Alerts' }}
                </button>
              </div>
            } @else if (notifications.pushStatus()) {
              <div class="push-status-msg">{{ notifications.pushStatus() }}</div>
            }

            <div class="notif-list">
              @if (notifications.items().length === 0) {
                <p class="notif-empty">No notifications yet.</p>
              } @else {
                @for (n of notifications.items(); track n._id) {
                  <button
                    type="button"
                    class="notif-item"
                    [class.unread]="!n.read"
                    (click)="openNotification(n)"
                  >
                    <div class="notif-item-top">
                      <strong>{{ n.title }}</strong>
                      <span class="notif-time">{{ n.createdAt | date: 'shortTime' }}</span>
                    </div>
                    <p>{{ n.body }}</p>
                  </button>
                }
              }
            </div>
          </div>
        </div>
      </div>
    }

    @if (mobileMenuOpen()) {
      <div class="mobile-drawer" role="dialog" aria-label="Mobile navigation">
        <div class="wrap mobile-drawer-inner">
          @if (auth.isAuthenticated()) {
            <div class="mobile-user-row">
              <span class="user-pill mobile-pill">{{ auth.user()?.fullName }}</span>
            </div>
          }
          <nav class="mobile-navlinks" aria-label="Mobile navigation links">
            @if (!isTutor()) {
              <a routerLink="/find-tutors" routerLinkActive="active" (click)="closeMenu()">Find Tutors</a>
            }
            <a routerLink="/community" routerLinkActive="active" (click)="closeMenu()">Community</a>
            @if (!auth.isAuthenticated()) {
              <a routerLink="/register" [queryParams]="{ role: 'TUTOR' }" routerLinkActive="active" (click)="closeMenu()">Become a Tutor</a>
            } @else if (isTutor()) {
              <a
                [routerLink]="auth.user()?.tutorProfileId ? ['/tutor', auth.user()!.tutorProfileId!] : '/tutor/onboarding'"
                routerLinkActive="active"
                (click)="closeMenu()"
              >
                Tutor Profile
              </a>
            }
            @if (auth.isAuthenticated()) {
              <a routerLink="/messages" routerLinkActive="active" (click)="closeMenu()">Enquiries &amp; Chat</a>
            }
            @if (auth.isAuthenticated() && !isTutor()) {
              <a [routerLink]="dashboardLink()" routerLinkActive="active" (click)="closeMenu()">Dashboard</a>
            }
          </nav>
          <div class="mobile-auth-actions">
            @if (auth.isAuthenticated()) {
              <button type="button" class="btn btn-outline full" (click)="logout()">Log out</button>
            } @else {
              <a routerLink="/login" class="btn btn-outline full" (click)="closeMenu()">Log in</a>
              <a routerLink="/register" class="btn btn-primary full" (click)="closeMenu()">Sign up</a>
            }
          </div>
        </div>
      </div>
    }

    <main>
      <router-outlet />
    </main>

    @if (activeCarryoverPopup(); as cp) {
      <div
        class="carry-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="carry-popup-title"
        (click)="dismissCarryoverPopup()"
      >
        <div class="carry-modal" (click)="$event.stopPropagation()">
          <span class="carry-badge">Class Promotion Carryover</span>
          <h3 id="carry-popup-title">
            Carry over {{ cp.studentName }} to {{ cp.nextClassLevel }}?
          </h3>
          <p class="carry-body">
            <strong>{{ cp.tutorName }}</strong> is asking if you want to carry over
            <strong>{{ cp.studentName }}</strong> from <strong>{{ cp.batchName }}</strong>
            to <strong>{{ cp.nextClassLevel }}</strong>. If you choose <strong>Yes</strong>,
            your next-class seat will be booked automatically.
          </p>
          @if (carryoverStatus()) {
            <p class="carry-status">{{ carryoverStatus() }}</p>
          }
          <div class="carry-actions">
            <button
              type="button"
              class="btn btn-outline"
              [disabled]="respondingCarryover()"
              (click)="dismissCarryoverPopup()"
            >
              Later
            </button>
            <button
              type="button"
              class="btn btn-outline"
              [disabled]="respondingCarryover()"
              (click)="answerCarryoverPopup(cp, 'NO')"
            >
              No
            </button>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="respondingCarryover()"
              (click)="answerCarryoverPopup(cp, 'YES')"
            >
              {{ respondingCarryover() ? 'Booking...' : 'Yes, Carry Over' }}
            </button>
          </div>
        </div>
      </div>
    }

    <footer class="footer">
      <div class="wrap footer-inner">
        <strong>TutorFinder</strong>
        <span>Hyperlocal home-tutor discovery marketplace · Privacy-first · In-person only</span>
      </div>
    </footer>
  `,
  styles: `
    .topbar { height: 72px; background: var(--white); border-bottom: 1px solid var(--line); display: flex; align-items: center; position: sticky; top: 0; z-index: 30; }
    .nav { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 16px; }
    .brand { display: inline-flex; align-items: center; gap: 9px; font: 800 21px 'Plus Jakarta Sans', sans-serif; letter-spacing: -0.04em; color: var(--ink); }
    .brand-mark { width: 32px; height: 32px; display: inline-flex; flex-shrink: 0; }
    .brand-svg { width: 100%; height: 100%; display: block; }
    .brand-accent { color: var(--purple); }
    .navlinks { display: flex; gap: 24px; color: var(--muted); font-weight: 600; }
    .navlinks a.active { color: var(--purple); }
    .nav-chat-badge { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #dc2626; color: #ffffff; font-size: 10px; font-weight: 800; margin-left: 5px; }
    .navright { display: flex; align-items: center; gap: 10px; }
    .user-pill { font-size: 12px; font-weight: 700; color: var(--purple); background: var(--purple-soft); padding: 7px 11px; border-radius: 20px; }
    .mobile-right-actions { display: none; align-items: center; gap: 8px; }
    .notif-bell-btn { position: relative; border: 1px solid var(--line); background: var(--white); color: var(--ink); border-radius: 10px; width: 38px; height: 38px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease; }
    .notif-bell-btn:hover { border-color: var(--ink); background: var(--bg); }
    .nav-icon { width: 18px; height: 18px; display: block; }
    .notif-badge { position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #dc2626; color: #ffffff; font-size: 10px; font-weight: 800; display: grid; place-items: center; }
    .notif-panel-wrap { position: fixed; inset: 74px 0 auto 0; z-index: 40; pointer-events: none; }
    .notif-panel-host { display: flex; justify-content: flex-end; }
    .notif-panel { pointer-events: auto; width: min(380px, 100%); max-height: 74vh; display: flex; flex-direction: column; padding: 0; overflow: hidden; box-shadow: 0 14px 36px rgba(17, 24, 39, 0.16); }
    .notif-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line); background: #faf9f6; }
    .notif-head-actions { display: flex; align-items: center; gap: 10px; }
    .notif-link-btn { border: 0; background: transparent; color: var(--purple); font-size: 12px; font-weight: 700; cursor: pointer; padding: 0; }
    .notif-close-btn { border: 0; background: transparent; color: var(--muted); font-size: 15px; cursor: pointer; padding: 2px 4px; }
    .push-prompt { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; background: var(--purple-soft); border-bottom: 1px solid #dbe4ff; font-size: 12px; }
    .muted-sm { margin: 2px 0 0; font-size: 11px; color: var(--muted); }
    .push-enable-btn { padding: 7px 11px; font-size: 11px; flex-shrink: 0; }
    .push-status-msg { padding: 8px 14px; font-size: 12px; font-weight: 600; color: var(--green); background: var(--green-soft); border-bottom: 1px solid var(--line); }
    .notif-list { overflow-y: auto; display: grid; }
    .notif-empty { padding: 24px 16px; text-align: center; color: var(--muted); margin: 0; font-size: 13px; }
    .notif-item { text-align: left; border: 0; border-bottom: 1px solid #f1f2f6; background: var(--white); padding: 12px 14px; display: grid; gap: 4px; cursor: pointer; }
    .notif-item.unread { background: #f5f7ff; }
    .notif-item-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; }
    .notif-time { font-size: 10px; color: var(--muted); flex-shrink: 0; }
    .notif-item p { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.4; }
    .mobile-menu-btn { display: none; border: 1px solid var(--line); background: var(--white); color: var(--ink); border-radius: 10px; width: 42px; height: 42px; font-size: 20px; font-weight: 700; cursor: pointer; align-items: center; justify-content: center; }
    .mobile-drawer { display: none; background: var(--white); border-bottom: 1px solid var(--line); box-shadow: 0 12px 28px rgba(23, 25, 45, 0.08); position: sticky; top: 72px; z-index: 29; }
    .mobile-drawer-inner { padding-top: 14px; padding-bottom: 18px; display: grid; gap: 12px; }
    .mobile-user-row { display: flex; }
    .mobile-pill { display: inline-block; }
    .mobile-navlinks { display: grid; gap: 4px; }
    .mobile-navlinks a { padding: 10px 12px; border-radius: 10px; font-weight: 600; color: var(--ink); }
    .mobile-navlinks a.active { background: var(--purple-soft); color: var(--purple); }
    .mobile-auth-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 8px; border-top: 1px solid var(--line); }
    .full { width: 100%; }
    main { min-height: calc(100vh - 160px); }
    .footer { background: var(--ink); color: var(--white); padding: 28px 0; margin-top: 48px; }
    .footer-inner { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; font-size: 13px; }
    @media (max-width: 820px) {
      .navlinks, .navright { display: none; }
      .mobile-right-actions, .mobile-menu-btn { display: inline-flex; }
      .mobile-drawer { display: block; }
    }
    .carry-backdrop { position: fixed; inset: 0; z-index: 1400; background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(2px); display: grid; place-items: center; padding: 16px; }
    .carry-modal { width: 100%; max-width: 440px; background: var(--white); border-radius: 16px; padding: 22px; border: 1px solid var(--line); box-shadow: 0 20px 48px rgba(15, 23, 42, 0.24); display: grid; gap: 12px; justify-items: start; }
    .carry-badge { font-size: 11px; font-weight: 800; color: var(--purple); background: var(--purple-soft); padding: 4px 10px; border-radius: 999px; }
    .carry-modal h3 { margin: 0; font-size: 18px; }
    .carry-body { margin: 0; font-size: 13px; color: var(--muted); line-height: 1.5; }
    .carry-status { margin: 0; font-size: 12px; font-weight: 700; color: var(--green); }
    .carry-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; width: 100%; margin-top: 4px; }
  `,
})
export class AppComponent {
  readonly auth = inject(AuthStore);
  readonly notifications = inject(NotificationsStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly mobileMenuOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly carryoverQueue = signal<RootCarryoverItem[]>([]);
  readonly activeCarryoverPopup = signal<RootCarryoverItem | null>(null);
  readonly respondingCarryover = signal(false);
  readonly carryoverStatus = signal('');
  private lastCheckedUserId = '';
  private readonly dismissedBatchIds = new Set<string>();
  private carryoverPollHandle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      const token = this.auth.accessToken();
      if (
        !user ||
        !token ||
        token.startsWith('preview-') ||
        user.role === UserRole.TUTOR
      ) {
        this.lastCheckedUserId = '';
        this.activeCarryoverPopup.set(null);
        if (this.carryoverPollHandle) {
          clearInterval(this.carryoverPollHandle);
          this.carryoverPollHandle = null;
        }
        return;
      }
      if (user.id !== this.lastCheckedUserId) {
        this.lastCheckedUserId = user.id;
        this.checkCarryoverPrompts();
        if (!this.carryoverPollHandle) {
          this.carryoverPollHandle = setInterval(
            () => this.checkCarryoverPrompts(),
            20000,
          );
        }
      }
    });
  }

  private checkCarryoverPrompts(): void {
    this.api
      .get<{ items: RootCarryoverItem[] }>('/tutors/my-carryover-requests')
      .subscribe({
        next: (res) => {
          const pending = (res.items ?? []).filter(
            (i) => i.myDecision === null && !this.dismissedBatchIds.has(i.batchId),
          );
          this.carryoverQueue.set(pending);
          if (!this.activeCarryoverPopup()) {
            this.activeCarryoverPopup.set(pending[0] ?? null);
          }
        },
      });
  }

  dismissCarryoverPopup(): void {
    const cur = this.activeCarryoverPopup();
    if (cur) {
      this.dismissedBatchIds.add(cur.batchId);
    }
    this.activeCarryoverPopup.set(null);
  }

  answerCarryoverPopup(item: RootCarryoverItem, decision: 'YES' | 'NO'): void {
    if (this.respondingCarryover()) return;
    this.respondingCarryover.set(true);
    this.carryoverStatus.set('');
    this.api
      .post<{
        decision: 'YES' | 'NO';
        targetBatchName?: string;
        assignedSeatNumber?: number | null;
      }>(`/tutors/${item.tutorId}/batches/${item.batchId}/carryover-response`, {
        decision,
      })
      .subscribe({
        next: (res) => {
          this.respondingCarryover.set(false);
          const remaining = this.carryoverQueue().filter(
            (q) => q.batchId !== item.batchId,
          );
          this.carryoverQueue.set(remaining);
          if (res.decision === 'YES' && remaining.length === 0) {
            this.carryoverStatus.set(
              `Seat S${res.assignedSeatNumber} booked in ${res.targetBatchName}!`,
            );
            setTimeout(() => {
              this.carryoverStatus.set('');
              this.activeCarryoverPopup.set(null);
            }, 1400);
          } else {
            this.activeCarryoverPopup.set(remaining[0] ?? null);
          }
        },
        error: () => this.respondingCarryover.set(false),
      });
  }

  toggleMenu(): void {
    this.notifOpen.set(false);
    this.mobileMenuOpen.set(!this.mobileMenuOpen());
  }

  toggleNotifs(): void {
    this.mobileMenuOpen.set(false);
    this.notifOpen.set(!this.notifOpen());
    if (this.notifOpen()) {
      this.notifications.refresh();
    }
  }

  openNotification(n: NotificationItem): void {
    if (!n.read) {
      this.notifications.markRead(n._id);
    }
    this.notifOpen.set(false);
    this.router.navigateByUrl(n.link || '/messages');
  }

  closeMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  isTutor(): boolean {
    return this.auth.user()?.role === UserRole.TUTOR;
  }

  dashboardLink(): string {
    const role = this.auth.user()?.role;
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) return '/admin';
    if (role === UserRole.TUTOR) return '/tutor/dashboard';
    return '/parent/dashboard';
  }

  logout(): void {
    this.mobileMenuOpen.set(false);
    this.auth.clearSession();
    this.router.navigateByUrl('/');
  }
}
