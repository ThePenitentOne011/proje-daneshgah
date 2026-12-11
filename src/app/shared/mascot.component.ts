import { Component, Input } from '@angular/core';

/*
  Custom illustration for the school: a geometric owl built from flat shapes.
  It is the identity motif, repeated on login, empty states and the header.
*/
@Component({
  selector: 'app-mascot',
  standalone: true,
  template: `
    <svg
      [attr.width]="size"
      [attr.height]="size"
      viewBox="0 0 120 120"
      role="img"
      aria-label="نشان مدرسه"
      class="mascot"
    >
      <rect x="14" y="18" width="92" height="88" rx="10" fill="#ffd60a" stroke="#141414" stroke-width="5" />
      <path d="M14 44 L60 18 L106 44" fill="none" stroke="#141414" stroke-width="5" stroke-linejoin="round" />
      <circle cx="42" cy="62" r="15" fill="#ffffff" stroke="#141414" stroke-width="5" />
      <circle cx="78" cy="62" r="15" fill="#ffffff" stroke="#141414" stroke-width="5" />
      <circle cx="42" cy="62" r="6" fill="#141414" />
      <circle cx="78" cy="62" r="6" fill="#141414" />
      <path d="M52 82 L68 82 L60 94 Z" fill="#ff4d2e" stroke="#141414" stroke-width="4" stroke-linejoin="round" />
      <path d="M28 30 L36 14 L46 28" fill="#2e6bff" stroke="#141414" stroke-width="4" stroke-linejoin="round" />
      <path d="M92 30 L84 14 L74 28" fill="#2e6bff" stroke="#141414" stroke-width="4" stroke-linejoin="round" />
    </svg>
  `,
  styles: [
    `
      .mascot {
        display: block;
        filter: drop-shadow(5px 5px 0 #141414);
      }
    `,
  ],
})
export class MascotComponent {
  @Input() size = 96;
}
