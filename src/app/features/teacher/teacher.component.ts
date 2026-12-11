import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import {
  faDate,
  toFa,
  type Announcement,
  type AttendanceStatus,
  type ClassInfo,
  type GradeRow,
  type StudentInfo,
  type Subject,
} from '../../core/models';
import { ShellComponent } from '../../shared/shell.component';
import {
  ICONS,
  faToday,
  greetingWord,
  relativeDay,
  scorePercent,
  scoreTone,
  shiftIsoDate,
  todayIso,
  type NavItem,
} from '../../shared/ui';

type Section = 'attendance' | 'grades' | 'announcements';

/**
 * صفحه معلم: ثبت حضور و غیاب کلاس خودش، ثبت نمره و اطلاعیه.
 * معلم فقط کلاس‌های خودش را می‌بیند (در بک‌اند هم چک می‌شود).
 */
@Component({
  selector: 'app-teacher',
  standalone: true,
  imports: [CommonModule, FormsModule, ShellComponent],
  template: `
    <app-shell [nav]="nav" [active]="section" (navigate)="go($event)">
      <main class="page page-teacher">
        <div class="page-head">
          <span class="head-sticker" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z" /></svg>
          </span>
          <div>
            <h1>{{ greeting }}، {{ userName }}</h1>
            <p class="page-sub">{{ todayFa }}<span *ngIf="selectedClass"> · کلاس {{ selectedClass.name }}، {{ toFa(students.length) }} دانش‌آموز</span></p>
          </div>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <ng-container *ngIf="loading">
          <div class="skeleton sk-card"></div>
          <div class="skeleton sk-card"></div>
        </ng-container>

        <ng-container *ngIf="!loading">
          <!-- حضور و غیاب -->
          <section class="card" *ngIf="section === 'attendance'">
            <div class="card-head">
              <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>ثبت حضور و غیاب</h2>
              <span class="chip late" *ngIf="dirty">تغییر ذخیره‌نشده</span>
            </div>
            <div class="form-row">
              <div class="field">
                <label id="attClassLabel">کلاس</label>
                <div class="bubble-tabs" role="group" aria-labelledby="attClassLabel">
                  <button type="button" class="bubble-tab"
                          *ngFor="let c of classes"
                          [class.active]="selectedClassId === c.id"
                          [attr.aria-pressed]="selectedClassId === c.id"
                          [attr.aria-label]="'کلاس ' + c.name"
                          (click)="selectedClassId = c.id; onClassChange()">
                    {{ c.name }}
                    <span class="bubble-tab-sub">پایه {{ toFa(c.gradeLevel) }}</span>
                  </button>
                </div>
              </div>
              <div class="field">
                <label id="attDateLabel">روز ثبت</label>
                <div class="date-stepper" role="group" aria-labelledby="attDateLabel">
                  <button type="button" class="btn secondary date-step"
                          aria-label="روز قبل" (click)="stepDay(-1)">روز قبل</button>
                  <div class="date-current" aria-live="polite">
                    <strong>{{ faDate(attendanceDate) }}</strong>
                    <span class="muted">{{ relativeDay(attendanceDate) }}</span>
                  </div>
                  <button type="button" class="btn secondary date-step"
                          aria-label="روز بعد" (click)="stepDay(1)">روز بعد</button>
                  <button type="button" class="link-btn" *ngIf="!isToday"
                          (click)="goToday()">برگرد به امروز</button>
                </div>
                <label class="date-pick-label" for="attDate">رفتن به روز مشخص</label>
                <input id="attDate" class="ltr" type="date" name="attDate"
                       [(ngModel)]="attendanceDate" (ngModelChange)="loadAttendance()" />
              </div>
            </div>

            <div class="toolbar">
              <div class="search-field">
                <label class="search-label" for="teacherStudentSearch">جست‌وجوی دانش‌آموز</label>
                <div class="search-wrap">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                       stroke-linecap="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                  </svg>
                  <input id="teacherStudentSearch" type="search" name="studentSearch"
                         [(ngModel)]="search" placeholder="نام یا کد دانش‌آموزی" />
                </div>
              </div>
              <button type="button" class="btn secondary" (click)="markAllPresent()"
                      [disabled]="students.length === 0">
                همه حاضر
              </button>
            </div>

            <div class="attendance-row" *ngFor="let s of filteredStudents"
                 [ngClass]="'row-' + (statuses[s.id] || 'present')">
              <span class="student-name">
                <span class="avatar" aria-hidden="true">{{ s.name.charAt(0) }}</span>
                {{ s.name }}
                <span class="student-code">{{ toFa(s.studentCode) }}</span>
              </span>
              <div class="status-toggle" role="group" [attr.aria-label]="'وضعیت ' + s.name">
                <button type="button" [class.sel-present]="statuses[s.id] === 'present'"
                        [attr.aria-pressed]="statuses[s.id] === 'present'"
                        (click)="setStatus(s.id, 'present')">حاضر</button>
                <button type="button" [class.sel-absent]="statuses[s.id] === 'absent'"
                        [attr.aria-pressed]="statuses[s.id] === 'absent'"
                        (click)="setStatus(s.id, 'absent')">غایب</button>
                <button type="button" [class.sel-late]="statuses[s.id] === 'late'"
                        [attr.aria-pressed]="statuses[s.id] === 'late'"
                        (click)="setStatus(s.id, 'late')">با تأخیر</button>
              </div>
            </div>
            <div class="empty" *ngIf="students.length === 0">
              <p>دانش‌آموزی در این کلاس نیست؛ اگر کلاس اشتباه است، کلاس دیگری را از بالا انتخاب کنید.</p>
            </div>
            <div class="empty" *ngIf="students.length > 0 && filteredStudents.length === 0">
              <p>دانش‌آموزی با «{{ search }}» پیدا نشد؛ جست‌وجو را کوتاه‌تر کنید یا املای نام را بررسی کنید.</p>
            </div>

            <p class="registrar-line">
              ثبت‌کننده: {{ userName }}، {{ todayFa }}
            </p>
            <div class="sticky-actions" *ngIf="students.length > 0">
              <div class="count-row compact">
                <span class="chip present">{{ toFa(counts.present) }} حاضر</span>
                <span class="chip absent">{{ toFa(counts.absent) }} غایب</span>
                <span class="chip late">{{ toFa(counts.late) }} با تأخیر</span>
              </div>
              <button class="btn" type="button" [disabled]="saving" (click)="saveAttendance()">
                <span class="spinner" *ngIf="saving" aria-hidden="true"></span>
                {{ saving ? 'در حال ذخیره…' : dirty ? 'ذخیره تغییرات' : 'ذخیره حضور و غیاب' }}
              </button>
            </div>
          </section>

          <!-- ثبت نمره -->
          <section class="card" *ngIf="section === 'grades'">
            <h2><span class="star-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z"/></svg></span>ثبت نمره</h2>
            <form (ngSubmit)="submitGrade()" novalidate>
              <div class="field">
                <label>درس</label>
                <div class="chip-select" role="group" aria-label="انتخاب درس">
                  <button type="button" *ngFor="let sub of subjects"
                          [class.active]="gradeSubjectId === sub.id"
                          [attr.aria-pressed]="gradeSubjectId === sub.id"
                          (click)="gradeSubjectId = sub.id">
                    {{ sub.name }}
                  </button>
                </div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label for="gradeStudent">دانش‌آموز</label>
                  <select id="gradeStudent" name="gradeStudent" [(ngModel)]="gradeStudentId" required>
                    <option *ngFor="let s of students" [ngValue]="s.id">
                      {{ s.name }}، {{ s.className }}
                    </option>
                  </select>
                </div>
                <div class="field">
                  <label for="gradeScore">نمره از ۲۰</label>
                  <input id="gradeScore" class="ltr score-input" type="number" name="gradeScore"
                         [(ngModel)]="gradeScore" min="0" max="20" step="0.25"
                         inputmode="decimal" placeholder="مثلاً ۱۷٫۵" required
                         [class.invalid]="gradeScore !== null && !scoreValid" />
                  <p class="field-hint error" *ngIf="gradeScore !== null && !scoreValid">
                    نمره باید بین ۰ تا ۲۰ باشد.
                  </p>
                </div>
              </div>

              <div class="grade-preview" *ngIf="gradeScore !== null && scoreValid">
                <span class="grade-subject">{{ selectedSubjectName }}</span>
                <span class="grade-track">
                  <span class="grade-fill" [ngClass]="scoreTone(gradeScore)"
                        [style.width.%]="scorePercent(gradeScore)"></span>
                </span>
                <span class="score">{{ toFa(gradeScore) }}</span>
              </div>
              <p class="muted" *ngIf="currentSubjectAverage !== null">
                میانگین فعلی {{ selectedStudentName }} در {{ selectedSubjectName }}:
                <strong class="score">{{ toFa(currentSubjectAverage) }}</strong>
                <span *ngIf="previewAverage !== null">
                  ← با این نمره می‌شود <strong class="score">{{ toFa(previewAverage) }}</strong>
                </span>
              </p>

              <button class="btn" type="submit" [disabled]="saving || !scoreValid">
                <span class="spinner" *ngIf="saving" aria-hidden="true"></span>
                {{ saving ? 'در حال ثبت…' : 'ثبت نمره' }}
              </button>
            </form>

            <h2 class="sub-head">آخرین نمره‌های ثبت‌شده</h2>
            <div class="table-wrap" *ngIf="recentGrades.length > 0">
              <table>
                <thead><tr><th>دانش‌آموز</th><th>درس</th><th>نمره</th><th>تاریخ</th></tr></thead>
                <tbody>
                  <tr *ngFor="let g of recentGrades">
                    <td>{{ g.studentName }}</td>
                    <td>{{ g.subjectName }}</td>
                    <td class="score">{{ toFa(g.score) }}</td>
                    <td>{{ faDate(g.recordedAt) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="empty" *ngIf="recentGrades.length === 0">
              <p>هنوز نمره‌ای ثبت نکرده‌اید؛ اولین نمره را از فرم بالا ثبت کنید تا این‌جا دیده شود.</p>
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
export class TeacherComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly nav: NavItem[] = [
    { id: 'attendance', label: 'حضور و غیاب', icon: ICONS.calendar },
    { id: 'grades', label: 'ثبت نمره', icon: ICONS.pen },
    { id: 'announcements', label: 'اطلاعیه‌ها', icon: ICONS.megaphone },
  ];

  section: Section = 'attendance';
  loading = true;
  saving = false;
  error = '';
  search = '';

  classes: ClassInfo[] = [];
  students: StudentInfo[] = [];
  subjects: Subject[] = [];
  selectedClassId: number | null = null;
  attendanceDate = new Date().toISOString().slice(0, 10);
  statuses: Record<number, AttendanceStatus> = {};
  private savedSnapshot = '';

  gradeStudentId: number | null = null;
  gradeSubjectId: number | null = null;
  gradeScore: number | null = null;
  allGrades: GradeRow[] = [];

  announcements: Announcement[] = [];
  annTitle = '';
  annBody = '';
  annAudience = 'all';

  readonly toFa = toFa;
  readonly faDate = faDate;
  readonly relativeDay = relativeDay;
  readonly scorePercent = scorePercent;
  readonly scoreTone = scoreTone;
  readonly greeting = greetingWord();
  readonly todayFa = faToday();

  get userName(): string {
    return this.auth.currentUser()?.name ?? '';
  }

  get selectedClass(): ClassInfo | undefined {
    return this.classes.find((c) => c.id === this.selectedClassId);
  }

  get filteredStudents(): StudentInfo[] {
    const q = this.search.trim();
    if (!q) return this.students;
    return this.students.filter(
      (s) => s.name.includes(q) || s.studentCode.includes(q),
    );
  }

  get counts(): { present: number; absent: number; late: number } {
    const result = { present: 0, absent: 0, late: 0 };
    for (const s of this.students) result[this.statuses[s.id] ?? 'present'] += 1;
    return result;
  }

  get dirty(): boolean {
    return this.students.length > 0 && this.snapshot() !== this.savedSnapshot;
  }

  get recentGrades(): GradeRow[] {
    return this.allGrades.slice(0, 10);
  }

  get scoreValid(): boolean {
    return this.gradeScore !== null && this.gradeScore >= 0 && this.gradeScore <= 20;
  }

  get selectedSubjectName(): string {
    return this.subjects.find((s) => s.id === this.gradeSubjectId)?.name ?? '';
  }

  get selectedStudentName(): string {
    return this.students.find((s) => s.id === this.gradeStudentId)?.name ?? '';
  }

  private get subjectGrades(): GradeRow[] {
    return this.allGrades.filter(
      (g) => g.studentId === this.gradeStudentId && g.subjectId === this.gradeSubjectId,
    );
  }

  get currentSubjectAverage(): number | null {
    const list = this.subjectGrades;
    if (list.length === 0) return null;
    return Math.round((list.reduce((s, g) => s + g.score, 0) / list.length) * 100) / 100;
  }

  get previewAverage(): number | null {
    const list = this.subjectGrades;
    if (!this.scoreValid || this.gradeScore === null) return null;
    const total = list.reduce((s, g) => s + g.score, 0) + this.gradeScore;
    return Math.round((total / (list.length + 1)) * 100) / 100;
  }

  ngOnInit(): void {
    this.api.getClasses().subscribe({
      next: (res) => {
        this.classes = res.classes;
        this.selectedClassId = this.classes[0]?.id ?? null;
        this.loading = false;
        this.onClassChange();
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'کلاس‌ها بارگذاری نشد.');
      },
    });
    this.api.getSubjects().subscribe({
      next: (res) => {
        this.subjects = res.subjects;
        this.gradeSubjectId = this.subjects[0]?.id ?? null;
      },
      error: () => undefined,
    });
    this.loadAnnouncements();
    this.loadRecentGrades();
  }

  go(section: string): void {
    this.section = section as Section;
    window.scrollTo({ top: 0 });
  }

  get isToday(): boolean {
    return this.attendanceDate === todayIso();
  }

  /** قدم‌زدن یک روزه روی تاریخ شمسی نمایشی؛ مقدار ارسالی به API همان ISO می‌ماند. */
  stepDay(days: number): void {
    this.attendanceDate = shiftIsoDate(this.attendanceDate, days);
    this.loadAttendance();
  }

  goToday(): void {
    this.attendanceDate = todayIso();
    this.loadAttendance();
  }

  onClassChange(): void {
    if (!this.selectedClassId) return;
    this.api.getStudents(this.selectedClassId).subscribe({
      next: (res) => {
        this.students = res.students;
        this.gradeStudentId = this.students[0]?.id ?? null;
        for (const s of this.students) this.statuses[s.id] = 'present';
        this.savedSnapshot = this.snapshot();
        this.loadAttendance();
      },
      error: (err) => (this.error = apiErrorMessage(err, 'دانش‌آموزان بارگذاری نشد.')),
    });
  }

  loadAttendance(): void {
    if (!this.selectedClassId) return;
    this.api.getAttendance({ date: this.attendanceDate }).subscribe({
      next: (res) => {
        for (const s of this.students) this.statuses[s.id] = 'present';
        for (const row of res.attendance) {
          if (row.studentId in this.statuses) this.statuses[row.studentId] = row.status;
        }
        this.savedSnapshot = this.snapshot();
      },
      error: () => undefined,
    });
  }

  setStatus(studentId: number, status: AttendanceStatus): void {
    this.statuses[studentId] = status;
  }

  markAllPresent(): void {
    for (const s of this.students) this.statuses[s.id] = 'present';
    this.toast.info('همه حاضر علامت خوردند؛ برای ثبت، ذخیره کنید.');
  }

  saveAttendance(): void {
    this.saving = true;
    this.error = '';
    const records = this.students.map((s) => ({
      studentId: s.id,
      status: this.statuses[s.id] ?? 'present',
    }));
    this.api.saveAttendance(this.attendanceDate, records).subscribe({
      next: () => {
        this.saving = false;
        this.savedSnapshot = this.snapshot();
        this.toast.success(
          `حضور و غیاب ${this.selectedClass?.name ?? ''} ذخیره شد؛ ${toFa(this.counts.present)} حاضر، ${toFa(this.counts.absent)} غایب.`,
        );
      },
      error: (err) => {
        this.saving = false;
        this.toast.error(apiErrorMessage(err, 'ذخیره حضور و غیاب انجام نشد.'));
      },
    });
  }

  submitGrade(): void {
    if (!this.gradeStudentId || !this.gradeSubjectId || !this.scoreValid || this.gradeScore === null) {
      this.toast.error('دانش‌آموز، درس و نمره (بین ۰ تا ۲۰) را کامل وارد کنید.');
      return;
    }
    this.saving = true;
    this.error = '';
    const studentName = this.selectedStudentName;
    const subjectName = this.selectedSubjectName;
    const score = this.gradeScore;
    this.api
      .addGrade({ studentId: this.gradeStudentId, subjectId: this.gradeSubjectId, score })
      .subscribe({
        next: () => {
          this.saving = false;
          this.toast.success(`نمره ${toFa(score)} ${subjectName} برای ${studentName} ثبت شد.`);
          this.gradeScore = null;
          this.loadRecentGrades();
        },
        error: (err) => {
          this.saving = false;
          this.toast.error(apiErrorMessage(err, 'ثبت نمره انجام نشد.'));
        },
      });
  }

  loadRecentGrades(): void {
    this.api.getGrades().subscribe({
      next: (res) => {
        this.allGrades = [...res.grades].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
      },
      error: () => undefined,
    });
  }

  loadAnnouncements(): void {
    this.api.getAnnouncements().subscribe({
      next: (res) => (this.announcements = res.announcements),
      error: () => undefined,
    });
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

  private snapshot(): string {
    return this.students.map((s) => `${s.id}:${this.statuses[s.id] ?? 'present'}`).join('|');
  }
}
