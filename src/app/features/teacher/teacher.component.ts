import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, apiErrorMessage } from '../../core/api.service';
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
    <app-shell>
      <main class="container">
        <div class="error-box" *ngIf="error">{{ error }}</div>
        <div class="success-box" *ngIf="success">{{ success }}</div>
        <div class="loading" *ngIf="loading">در حال بارگذاری…</div>

        <ng-container *ngIf="!loading">
          <div class="tabs">
            <button type="button" [class.active]="section === 'attendance'"
                    (click)="section = 'attendance'">حضور و غیاب</button>
            <button type="button" [class.active]="section === 'grades'"
                    (click)="section = 'grades'">ثبت نمره</button>
            <button type="button" [class.active]="section === 'announcements'"
                    (click)="section = 'announcements'">اطلاعیه‌ها</button>
          </div>

          <!-- حضور و غیاب -->
          <section class="card" *ngIf="section === 'attendance'">
            <h2>ثبت حضور و غیاب</h2>
            <div class="form-row">
              <div class="field">
                <label for="attClass">کلاس</label>
                <select id="attClass" name="attClass" [(ngModel)]="selectedClassId"
                        (ngModelChange)="onClassChange()">
                  <option *ngFor="let c of classes" [ngValue]="c.id">{{ c.name }}</option>
                </select>
              </div>
              <div class="field">
                <label for="attDate">تاریخ</label>
                <input id="attDate" class="ltr" type="date" name="attDate"
                       [(ngModel)]="attendanceDate" (ngModelChange)="loadAttendance()" />
              </div>
            </div>

            <div class="attendance-row" *ngFor="let s of students">
              <span>{{ s.name }} <span class="muted">({{ toFa(s.studentCode) }})</span></span>
              <div class="status-toggle">
                <button type="button" [class.sel-present]="statuses[s.id] === 'present'"
                        (click)="statuses[s.id] = 'present'">حاضر</button>
                <button type="button" [class.sel-absent]="statuses[s.id] === 'absent'"
                        (click)="statuses[s.id] = 'absent'">غایب</button>
                <button type="button" [class.sel-late]="statuses[s.id] === 'late'"
                        (click)="statuses[s.id] = 'late'">با تأخیر</button>
              </div>
            </div>
            <p class="muted" *ngIf="students.length === 0">دانش‌آموزی در این کلاس نیست.</p>

            <button class="btn block" type="button" style="margin-top:1rem;"
                    [disabled]="saving || students.length === 0" (click)="saveAttendance()">
              {{ saving ? 'در حال ذخیره…' : 'ذخیره حضور و غیاب' }}
            </button>
          </section>

          <!-- ثبت نمره -->
          <section class="card" *ngIf="section === 'grades'">
            <h2>ثبت نمره</h2>
            <form (ngSubmit)="submitGrade()">
              <div class="form-row">
                <div class="field">
                  <label for="gradeStudent">دانش‌آموز</label>
                  <select id="gradeStudent" name="gradeStudent" [(ngModel)]="gradeStudentId" required>
                    <option *ngFor="let s of students" [ngValue]="s.id">
                      {{ s.name }} — {{ s.className }}
                    </option>
                  </select>
                </div>
                <div class="field">
                  <label for="gradeSubject">درس</label>
                  <select id="gradeSubject" name="gradeSubject" [(ngModel)]="gradeSubjectId" required>
                    <option *ngFor="let sub of subjects" [ngValue]="sub.id">{{ sub.name }}</option>
                  </select>
                </div>
              </div>
              <div class="field">
                <label for="gradeScore">نمره از ۲۰</label>
                <input id="gradeScore" class="ltr" type="number" name="gradeScore"
                       [(ngModel)]="gradeScore" min="0" max="20" step="0.25" required />
              </div>
              <button class="btn" type="submit" [disabled]="saving">ثبت نمره</button>
            </form>

            <h2 style="margin-top:1.5rem;">آخرین نمره‌های ثبت‌شده</h2>
            <div class="table-wrap">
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
          </section>

          <!-- اطلاعیه‌ها -->
          <ng-container *ngIf="section === 'announcements'">
            <section class="card">
              <h2>اطلاعیه جدید</h2>
              <form (ngSubmit)="submitAnnouncement()">
                <div class="field">
                  <label for="annTitle">عنوان</label>
                  <input id="annTitle" name="annTitle" [(ngModel)]="annTitle" required />
                </div>
                <div class="field">
                  <label for="annBody">متن اطلاعیه</label>
                  <textarea id="annBody" name="annBody" rows="3" [(ngModel)]="annBody" required></textarea>
                </div>
                <div class="field">
                  <label for="annAudience">برای چه کسانی؟</label>
                  <select id="annAudience" name="annAudience" [(ngModel)]="annAudience">
                    <option value="all">همه</option>
                    <option value="parent">والدین</option>
                    <option value="student">دانش‌آموزان</option>
                  </select>
                </div>
                <button class="btn" type="submit" [disabled]="saving">ثبت اطلاعیه</button>
              </form>
            </section>
            <section class="card" *ngFor="let a of announcements">
              <h2>{{ a.title }}</h2>
              <p>{{ a.body }}</p>
              <p class="muted">{{ faDate(a.createdAt) }}</p>
            </section>
          </ng-container>
        </ng-container>
      </main>
    </app-shell>
  `,
})
export class TeacherComponent implements OnInit {
  private api = inject(ApiService);

  section: Section = 'attendance';
  loading = true;
  saving = false;
  error = '';
  success = '';

  classes: ClassInfo[] = [];
  students: StudentInfo[] = [];
  subjects: Subject[] = [];
  selectedClassId: number | null = null;
  attendanceDate = new Date().toISOString().slice(0, 10);
  statuses: Record<number, AttendanceStatus> = {};

  gradeStudentId: number | null = null;
  gradeSubjectId: number | null = null;
  gradeScore: number | null = null;
  recentGrades: GradeRow[] = [];

  announcements: Announcement[] = [];
  annTitle = '';
  annBody = '';
  annAudience = 'all';

  readonly toFa = toFa;
  readonly faDate = faDate;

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

  onClassChange(): void {
    if (!this.selectedClassId) return;
    this.api.getStudents(this.selectedClassId).subscribe({
      next: (res) => {
        this.students = res.students;
        this.gradeStudentId = this.students[0]?.id ?? null;
        for (const s of this.students) this.statuses[s.id] = 'present';
        this.loadAttendance();
      },
      error: (err) => (this.error = apiErrorMessage(err, 'دانش‌آموزان بارگذاری نشد.')),
    });
  }

  loadAttendance(): void {
    if (!this.selectedClassId) return;
    this.api.getAttendance({ date: this.attendanceDate }).subscribe({
      next: (res) => {
        for (const row of res.attendance) {
          if (row.studentId in this.statuses) this.statuses[row.studentId] = row.status;
        }
      },
      error: () => undefined,
    });
  }

  saveAttendance(): void {
    this.saving = true;
    this.error = '';
    this.success = '';
    const records = this.students.map((s) => ({
      studentId: s.id,
      status: this.statuses[s.id] ?? 'present',
    }));
    this.api.saveAttendance(this.attendanceDate, records).subscribe({
      next: () => {
        this.saving = false;
        this.success = 'حضور و غیاب ذخیره شد.';
      },
      error: (err) => {
        this.saving = false;
        this.error = apiErrorMessage(err, 'ذخیره حضور و غیاب انجام نشد.');
      },
    });
  }

  submitGrade(): void {
    if (!this.gradeStudentId || !this.gradeSubjectId || this.gradeScore === null) {
      this.error = 'دانش‌آموز، درس و نمره را کامل وارد کنید.';
      return;
    }
    this.saving = true;
    this.error = '';
    this.success = '';
    this.api
      .addGrade({
        studentId: this.gradeStudentId,
        subjectId: this.gradeSubjectId,
        score: this.gradeScore,
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this.success = 'نمره ثبت شد.';
          this.gradeScore = null;
          this.loadRecentGrades();
        },
        error: (err) => {
          this.saving = false;
          this.error = apiErrorMessage(err, 'ثبت نمره انجام نشد.');
        },
      });
  }

  loadRecentGrades(): void {
    this.api.getGrades().subscribe({
      next: (res) => (this.recentGrades = res.grades.slice(0, 10)),
      error: () => undefined,
    });
  }

  loadAnnouncements(): void {
    this.api.getAnnouncements().subscribe({
      next: (res) => (this.announcements = res.announcements),
      error: () => undefined,
    });
  }

  submitAnnouncement(): void {
    this.saving = true;
    this.error = '';
    this.success = '';
    this.api
      .addAnnouncement({ title: this.annTitle, body: this.annBody, audience: this.annAudience })
      .subscribe({
        next: () => {
          this.saving = false;
          this.success = 'اطلاعیه ثبت شد.';
          this.annTitle = '';
          this.annBody = '';
          this.loadAnnouncements();
        },
        error: (err) => {
          this.saving = false;
          this.error = apiErrorMessage(err, 'ثبت اطلاعیه انجام نشد.');
        },
      });
  }
}
