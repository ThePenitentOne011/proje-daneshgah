import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'parent',
    canActivate: [roleGuard('parent')],
    loadComponent: () =>
      import('./features/parent/parent.component').then((m) => m.ParentComponent),
  },
  {
    path: 'student',
    canActivate: [roleGuard('student')],
    loadComponent: () =>
      import('./features/student/student.component').then(
        (m) => m.StudentComponent,
      ),
  },
  {
    path: 'teacher',
    canActivate: [roleGuard('teacher')],
    loadComponent: () =>
      import('./features/teacher/teacher.component').then(
        (m) => m.TeacherComponent,
      ),
  },
  {
    path: 'principal',
    canActivate: [roleGuard('principal')],
    loadComponent: () =>
      import('./features/principal/principal.component').then(
        (m) => m.PrincipalComponent,
      ),
  },
  { path: '**', redirectTo: 'login' },
];
