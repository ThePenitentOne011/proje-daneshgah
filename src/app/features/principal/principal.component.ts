import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import {
  STATUS_LABELS,
  faDate,
  toFa,
  type Announcement,
  type AttendanceRow,
  type AttendanceStatus,
  type ClassInfo,
  type StudentInfo,
} from '../../core/models';
import { ShellComponent } from '../../shared/shell.component';
import {
  ICONS,
  faToday,
  greetingWord,
  relativeDay,
  type NavItem,
} from '../../shared/ui';

type Section = 'overview' | 'students' | 'announcements';

interface ClassToday {
  info: ClassInfo;
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

/** داشبورد مدیر: آمار کلی، کلاس‌ها، دانش‌آموزان و اطلاعیه‌ها. */
@Component({
  selector: 'app-principal',
  standalone: true,
  imports: [CommonModule, FormsModule, ShellComponent],
  template: `
    <app-shell [nav]="nav" [active]="section" (navigate)="go($event)">
      <main class="page page-principal">
        <div class="page-head">
          <span class="head-sticker" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z" /></svg>
          </span>
          <div>
            <h1>{{ greeting }}، {{ userName }}</h1>
            <p class="page-sub">{{ todayFa }}</p>
          </div>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <ng-container *ngIf="loading">
          <div class="skeleton sk-hero"></div>
          <div class="skeleton sk-card"></div>
        </ng-container>

        <ng-container *ngIf="!loading">
          <!-- نمای کلی -->
          <ng-container *ngIf="section === 'overview'">
            <section class="card">
              <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>حضور و غیاب امروز</h2>
              <div class="hero-figure" *ngIf="todayTotal > 0">
                <div class="hero-number">{{ toFa(presentRate) }}٪</div>
                <p class="hero-caption">
                  از دانش‌آموزان امروز در مدرسه‌اند
                  ({{ toFa(today.present + today.late) }} از {{ toFa(todayTotal) }} نفر)
                </p>
              </div>
              <div class="empty" *ngIf="todayTotal === 0">
                <p>حضور و غیاب امروز هنوز ثبت نشده است؛ بعد از ثبت معلم‌ها، نرخ امروز همین‌جا تازه می‌شود.</p>
              </div>
              <div class="stat-rows">
                <div class="stat-row">
                  <span><span class="legend-dot present" aria-hidden="true"></span> حاضر امروز</span>
                  <span class="dots"></span><strong>{{ toFa(today.present) }} نفر</strong>
                </div>
                <div class="stat-row">
                  <span><span class="legend-dot late" aria-hidden="true"></span> با تأخیر امروز</span>
                  <span class="dots"></span><strong>{{ toFa(today.late) }} نفر</strong>
                </div>
                <div class="stat-row">
                  <span><span class="legend-dot absent" aria-hidden="true"></span> غایب امروز</span>
                  <span class="dots"></span><strong>{{ toFa(today.absent) }} نفر</strong>
                </div>
                <div class="stat-row total">
                  <span>دانش‌آموز در {{ toFa(counts.classes) }} کلاس</span>
                  <span class="dots"></span><strong>{{ toFa(counts.students) }} نفر</strong>
                </div>
                <div class="stat-row">
                  <span>معلم</span>
                  <span class="dots"></span><strong>{{ toFa(counts.teachers) }} نفر</strong>
                </div>
                <div class="stat-row">
                  <span>والدین وصل‌شده</span>
                  <span class="dots"></span><strong>{{ toFa(counts.parents) }} نفر</strong>
                </div>
              </div>
            </section>

            <section class="card">
                <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>کلاس‌ها</h2>
                <div class="class-grid">
                <div class="class-window window" *ngFor="let c of classToday; let i = index"
                     [ngClass]="'class-tone-' + (i % 4)">
                  <div class="window-bar">
                    <span class="window-title">{{ c.info.name }}</span>
                    <span class="class-rate" *ngIf="c.total > 0">{{ toFa(c.rate) }}٪</span>
                  </div>
                  <div class="class-body">
                  <div class="class-head">
                    <span class="muted">
                      پایه {{ toFa(c.info.gradeLevel) }} ·
                      {{ c.info.teacherName || 'بدون معلم' }} ·
                      {{ toFa(c.info.studentCount ?? c.total) }} دانش‌آموز
                    </span>
                  </div>
                  <div class="grade-track class-track" role="img"
                       [attr.aria-label]="c.total === 0
                         ? 'حضور امروز کلاس ' + c.info.name + ' ثبت نشده'
                         : 'حضور امروز کلاس ' + c.info.name + ': ' + toFa(c.rate) + ' درصد'">
                    <span class="grade-fill" [ngClass]="rateTone(c)" [style.width.%]="c.rate"></span>
                  </div>
                  <div class="class-meta">
                    <span *ngIf="c.total > 0">{{ toFa(c.rate) }}٪ حاضر امروز</span>
                    <span class="muted" *ngIf="c.total === 0">حضور امروز ثبت نشده</span>
                    <span class="muted" *ngIf="c.absent > 0">{{ toFa(c.absent) }} غایب</span>
                    <span class="muted" *ngIf="c.late > 0">{{ toFa(c.late) }} با تأخیر</span>
                  </div>
                  </div>
                </div>
                </div>
                <div class="empty" *ngIf="classToday.length === 0">
                  <p>کلاسی ثبت نشده است؛ وقتی کلاس‌ها در سامانه ساخته شوند، نرخ حضور هر کلاس این‌جا مقایسه می‌شود.</p>
                </div>
            </section>

            <section class="card announcement-card" *ngIf="announcements.length > 0">
              <div class="card-head">
                <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>آخرین اطلاعیه</h2>
                <button type="button" class="link-btn" (click)="go('announcements')">
                  همه اطلاعیه‌ها
                </button>
              </div>
              <strong class="ann-title">{{ announcements[0].title }}</strong>
              <p>{{ announcements[0].body }}</p>
              <p class="muted">{{ audienceLabel(announcements[0].audience) }} · {{ relativeDay(announcements[0].createdAt) }}</p>
            </section>
          </ng-container>

          <!-- دانش‌آموزان -->
          <section class="card" *ngIf="section === 'students'">
            <div class="card-head">
              <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>دانش‌آموزان</h2>
              <span class="chip neutral">{{ toFa(filteredStudents.length) }} نفر</span>
            </div>
            <div class="toolbar">
              <div class="search-field">
                <label class="search-label" for="principalStudentSearch">جست‌وجوی دانش‌آموز</label>
                <div class="search-wrap">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                  </svg>
                  <input id="principalStudentSearch" type="search" name="studentSearch"
                         [(ngModel)]="search" placeholder="نام یا کد دانش‌آموزی" />
                </div>
              </div>
              <div class="chip-select" role="group" aria-label="فیلتر کلاس">
                <button type="button" [class.active]="filterClassId === null"
                        [attr.aria-pressed]="filterClassId === null"
                        (click)="filterClassId = null">همه کلاس‌ها</button>
                <button type="button" *ngFor="let c of classes"
                        [class.active]="filterClassId === c.id"
                        [attr.aria-pressed]="filterClassId === c.id"
                        (click)="filterClassId = c.id">{{ c.name }}</button>
              </div>
            </div>
            <div class="table-wrap tall">
              <table>
                <thead>
                  <tr><th>نام</th><th>کلاس</th><th>کد دانش‌آموزی</th><th>وضعیت امروز</th></tr>
                </thead>
                <tbody>
                  <tr *ngFor="let s of filteredStudents">
                    <td>
                      <span class="student-name">
                        <span class="avatar" aria-hidden="true">{{ s.name.charAt(0) }}</span>
                        {{ s.name }}
                      </span>
                    </td>
                    <td>{{ s.className }}</td>
                    <td><span class="student-code">{{ toFa(s.studentCode) }}</span></td>
                    <td>
                      <span class="chip" *ngIf="todayStatusOf(s.id) as st" [ngClass]="st">
                        {{ statusLabel(st) }}
                      </span>
                      <span class="muted" *ngIf="!todayStatusOf(s.id)">ثبت نشده</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="empty" *ngIf="filteredStudents.length === 0">
              <p>دانش‌آموزی با این جست‌وجو پیدا نشد؛ فیلتر کلاس را بردارید یا جست‌وجو را کوتاه‌تر کنید.</p>
            </div>
          </section>

          <!-- اطلاعیه‌ها -->
          <ng-container *ngIf="section === 'announcements'">
            <section class="card">
              <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>اطلاعیه جدید</h2>
              <form (ngSubmit)="submitAnnouncement()" novalidate>
                <div class="field">
                  <label for="annTitle">عنوان</label>
                  <input id="annTitle" name="annTitle" [(ngModel)]="annTitle" required
                         maxlength="80" placeholder="مثلاً جلسه اولیا و مربیان" />
                </div>
                <div class="field">
                  <label for="annBody">متن اطلاعیه</label>
                  <textarea id="annBody" name="annBody" rows="3" [(ngModel)]="annBody" required
                            maxlength="500" placeholder="متن اطلاعیه را ساده و روشن بنویسید…"></textarea>
                  <p class="field-hint char-count">{{ toFa(annBody.length) }} از {{ toFa(500) }} حرف</p>
                </div>
                <div class="field">
                  <label>برای چه کسانی؟</label>
                  <div class="chip-select" role="group" aria-label="گیرندگان اطلاعیه">
                    <button type="button" [class.active]="annAudience === 'all'"
                            [attr.aria-pressed]="annAudience === 'all'"
                            (click)="annAudience = 'all'">همه</button>
                    <button type="button" [class.active]="annAudience === 'parent'"
                            [attr.aria-pressed]="annAudience === 'parent'"
                            (click)="annAudience = 'parent'">والدین</button>
                    <button type="button" [class.active]="annAudience === 'student'"
                            [attr.aria-pressed]="annAudience === 'student'"
                            (click)="annAudience = 'student'">دانش‌آموزان</button>
                    <button type="button" [class.active]="annAudience === 'teacher'"
                            [attr.aria-pressed]="annAudience === 'teacher'"
                            (click)="annAudience = 'teacher'">معلم‌ها</button>
                  </div>
                </div>
                <button class="btn" type="submit"
                        [disabled]="saving || !annTitle.trim() || !annBody.trim()">
                  <span class="spinner" *ngIf="saving" aria-hidden="true"></span>
                  {{ saving ? 'در حال ثبت…' : 'ثبت اطلاعیه' }}
                </button>
              </form>
            </section>
            <section class="card announcement-card" *ngFor="let a of announcements">
              <div class="card-head">
                <h2>{{ a.title }}</h2>
                <span class="chip neutral">{{ audienceLabel(a.audience) }} · {{ relativeDay(a.createdAt) }}</span>
              </div>
              <p>{{ a.body }}</p>
              <p class="muted">{{ faDate(a.createdAt) }}</p>
            </section>
            <div class="card empty" *ngIf="announcements.length === 0">
              <p>هنوز اطلاعیه‌ای ثبت نشده است؛ اولین اطلاعیه را از فرم بالا بنویسید.</p>
            </div>
          </ng-container>
        </ng-container>
      </main>
    </app-shell>
  `,
})
export class PrincipalComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly nav: NavItem[] = [
    { id: 'overview', label: 'نمای کلی', icon: ICONS.chart },
    { id: 'students', label: 'دانش‌آموزان', icon: ICONS.users },
    { id: 'announcements', label: 'اطلاعیه‌ها', icon: ICONS.megaphone },
  ];

