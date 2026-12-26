import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ROLE_HOME, type Role } from './models';

export function roleGuard(role: Role): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user();
    if (!auth.isLoggedIn || !user) return router.createUrlTree(['/login']);
    if (user.role === role) return true;
    return router.createUrlTree([ROLE_HOME[user.role]]);
  };
}

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();
  if (auth.isLoggedIn && user) return router.createUrlTree([ROLE_HOME[user.role]]);
  return true;
};
