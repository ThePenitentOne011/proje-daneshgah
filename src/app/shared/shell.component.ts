import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';
import { MascotComponent } from './mascot.component';

export interface ShellSection {
  id: string;
  label: string;
}

/*
  App shell in the shape of Farshad's references: right sidebar with a faint
  geometric pattern and soft active pill (TVU LMS), official blue rail feel
  (my.medu.ir), big bottom nav on mobile so parents never hunt for actions.
*/
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, MascotComponent],
  template: `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand">
          <app-mascot [size]="46"></app-mascot>
          <div class="brand-text">
            <strong>مدرسه ما</strong>
            <span>سامانه مدیریت مدرسه</span>
          </div>
        </div>

        <div class="side-user" *ngIf="user">
          <span class="avatar" aria-hidden="true">{{ initial }}</span>
          <div>
            <strong>{{ user.name }}</strong>
            <span>{{ roleLabel }}</span>
          </div>
        </div>

        <nav class="side-nav" aria-label="بخش‌های صفحه">
          <button
            *ngFor="let section of sections"
            type="button"
            class="side-link"
            [class.active]="section.id === active"
            [attr.aria-current]="section.id === active ? 'page' : null"
            (click)="choose(section.id)"
          >
            {{ section.label }}
          </button>
        </nav>

        <button type="button" class="btn btn-ghost side-logout" (click)="logout()">
          خروج از حساب
        </button>
      </aside>

      <div class="shell-main">
        <header class="mobile-bar">
          <div class="brand">
            <app-mascot [size]="36"></app-mascot>
            <div class="brand-text">
              <strong>مدرسه ما</strong>
              <span *ngIf="user">{{ user.name }}، {{ roleLabel }}</span>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-small" (click)="logout()">
            خروج
          </button>
        </header>

        <main class="page">
          <ng-content></ng-content>
        </main>
      </div>
    </div>

    <nav class="bottom-nav" aria-label="بخش‌های صفحه">
      <button
        *ngFor="let section of sections"
        type="button"
        class="bottom-chip"
        [class.active]="section.id === active"
        [attr.aria-current]="section.id === active ? 'page' : null"
        (click)="choose(section.id)"
      >
        {{ section.label }}
      </button>
    </nav>
  `,
})
export class ShellComponent {
  @Input() sections: ShellSection[] = [];
  @Input() active = '';
  @Output() sectionChange = new EventEmitter<string>();

  private auth = inject(AuthService);
  private router = inject(Router);

  get user() {
    return this.auth.user();
  }

  get roleLabel(): string {
    return this.user ? ROLE_LABELS[this.user.role] : '';
  }

  get initial(): string {
    return this.user?.name?.trim().charAt(0) ?? '';
  }

  choose(id: string): void {
    this.sectionChange.emit(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
