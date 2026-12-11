import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import {
  STATUS_LABELS,
  faDate,
  toFa,
  type Announcement,
  type AttendanceRow,
  type ChildSummary,
} from '../../core/models';
import { ShellComponent } from '../../shared/shell.component';

type Section = 'home' | 'grades' | 'attendance' | 'announcements';

/**
 * صفحه والدین — ساده‌ترین بخش سامانه.
 * چند کارت بزرگ، دکمه‌های درشت و منوی پایین موبایل؛ بدون اصطلاح فنی.
 */
@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  template: `
    <app-shell>
      <main class="container narrow">
        <div class="error-box" *ngIf="error">{{ error }}</div>
        <div class="loading" *ngIf="loading">در حال بارگذاری…</div>

        <ng-container *ngIf="!loading && child">
          <!-- جابه‌جایی بین فرزندان -->
          <div class="switcher" *ngIf="children.length > 1">
            <button *ngFor="let c of children" type="button"
                    [class.active]="c.id === child.id" (click)="selectChild(c)">
              {{ c.name }}
            </button>
          </div>

          <!-- خانه -->
          <ng-container *ngIf="section === 'home'">
            <div class="today-card" [ngClass]="child.todayStatus || 'unknown'">
              <div>{{ child.name }} — کلاس {{ child.className }}</div>
              <div class="big">{{ todayText }}</div>
              <div>{{ faDate(today) }}</div>
            </div>

            <section class="card">
              <h2>آخرین نمره‌ها</h2>
              <p class="muted" *ngIf="child.average !== null">
                معدل: <strong class="score">{{ toFa(child.average) }}</strong> از ۲۰
              </p>
              <div class="list-item" *ngFor="let g of child.latestGrades">
                <span>{{ g.subjectName }}</span>
                <span class="score">{{ toFa(g.score) }}</span>
              </div>
              <p class="muted" *ngIf="child.latestGrades.length === 0">هنوز نمره‌ای ثبت نشده است.</p>
            </section>

            <section class="card">
              <h2>تکلیف‌های پیش رو</h2>
              <div class="list-item" *ngFor="let h of child.homework">
                <span>{{ h.subjectName }}: {{ h.title }}</span>
                <span class="chip neutral">{{ faDate(h.dueDate) }}</span>
              </div>
              <p class="muted" *ngIf="child.homework.length === 0">تکلیفی ثبت نشده است.</p>
            </section>

            <section class="card" *ngIf="announcements.length > 0">
              <h2>آخرین اطلاعیه</h2>
              <strong>{{ announcements[0].title }}</strong>
              <p>{{ announcements[0].body }}</p>
            </section>
          </ng-container>

          <!-- نمره‌ها -->
          <section class="card" *ngIf="section === 'grades'">
            <h2>نمره‌های {{ child.name }}</h2>
            <p class="muted" *ngIf="child.average !== null">
              معدل: <strong class="score">{{ toFa(child.average) }}</strong> از ۲۰
            </p>
            <div class="table-wrap">
              <table>
                <thead><tr><th>درس</th><th>نمره</th><th>تاریخ</th></tr></thead>
                <tbody>
                  <tr *ngFor="let g of grades">
                    <td>{{ g.subjectName }}</td>
                    <td class="score">{{ toFa(g.score) }}</td>
                    <td>{{ faDate(g.recordedAt) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="muted" *ngIf="grades.length === 0">هنوز نمره‌ای ثبت نشده است.</p>
          </section>

          <!-- حضور و غیاب -->
          <section class="card" *ngIf="section === 'attendance'">
            <h2>حضور و غیاب {{ child.name }}</h2>
            <div class="list-item" *ngFor="let a of attendance">
              <span>{{ faDate(a.date) }}</span>
              <span class="chip" [ngClass]="a.status">{{ statusLabel(a.status) }}</span>
            </div>
            <p class="muted" *ngIf="attendance.length === 0">سابقه‌ای ثبت نشده است.</p>
          </section>

          <!-- اطلاعیه‌ها -->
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

      <nav class="bottom-nav" aria-label="منوی والدین">
        <button type="button" [class.active]="section === 'home'" (click)="section = 'home'">
          <span class="icon">🏠</span>خانه
        </button>
        <button type="button" [class.active]="section === 'grades'" (click)="section = 'grades'">
          <span class="icon">📝</span>نمره‌ها
        </button>
        <button type="button" [class.active]="section === 'attendance'"
                (click)="section = 'attendance'">
          <span class="icon">✅</span>حضور و غیاب
        </button>
        <button type="button" [class.active]="section === 'announcements'"
                (click)="section = 'announcements'">
          <span class="icon">📢</span>اطلاعیه‌ها
        </button>
      </nav>
    </app-shell>
  `,
})
export class ParentComponent implements OnInit {
  private api = inject(ApiService);

  section: Section = 'home';
  loading = true;
  error = '';
  today = '';
  children: ChildSummary[] = [];
  child: ChildSummary | null = null;
  grades: ChildSummary['latestGrades'] = [];
  attendance: AttendanceRow[] = [];
  announcements: Announcement[] = [];

  readonly toFa = toFa;
  readonly faDate = faDate;

  ngOnInit(): void {
    this.api.getChildren().subscribe({
      next: (res) => {
        this.children = res.children;
        this.today = res.today;
        this.loading = false;
        if (this.children.length > 0) this.selectChild(this.children[0]);
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'اطلاعات فرزندان بارگذاری نشد.');
      },
    });
    this.api.getAnnouncements().subscribe({
      next: (res) => (this.announcements = res.announcements),
      error: () => undefined,
    });
  }

  get todayText(): string {
    switch (this.child?.todayStatus) {
      case 'present':
        return 'امروز در مدرسه حاضر بود ✅';
      case 'absent':
        return 'امروز غایب بود ❌';
      case 'late':
        return 'امروز با تأخیر آمد ⏰';
      default:
        return 'حضور امروز هنوز ثبت نشده است';
    }
  }

  statusLabel(status: AttendanceRow['status']): string {
    return STATUS_LABELS[status];
  }

  selectChild(child: ChildSummary): void {
    this.child = child;
    this.grades = child.latestGrades;
    this.api.getGrades(child.id).subscribe({
      next: (res) => (this.grades = res.grades),
      error: () => undefined,
    });
    this.api.getAttendance({ studentId: child.id }).subscribe({
      next: (res) => (this.attendance = res.attendance),
      error: () => undefined,
    });
  }
}
