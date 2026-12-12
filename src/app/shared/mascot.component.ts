import { Component, Input } from '@angular/core';

/*
  School mark: soft pastel owl, redrawn to match the calm LMS palette.
  No hard black outline; lavender body, mint belly, peach beak.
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
      <rect x="12" y="16" width="96" height="92" rx="26" fill="#ddd3f7" />
      <path d="M24 34 L38 16 L50 30" fill="#b7a6ec" />
      <path d="M96 34 L82 16 L70 30" fill="#b7a6ec" />
      <ellipse cx="60" cy="86" rx="26" ry="18" fill="#cdeede" />
      <circle cx="42" cy="58" r="15" fill="#ffffff" />
      <circle cx="78" cy="58" r="15" fill="#ffffff" />
      <circle cx="42" cy="58" r="6.5" fill="#3a3560" />
      <circle cx="78" cy="58" r="6.5" fill="#3a3560" />
      <path d="M52 72 L68 72 L60 84 Z" fill="#f4a261" />
      <circle cx="28" cy="74" r="6" fill="#f6c9d8" />
      <circle cx="92" cy="74" r="6" fill="#f6c9d8" />
    </svg>
  `,
  styles: [
    `
      .mascot {
        display: block;
      }
    `,
  ],
})
export class MascotComponent {
  @Input() size = 96;
}
