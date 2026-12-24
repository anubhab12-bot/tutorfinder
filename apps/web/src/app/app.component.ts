import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { AuthStore } from './core/services/auth.store';

@Component({
  selector: 'tf-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="wrap nav">
        <a routerLink="/" class="brand">Tutor<span>Finder</span></a>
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
            <a routerLink="/messages" routerLinkActive="active">Enquiries &amp; Chat</a>
          }
          @if (auth.isAuthenticated() && !isTutor()) {
            <a [routerLink]="dashboardLink()" routerLinkActive="active">Dashboard</a>
          }
        </nav>
        <div class="navright">
          @if (auth.isAuthenticated()) {
            <span class="user-pill">{{ auth.user()?.fullName }}</span>
            <button type="button" class="btn btn-outline" (click)="logout()">Log out</button>
          } @else {
            <a routerLink="/login" class="btn btn-outline">Log in</a>
            <a routerLink="/register" class="btn btn-primary">Sign up</a>
          }
        </div>
        <button
          type="button"
          class="mobile-menu-btn"
          [attr.aria-expanded]="mobileMenuOpen()"
          aria-label="Toggle navigation menu"
          (click)="mobileMenuOpen.set(!mobileMenuOpen())"
        >
          {{ mobileMenuOpen() ? '✕' : '☰' }}
        </button>
      </div>
    </header>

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
    .brand { font: 800 22px 'Plus Jakarta Sans', sans-serif; letter-spacing: -0.04em; }
    .brand span { color: var(--purple); }
    .navlinks { display: flex; gap: 24px; color: var(--muted); font-weight: 600; }
    .navlinks a.active { color: var(--purple); }
    .navright { display: flex; align-items: center; gap: 10px; }
    .user-pill { font-size: 12px; font-weight: 700; color: var(--purple); background: var(--purple-soft); padding: 7px 11px; border-radius: 20px; }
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
      .mobile-menu-btn { display: inline-flex; }
      .mobile-drawer { display: block; }
    }
  `,
})
export class AppComponent {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly mobileMenuOpen = signal(false);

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
