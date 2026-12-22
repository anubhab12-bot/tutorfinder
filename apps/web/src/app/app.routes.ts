import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'find-tutors',
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Find Tutors Nearby',
      description: 'Interactive map and list discovery arrives in Sprint 3 (FTR-005).',
    },
  },
  {
    path: 'tutor/:id',
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Tutor Profile',
      description: 'Detailed tutor profile, fees, and enquiry workflow.',
    },
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Sign In',
      description: 'Authentication UI connected to /api/v1/auth in FTR-001.',
    },
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Create Account',
      description: 'Parent and tutor registration UI arrives in FTR-001.',
    },
  },
  {
    path: 'tutor/onboarding',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Tutor Onboarding',
      description: 'Multi-step tutor profile setup arrives in Sprint 2 (FTR-002).',
    },
  },
  {
    path: 'tutor/dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Tutor Dashboard',
      description: 'Manage profile status, availability, and enquiries.',
    },
  },
  {
    path: 'parent/dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Parent Dashboard',
      description: 'Track enquiries and saved tutors.',
    },
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/placeholder/page-shell.component').then(
        (m) => m.PageShellComponent,
      ),
    data: {
      title: 'Admin Console',
      description: 'Verification queue, moderation, and audit logs (Sprint 2, FTR-007).',
    },
  },
  {
    path: '**',
    redirectTo: '',
  },
];
