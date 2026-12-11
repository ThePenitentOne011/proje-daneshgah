import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, apiErrorMessage } from '../../core/api.service';
import {
  faDate,
  toFa,
  type Announcement,
  type ClassInfo,
  type StudentInfo,
} from '../../core/models';
import { ShellComponent } from '../../shared/shell.component';

/** داشبورد مدیر: آمار کلی، کلاس‌ها، دانش‌آموزان و اطلاعیه‌ها. */
@Component({
  selector: 'app-principal',
  standalone: true,
  imports: [CommonModule, FormsModule, ShellComponent],
  template: `
    <app-shell>
      <main class="container">
        <div class="error-box" *ngIf="error">{{ error }}</div>
        <div class="success-box" *ngIf="success">{{ success }}</div>
        <div class="loading" *ngIf="loading">در حال بارگذاری…</div>

        <ng-container *ngIf="!loading">
          <div class="grid-stats">
            <div class="stat-card">
              <div class="value">{{ toFa(counts.students) }}</div>
              <div class="label">دانش‌آموز</div>
            </div>
            <div class="stat-card">
              <div class="value">{{ toFa(counts.classes) }}</div>
              <div class="label">کلاس</div>
            </div>
            <div class="stat-card">
              <div class="value">{{ toFa(counts.teachers) }}</div>
              <div class="label">معلم</div>
            </div>
            <div class="stat-card">
              <div class="value">{{ toFa(counts.parents) }}</div>
              <div class="label">والدین</div>
            </div>
          </div>

          <section class="card">
            <h2>حضور و غیاب امروز</h2>
            <div class="list-item">
              <span>حاضر</span><span class="chip present">{{ toFa(today.present) }} نفر</span>
            </div>
            <div class="list-item">
              <span>غایب</span><span class="chip absent">{{ toFa(today.absent) }} نفر</span>
            </div>
            <div class="list-item">
              <span>با تأخیر</span><span class="chip late">{{ toFa(today.late) }} نفر</span>
            </div>
          </section>

          <section class="card">
            <h2>کلاس‌ها</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>کلاس</th><th>پایه</th><th>معلم</th><th>دانش‌آموز</th></tr></thead>
                <tbody>
                  <tr *ngFor="let c of classes">
                    <td>{{ c.name }}</td>
                    <td>{{ toFa(c.gradeLevel) }}</td>
                    <td>{{ c.teacherName || '—' }}</td>
                    <td>{{ toFa(c.studentCount ?? 0) }} نفر</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <h2>دانش‌آموزان</h2>
            <div class="field">
              <label for="classFilter">نمایش کلاس</label>
              <select id="classFilter" name="classFilter" [(ngModel)]="filterClassId"
                      (ngModelChange)="loadStudents()">
                <option [ngValue]="null">همه کلاس‌ها</option>
                <option *ngFor="let c of classes" [ngValue]="c.id">{{ c.name }}</option>
              </select>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>نام</th><th>کلاس</th><th>کد دانش‌آموزی</th></tr></thead>
                <tbody>
                  <tr *ngFor="let s of students">
                    <td>{{ s.name }}</td>
                    <td>{{ s.className }}</td>
                    <td>{{ toFa(s.studentCode) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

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
                  <option value="teacher">معلم‌ها</option>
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
      </main>
    </app-shell>
  `,
})
export class PrincipalComponent implements OnInit {
  private api = inject(ApiService);

  loading = true;
  saving = false;
  error = '';
  success = '';
  counts = { students: 0, teachers: 0, classes: 0, parents: 0 };
  today = { present: 0, absent: 0, late: 0 };
  classes: ClassInfo[] = [];
  students: StudentInfo[] = [];
  filterClassId: number | null = null;
  announcements: Announcement[] = [];
  annTitle = '';
  annBody = '';
  annAudience = 'all';

  readonly toFa = toFa;
  readonly faDate = faDate;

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
    this.loadStudents();
    this.loadAnnouncements();
  }

  loadStudents(): void {
    this.api.getStudents(this.filterClassId ?? undefined).subscribe({
      next: (res) => (this.students = res.students),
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
