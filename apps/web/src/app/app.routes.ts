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
      import('./features/discovery/find-tutors.component').then(
        (m) => m.FindTutorsComponent,
      ),
  },
  {
    path: 'community',
    loadComponent: () =>
      import('./features/community/community.component').then(
        (m) => m.CommunityComponent,
      ),
  },
  {
    path: 'community/:id',
    loadComponent: () =>
      import('./features/community/community.component').then(
        (m) => m.CommunityComponent,
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'parent/onboarding',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/parent-onboarding.component').then(
        (m) => m.ParentOnboardingComponent,
      ),
  },
  {
    path: 'tutor/onboarding',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboards/tutor-onboarding.component').then(
        (m) => m.TutorOnboardingComponent,
      ),
  },
  {
    path: 'tutor/dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboards/tutor-dashboard.component').then(
        (m) => m.TutorDashboardComponent,
      ),
  },
  {
    path: 'tutor/:id',
    loadComponent: () =>
      import('./features/discovery/tutor-profile.component').then(
        (m) => m.TutorProfileComponent,
      ),
  },
  {
    path: 'parent/dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboards/parent-dashboard.component').then(
        (m) => m.ParentDashboardComponent,
      ),
  },
  {
    path: 'messages',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/enquiries/enquiries-chat.component').then(
        (m) => m.EnquiriesChatComponent,
      ),
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboards/admin-dashboard.component').then(
        (m) => m.AdminDashboardComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
