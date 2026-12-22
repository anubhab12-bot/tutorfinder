import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'tf-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="wrap nav">
        <a routerLink="/" class="brand">Tutor<span>Finder</span></a>
        <nav class="navlinks" aria-label="Main navigation">
          <a routerLink="/find-tutors" routerLinkActive="active">Find Tutors</a>
          <a routerLink="/register" routerLinkActive="active">Become a Tutor</a>
        </nav>
        <div class="navright">
          <a routerLink="/login" class="btn btn-outline">Log in</a>
          <a routerLink="/register" class="btn btn-primary">Sign up</a>
        </div>
      </div>
    </header>

    <main>
      <router-outlet />
    </main>

    <footer class="footer">
      <div class="wrap footer-inner">
        <strong>TutorFinder</strong>
        <span>Hyperlocal home-tutor discovery marketplace</span>
      </div>
    </footer>
  `,
  styles: `
    .topbar {
      height: 72px;
      background: var(--white);
      border-bottom: 1px solid var(--line);
      display: flex;
      align-items: center;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: 16px;
    }
    .brand {
      font: 800 22px 'Plus Jakarta Sans', sans-serif;
      letter-spacing: -0.04em;
    }
    .brand span {
      color: var(--purple);
    }
    .navlinks {
      display: flex;
      gap: 24px;
      color: var(--muted);
      font-weight: 600;
    }
    .navlinks a.active {
      color: var(--purple);
    }
    .navright {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    main {
      min-height: calc(100vh - 160px);
    }
    .footer {
      background: var(--ink);
      color: var(--white);
      padding: 28px 0;
      margin-top: 48px;
    }
    .footer-inner {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    @media (max-width: 720px) {
      .navlinks {
        display: none;
      }
    }
  `,
})
export class AppComponent {}
