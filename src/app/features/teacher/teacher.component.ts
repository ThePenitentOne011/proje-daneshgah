import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type {
  AnnouncementRow,
  AttendanceStatus,
  SchoolClass,
  StudentRow,
  SubjectRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { RevealDirective } from '../../shared/fx';
import {
  GreetingBannerComponent,
  ServiceGridComponent,
} from '../../shared/lms.component';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import { TicketsComponent } from '../../shared/tickets.component';
import {
  STATUS_LABEL,
  faNum,
  greeting,
  initials,
  isoOffset,
  jalaliDate,
  jalaliShort,
  todayIso,
} from '../../shared/ui';

@Component({
  selector: 'app-teacher',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ShellComponent,
    RevealDirective,
    GreetingBannerComponent,
    ServiceGridComponent,
    TicketsComponent,
  ],
  template: `
    <app-shell
      [sections]="sections"
      [active]="section"
      (sectionChange)="section = $event"
    >
      <div class="stack">
        <app-greeting-banner
          [title]="greetingText + '، ' + userName"
          subtitle="حضور و غیاب را ثبت کنید، برای درس خودتان نمره بدهید و اطلاعیه بفرستید."
          [dateLabel]="todayLabel"
          [chips]="subjectChips"
          [ringPercent]="presentPercent"
          [ringText]="presentPercentText"
          ringLabel="حاضرهای امروز"
        ></app-greeting-banner>

        <div *ngIf="loading" class="skeleton" aria-label="در حال بارگذاری"></div>
        <div *ngIf="error" class="error-box" role="alert">
          {{ error }}
          <button type="button" class="btn btn-ghost btn-small" (click)="load()">
            تلاش دوباره
          </button>
        </div>

        <ng-container *ngIf="!loading && !error">
          <div
            *ngIf="classes.length > 1"
            class="child-switch"
            role="group"
            aria-label="انتخاب کلاس"
          >
            <button
              *ngFor="let schoolClass of classes"
              type="button"
              [class.active]="schoolClass.id === classId"
              [attr.aria-pressed]="schoolClass.id === classId"
              (click)="selectClass(schoolClass.id)"
            >
              {{ schoolClass.name }}
              <small>پایه {{ fa(schoolClass.gradeLevel) }}</small>
            </button>
          </div>

          <section *ngIf="section === 'attendance'" class="stack">
            <app-service-grid
              [sections]="sections"
              (choose)="section = $event"
            ></app-service-grid>
            <div class="toolbar panel panel-glass">
              <div class="field">
                <label for="att-date">تاریخ حضور و غیاب</label>
                <input
                  id="att-date"
                  type="date"
                  [(ngModel)]="date"
                  (change)="loadAttendance()"
                />
                <span class="hint">{{ jalali(date) }}</span>
              </div>
              <div class="field">
                <label for="att-search">جستجوی دانش‌آموز</label>
                <input
                  id="att-search"
                  type="search"
                  placeholder="نام یا کد دانش‌آموز"
                  [(ngModel)]="search"
                />
              </div>
              <button type="button" class="btn btn-ghost" (click)="markAllPresent()">
                همه حاضر
              </button>
            </div>

            <div *ngIf="filteredStudents.length === 0" class="panel empty-state">
              <p>دانش‌آموزی با این جستجو پیدا نشد.</p>
            </div>

            <div>
              <div
                *ngFor="let student of filteredStudents"
                class="attendance-row"
                [ngClass]="statusOf(student.userId)"
              >
                <span class="avatar" aria-hidden="true">{{ initialsOf(student.name) }}</span>
                <div style="flex: 1 1 160px">
                  <strong>{{ student.name }}</strong>
                  <div class="muted">کد {{ fa(student.studentCode) }}</div>
                </div>
                <div
                  class="status-toggle"
                  role="group"
                  [attr.aria-label]="'وضعیت ' + student.name"
                >
                  <button
                    *ngFor="let status of statuses"
                    type="button"
                    [ngClass]="{
                      'sel-present': status === 'present' && statusOf(student.userId) === status,
                      'sel-absent': status === 'absent' && statusOf(student.userId) === status,
                      'sel-late': status === 'late' && statusOf(student.userId) === status
                    }"
                    [attr.aria-pressed]="statusOf(student.userId) === status"
                    (click)="setStatus(student.userId, status)"
                  >
                    {{ statusLabel(status) }}
                  </button>
                </div>
              </div>
            </div>

            <div class="sticky-save">
              <strong>
                حاضر {{ fa(counts.present) }}، غایب {{ fa(counts.absent) }}، با
                تأخیر {{ fa(counts.late) }}
              </strong>
              <span *ngIf="dirty" class="tag tag-pink">تغییر ذخیره‌نشده</span>
              <span class="muted">ثبت‌کننده: {{ userName }}، {{ jalali(date) }}</span>
              <button
                type="button"
                class="btn btn-coral"
                style="margin-inline-start: auto"
                [disabled]="saving || students.length === 0"
                (click)="saveAttendance()"
              >
                <span *ngIf="saving" class="spinner" aria-hidden="true"></span>
                {{ saving ? 'در حال ذخیره' : 'ذخیره حضور و غیاب' }}
              </button>
            </div>
          </section>

          <section *ngIf="section === 'grades'" class="hero-grid">
            <form class="panel" reveal (ngSubmit)="submitGrade()" novalidate>
              <span class="badge-float">نمره تازه</span>
              <h2 class="section-title">ثبت نمره</h2>
              <div class="field" style="margin-top: 1.1rem">
                <label for="grade-student">دانش‌آموز</label>
                <select id="grade-student" [(ngModel)]="gradeStudentId" name="gradeStudentId">
                  <option [ngValue]="null">انتخاب کنید</option>
                  <option *ngFor="let student of students" [ngValue]="student.userId">
                    {{ student.name }}
                  </option>
                </select>
              </div>
              <div class="field">
                <label for="grade-subject">درس</label>
                <select id="grade-subject" [(ngModel)]="gradeSubjectId" name="gradeSubjectId">
                  <option [ngValue]="null">انتخاب کنید</option>
                  <option *ngFor="let subject of subjects" [ngValue]="subject.id">
                    {{ subject.name }}
                  </option>
                </select>
              </div>
              <div class="field">
                <label for="grade-score">نمره از ۲۰</label>
                <input
                  id="grade-score"
                  name="gradeScore"
                  type="number"
                  min="0"
                  max="20"
                  step="0.25"
                  [(ngModel)]="gradeScore"
                />
                <span class="hint" *ngIf="gradeScore !== null && (gradeScore < 0 || gradeScore > 20)">
                  نمره باید بین ۰ تا ۲۰ باشد.
                </span>
              </div>
              <button
                type="submit"
                class="btn btn-cobalt btn-block"
                [disabled]="savingGrade"
              >
                <span *ngIf="savingGrade" class="spinner" aria-hidden="true"></span>
                {{ savingGrade ? 'در حال ثبت' : 'ثبت نمره' }}
              </button>
            </form>

            <article class="panel panel-yellow tilt-right" reveal>
              <h2 class="section-title">کلاس شما</h2>
              <p class="big-number" style="margin-top: 1rem">{{ fa(students.length) }}</p>
              <p>دانش‌آموز در {{ className }} · درس شما: {{ subjects[0]?.name || 'ثبت‌نشده' }}</p>
              <p class="muted">
                نمره تازه همان لحظه در صفحه دانش‌آموز و والدین دیده می‌شود.
              </p>
            </article>
          </section>

          <section *ngIf="section === 'tickets'" class="stack"><app-tickets></app-tickets></section>

          <section *ngIf="section === 'news'" class="stack">
            <form class="panel offset-end" reveal (ngSubmit)="submitAnnouncement()" novalidate>
              <span class="badge-float end">اطلاعیه تازه</span>
              <h2 class="section-title">فرستادن اطلاعیه</h2>
              <div class="field" style="margin-top: 1.1rem">
                <label for="ann-title">عنوان</label>
                <input id="ann-title" name="annTitle" [(ngModel)]="annTitle" maxlength="120" />
              </div>
              <div class="field">
                <label for="ann-body">متن اطلاعیه</label>
                <textarea
                  id="ann-body"
                  name="annBody"
                  [(ngModel)]="annBody"
                  maxlength="800"
                ></textarea>
                <span class="hint">{{ fa(annBody.length) }} از {{ fa(800) }} نویسه</span>
              </div>
              <div class="field">
                <label for="ann-audience">مخاطب</label>
                <select id="ann-audience" name="annAudience" [(ngModel)]="annAudience">
                  <option value="all">همه</option>
                  <option value="parent">والدین</option>
                  <option value="student">دانش‌آموزان</option>
                  <option value="teacher">معلم‌ها</option>
                </select>
              </div>
              <button
                type="submit"
                class="btn btn-coral"
                [disabled]="savingAnnouncement || annTitle.trim().length < 3 || annBody.trim().length < 5"
              >
                <span *ngIf="savingAnnouncement" class="spinner" aria-hidden="true"></span>
                {{ savingAnnouncement ? 'در حال فرستادن' : 'فرستادن اطلاعیه' }}
              </button>
            </form>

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
export class TeacherComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly sections: ShellSection[] = [
    { id: 'attendance', label: 'حضور و غیاب' },
    { id: 'grades', label: 'نمره‌ها' },
    { id: 'news', label: 'اطلاعیه‌ها' },
    { id: 'tickets', label: 'تیکت‌ها' },
  ];
  readonly statuses: AttendanceStatus[] = ['present', 'absent', 'late'];

  section = 'attendance';
  loading = true;
  error = '';
  classes: SchoolClass[] = [];
  classId: number | null = null;
  students: StudentRow[] = [];
  subjects: SubjectRow[] = [];
  announcements: AnnouncementRow[] = [];

  date = todayIso();
  search = '';
  private statusMap = new Map<number, AttendanceStatus>();
  private savedSnapshot = '';
  saving = false;

  gradeStudentId: number | null = null;
  gradeSubjectId: number | null = null;
  gradeScore: number | null = null;
  savingGrade = false;

  annTitle = '';
  annBody = '';
  annAudience = 'all';
  savingAnnouncement = false;

  get userName(): string {
    return this.auth.user()?.name ?? '';
  }

  get greetingText(): string {
    return greeting();
  }

  get todayLabel(): string {
    return jalaliDate();
  }

  get className(): string {
    return this.classes.find((row) => row.id === this.classId)?.name ?? '';
  }

  get subjectChips(): string[] {
    return [...this.subjects.map((subject) => `درس من: ${subject.name}`), this.className].filter(Boolean);
  }

  get filteredStudents(): StudentRow[] {
    const term = this.search.trim();
    if (!term) return this.students;
    return this.students.filter(
      (student) =>
        student.name.includes(term) || student.studentCode.includes(term),
    );
  }

  get counts(): { present: number; absent: number; late: number } {
    const result = { present: 0, absent: 0, late: 0 };
    for (const student of this.students) {
      result[this.statusOf(student.userId)] += 1;
    }
    return result;
  }

  get presentPercent(): number {
    if (!this.students.length) return 0;
    return Math.round((this.counts.present / this.students.length) * 100);
  }

  get presentPercentText(): string {
    return `${faNum(this.presentPercent)}٪`;
  }

  get dirty(): boolean {
    return this.snapshot() !== this.savedSnapshot;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({
      classes: this.api.classes(),
      subjects: this.api.subjects(),
      announcements: this.api.announcements(),
    }).subscribe({
      next: ({ classes, subjects, announcements }) => {
        this.classes = classes.classes;
        this.subjects = subjects.subjects;
        this.announcements = announcements.announcements;
        this.classId = this.classes[0]?.id ?? null;
        this.gradeSubjectId = this.subjects[0]?.id ?? null;
        if (this.classId) {
          this.loadClass(this.classId);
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

  selectClass(classId: number): void {
    if (classId === this.classId) return;
    this.classId = classId;
    this.loadClass(classId);
  }

  loadAttendance(): void {
    if (!this.classId) return;
    this.api.attendanceForClass(this.classId, this.date).subscribe({
      next: ({ attendance }) => {
        this.statusMap = new Map(
          this.students.map((student) => [student.userId, 'present' as AttendanceStatus]),
        );
        for (const row of attendance) {
          this.statusMap.set(row.studentId, row.status);
        }
        this.savedSnapshot = this.snapshot();
      },
      error: (error: unknown) => {
        this.toast.error(errorMessage(error, 'حضور و غیاب این روز بارگذاری نشد.'));
      },
    });
  }

  statusOf(studentId: number): AttendanceStatus {
    return this.statusMap.get(studentId) ?? 'present';
  }

  setStatus(studentId: number, status: AttendanceStatus): void {
    this.statusMap.set(studentId, status);
  }

  markAllPresent(): void {
    for (const student of this.students) {
      this.statusMap.set(student.userId, 'present');
    }
    this.toast.info('همه حاضر شدند. برای ثبت نهایی ذخیره کنید.');
  }

  saveAttendance(): void {
    if (this.students.length === 0) return;
    this.saving = true;
    const records = this.students.map((student) => ({
      studentId: student.userId,
      status: this.statusOf(student.userId),
    }));
    this.api.saveAttendance(this.date, records).subscribe({
      next: () => {
        this.saving = false;
        this.savedSnapshot = this.snapshot();
        this.toast.success('حضور و غیاب ذخیره شد.');
      },
      error: (error: unknown) => {
        this.saving = false;
        this.toast.error(errorMessage(error, 'ذخیره حضور و غیاب انجام نشد.'));
      },
    });
  }

  submitGrade(): void {
    if (
      !this.gradeStudentId ||
      !this.gradeSubjectId ||
      this.gradeScore === null ||
      this.gradeScore < 0 ||
      this.gradeScore > 20
    ) {
      this.toast.error('دانش‌آموز، درس و نمره معتبر را انتخاب کنید.');
      return;
    }
    this.savingGrade = true;
    this.api
      .addGrade(this.gradeStudentId, this.gradeSubjectId, this.gradeScore)
      .subscribe({
        next: () => {
          this.savingGrade = false;
          this.gradeScore = null;
          this.toast.success('نمره ثبت شد.');
        },
        error: (error: unknown) => {
          this.savingGrade = false;
          this.toast.error(errorMessage(error, 'ثبت نمره انجام نشد.'));
        },
      });
  }

  submitAnnouncement(): void {
    this.savingAnnouncement = true;
    this.api
      .addAnnouncement(this.annTitle.trim(), this.annBody.trim(), this.annAudience)
      .subscribe({
        next: ({ announcement }) => {
          this.savingAnnouncement = false;
          this.announcements = [announcement, ...this.announcements];
          this.annTitle = '';
          this.annBody = '';
          this.annAudience = 'all';
          this.toast.success('اطلاعیه فرستاده شد.');
        },
        error: (error: unknown) => {
          this.savingAnnouncement = false;
          this.toast.error(errorMessage(error, 'فرستادن اطلاعیه انجام نشد.'));
        },
      });
  }

  fa(value: number | string): string {
    return faNum(value);
  }

  jalali(iso: string): string {
    return jalaliDate(iso);
  }

  shortDate(iso: string): string {
    return jalaliShort(iso);
  }

  statusLabel(status: AttendanceStatus): string {
    return STATUS_LABEL[status];
  }

  initialsOf(name: string): string {
    return initials(name);
  }

  shiftDate(offset: number): void {
    const base = new Date(`${this.date}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + offset);
    this.date = base.toISOString().slice(0, 10);
    this.loadAttendance();
  }

  goToday(): void {
    this.date = isoOffset(0);
    this.loadAttendance();
  }

  private loadClass(classId: number): void {
    this.loading = true;
    this.api.students(classId).subscribe({
      next: ({ students }) => {
        this.students = students;
        this.gradeStudentId = students[0]?.userId ?? null;
        this.loading = false;
        this.loadAttendance();
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'فهرست کلاس بارگذاری نشد.');
      },
    });
  }

  private snapshot(): string {
    return this.students
      .map((student) => `${student.userId}:${this.statusOf(student.userId)}`)
      .join('|');
  }
}
