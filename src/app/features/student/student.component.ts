import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import {
  STATUS_LABELS,
  faDate,
  toFa,
  type Announcement,
  type AttendanceRow,
  type GradeRow,
  type Homework,
} from '../../core/models';
import { ShellComponent } from '../../shared/shell.component';

type Section = 'home' | 'grades' | 'attendance' | 'announcements';

/** صفحه دانش‌آموز: معدل، نمره‌ها، حضور و غیاب، تکالیف و اطلاعیه‌ها. */
@Component({
  selector: 'app-student',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  template: `
    <app-shell>
      <main class="container narrow">
        <div class="error-box" *ngIf="error">{{ error }}</div>
        <div class="loading" *ngIf="loading">در حال بارگذاری…</div>

        <ng-container *ngIf="!loading">
          <ng-container *ngIf="section === 'home'">
            <div class="grid-stats">
              <div class="stat-card">
                <div class="value">{{ average !== null ? toFa(average) : '—' }}</div>
                <div class="label">معدل از ۲۰</div>
              </div>
              <div class="stat-card">
                <div class="value">{{ toFa(absentCount) }}</div>
                <div class="label">غیبت در هفته گذشته</div>
              </div>
            </div>

            <section class="card">
              <h2>تکلیف‌های پیش رو</h2>
              <div class="list-item" *ngFor="let h of homework">
                <span>{{ h.subjectName }}: {{ h.title }}</span>
                <span class="dots"></span>
                <span class="chip neutral">{{ faDate(h.dueDate) }}</span>
              </div>
              <p class="muted" *ngIf="homework.length === 0">تکلیفی ثبت نشده است.</p>
            </section>

            <section class="card" *ngIf="announcements.length > 0">
              <h2>آخرین اطلاعیه</h2>
              <strong>{{ announcements[0].title }}</strong>
              <p>{{ announcements[0].body }}</p>
            </section>
          </ng-container>

          <section class="card" *ngIf="section === 'grades'">
            <h2>نمره‌های من</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>درس</th><th>نمره</th><th>نیمسال</th><th>تاریخ</th></tr></thead>
                <tbody>
                  <tr *ngFor="let g of grades">
                    <td>{{ g.subjectName }}</td>
                    <td class="score">{{ toFa(g.score) }}</td>
                    <td>{{ g.term }}</td>
                    <td>{{ faDate(g.recordedAt) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="muted" *ngIf="grades.length === 0">هنوز نمره‌ای ثبت نشده است.</p>
          </section>

          <section class="card" *ngIf="section === 'attendance'">
            <h2>حضور و غیاب من</h2>
            <div class="list-item" *ngFor="let a of attendance">
              <span>{{ faDate(a.date) }}</span>
              <span class="chip" [ngClass]="a.status">{{ statusLabel(a.status) }}</span>
            </div>
            <p class="muted" *ngIf="attendance.length === 0">سابقه‌ای ثبت نشده است.</p>
          </section>

          <ng-container *ngIf="section === 'announcements'">
            <section class="card" *ngFor="let a of announcements">
              <h2>{{ a.title }}</h2>
              <p>{{ a.body }}</p>
              <p class="muted">{{ faDate(a.createdAt) }}</p>
            </section>
            <p class="muted" *ngIf="announcements.length === 0">اطلاعیه‌ای نیست.</p>
          </ng-container>
        </ng-container>
      </main>

      <nav class="bottom-nav" aria-label="منوی دانش‌آموز">
        <button type="button" [class.active]="section === 'home'" (click)="section = 'home'">
          <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg></span>خانه
        </button>
        <button type="button" [class.active]="section === 'grades'" (click)="section = 'grades'">
          <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2z"/><path d="M12 6v14"/></svg></span>نمره‌ها
        </button>
        <button type="button" [class.active]="section === 'attendance'"
                (click)="section = 'attendance'">
          <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4M16 3v4"/><path d="m9 15.5 2 2 4-4.5"/></svg></span>حضور و غیاب
        </button>
        <button type="button" [class.active]="section === 'announcements'"
                (click)="section = 'announcements'">
          <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5v3h3.5L17 19V5L6.5 10.5H3z"/><path d="M6.5 13.5V18a2 2 0 0 0 4 0v-3.2"/></svg></span>اطلاعیه‌ها
        </button>
      </nav>
    </app-shell>
  `,
})
export class StudentComponent implements OnInit {
  private api = inject(ApiService);

  section: Section = 'home';
  loading = true;
  error = '';
  grades: GradeRow[] = [];
  average: number | null = null;
  attendance: AttendanceRow[] = [];
  homework: Homework[] = [];
  announcements: Announcement[] = [];

  readonly toFa = toFa;
  readonly faDate = faDate;

  get absentCount(): number {
    return this.attendance.filter((a) => a.status === 'absent').length;
  }

  statusLabel(status: AttendanceRow['status']): string {
    return STATUS_LABELS[status];
  }

  ngOnInit(): void {
    let pending = 4;
    const done = () => {
      pending -= 1;
      if (pending <= 0) this.loading = false;
    };
    this.api.getGrades().subscribe({
      next: (res) => {
        this.grades = res.grades;
        this.average = res.average;
        done();
      },
      error: (err) => {
        this.error = apiErrorMessage(err);
        done();
      },
    });
    this.api.getAttendance().subscribe({
      next: (res) => {
        this.attendance = res.attendance;
        done();
      },
      error: () => done(),
    });
    this.api.getHomework().subscribe({
      next: (res) => {
        this.homework = res.homework;
        done();
      },
      error: () => done(),
    });
    this.api.getAnnouncements().subscribe({
      next: (res) => {
        this.announcements = res.announcements;
        done();
      },
      error: () => done(),
    });
  }
}
