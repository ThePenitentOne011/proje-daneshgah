import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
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
import {
  ICONS,
  attendanceStreak,
  dueTone,
  earnedBadges,
  faToday,
  greetingWord,
  levelFromAverage,
  relativeDay,
  scorePercent,
  scoreTone,
  subjectAverages,
  weekStrip,
  type EarnedBadge,
  type NavItem,
  type SubjectAverage,
  type WeekDay,
} from '../../shared/ui';

type Section = 'home' | 'grades' | 'attendance' | 'announcements';

/** صفحه دانش‌آموز: معدل، نمره‌ها، حضور و غیاب، تکالیف و اطلاعیه‌ها. */
@Component({
  selector: 'app-student',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  template: `
    <app-shell [nav]="nav" [active]="section" (navigate)="go($event)">
      <main class="page page-student">
        <div class="page-head">
          <div class="hud-line" aria-hidden="true"><span>کارت شخصیت تو</span></div>
          <div>
            <h1>{{ greeting }}، {{ userName }}</h1>
            <p class="page-sub">{{ todayFa }} · {{ summaryLine }}</p>
          </div>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <ng-container *ngIf="loading">
          <div class="skeleton sk-card"></div>
          <div class="skeleton sk-card"></div>
          <div class="skeleton sk-card"></div>
        </ng-container>

        <ng-container *ngIf="!loading">
          <!-- خانه -->
          <ng-container *ngIf="section === 'home'">
            <section class="character-card avg-card">
              <div class="ring-wrap" role="img"
                   [attr.aria-label]="average !== null ? 'معدل ' + toFa(average) + ' از ۲۰' : 'معدل ثبت نشده'">
                <svg viewBox="0 0 120 120" class="ring">
                  <circle class="ring-bg" cx="60" cy="60" r="52" />
                  <circle class="ring-fg" [ngClass]="average !== null ? scoreTone(average) : ''"
                          cx="60" cy="60" r="52"
                          [style.stroke-dasharray]="ringCircumference"
                          [style.stroke-dashoffset]="ringOffset" />
                </svg>
                <div class="ring-center">
                  <span class="ring-value" *ngIf="average !== null">{{ toFa(average) }}</span>
                  <span class="ring-label">{{ average !== null ? 'معدل از ۲۰' : 'معدل ثبت نشده' }}</span>
                </div>
              </div>
              <div class="avg-side">
                <div class="character-top">
                  <div class="character-id">
                    <div class="who-line"><span>{{ userName }}</span></div>
                    <div class="class-line" *ngIf="streak >= 2">
                      رکورد حضور پیاپی: {{ toFa(streak) }} روز
                    </div>
                  </div>
                  <div class="level-badge" *ngIf="level"
                       [attr.aria-label]="'سطح ' + toFa(level.level)">
                    <span class="level-no">{{ toFa(level.level) }}</span>
                    <span class="level-word">سطح</span>
                  </div>
                </div>
                <div class="xp-row" *ngIf="level">
                  <div class="xp-meta">
                    <span class="xp-now">تجربه تا سطح بعدی</span>
                    <span *ngIf="level.nextAverage !== null">
                      با معدل {{ toFa(level.nextAverage) }} سطح بعدی باز می‌شود
                    </span>
                    <span *ngIf="level.nextAverage === null">بالاترین سطح</span>
                  </div>
                  <span class="xp-track" role="img"
                        [attr.aria-label]="'تجربه سطح ' + toFa(level.xpPercent) + ' درصد پر است'">
                    <span class="xp-fill" [style.width.%]="level.xpPercent"></span>
                  </span>
                </div>
                <div class="badge-row" *ngIf="badges.length > 0" aria-label="نشان‌های به‌دست‌آمده">
                  <span class="earned-badge" *ngFor="let b of badges" [title]="b.detail">
                    <span class="badge-medal" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
                           stroke-linecap="round" stroke-linejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </span>
                    {{ b.label }}
                    <span class="badge-detail">{{ b.detail }}</span>
                  </span>
                </div>
                <div class="mini-stat">
                  <span class="mini-value">{{ toFa(absentCount) }}</span>
                  <span class="mini-label">غیبت در ۷ روز گذشته</span>
                </div>
                <div class="mini-stat">
                  <span class="mini-value">{{ toFa(lateCount) }}</span>
                  <span class="mini-label">تأخیر در ۷ روز گذشته</span>
                </div>
                <div class="mini-stat">
                  <span class="mini-value">{{ toFa(homework.length) }}</span>
                  <span class="mini-label">تکلیف پیش رو</span>
                </div>
              </div>
            </section>

            <section class="card">
              <div class="card-head">
                <h2><span class="quest-mark" aria-hidden="true">!</span>حضور و غیاب هفته</h2>
                <button type="button" class="link-btn" (click)="go('attendance')">جزئیات</button>
              </div>
              <ul class="week-strip large" aria-label="حضور و غیاب هفت روز گذشته">
                <li class="week-day" *ngFor="let d of strip" [class.today]="d.isToday"
                    [title]="d.label">
                  <span class="week-dot" [ngClass]="d.status || 'none'" aria-hidden="true"></span>
                  <span class="week-initial" aria-hidden="true">{{ d.initial }}</span>
                  <span class="visually-hidden">{{ d.label }}</span>
                </li>
              </ul>
            </section>

            <section class="card">
              <h2><span class="quest-mark" aria-hidden="true">!</span>مأموریت‌های پیش رو (تکلیف‌ها)</h2>
              <div class="homework-item" *ngFor="let h of homework">
                <span class="hw-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" stroke-linejoin="round">
                    <rect x="4" y="4" width="16" height="16" rx="4" />
                  </svg>
                </span>
                <div class="hw-body">
                  <strong>{{ h.title }}</strong>
                  <span class="muted">{{ h.subjectName }} · {{ faDate(h.dueDate) }}</span>
                </div>
                <span class="chip due" [ngClass]="dueTone(h.dueDate)">{{ relativeDay(h.dueDate) }}</span>
              </div>
              <div class="empty" *ngIf="homework.length === 0">
                <p>تکلیفی نداری؛ آفرین. تکلیف تازه که برسد، همین‌جا با موعدش نشان داده می‌شود.</p>
              </div>
            </section>

            <section class="card announcement-card" *ngIf="announcements.length > 0">
              <div class="card-head">
                <h2><span class="quest-mark" aria-hidden="true">!</span>آخرین اطلاعیه</h2>
                <span class="chip neutral">{{ relativeDay(announcements[0].createdAt) }}</span>
              </div>
              <strong class="ann-title">{{ announcements[0].title }}</strong>
              <p>{{ announcements[0].body }}</p>
            </section>
          </ng-container>

          <!-- نمره‌ها -->
          <ng-container *ngIf="section === 'grades'">
            <section class="card">
              <h2><span class="quest-mark" aria-hidden="true">!</span>ویژگی هر درس (میانگین نمره)</h2>
              <div class="grade-bar-row" *ngFor="let s of subjects">
                <span class="grade-subject">{{ s.subjectName }}</span>
                <span class="grade-track">
                  <span class="grade-fill" [ngClass]="scoreTone(s.average)"
                        [style.width.%]="scorePercent(s.average)"></span>
                </span>
                <span class="score">{{ toFa(s.average) }}</span>
              </div>
              <div class="empty" *ngIf="subjects.length === 0">
                <p>هنوز نمره‌ای ثبت نشده است؛ بعد از اولین ثبت معلم، میانگین درس‌ها این‌جا می‌آید.</p>
              </div>
            </section>
            <section class="card" *ngIf="grades.length > 0">
              <h2>همه نمره‌ها</h2>
              <div class="list-item" *ngFor="let g of grades; let first = first"
                   [class.latest-row]="first">
                <span>
                  {{ g.subjectName }}
                  <span class="chip late" *ngIf="first">تازه‌ترین</span>
                  <span class="muted block-sub">{{ g.term }} · {{ faDate(g.recordedAt) }}</span>
                </span>
                <span class="dots"></span>
                <span class="score big-score">{{ toFa(g.score) }}</span>
              </div>
            </section>
          </ng-container>

          <!-- حضور و غیاب -->
          <ng-container *ngIf="section === 'attendance'">
            <section class="card">
              <h2><span class="quest-mark" aria-hidden="true">!</span>حضور و غیاب من</h2>
              <ul class="week-strip large" aria-label="حضور و غیاب هفت روز گذشته">
                <li class="week-day" *ngFor="let d of strip" [class.today]="d.isToday"
                    [title]="d.label">
                  <span class="week-dot" [ngClass]="d.status || 'none'" aria-hidden="true"></span>
                  <span class="week-initial" aria-hidden="true">{{ d.initial }}</span>
                  <span class="visually-hidden">{{ d.label }}</span>
                </li>
              </ul>
              <div class="count-row">
                <span class="chip present">{{ toFa(presentCount) }} روز حاضر</span>
                <span class="chip absent">{{ toFa(absentCount) }} روز غایب</span>
                <span class="chip late">{{ toFa(lateCount) }} روز با تأخیر</span>
              </div>
            </section>
            <section class="card">
              <h2>روزبه‌روز</h2>
              <div class="list-item" *ngFor="let a of attendance">
                <span>
                  {{ faDate(a.date) }}
                  <span class="muted" *ngIf="a.excuseReason">· {{ a.excuseReason }}</span>
                </span>
                <span class="chip" [ngClass]="a.status">{{ statusLabel(a.status) }}</span>
              </div>
              <div class="empty" *ngIf="attendance.length === 0">
                <p>هنوز سابقه‌ای ثبت نشده است؛ از اولین روز ثبت‌شده، سابقه‌ات روزبه‌روز این‌جا دیده می‌شود.</p>
              </div>
            </section>
          </ng-container>

          <!-- اطلاعیه‌ها -->
          <ng-container *ngIf="section === 'announcements'">
            <section class="card announcement-card"
                     *ngFor="let a of announcements; let first = first">
              <div class="card-head">
                <h2>{{ a.title }}</h2>
                <span class="chip neutral">{{ relativeDay(a.createdAt) }}</span>
              </div>
              <p>{{ a.body }}</p>
              <p class="muted">{{ faDate(a.createdAt) }}</p>
            </section>
            <div class="card empty" *ngIf="announcements.length === 0">
              <p>فعلاً اطلاعیه‌ای نیست؛ اطلاعیه‌های تازه مدرسه همین‌جا می‌آید.</p>
            </div>
          </ng-container>
        </ng-container>
      </main>
    </app-shell>
  `,
})
export class StudentComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  readonly nav: NavItem[] = [
    { id: 'home', label: 'خانه', icon: ICONS.home },
    { id: 'grades', label: 'نمره‌ها', icon: ICONS.book },
    { id: 'attendance', label: 'حضور و غیاب', icon: ICONS.calendar },
    { id: 'announcements', label: 'اطلاعیه‌ها', icon: ICONS.megaphone },
  ];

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
  readonly relativeDay = relativeDay;
  readonly dueTone = dueTone;
  readonly scorePercent = scorePercent;
  readonly scoreTone = scoreTone;
  readonly greeting = greetingWord();
  readonly todayFa = faToday();
  readonly ringCircumference = 2 * Math.PI * 52;

  get userName(): string {
    return this.auth.currentUser()?.name ?? '';
  }

  get summaryLine(): string {
    if (this.homework.length > 0) return `${toFa(this.homework.length)} تکلیف پیش رو داری`;
    return 'تکلیفی پیش رو نداری';
  }

  get strip(): WeekDay[] {
    return weekStrip(this.attendance);
  }

  get subjects(): SubjectAverage[] {
    return subjectAverages(this.grades);
  }

  get presentCount(): number {
    return this.attendance.filter((a) => a.status === 'present').length;
  }

  get absentCount(): number {
    return this.attendance.filter((a) => a.status === 'absent').length;
  }

  get lateCount(): number {
    return this.attendance.filter((a) => a.status === 'late').length;
  }

  get level() {
    return levelFromAverage(this.average);
  }

  get streak(): number {
    return attendanceStreak(this.attendance);
  }

  get badges(): EarnedBadge[] {
    return earnedBadges({
      attendance: this.attendance,
      subjects: this.subjects,
      average: this.average,
      homeworkCount: this.homework.length,
    });
  }

  get ringOffset(): number {
    const ratio = this.average === null ? 0 : Math.max(0, Math.min(1, this.average / 20));
    return this.ringCircumference * (1 - ratio);
  }

  go(section: string): void {
    this.section = section as Section;
    window.scrollTo({ top: 0 });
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
        this.grades = [...res.grades].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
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
        this.attendance = [...res.attendance].sort((a, b) => b.date.localeCompare(a.date));
        done();
      },
      error: () => done(),
    });
    this.api.getHomework().subscribe({
      next: (res) => {
        this.homework = [...res.homework].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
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
