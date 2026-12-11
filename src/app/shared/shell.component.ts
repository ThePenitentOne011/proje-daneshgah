import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';
import type { NavItem } from './ui';

/**
 * قاب مشترک صفحات داخلی: سربرگ چسبان با برند، نام و نقش کاربر و خروج.
 * ناوبری بخش‌ها: روی دسکتاپ ردیف بالای صفحه، روی موبایل منوی پایین.
 */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="app-header">
      <div class="inner">
        <div class="brand-wrap">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
                 stroke-linecap="round" stroke-linejoin="round">
              <path d="M7.5 7h9a5.5 5.5 0 0 1 5.4 6.6l-.7 2.6a2.6 2.6 0 0 1-4.5 1.1L15 15.5H9l-1.7 1.8a2.6 2.6 0 0 1-4.5-1.1l-.7-2.6A5.5 5.5 0 0 1 7.5 7z" />
              <path d="M7 10.5v4M5 12.5h4" />
              <circle cx="16" cy="11" r="0.6" fill="currentColor" />
              <circle cx="18.2" cy="13.2" r="0.6" fill="currentColor" />
            </svg>
          </span>
          <div class="brand-text">
            <div class="brand">سامانه مدیریت مدرسه</div>
            <div class="brand-sub">مدرسه به‌مثابه بازی</div>
            <div class="who" *ngIf="user">
              {{ user.name }} <span class="role-chip">{{ roleLabel }}</span>
            </div>
          </div>
        </div>

        <nav class="top-nav hud-nav" *ngIf="nav.length > 0" aria-label="بخش‌های سامانه">
          <button *ngFor="let item of nav" type="button"
                  [class.active]="item.id === active"
                  [attr.aria-current]="item.id === active ? 'page' : null"
                  (click)="navigate.emit(item.id)">
            <span class="icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                   stroke-linecap="round" stroke-linejoin="round">
                <path *ngFor="let d of item.icon" [attr.d]="d" />
              </svg>
            </span>
            {{ item.label }}
          </button>
        </nav>

        <button class="btn-logout" type="button" (click)="logout()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="m16 17 5-5-5-5" /><path d="M21 12H9" />
          </svg>
          خروج
        </button>
      </div>
    </header>

    <ng-content></ng-content>

    <nav class="bottom-nav" *ngIf="nav.length > 0" aria-label="بخش‌های سامانه">
      <button *ngFor="let item of nav" type="button"
              [class.active]="item.id === active"
              [attr.aria-current]="item.id === active ? 'page' : null"
              (click)="navigate.emit(item.id)">
        <span class="icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <path *ngFor="let d of item.icon" [attr.d]="d" />
          </svg>
        </span>
        {{ item.label }}
      </button>
    </nav>
  `,
})
export class ShellComponent {
  @Input() nav: NavItem[] = [];
  @Input() active = '';
  @Output() navigate = new EventEmitter<string>();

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
