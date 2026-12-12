import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ShellSection } from './shell.component';

/*
  LMS-style pieces copied in spirit from Farshad's reference screenshots:
  pastel greeting banner with a progress ring (TVU LMS) and a categorized,
  searchable service grid with frequent services (my.medu.ir single window).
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
          <circle
            cx="60"
            cy="60"
            r="52"
            class="ring-fill"
            [style.stroke-dashoffset]="ringOffset"
          />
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

const SERVICE_CATEGORY: Record<string, string> = {
  today: 'خدمات اصلی',
  home: 'خدمات اصلی',
  overview: 'خدمات اصلی',
  attendance: 'خدمات آموزشی',
  grades: 'خدمات آموزشی',
  homework: 'خدمات آموزشی',
  students: 'خدمات اداری',
  news: 'اطلاع‌رسانی',
};

const SERVICE_HINT: Record<string, string> = {
  today: 'وضعیت امروز فرزندتان',
  home: 'خلاصه امروز و هفته',
  overview: 'حضور امروز و کلاس‌ها',
  attendance: 'ثبت حاضر، غایب و تأخیر',
  grades: 'نمره‌های ثبت‌شده',
  homework: 'تکلیف‌های پیش رو',
  students: 'فهرست و جستجوی دانش‌آموزان',
  news: 'اطلاعیه‌های مدرسه',
};

@Component({
  selector: 'app-service-grid',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="services" aria-label="خدمات سامانه">
      <div class="services-head">
        <h2 class="section-title">خدمات سامانه</h2>
        <div class="service-search">
          <label class="visually-hidden" for="service-search">جستجوی خدمت</label>
          <input
            id="service-search"
            type="search"
            placeholder="جستجوی خدمت"
            [(ngModel)]="query"
          />
        </div>
      </div>

      <div class="frequent" *ngIf="frequent.length">
        <span class="frequent-label">خدمات پرکاربرد</span>
        <button
          *ngFor="let service of frequent"
          type="button"
          class="frequent-chip"
          (click)="choose.emit(service.id)"
        >
          {{ service.label }}
        </button>
      </div>

      <div class="category-row" role="group" aria-label="دسته‌بندی خدمات">
        <button
          *ngFor="let category of categories"
          type="button"
          class="category-chip"
          [class.active]="category === activeCategory"
          [attr.aria-pressed]="category === activeCategory"
          (click)="activeCategory = category"
        >
          {{ category }}
        </button>
      </div>

      <div class="service-grid" *ngIf="visible.length; else noService">
        <button
          *ngFor="let service of visible; let i = index"
          type="button"
          class="service-card"
          [ngClass]="'tone-' + (i % 4)"
          (click)="choose.emit(service.id)"
        >
          <span class="service-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path [attr.d]="iconFor(service.id)" />
            </svg>
          </span>
          <span class="service-body">
            <strong>{{ service.label }}</strong>
            <small>{{ hintFor(service.id) }}</small>
            <small class="service-cat">{{ categoryFor(service.id) }}</small>
          </span>
        </button>
      </div>
      <ng-template #noService>
        <p class="muted">خدمتی با این نام پیدا نشد.</p>
      </ng-template>
    </section>
  `,
})
export class ServiceGridComponent {
  @Input() sections: ShellSection[] = [];
  @Output() choose = new EventEmitter<string>();

  query = '';
  activeCategory = 'همه خدمات';

  get categories(): string[] {
    const cats = this.sections.map((s) => this.categoryFor(s.id));
    return ['همه خدمات', ...Array.from(new Set(cats))];
  }

  get frequent(): ShellSection[] {
    return this.sections.slice(0, 3);
  }

  get visible(): ShellSection[] {
    const q = this.query.trim();
    return this.sections.filter((s) => {
      const inCategory =
        this.activeCategory === 'همه خدمات' ||
        this.categoryFor(s.id) === this.activeCategory;
      const inQuery = !q || s.label.includes(q) || this.hintFor(s.id).includes(q);
      return inCategory && inQuery;
    });
  }

  categoryFor(id: string): string {
    return SERVICE_CATEGORY[id] ?? 'خدمات اصلی';
  }

  hintFor(id: string): string {
    return SERVICE_HINT[id] ?? '';
  }

  iconFor(id: string): string {
    switch (id) {
      case 'attendance':
        return 'M9 12l2 2 4-5M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z';
      case 'grades':
        return 'M4 20V10M10 20V4M16 20v-7M22 20H2';
      case 'homework':
        return 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5';
      case 'news':
        return 'M3 11l14-6v14L3 13v-2zM7 13v6a2 2 0 0 0 4 0v-5';
      case 'students':
        return 'M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M15.5 3.1a4 4 0 0 1 0 7.8';
      default:
        return 'M3 10.5L12 3l9 7.5M5 9.5V21h14V9.5M9 21v-6h6v6';
    }
  }
}
