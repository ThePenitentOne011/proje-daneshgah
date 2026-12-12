import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type {
  AnnouncementRow,
  AttendanceRow,
  SchoolClass,
  StatsResponse,
  StudentRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { RevealDirective } from '../../shared/fx';
import {
  GreetingBannerComponent,
  ServiceGridComponent,
} from '../../shared/lms.component';
import { MascotComponent } from '../../shared/mascot.component';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import {
  STATUS_LABEL,
  faNum,
  greeting,
  initials,
  jalaliDate,
  jalaliShort,
  todayIso,
} from '../../shared/ui';

@Component({
  selector: 'app-principal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ShellComponent,
    MascotComponent,
    RevealDirective,
    GreetingBannerComponent,
    ServiceGridComponent,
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
          subtitle="امروز در مدرسه چه خبر است؟"
          [dateLabel]="todayLabel"
          [ringPercent]="stats?.today?.rate ?? 0"
          [ringText]="fa(stats?.today?.rate ?? 0) + '٪'"
          ringLabel="حضور امروز"
        ></app-greeting-banner>

        <div *ngIf="loading" class="skeleton" aria-label="در حال بارگذاری"></div>
        <div *ngIf="error" class="error-box" role="alert">
          {{ error }}
          <button type="button" class="btn btn-ghost btn-small" (click)="load()">
            تلاش دوباره
          </button>
        </div>

        <ng-container *ngIf="!loading && !error && stats">
          <section *ngIf="section === 'overview'" class="stack">
            <div class="hero-grid flip">
              <article class="panel panel-cobalt tilt-left" reveal>
                <span class="badge-float">حضور امروز</span>
                <p class="big-number">{{ fa(stats.today.rate) }}٪</p>
                <p>
                  {{ fa(stats.today.present) }} حاضر،
                  {{ fa(stats.today.absent) }} غایب،
                  {{ fa(stats.today.late) }} با تأخیر
                </p>
                <div class="bar-track" style="margin-top: 1rem" aria-hidden="true">
                  <div
                    class="bar-fill"
                    [ngClass]="rateClass(stats.today.rate)"
                    [style.width.%]="stats.today.rate"
                  ></div>
                </div>
              </article>

              <div class="stat-row">
                <div class="stat-block" style="background: var(--yellow)" reveal>
                  <div class="value">{{ fa(stats.counts.students) }}</div>
                  <span>دانش‌آموز</span>
                </div>
                <div class="stat-block" style="background: var(--mint)" reveal>
                  <div class="value">{{ fa(stats.counts.classes) }}</div>
                  <span>کلاس</span>
                </div>
                <div class="stat-block" style="background: var(--pink)" reveal>
                  <div class="value">{{ fa(stats.counts.teachers) }}</div>
                  <span>معلم</span>
                </div>
                <div class="stat-block" reveal>
                  <div class="value">{{ fa(stats.counts.parents) }}</div>
                  <span>والد ثبت‌شده</span>
                </div>
              </div>
            </div>

            <div>
              <h2 class="section-title">کلاس‌ها امروز</h2>
              <div class="class-cards" style="margin-top: 1.4rem">
                <article
                  *ngFor="let row of stats.classStats; let i = index"
                  class="panel"
                  [ngClass]="i % 2 === 0 ? 'tilt-left' : 'tilt-right'"
                  reveal
                >
                  <h3 style="font-size: 1.6rem">{{ row.className }}</h3>
                  <p class="big-number" style="font-size: 3rem">
                    {{ fa(row.rate) }}٪
                  </p>
                  <div class="bar-track" aria-hidden="true">
                    <div
                      class="bar-fill"
                      [ngClass]="rateClass(row.rate)"
                      [style.width.%]="row.rate"
                    ></div>
                  </div>
                  <p class="muted" style="margin-top: 0.7rem">
                    {{ fa(row.present) }} حاضر از {{ fa(row.students) }} دانش‌آموز،
                    {{ fa(row.absent) }} غایب، {{ fa(row.late) }} با تأخیر
                  </p>
                  <button
                    type="button"
                    class="btn btn-ghost btn-small"
                    style="margin-top: 0.8rem"
                    (click)="openClass(row.classId)"
                  >
                    دیدن دانش‌آموزان
                  </button>
                </article>
              </div>
            </div>

            <app-service-grid
              [sections]="sections"
              (choose)="section = $event"
            ></app-service-grid>
          </section>

          <section *ngIf="section === 'students'" class="stack">
            <div class="toolbar panel panel-glass">
              <div class="field">
                <label for="student-search">جستجوی دانش‌آموز</label>
                <input
                  id="student-search"
                  type="search"
                  placeholder="نام یا کد دانش‌آموز"
                  [(ngModel)]="search"
                />
              </div>
              <div class="field">
                <label for="student-class">کلاس</label>
                <select id="student-class" [(ngModel)]="classFilter">
                  <option [ngValue]="null">همه کلاس‌ها</option>
                  <option *ngFor="let schoolClass of classes" [ngValue]="schoolClass.id">
                    {{ schoolClass.name }}
                  </option>
                </select>
              </div>
            </div>

            <div *ngIf="filteredStudents.length === 0" class="panel empty-state">
              <app-mascot [size]="72"></app-mascot>
              <p>دانش‌آموزی با این جستجو پیدا نشد.</p>
            </div>

            <div class="table-wrap" *ngIf="filteredStudents.length > 0">
              <table>
                <thead>
                  <tr>
                    <th scope="col">دانش‌آموز</th>
                    <th scope="col">کد</th>
                    <th scope="col">کلاس</th>
                    <th scope="col">وضعیت امروز</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let student of filteredStudents">
                    <td>
                      <span class="avatar" aria-hidden="true" style="width: 40px; height: 40px; display: inline-grid; vertical-align: middle; margin-inline-end: 0.6rem">
                        {{ initialsOf(student.name) }}
                      </span>
                      <strong>{{ student.name }}</strong>
                    </td>
                    <td>{{ fa(student.studentCode) }}</td>
                    <td>{{ student.className }}</td>
                    <td>
                      <span class="chip" [ngClass]="chipClass(student.userId)">
                        {{ statusText(student.userId) }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section *ngIf="section === 'news'" class="stack">
            <form class="panel offset-start" reveal (ngSubmit)="submitAnnouncement()" novalidate>
              <span class="badge-float">اطلاعیه تازه</span>
              <h2 class="section-title">فرستادن اطلاعیه</h2>
              <div class="field" style="margin-top: 1.1rem">
                <label for="p-ann-title">عنوان</label>
                <input id="p-ann-title" name="annTitle" [(ngModel)]="annTitle" maxlength="120" />
              </div>
              <div class="field">
                <label for="p-ann-body">متن اطلاعیه</label>
                <textarea
                  id="p-ann-body"
                  name="annBody"
                  [(ngModel)]="annBody"
                  maxlength="800"
                ></textarea>
                <span class="hint">{{ fa(annBody.length) }} از {{ fa(800) }} نویسه</span>
              </div>
              <div class="field">
                <label for="p-ann-audience">مخاطب</label>
                <select id="p-ann-audience" name="annAudience" [(ngModel)]="annAudience">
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
export class PrincipalComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly sections: ShellSection[] = [
    { id: 'overview', label: 'نمای کلی' },
    { id: 'students', label: 'دانش‌آموزان' },
    { id: 'news', label: 'اطلاعیه‌ها' },
  ];

  section = 'overview';
  loading = true;
  error = '';
  stats: StatsResponse | null = null;
  classes: SchoolClass[] = [];
  students: StudentRow[] = [];
  announcements: AnnouncementRow[] = [];
  private todayMap = new Map<number, AttendanceRow['status']>();

  search = '';
  classFilter: number | null = null;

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

  get filteredStudents(): StudentRow[] {
    const term = this.search.trim();
    return this.students.filter((student) => {
      const classOk =
        this.classFilter === null || student.classId === this.classFilter;
      const searchOk =
        !term || student.name.includes(term) || student.studentCode.includes(term);
      return classOk && searchOk;
    });
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    forkJoin({
      stats: this.api.stats(),
      classes: this.api.classes(),
      students: this.api.students(),
      announcements: this.api.announcements(),
    }).subscribe({
      next: ({ stats, classes, students, announcements }) => {
        this.stats = stats;
        this.classes = classes.classes;
        this.students = students.students;
        this.announcements = announcements.announcements;
        this.loadTodayStatuses();
        this.loading = false;
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'بارگذاری اطلاعات انجام نشد.');
      },
    });
  }

  openClass(classId: number): void {
    this.classFilter = classId;
    this.section = 'students';
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  shortDate(iso: string): string {
    return jalaliShort(iso);
  }

  initialsOf(name: string): string {
    return initials(name);
  }

  rateClass(rate: number): string {
    if (rate >= 85) return 'good';
    if (rate >= 60) return 'mid';
    return 'low';
  }

  statusText(studentId: number): string {
    const status = this.todayMap.get(studentId);
    return status ? STATUS_LABEL[status] : 'ثبت نشده';
  }

  chipClass(studentId: number): string {
    const status = this.todayMap.get(studentId);
    if (status === 'present') return 'chip-present';
    if (status === 'absent') return 'chip-absent';
    if (status === 'late') return 'chip-late';
    return 'chip-neutral';
  }

  private loadTodayStatuses(): void {
    const today = todayIso();
    const requests = this.classes.map((schoolClass) =>
      this.api.attendanceForClass(schoolClass.id, today),
    );
    if (requests.length === 0) return;
    forkJoin(requests).subscribe({
      next: (results) => {
        this.todayMap = new Map(
          results
            .flatMap((result) => result.attendance)
            .map((row) => [row.studentId, row.status]),
        );
      },
      error: () => {
        this.todayMap = new Map();
      },
    });
  }
}
