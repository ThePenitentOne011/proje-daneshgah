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
  type ChildSummary,
  type GradeRow,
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

/**
 * صفحه والدین: ساده‌ترین بخش سامانه.
 * چند کارت بزرگ، دکمه‌های درشت و منوی پایین موبایل؛ بدون اصطلاح فنی.
 */
@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  template: `
    <app-shell [nav]="nav" [active]="section" (navigate)="go($event)">
      <main class="page page-parent">
        <div class="page-head">
          <div class="hud-line" aria-hidden="true"><span>کارت شخصیت فرزند شما</span></div>
          <div>
            <h1>{{ greeting }}، {{ userName }}</h1>
            <p class="page-sub">{{ todayFa }}</p>
          </div>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <!-- اسکلت بارگذاری -->
        <ng-container *ngIf="loading">
          <div class="skeleton sk-hero"></div>
          <div class="skeleton sk-card"></div>
          <div class="skeleton sk-card"></div>
        </ng-container>

        <ng-container *ngIf="!loading && child">
          <!-- جابه‌جایی بین فرزندان -->
          <div class="switcher on-night" *ngIf="children.length > 1" role="group" aria-label="انتخاب فرزند">
            <button *ngFor="let c of children" type="button"
                    [attr.aria-pressed]="c.id === child.id"
                    [class.active]="c.id === child.id" (click)="selectChild(c)">
              {{ c.name }}
              <span class="switcher-sub">کلاس {{ c.className }}</span>
            </button>
          </div>

          <div [attr.data-child]="child.id">
            <!-- خانه -->
            <ng-container *ngIf="section === 'home'">
              <div class="character-card">
                <div class="character-top">
                  <span class="avatar-big" aria-hidden="true">{{ child.name.charAt(0) }}</span>
                  <div class="character-id">
                    <div class="who-line">
                      <span>{{ child.name }}</span>
                      <span class="sep" aria-hidden="true">·</span>
                      <span>کلاس {{ child.className }}</span>
                    </div>
                    <div class="class-line" *ngIf="child.average !== null">
                      معدل {{ toFa(child.average) }} از ۲۰
                    </div>
                    <div class="class-line" *ngIf="child.average === null">
                      هنوز نمره‌ای ثبت نشده است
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

                <div class="today-status" [ngClass]="child.todayStatus || 'unknown'">
                  <div class="big">{{ todayText }}</div>
                  <div class="date-line">{{ faDate(today) }}</div>
                  <div *ngIf="streak >= 2">
                    <span class="streak-line">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                           stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 3c1 3-2 4.5-2 7a4 4 0 0 0 8 0c0-1.5-.5-2.5-1.5-4C15.5 8 14 9 13 9c.5-2 0-4.5-1-6z" />
                        <path d="M6.5 13.5A6 6 0 1 0 18 15" />
                      </svg>
                      رکورد حضور پیاپی: {{ toFa(streak) }} روز
                    </span>
                  </div>
                </div>

                <ul class="week-strip" aria-label="حضور و غیاب هفت روز گذشته">
                  <li class="week-day" *ngFor="let d of strip"
                      [class.today]="d.isToday" [title]="d.label">
                    <span class="week-dot" [ngClass]="d.status || 'none'" aria-hidden="true"></span>
                    <span class="week-initial" aria-hidden="true">{{ d.initial }}</span>
                    <span class="visually-hidden">{{ d.label }}</span>
                  </li>
                </ul>
                <p class="week-caption">حضور و غیاب ۷ روز گذشته</p>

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
              </div>

              <section class="card">
                <div class="card-head">
                  <h2><span class="quest-mark" aria-hidden="true">!</span>نمره‌ها</h2>
                  <button type="button" class="link-btn" (click)="go('grades')">همه نمره‌ها</button>
                </div>
                <div class="avg-hero" *ngIf="child.average !== null">
                  <div class="avg-number">{{ toFa(child.average) }}</div>
                  <div class="avg-meta">
                    <span class="avg-label">معدل از ۲۰</span>
                    <span class="avg-bar"><span [style.width.%]="scorePercent(child.average)"
                          [ngClass]="scoreTone(child.average)"></span></span>
                  </div>
                </div>
                <div class="grade-bar-row" *ngFor="let s of subjects.slice(0, 3)">
                  <span class="grade-subject">{{ s.subjectName }}</span>
                  <span class="grade-track">
                    <span class="grade-fill" [ngClass]="scoreTone(s.average)"
                          [style.width.%]="scorePercent(s.average)"></span>
                  </span>
                  <span class="score">{{ toFa(s.average) }}</span>
                </div>
                <div class="empty" *ngIf="subjects.length === 0">
                  <p>هنوز نمره‌ای برای {{ child.name }} ثبت نشده است؛ وقتی معلم نمره‌ای ثبت کند، همین‌جا می‌بینید.</p>
                </div>
              </section>

              <section class="card">
                <h2><span class="quest-mark" aria-hidden="true">!</span>مأموریت‌های پیش رو (تکلیف‌ها)</h2>
                <div class="homework-item" *ngFor="let h of child.homework">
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
                <div class="empty" *ngIf="child.homework.length === 0">
                  <p>تکلیفی برای انجام نیست؛ خیال‌تان راحت. تکلیف تازه که برسد، در همین بخش نشان داده می‌شود.</p>
                </div>
              </section>

              <section class="card announcement-card" *ngIf="announcements.length > 0">
                <div class="card-head">
                  <h2><span class="quest-mark" aria-hidden="true">!</span>آخرین اطلاعیه</h2>
                  <span class="chip neutral">{{ relativeDay(announcements[0].createdAt) }}</span>
                </div>
                <strong class="ann-title">{{ announcements[0].title }}</strong>
                <p>{{ announcements[0].body }}</p>
                <button type="button" class="link-btn" (click)="go('announcements')">
                  دیدن همه اطلاعیه‌ها
                </button>
              </section>
            </ng-container>

            <!-- نمره‌ها -->
            <ng-container *ngIf="section === 'grades'">
              <section class="card">
                <h2><span class="quest-mark" aria-hidden="true">!</span>نمره‌های {{ child.name }}</h2>
                <div class="avg-hero" *ngIf="child.average !== null">
                  <div class="avg-number">{{ toFa(child.average) }}</div>
                  <div class="avg-meta">
                    <span class="avg-label">معدل از ۲۰</span>
                    <span class="avg-bar"><span [style.width.%]="scorePercent(child.average)"
                          [ngClass]="scoreTone(child.average)"></span></span>
                  </div>
                </div>
                <div class="grade-bar-row" *ngFor="let s of subjects">
                  <span class="grade-subject">{{ s.subjectName }}</span>
                  <span class="grade-track">
                    <span class="grade-fill" [ngClass]="scoreTone(s.average)"
                          [style.width.%]="scorePercent(s.average)"></span>
                  </span>
                  <span class="score">{{ toFa(s.average) }}</span>
                </div>
                <div class="empty" *ngIf="subjects.length === 0">
                  <p>هنوز نمره‌ای ثبت نشده است؛ بعد از اولین ثبت معلم، میانگین هر درس این‌جا می‌آید.</p>
                </div>
              </section>

              <section class="card" *ngIf="grades.length > 0">
                <h2>همه نمره‌ها</h2>
                <div class="list-item" *ngFor="let g of grades; let first = first"
                     [class.latest-row]="first">
                  <span>
                    {{ g.subjectName }}
                    <span class="chip late" *ngIf="first">تازه‌ترین</span>
                    <span class="muted block-sub">{{ faDate(g.recordedAt) }}</span>
                  </span>
                  <span class="dots"></span>
                  <span class="score big-score">{{ toFa(g.score) }}</span>
                </div>
              </section>
            </ng-container>

            <!-- حضور و غیاب -->
            <ng-container *ngIf="section === 'attendance'">
              <section class="card">
                <h2><span class="quest-mark" aria-hidden="true">!</span>حضور و غیاب {{ child.name }}</h2>
                <ul class="week-strip large" aria-label="حضور و غیاب هفت روز گذشته">
                  <li class="week-day" *ngFor="let d of strip" [class.today]="d.isToday"
                      [title]="d.label">
                    <span class="week-dot" [ngClass]="d.status || 'none'" aria-hidden="true"></span>
                    <span class="week-initial" aria-hidden="true">{{ d.initial }}</span>
                    <span class="visually-hidden">{{ d.label }}</span>
                  </li>
                </ul>
                <div class="count-row">
                  <span class="chip present">{{ toFa(counts.present) }} روز حاضر</span>
                  <span class="chip absent">{{ toFa(counts.absent) }} روز غایب</span>
                  <span class="chip late">{{ toFa(counts.late) }} روز با تأخیر</span>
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
                  <p>هنوز سابقه حضور و غیابی ثبت نشده است؛ از اولین روز ثبت‌شده، سابقه روزبه‌روز این‌جا دیده می‌شود.</p>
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
          </div>
        </ng-container>

        <div class="card empty" *ngIf="!loading && !child && !error">
          <p>فرزندی به حساب شما وصل نشده است؛ با دفتر مدرسه تماس بگیرید.</p>
        </div>
      </main>
    </app-shell>
  `,
})
export class ParentComponent implements OnInit {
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
  today = '';
  children: ChildSummary[] = [];
  child: ChildSummary | null = null;
  grades: GradeRow[] = [];
  attendance: AttendanceRow[] = [];
  announcements: Announcement[] = [];

