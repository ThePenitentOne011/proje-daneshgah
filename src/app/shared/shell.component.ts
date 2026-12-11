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

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, MascotComponent],
  template: `
    <header class="glass-bar">
      <div class="glass-inner">
        <div class="brand">
          <app-mascot [size]="42"></app-mascot>
          <div class="brand-text">
            <strong>مدرسه ما</strong>
            <span *ngIf="user">{{ user.name }}، {{ roleLabel }}</span>
          </div>
        </div>

        <nav class="top-nav" aria-label="بخش‌های صفحه">
          <button
            *ngFor="let section of sections"
            type="button"
            class="nav-chip"
            [class.active]="section.id === active"
            [attr.aria-current]="section.id === active ? 'page' : null"
            (click)="choose(section.id)"
          >
            {{ section.label }}
          </button>
        </nav>

        <button type="button" class="btn btn-ghost btn-small" (click)="logout()">
          خروج
        </button>
      </div>
    </header>

    <main class="page">
      <ng-content></ng-content>
    </main>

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

  choose(id: string): void {
    this.sectionChange.emit(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
