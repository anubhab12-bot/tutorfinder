import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/**
 * Auth-ready route guard foundation.
 * Connected to real session/auth state signal in FTR-001 (PBI-005).
 */
export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  const isAuthenticated = false; // Replaced by AuthStore signal once FTR-001 is wired
  return isAuthenticated ? true : router.createUrlTree(['/login']);
};
