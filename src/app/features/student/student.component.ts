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
} from '../../core/models';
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
  selector: 'app-student',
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
          [subtitle]="todaySentence"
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
          <section *ngIf="section === 'home'" class="stack">
            <div class="hero-grid">
              <article class="panel panel-yellow tilt-left" reveal>
                <span class="badge-float">میانگین</span>
                <p class="big-number">{{ averageText }}</p>
                <p>از ۲۰، میانگین آخرین نمره هر درس</p>
                <div class="bar-track" style="margin-top: 1rem" aria-hidden="true">
                  <div
                    class="bar-fill"
                    [ngClass]="barClass(average ?? 0)"
                    [style.width.%]="averagePercent"
                  ></div>
                </div>
              </article>

              <article class="panel panel-cobalt tilt-right" reveal>
                <span class="badge-float end">امروز</span>
                <p class="today-word">{{ todayWord }}</p>
                <p>{{ todaySentence }}</p>
              </article>
            </div>

            <article class="panel offset-start" reveal>
              <h2 class="section-title">هفته تو</h2>
              <div class="week-strip" style="margin-top: 1.1rem" aria-label="حضور هفت روز گذشته">
                <div
                  *ngFor="let day of week"
                  class="week-day"
                  [ngClass]="[day.status || '', day.isToday ? 'today' : '']"
                >
                  {{ day.weekday }}
                  <small>{{ day.status ? statusLabel(day.status) : 'ثبت نشده' }}</small>
                </div>
              </div>
              <p class="muted" style="margin-top: 1rem">
                در ۳۰ روز گذشته {{ fa(presentCount) }} روز حاضر،
                {{ fa(absentCount) }} روز غایب و {{ fa(lateCount) }} روز با تأخیر
                ثبت شده است.
              </p>
            </article>

            <app-service-grid
              [sections]="sections"
              (choose)="section = $event"
            ></app-service-grid>
          </section>

          <section *ngIf="section === 'grades'" class="panel" reveal>
            <h2 class="section-title">نمره‌های تو</h2>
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
            <h2 class="section-title">تکلیف‌های تو</h2>
            <div *ngIf="homework.length === 0" class="panel empty-state">
              <app-mascot [size]="72"></app-mascot>
              <p>تکلیف تازه‌ای ثبت نشده است.</p>
            </div>
            <article *ngFor="let item of homework" class="panel" reveal>
              <span class="tag tag-yellow">{{ dueLabel(item.dueDate) }}</span>
              <h3 style="font-size: 1.35rem; margin-top: 0.7rem">{{ item.title }}</h3>
              <p class="muted">
                {{ item.subjectName }}، موعد {{ shortDate(item.dueDate) }}
              </p>
            </article>
          </section>

          <section *ngIf="section === 'news'" class="stack">
            <h2 class="section-title">اطلاعیه‌ها</h2>
            <div *ngIf="announcements.length === 0" class="panel empty-state">
              <app-mascot [size]="72"></app-mascot>
              <p>اطلاعیه تازه‌ای نیست.</p>
            </div>
            <article *ngFor="let item of announcements" class="announcement" reveal>
              <span class="tag tag-pink">{{ shortDate(item.createdAt) }}</span>
              <h3 style="font-size: 1.4rem; margin-top: 0.7rem">{{ item.title }}</h3>
              <p>{{ item.body }}</p>
            </article>
          </section>
        </ng-container>
      </div>
    </app-shell>
  `,
})
export class StudentComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  readonly sections: ShellSection[] = [
    { id: 'home', label: 'خانه' },
    { id: 'grades', label: 'نمره‌ها' },
    { id: 'homework', label: 'تکلیف‌ها' },
    { id: 'news', label: 'اطلاعیه‌ها' },
  ];

  section = 'home';
  loading = true;
  error = '';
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

  get todayWord(): string {
    const status = todayStatus(this.attendance);
    return status ? STATUS_LABEL[status] : 'ثبت نشده';
  }

  get todaySentence(): string {
    const status = todayStatus(this.attendance);
    if (status === 'present') return 'امروز حاضر ثبت شده‌ای. ادامه بده.';
    if (status === 'absent') return 'امروز غایب ثبت شده‌ای.';
    if (status === 'late') return 'امروز با تأخیر رسیده‌ای.';
    return 'حضور امروز هنوز ثبت نشده است.';
  }

  get presentCount(): number {
    return this.attendance.filter((row) => row.status === 'present').length;
  }

  get absentCount(): number {
    return this.attendance.filter((row) => row.status === 'absent').length;
  }

  get lateCount(): number {
    return this.attendance.filter((row) => row.status === 'late').length;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const user = this.auth.user();
    if (!user) return;
    this.loading = true;
    this.error = '';
    forkJoin({
      attendance: this.api.attendanceForStudent(user.id),
      grades: this.api.grades(user.id),
      homework: this.api.homework(),
      announcements: this.api.announcements(),
    }).subscribe({
      next: ({ attendance, grades, homework, announcements }) => {
        this.attendance = attendance.attendance;
        this.grades = grades.grades;
        this.homework = homework.homework;
        this.announcements = announcements.announcements;
        this.loading = false;
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'بارگذاری اطلاعات انجام نشد.');
      },
    });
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

  barClass(score: number): string {
    if (score >= 17) return 'good';
    if (score >= 12) return 'mid';
    return 'low';
  }
}