  section: Section = 'overview';
  loading = true;
  saving = false;
  error = '';
  search = '';
  counts = { students: 0, teachers: 0, classes: 0, parents: 0 };
  today = { present: 0, absent: 0, late: 0 };
  classes: ClassInfo[] = [];
  students: StudentInfo[] = [];
  todayAttendance: AttendanceRow[] = [];
  filterClassId: number | null = null;
  announcements: Announcement[] = [];
  annTitle = '';
  annBody = '';
  annAudience = 'all';

  readonly toFa = toFa;
  readonly faDate = faDate;
  readonly relativeDay = relativeDay;
  readonly greeting = greetingWord();
  readonly todayFa = faToday();

  get userName(): string {
    return this.auth.currentUser()?.name ?? '';
  }

  get todayTotal(): number {
    return this.today.present + this.today.absent + this.today.late;
  }

  get presentRate(): number {
    if (this.todayTotal === 0) return 0;
    return Math.round(((this.today.present + this.today.late) / this.todayTotal) * 100);
  }

  get filteredStudents(): StudentInfo[] {
    const q = this.search.trim();
    return this.students.filter((s) => {
      if (this.filterClassId !== null && s.classId !== this.filterClassId) return false;
      if (!q) return true;
      return s.name.includes(q) || s.studentCode.includes(q);
    });
  }

