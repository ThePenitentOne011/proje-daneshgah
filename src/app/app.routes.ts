import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';

/**
 * مسیرهای سامانه؛ بخش هر نقش به صورت تنبل (lazy) بارگذاری می‌شود
 * تا صفحه والدین روی موبایل سریع باز شود.
 */
export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'principal',
    canActivate: [authGuard, roleGuard('principal')],
    loadComponent: () =>
      import('./features/principal/principal.component').then((m) => m.PrincipalComponent),
  },
  {
    path: 'teacher',
    canActivate: [authGuard, roleGuard('teacher')],
    loadComponent: () =>
      import('./features/teacher/teacher.component').then((m) => m.TeacherComponent),
  },
  {
    path: 'student',
    canActivate: [authGuard, roleGuard('student')],
    loadComponent: () =>
      import('./features/student/student.component').then((m) => m.StudentComponent),
  },
  {
    path: 'parent',
    canActivate: [authGuard, roleGuard('parent')],
    loadComponent: () =>
      import('./features/parent/parent.component').then((m) => m.ParentComponent),
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