  readonly toFa = toFa;
  readonly faDate = faDate;
  readonly relativeDay = relativeDay;
  readonly dueTone = dueTone;
  readonly scorePercent = scorePercent;
  readonly scoreTone = scoreTone;
  readonly greeting = greetingWord();
  readonly todayFa = faToday();

  get userName(): string {
    return this.auth.currentUser()?.name ?? '';
  }

  get strip(): WeekDay[] {
    return weekStrip(this.attendance);
  }

  get subjects(): SubjectAverage[] {
    return subjectAverages(this.grades.length > 0 ? this.grades : (this.child?.latestGrades ?? []));
  }

  get counts(): { present: number; absent: number; late: number } {
    return {
      present: this.attendance.filter((a) => a.status === 'present').length,
      absent: this.attendance.filter((a) => a.status === 'absent').length,
      late: this.attendance.filter((a) => a.status === 'late').length,
    };
  }

  get level() {
    return levelFromAverage(this.child?.average ?? null);
  }

  get streak(): number {
    return attendanceStreak(this.attendance);
  }

  get badges(): EarnedBadge[] {
    if (!this.child) return [];
    return earnedBadges({
      attendance: this.attendance,
      subjects: this.subjects,
      average: this.child.average,
      homeworkCount: this.child.homework.length,
    });
  }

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

  go(section: string): void {
    this.section = section as Section;
    window.scrollTo({ top: 0 });
  }

  get todayText(): string {
    switch (this.child?.todayStatus) {
      case 'present':
        return 'امروز در مدرسه حاضر بود';
      case 'absent':
        return 'امروز غایب بود';
      case 'late':
        return 'امروز با تأخیر آمد';
      default:
        return 'حضور امروز هنوز ثبت نشده است';
    }
  }

  statusLabel(status: AttendanceRow['status']): string {
    return STATUS_LABELS[status];
  }

  selectChild(child: ChildSummary): void {
    this.child = child;
    this.grades = [...child.latestGrades].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    this.attendance = [];
    this.api.getGrades(child.id).subscribe({
      next: (res) => {
        if (this.child?.id !== child.id) return;
        this.grades = [...res.grades].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
      },
      error: () => undefined,
    });
    this.api.getAttendance({ studentId: child.id }).subscribe({
      next: (res) => {
        if (this.child?.id !== child.id) return;
        this.attendance = [...res.attendance].sort((a, b) => b.date.localeCompare(a.date));
      },
      error: () => undefined,
    });
  }
}