  get classToday(): ClassToday[] {
    const statusByStudent = new Map(this.todayAttendance.map((a) => [a.studentId, a.status]));
    return this.classes.map((info) => {
      const members = this.students.filter((s) => s.classId === info.id);
      let present = 0;
      let absent = 0;
      let late = 0;
      for (const member of members) {
        const status = statusByStudent.get(member.id);
        if (status === 'present') present += 1;
        else if (status === 'absent') absent += 1;
        else if (status === 'late') late += 1;
      }
      const total = present + absent + late;
      return {
        info,
        present,
        absent,
        late,
        total,
        rate: total === 0 ? 0 : Math.round(((present + late) / total) * 100),
      };
    });
  }

  /** رنگ نوار نرخ کلاس از خود نرخ می‌آید، نه ثابت سبز. */
  rateTone(c: ClassToday): string {
    if (c.total === 0) return 'none';
    if (c.rate >= 90) return 'excellent';
    if (c.rate >= 75) return 'good';
    if (c.rate >= 50) return 'ok';
    return 'weak';
  }

  todayStatusOf(studentId: number): AttendanceStatus | null {
    return this.todayAttendance.find((a) => a.studentId === studentId)?.status ?? null;
  }

  statusLabel(status: AttendanceStatus): string {
    return STATUS_LABELS[status];
  }

