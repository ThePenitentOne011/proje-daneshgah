import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type {
  AnnouncementRow,
  AttendanceRow,
  GradeRow,
  HomeworkRow,
  StudentRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { RevealDirective } from '../../shared/fx';
import {
  GreetingBannerComponent,
  ServiceGridComponent,
} from '../../shared/lms.component';
import { MascotComponent } from '../../shared/mascot.component';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import {
  STATUS_LABEL,
  averageOf,
  faNum,
  faScore,
  greeting,
  jalaliDate,
  jalaliShort,
  relativeDue,
  subjectAverages,
  todayStatus,
  weekStrip,
  type SubjectAverage,
  type WeekDay,
} from '../../shared/ui';

@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [
    CommonModule,
    ShellComponent,
    MascotComponent,
    RevealDirective,
    GreetingBannerComponent,
    ServiceGridComponent,
  ],
  template: `
    <app-shell
      [sections]="sections"
      [active]="section"
      (sectionChange)="section = $event"
    >
      <div class="page-narrow stack">
        <app-greeting-banner
          [title]="greetingText + '، ' + userName"
          subtitle="وضعیت فرزندتان را همین اول ببینید."
          [dateLabel]="todayLabel"
          [chips]="[todayWord]"
          [ringPercent]="averagePercent"
          [ringText]="averageText"
          ringLabel="میانگین پیشرفت"
        ></app-greeting-banner>

        <div *ngIf="loading" class="skeleton" aria-label="در حال بارگذاری"></div>
        <div *ngIf="error" class="error-box" role="alert">
          {{ error }}
          <button type="button" class="btn btn-ghost btn-small" (click)="load()">
            تلاش دوباره
          </button>
        </div>

        <ng-container *ngIf="!loading && !error">
          <div *ngIf="children.length === 0" class="panel empty-state">
            <app-mascot [size]="84"></app-mascot>
            <h2>فرزندی برای این حساب ثبت نشده است</h2>
            <p class="muted">برای بررسی، با دفتر مدرسه تماس بگیرید.</p>
          </div>

          <ng-container *ngIf="selected">
            <div
              *ngIf="children.length > 1"
              class="child-switch"
              role="group"
              aria-label="انتخاب فرزند"
            >
              <button
                *ngFor="let child of children"
                type="button"
                [class.active]="child.userId === selected.userId"
                [attr.aria-pressed]="child.userId === selected.userId"
                (click)="selectChild(child)"
              >
                {{ child.name }}
                <small>{{ child.className }}</small>
              </button>
            </div>

            <section *ngIf="section === 'today'" class="stack">
              <article
                class="panel today-panel"
                [ngClass]="todayPanelClass"
                reveal
                aria-label="وضعیت امروز"
              >
                <span class="badge-float">امروز</span>
                <p class="muted">
                  {{ selected.name }}، {{ selected.className }}، کد
                  {{ fa(selected.studentCode) }}
                </p>
                <p class="today-word">{{ todayWord }}</p>
                <p>{{ todaySentence }}</p>
                <div class="week-strip" style="margin-top: 1.2rem" aria-label="حضور هفت روز گذشته">
                  <div
                    *ngFor="let day of week"
                    class="week-day"
                    [ngClass]="[day.status || '', day.isToday ? 'today' : '']"
                  >
                    {{ day.weekday }}
                    <small>{{ day.status ? statusLabel(day.status) : 'ثبت نشده' }}</small>
                  </div>
                </div>
              </article>

              <article class="panel offset-start" reveal>
                <h2 class="section-title">میانگین نمره‌ها</h2>
                <div
                  style="display: flex; align-items: center; gap: 1.4rem; flex-wrap: wrap; margin-top: 1rem"
                >
                  <span class="big-number">{{ averageText }}</span>
                  <div style="flex: 1 1 220px">
                    <div class="bar-track" aria-hidden="true">
                      <div
                        class="bar-fill"
                        [ngClass]="averageBarClass"
                        [style.width.%]="averagePercent"
                      ></div>
                    </div>
                    <p class="muted" style="margin-top: 0.5rem">
                      میانگین آخرین نمره هر درس، از ۲۰
                    </p>
                  </div>
                </div>
              </article>

              <app-service-grid
                [sections]="sections"
                (choose)="section = $event"
              ></app-service-grid>
            </section>

            <section *ngIf="section === 'grades'" class="panel" reveal>
              <h2 class="section-title">نمره‌های {{ selected.name }}</h2>
              <div *ngIf="subjects.length === 0" class="empty-state">
                <app-mascot [size]="72"></app-mascot>
                <p>هنوز نمره‌ای ثبت نشده است.</p>
              </div>
              <div *ngFor="let subject of subjects" class="grade-row">
                <div class="grade-head">
                  <strong>{{ subject.subjectName }}</strong>
                  <span class="grade-score">{{ score(subject.latest) }}</span>
                </div>
                <div class="bar-track" aria-hidden="true">
                  <div
                    class="bar-fill"
                    [ngClass]="barClass(subject.latest)"
                    [style.width.%]="subject.latest * 5"
                  ></div>
                </div>
                <span class="muted">
                  میانگین این درس {{ score(subject.average) }} از
                  {{ fa(subject.count) }} نمره
                </span>
              </div>
            </section>

            <section *ngIf="section === 'homework'" class="stack">
              <h2 class="section-title">تکلیف‌های پیش رو</h2>
              <div *ngIf="homework.length === 0" class="panel empty-state">
                <app-mascot [size]="72"></app-mascot>
                <p>تکلیف تازه‌ای ثبت نشده است.</p>
              </div>
              <article
                *ngFor="let item of homework"
                class="panel"
                reveal
              >
                <span class="tag" [ngClass]="dueClass(item.dueDate)">
                  {{ dueLabel(item.dueDate) }}
                </span>
                <h3 style="font-size: 1.35rem; margin-top: 0.7rem">{{ item.title }}</h3>
                <p class="muted">
                  {{ item.subjectName }}، {{ item.className }}، موعد
                  {{ shortDate(item.dueDate) }}
                </p>
              </article>
            </section>

            <section *ngIf="section === 'news'" class="stack">
              <h2 class="section-title">اطلاعیه‌های مدرسه</h2>
              <div *ngIf="announcements.length === 0" class="panel empty-state">
                <app-mascot [size]="72"></app-mascot>
                <p>اطلاعیه تازه‌ای نیست.</p>
              </div>
              <article
                *ngFor="let item of announcements"
                class="announcement"
                reveal
              >
                <span class="tag tag-pink">{{ shortDate(item.createdAt) }}</span>
                <h3 style="font-size: 1.4rem; margin-top: 0.7rem">{{ item.title }}</h3>
                <p>{{ item.body }}</p>
              </article>
            </section>
          </ng-container>
        </ng-container>
      </div>
    </app-shell>
  `,
})
export class ParentComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly sections: ShellSection[] = [
    { id: 'today', label: 'امروز' },
    { id: 'grades', label: 'نمره‌ها' },
    { id: 'homework', label: 'تکلیف‌ها' },
    { id: 'news', label: 'اطلاعیه‌ها' },
  ];

  section = 'today';
  loading = true;
  error = '';
  children: StudentRow[] = [];
  selected: StudentRow | null = null;
  attendance: AttendanceRow[] = [];
  grades: GradeRow[] = [];
  homework: HomeworkRow[] = [];
  announcements: AnnouncementRow[] = [];

  get userName(): string {
    return this.auth.user()?.name ?? '';
  }

  get greetingText(): string {
    return greeting();
  }

  get todayLabel(): string {
    return jalaliDate();
  }

  get week(): WeekDay[] {
    return weekStrip(this.attendance);
  }

  get subjects(): SubjectAverage[] {
    return subjectAverages(this.grades);
  }

  get average(): number | null {
    return averageOf(this.grades);
  }

  get averageText(): string {
    return this.average === null ? 'ثبت نشده' : faScore(this.average);
  }

  get averagePercent(): number {
    return this.average === null ? 0 : this.average * 5;
  }

  get averageBarClass(): string {
    return this.barClass(this.average ?? 0);
  }

  get todayWord(): string {
    const status = todayStatus(this.attendance);
    return status ? STATUS_LABEL[status] : 'ثبت نشده';
  }

  get todaySentence(): string {
    const status = todayStatus(this.attendance);
    if (!this.selected) return '';
    if (status === 'present') return `${this.selected.name} امروز در مدرسه حاضر است.`;
    if (status === 'absent') return `${this.selected.name} امروز غایب ثبت شده است.`;
    if (status === 'late') return `${this.selected.name} امروز با تأخیر رسیده است.`;
    return 'حضور امروز هنوز ثبت نشده است.';
  }

  get todayPanelClass(): string {
    const status = todayStatus(this.attendance);
    if (status === 'present') return 'panel-mint';
    if (status === 'absent') return 'panel-coral';
    if (status === 'late') return 'panel-yellow';
    return '';
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({
      children: this.api.children(),
      announcements: this.api.announcements(),
    }).subscribe({
      next: ({ children, announcements }) => {
        this.children = children.children;
        this.announcements = announcements.announcements;
        this.selected = this.children[0] ?? null;
        if (this.selected) {
          this.loadChild(this.selected);
        } else {
          this.loading = false;
        }
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'بارگذاری اطلاعات انجام نشد.');
      },
    });
  }

  selectChild(child: StudentRow): void {
    if (child.userId === this.selected?.userId) return;
    this.selected = child;
    this.loadChild(child);
  }

  fa(value: number | string): string {
    return faNum(value);
  }

  score(value: number): string {
    return faScore(value);
  }

  statusLabel(status: AttendanceRow['status']): string {
    return STATUS_LABEL[status];
  }

  shortDate(iso: string): string {
    return jalaliShort(iso);
  }

  dueLabel(iso: string): string {
    return relativeDue(iso);
  }

  dueClass(iso: string): string {
    const label = relativeDue(iso);
    if (label === 'امروز' || label === 'موعدش گذشته') return 'tag-pink';
    if (label === 'فردا') return 'tag-yellow';
    return 'tag-mint';
  }

  barClass(score: number): string {
    if (score >= 17) return 'good';
    if (score >= 12) return 'mid';
    return 'low';
  }

  private loadChild(child: StudentRow): void {
    this.loading = true;
    forkJoin({
      attendance: this.api.attendanceForStudent(child.userId),
      grades: this.api.grades(child.userId),
      homework: this.api.homework(child.classId),
    }).subscribe({
      next: ({ attendance, grades, homework }) => {
        if (this.selected?.userId !== child.userId) return;
        this.attendance = attendance.attendance;
        this.grades = grades.grades;
        this.homework = homework.homework;
        this.loading = false;
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'بارگذاری اطلاعات فرزند انجام نشد.');
        this.toast.error(this.error);
      },
    });
  }
}
