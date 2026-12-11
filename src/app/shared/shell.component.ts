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
        <div>
          <div class="brand">سامانه مدیریت مدرسه</div>
          <div class="who" *ngIf="user">
            {{ user.name }} — {{ roleLabel }}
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