  audienceLabel(audience: string): string {
    switch (audience) {
      case 'parent':
        return 'والدین';
      case 'student':
        return 'دانش‌آموزان';
      case 'teacher':
        return 'معلم‌ها';
      default:
        return 'همه';
    }
  }

  go(section: string): void {
    this.section = section as Section;
    window.scrollTo({ top: 0 });
  }

  ngOnInit(): void {
    this.api.getStats().subscribe({
      next: (res) => {
        this.counts = res.counts;
        this.today = res.today;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'آمار داشبورد بارگذاری نشد.');
      },
    });
    this.api.getClasses().subscribe({
      next: (res) => (this.classes = res.classes),
      error: () => undefined,
    });
    this.api.getStudents().subscribe({
      next: (res) => (this.students = res.students),
      error: () => undefined,
    });
    const todayIso = new Date().toISOString().slice(0, 10);
    this.api.getAttendance({ date: todayIso }).subscribe({
      next: (res) => (this.todayAttendance = res.attendance),
      error: () => undefined,
    });
    this.loadAnnouncements();
  }

  loadAnnouncements(): void {
    this.api.getAnnouncements().subscribe({
      next: (res) => (this.announcements = res.announcements),
      error: () => undefined,
    });
  }

  submitAnnouncement(): void {
    if (!this.annTitle.trim() || !this.annBody.trim()) return;
    this.saving = true;
    this.error = '';
    this.api
      .addAnnouncement({
        title: this.annTitle.trim(),
        body: this.annBody.trim(),
        audience: this.annAudience,
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this.toast.success('اطلاعیه ثبت شد و به دست گیرندگان می‌رسد.');
          this.annTitle = '';
          this.annBody = '';
          this.loadAnnouncements();
        },
        error: (err) => {
          this.saving = false;
          this.toast.error(apiErrorMessage(err, 'ثبت اطلاعیه انجام نشد.'));
        },
      });
  }
}
