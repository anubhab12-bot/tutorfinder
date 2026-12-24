import { Component, inject } from '@angular/core';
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
      </div>
    </header>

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
    .topbar { height: 72px; background: var(--white); border-bottom: 1px solid var(--line); display: flex; align-items: center; position: sticky; top: 0; z-index: 10; }
    .nav { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 16px; }
    .brand { font: 800 22px 'Plus Jakarta Sans', sans-serif; letter-spacing: -0.04em; }
    .brand span { color: var(--purple); }
    .navlinks { display: flex; gap: 24px; color: var(--muted); font-weight: 600; }
    .navlinks a.active { color: var(--purple); }
    .navright { display: flex; align-items: center; gap: 10px; }
    .user-pill { font-size: 12px; font-weight: 700; color: var(--purple); background: var(--purple-soft); padding: 7px 11px; border-radius: 20px; }
    main { min-height: calc(100vh - 160px); }
    .footer { background: var(--ink); color: var(--white); padding: 28px 0; margin-top: 48px; }
    .footer-inner { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; font-size: 13px; }
    @media (max-width: 720px) { .navlinks, .user-pill { display: none; } }
  `,
})
export class AppComponent {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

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
    this.auth.clearSession();
    this.router.navigateByUrl('/');
  }
}
