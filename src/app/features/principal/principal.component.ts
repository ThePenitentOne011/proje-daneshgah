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
      <main class="doc doc-principal">
        <div class="page-head">
          <div class="chapter-line" aria-hidden="true"><span>گزارش سالانه مدیر</span></div>
          <div>
            <h1>{{ greeting }}، {{ userName }}</h1>
            <p class="page-sub">
              {{ todayFa }}<span *ngIf="!loading && todayTotal > 0">
                · امروز {{ toFa(presentRate) }}٪ دانش‌آموزان حاضرند
                ({{ toFa(today.present) }} از {{ toFa(todayTotal) }} نفر)</span>
            </p>
          </div>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <ng-container *ngIf="loading">
          <div class="grid-stats">
            <div class="skeleton sk-stat"></div>
            <div class="skeleton sk-stat"></div>
            <div class="skeleton sk-stat"></div>
            <div class="skeleton sk-stat"></div>
          </div>
          <div class="skeleton sk-card"></div>
        </ng-container>

        <ng-container *ngIf="!loading">
          <!-- نمای کلی -->
          <ng-container *ngIf="section === 'overview'">
            <div class="grid-stats">
              <div class="stat-card">
                <div class="value">{{ toFa(counts.students) }}</div>
                <div class="label">دانش‌آموز در {{ toFa(counts.classes) }} کلاس</div>
              </div>
              <div class="stat-card">
                <div class="value">{{ toFa(counts.teachers) }}</div>
                <div class="label">معلم</div>
              </div>
              <div class="stat-card">
                <div class="value">{{ toFa(counts.parents) }}</div>
                <div class="label">والدین وصل‌شده</div>
              </div>
              <div class="stat-card">
                <div class="value">{{ toFa(today.absent) }}</div>
                <div class="label">غایب امروز</div>
              </div>
            </div>

            <div class="overview-grid">
              <section class="card">
                <h2>حضور و غیاب امروز</h2>
                <div class="donut-wrap">
                  <div class="ring-wrap" role="img"
                       [attr.aria-label]="'امروز ' + toFa(today.present) + ' حاضر، ' + toFa(today.absent) + ' غایب، ' + toFa(today.late) + ' با تأخیر'">
                    <svg viewBox="0 0 120 120" class="ring donut">
                      <circle class="ring-bg" cx="60" cy="60" r="52" />
                      <circle class="donut-seg seg-present" cx="60" cy="60" r="52"
                              [style.stroke-dasharray]="segment(today.present)"
                              [style.stroke-dashoffset]="offset(0)" />
                      <circle class="donut-seg seg-late" cx="60" cy="60" r="52"
                              [style.stroke-dasharray]="segment(today.late)"
                              [style.stroke-dashoffset]="offset(today.present)" />
                      <circle class="donut-seg seg-absent" cx="60" cy="60" r="52"
                              [style.stroke-dasharray]="segment(today.absent)"
                              [style.stroke-dashoffset]="offset(today.present + today.late)" />
                    </svg>
                    <div class="ring-center">
                      <span class="ring-value">{{ toFa(presentRate) }}٪</span>
                      <span class="ring-label">حضور امروز</span>
                    </div>
                  </div>
                  <div class="legend">
                    <div class="legend-row">
                      <span class="legend-dot present"></span> حاضر
                      <span class="dots"></span>
                      <strong>{{ toFa(today.present) }} نفر</strong>
                    </div>
                    <div class="legend-row">
                      <span class="legend-dot late"></span> با تأخیر
                      <span class="dots"></span>
                      <strong>{{ toFa(today.late) }} نفر</strong>
                    </div>
                    <div class="legend-row">
                      <span class="legend-dot absent"></span> غایب
                      <span class="dots"></span>
                      <strong>{{ toFa(today.absent) }} نفر</strong>
                    </div>
                  </div>
                </div>
                <div class="empty" *ngIf="todayTotal === 0">
                  <p>حضور و غیاب امروز هنوز ثبت نشده است.</p>
                </div>
              </section>

              <section class="card">
                <h2>کلاس‌ها</h2>
                <div class="shelf">
                <div class="class-card" *ngFor="let c of classToday; let i = index">
                  <div class="book-spine" [ngClass]="'cloth-' + (i % 4)" aria-hidden="true">
                    <span class="spine-title">{{ c.info.name }}</span>
                  </div>
                  <div class="class-body">
                  <div class="class-head">
                    <strong>{{ c.info.name }}</strong>
                    <span class="muted">
                      پایه {{ toFa(c.info.gradeLevel) }} ·
                      {{ c.info.teacherName || 'بدون معلم' }} ·
                      {{ toFa(c.info.studentCount ?? c.total) }} دانش‌آموز
                    </span>
                  </div>
                  <div class="grade-track class-track" role="img"
                       [attr.aria-label]="'حضور امروز کلاس ' + c.info.name + ': ' + toFa(c.rate) + ' درصد'">
                    <span class="grade-fill excellent" [style.width.%]="c.rate"></span>
                  </div>
                  <div class="class-meta">
                    <span>{{ toFa(c.rate) }}٪ حاضر امروز</span>
                    <span class="muted" *ngIf="c.absent > 0">{{ toFa(c.absent) }} غایب</span>
                    <span class="muted" *ngIf="c.late > 0">{{ toFa(c.late) }} با تأخیر</span>
                  </div>
                  </div>
                </div>
                </div>
                <div class="empty" *ngIf="classToday.length === 0">
                  <p>کلاسی ثبت نشده است.</p>
                </div>
              </section>
            </div>

            <section class="card announcement-card" *ngIf="announcements.length > 0">
              <div class="card-head">
                <h2>آخرین اطلاعیه</h2>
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
              <h2>دانش‌آموزان</h2>
              <span class="chip neutral">{{ toFa(filteredStudents.length) }} نفر</span>
            </div>
            <div class="toolbar">
              <div class="search-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                </svg>
                <input type="search" name="studentSearch" [(ngModel)]="search"
                       placeholder="جست‌وجو با نام یا کد دانش‌آموزی…"
                       aria-label="جست‌وجوی دانش‌آموز" />
              </div>
              <div class="chip-select" role="group" aria-label="فیلتر کلاس">
                <button type="button" [class.active]="filterClassId === null"
                        (click)="filterClassId = null">همه کلاس‌ها</button>
                <button type="button" *ngFor="let c of classes"
                        [class.active]="filterClassId === c.id"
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
                    <td><span class="call-no">{{ toFa(s.studentCode) }}</span></td>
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
              <p>دانش‌آموزی با این جست‌وجو پیدا نشد.</p>
            </div>
          </section>

          <!-- اطلاعیه‌ها -->
          <ng-container *ngIf="section === 'announcements'">
            <section class="card">
              <h2>اطلاعیه جدید</h2>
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
                            (click)="annAudience = 'all'">همه</button>
                    <button type="button" [class.active]="annAudience === 'parent'"
                            (click)="annAudience = 'parent'">والدین</button>
                    <button type="button" [class.active]="annAudience === 'student'"
                            (click)="annAudience = 'student'">دانش‌آموزان</button>
                    <button type="button" [class.active]="annAudience === 'teacher'"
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
              <p>هنوز اطلاعیه‌ای ثبت نشده است.</p>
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
  private readonly circumference = 2 * Math.PI * 52;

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

  /** طول قوس هر بخش دونات. */
  segment(count: number): string {
    const length = this.todayTotal === 0 ? 0 : (count / this.todayTotal) * this.circumference;
    return `${length} ${this.circumference - length}`;
  }

  /** شروع قوس هر بخش دونات (از بالای دایره، ساعت‌گرد). */
  offset(before: number): number {
    const ratio = this.todayTotal === 0 ? 0 : before / this.todayTotal;
    return this.circumference * (0.25 - ratio);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
