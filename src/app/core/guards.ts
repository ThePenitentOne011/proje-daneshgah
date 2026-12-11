import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import type { Role } from './models';

/** فقط کاربر واردشده اجازه عبور دارد. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn) return true;
  return router.createUrlTree(['/login']);
};

/** فقط نقش مشخص‌شده اجازه ورود به این بخش را دارد. */
export function roleGuard(role: Role): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.currentUser();
    if (!auth.isLoggedIn || !user) return router.createUrlTree(['/login']);
    if (user.role !== role) return router.createUrlTree([auth.homeRoute(user.role)]);
    return true;
  };
}
