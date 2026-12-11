import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toasts',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack" aria-live="polite">
      <div
        *ngFor="let toast of toastService.toasts()"
        class="toast"
        [ngClass]="'toast-' + toast.kind"
        role="status"
      >
        <span>{{ toast.text }}</span>
        <button
          type="button"
          class="toast-close"
          aria-label="بستن پیام"
          (click)="toastService.dismiss(toast.id)"
        >
          ×
        </button>
      </div>
    </div>
  `,
})
export class ToastComponent {
  protected toastService = inject(ToastService);
}
