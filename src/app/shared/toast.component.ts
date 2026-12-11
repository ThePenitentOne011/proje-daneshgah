import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../core/toast.service';

/** نمایش اعلان‌های گذرا؛ پایین صفحه روی موبایل (بالای منو)، گوشه صفحه روی دسکتاپ. */
@Component({
  selector: 'app-toasts',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack" aria-live="polite">
      <div class="toast" [ngClass]="t.kind" *ngFor="let t of toast.toasts()">
        <span class="toast-icon" aria-hidden="true">
          <svg *ngIf="t.kind === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <svg *ngIf="t.kind === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 8v5" /><path d="M12 16.5h.01" />
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          </svg>
          <svg *ngIf="t.kind === 'info'" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 16v-5" /><path d="M12 8h.01" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <span class="toast-text">{{ t.text }}</span>
        <button type="button" class="toast-close" aria-label="بستن اعلان"
                (click)="toast.dismiss(t.id)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
               stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  `,
})
export class ToastComponent {
  readonly toast = inject(ToastService);
}
