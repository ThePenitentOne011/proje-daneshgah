import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';

/** قاب مشترک صفحات داخلی: سربرگ با نام کاربر و دکمه خروج. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="app-header">
      <div class="inner">
        <div class="brand-wrap">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3">
              <polygon points="55,32 44.5,37.2 48.3,48.3 37.2,44.5 32,55 26.8,44.5 15.7,48.3 19.5,37.2 9,32 19.5,26.8 15.7,15.7 26.8,19.5 32,9 37.2,19.5 48.3,15.7 44.5,26.8"/>
              <circle cx="32" cy="32" r="4"/>
            </svg>
          </span>
          <div>
            <div class="brand">سامانه مدیریت مدرسه</div>
            <div class="who" *ngIf="user">
              {{ user.name }} — {{ roleLabel }}
            </div>
          </div>
        </div>
        <button class="btn-logout" type="button" (click)="logout()">خروج</button>
      </div>
    </header>
    <ng-content></ng-content>
  `,
})
export class ShellComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  get user() {
    return this.auth.currentUser();
  }

  get roleLabel(): string {
    const user = this.user;
    return user ? ROLE_LABELS[user.role] : '';
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
