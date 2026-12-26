import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

/*
  LMS-style greeting banner, after Farshad's reference screenshots:
  pastel greeting banner with a progress ring (TVU LMS).
*/

@Component({
  selector: 'app-greeting-banner',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="banner">
      <div class="banner-text">
        <span class="banner-date">{{ dateLabel }}</span>
        <h1>{{ title }}</h1>
        <p>{{ subtitle }}</p>
        <div class="banner-chips" *ngIf="chips.length">
          <span *ngFor="let chip of chips" class="banner-chip">{{ chip }}</span>
        </div>
      </div>
      <div class="banner-ring" *ngIf="ringLabel">
        <svg viewBox="0 0 120 120" role="img" [attr.aria-label]="ringLabel + ' ' + ringText">
          <circle cx="60" cy="60" r="52" class="ring-track" />
          <circle cx="60" cy="60" r="52" class="ring-fill" [style.stroke-dashoffset]="ringOffset" />
        </svg>
        <div class="ring-center">
          <strong>{{ ringText }}</strong>
          <span>{{ ringLabel }}</span>
        </div>
      </div>
    </header>
  `,
})
export class GreetingBannerComponent {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() dateLabel = '';
  @Input() chips: string[] = [];
  @Input() ringPercent = 0;
  @Input() ringText = '';
  @Input() ringLabel = '';

  get ringOffset(): number {
    const circumference = 2 * Math.PI * 52;
    const percent = Math.max(0, Math.min(100, this.ringPercent));
    return circumference * (1 - percent / 100);
  }
}
