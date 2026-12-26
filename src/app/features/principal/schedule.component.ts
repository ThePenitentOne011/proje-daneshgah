import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import type { ScheduleLessonRow, SchoolClass } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { faNum } from '../../shared/ui';

/**
 * برنامه هفتگی زنده مدیر: جدول شنبه تا پنجشنبه × زنگ‌ها.
 * درس‌ها با کشیدن و رها کردن (یا انتخاب و کلیک روی خانه مقصد، برای موبایل)
 * جابه‌جا یا با درس خانه مقصد عوض می‌شوند. تداخل معلم/کلاس همان لحظه
 * قرمز و با پیام فارسی نشان داده می‌شود و تا رفع تداخل ذخیره ممکن نیست.
 */
@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule],
  template: `
    <article class="panel schedule-panel">
      <div class="panel-head">
        <div>
          <h2>برنامه هفتگی زنده</h2>
          <p>
            درس را بکشید و روی خانه مقصد رها کنید؛ یا درس را انتخاب کنید و روی خانه مقصد بزنید.
            تداخل معلم یا کلاس همان لحظه قرمز می‌شود.
          </p>
        </div>
        <div class="schedule-actions">
          <button
            type="button"
            class="btn btn-ghost btn-small"
            (click)="undo()"
            [disabled]="!history.length || saving"
          >
            برگردان
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-small"
            (click)="reset()"
            [disabled]="!dirty || saving"
          >
            بازنشانی
          </button>
          <button
            type="button"
            class="btn btn-primary btn-small"
            (click)="save()"
            [disabled]="!dirty || !!conflicts.length || saving"
          >
            {{ saving ? 'در حال ذخیره…' : 'ذخیره برنامه' }}
          </button>
        </div>
      </div>

      <div class="class-tabs" role="tablist" aria-label="انتخاب کلاس">
        <button
          *ngFor="let schoolClass of classes"
          type="button"
          role="tab"
          [class.active]="selectedClassId === schoolClass.id"
          [attr.aria-selected]="selectedClassId === schoolClass.id"
          (click)="selectClass(schoolClass.id)"
        >
          {{ schoolClass.name }}
        </button>
      </div>

      <div *ngIf="loading" class="empty">در حال بارگذاری برنامه…</div>
      <div *ngIf="error" class="error-box" role="alert">
        {{ error }}
        <button class="btn btn-ghost btn-small" (click)="load()">تلاش دوباره</button>
      </div>

      <div *ngIf="conflicts.length" class="conflict-box" role="alert">
        <strong>⚠ تداخل در برنامه — تا رفع تداخل ذخیره ممکن نیست:</strong>
        <ul>
          <li *ngFor="let conflict of conflicts">{{ conflict }}</li>
        </ul>
      </div>
      <p *ngIf="!loading && !error && dirty && !conflicts.length" class="dirty-note">
        تغییرات ذخیره نشده‌اند؛ برای اعمال روی برنامه معلم و دانش‌آموز، «ذخیره برنامه» را بزنید.
      </p>

      <div *ngIf="!loading && !error" class="grid-wrap">
        <table class="schedule-grid" [attr.aria-label]="'برنامه هفتگی ' + selectedClassName">
          <thead>
            <tr>
              <th class="corner">زنگ \\ روز</th>
              <th *ngFor="let day of days; let d = index" [class.today]="d === todayIndex">
                {{ day }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let period of periods">
              <th class="period-head">زنگ {{ fa(period) }}</th>
              <td
                *ngFor="let day of days; let d = index"
                class="cell"
                [class.drop-ok]="draggingId !== null || selectedId !== null"
                [class.drop-hover]="hoverKey === d + ':' + period"
                [class.cell-conflict]="cellHasConflict(d, period)"
                (dragover)="onDragOver($event, d, period)"
                (dragleave)="hoverKey = ''"
                (drop)="onDrop($event, d, period)"
                (click)="onCellClick(d, period)"
              >
                <div
                  *ngIf="lessonAt(d, period) as lesson"
                  class="lesson"
                  [class.lesson-conflict]="conflictingIds.has(lesson.id)"
                  [class.lesson-selected]="selectedId === lesson.id"
                  [class.lesson-dragging]="draggingId === lesson.id"
                  draggable="true"
                  tabindex="0"
                  role="button"
                  [attr.aria-label]="
                    lesson.subjectName +
                    ' با ' +
                    (lesson.teacherName || 'معلم') +
                    '، ' +
                    day +
                    ' زنگ ' +
                    fa(period) +
                    '. برای جابه‌جایی انتخاب کنید.'
                  "
                  [title]="lesson.subjectName + ' · ' + (lesson.teacherName || '')"
                  (dragstart)="onDragStart($event, lesson)"
                  (dragend)="onDragEnd()"
                  (click)="onLessonClick($event, lesson)"
                  (keydown.enter)="onLessonClick($event, lesson)"
                >
                  <strong>{{ lesson.subjectName }}</strong>
                  <small>{{ lesson.teacherName || '—' }}</small>
                </div>
                <span *ngIf="!lessonAt(d, period)" class="cell-empty">خالی</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hint">
        تداخل با کلاس‌های دیگر هم بررسی می‌شود؛ مثلاً اگر معلم همان زنگ در کلاس دیگر درس داشته باشد،
        هر دو خانه قرمز می‌شوند.
      </p>
    </article>
  `,
  styles: [
    `
      .schedule-panel {
        padding: 18px;
      }
      .panel-head {
        display: flex;
        justify-content: space-between;
        gap: 14px;
        flex-wrap: wrap;
        align-items: flex-start;
      }
      .panel-head h2 {
        margin: 0 0 4px;
      }
      .panel-head p {
        margin: 0;
        color: var(--muted);
        max-width: 560px;
      }
      .schedule-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .class-tabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin: 14px 0;
      }
      .class-tabs button {
        border: 1px solid var(--line);
        background: #fff;
        color: var(--ink);
        border-radius: 999px;
        padding: 7px 16px;
        cursor: pointer;
        font: inherit;
      }
      .class-tabs button.active {
        background: var(--violet);
        border-color: var(--violet);
        color: #fff;
        font-weight: 700;
      }
      .conflict-box {
        background: var(--absent-bg);
        border: 1px solid var(--absent);
        color: var(--absent);
        border-radius: 12px;
        padding: 12px 16px;
        margin: 12px 0;
      }
      .conflict-box ul {
        margin: 6px 0 0;
        padding-inline-start: 18px;
      }
      .dirty-note {
        color: var(--violet-dark);
        margin: 8px 0;
      }
      .grid-wrap {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      .schedule-grid {
        border-collapse: separate;
        border-spacing: 6px;
        min-width: 760px;
        width: 100%;
      }
      .schedule-grid th {
        color: var(--muted);
        font-weight: 700;
        padding: 4px;
        white-space: nowrap;
      }
      .schedule-grid th.today {
        color: var(--violet-dark);
      }
      .period-head {
        text-align: start;
      }
      .cell {
        background: #faf9ff;
        border: 1.5px dashed var(--line);
        border-radius: 12px;
        min-width: 112px;
        height: 64px;
        padding: 5px;
        vertical-align: middle;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .cell.drop-ok {
        border-color: var(--violet);
      }
      .cell.drop-hover {
        background: var(--violet-soft);
        border-style: solid;
      }
      .cell.cell-conflict {
        background: var(--absent-bg);
        border-color: var(--absent);
        border-style: solid;
      }
      .cell-empty {
        display: block;
        text-align: center;
        color: var(--muted);
        font-size: 0.85em;
      }
      .lesson {
        background: #fff;
        border: 1px solid var(--line);
        border-inline-start: 4px solid var(--violet);
        border-radius: 10px;
        padding: 7px 9px;
        cursor: grab;
        box-shadow: var(--shadow);
        user-select: none;
      }
      .lesson:active {
        cursor: grabbing;
      }
      .lesson strong {
        display: block;
      }
      .lesson small {
        color: var(--muted);
      }
      .lesson-selected {
        outline: 3px solid var(--violet);
      }
      .lesson-dragging {
        opacity: 0.45;
      }
      .lesson-conflict {
        background: var(--absent-bg);
        border-color: var(--absent);
        border-inline-start-color: var(--absent);
        color: var(--absent);
      }
      .lesson-conflict small {
        color: var(--absent);
      }
      .hint {
        color: var(--muted);
        margin: 10px 0 0;
      }
      .empty {
        color: var(--muted);
        padding: 18px 0;
      }
      @media (max-width: 640px) {
        .schedule-panel {
          padding: 12px;
        }
        .schedule-grid {
          min-width: 680px;
          border-spacing: 4px;
        }
        .cell {
          min-width: 100px;
          height: 58px;
        }
      }
    `,
  ],
})
export class ScheduleComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  readonly days = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه'];
  readonly periods = [1, 2, 3, 4, 5, 6];
  // JS getDay: 0=Sunday .. 6=Saturday -> school index 0=Saturday .. 5=Thursday, Friday=-1
  readonly todayIndex = ((new Date().getDay() + 1) % 7) - 1;

  classes: SchoolClass[] = [];
  lessons: ScheduleLessonRow[] = [];
  private savedLessons: ScheduleLessonRow[] = [];
  history: ScheduleLessonRow[][] = [];
  selectedClassId: number | null = null;
  selectedId: number | null = null;
  draggingId: number | null = null;
  hoverKey = '';
  loading = true;
  saving = false;
  error = '';

  fa = faNum;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.schedule().subscribe({
      next: ({ lessons, classes }) => {
        this.classes = classes;
        this.lessons = lessons;
        this.savedLessons = lessons.map((l) => ({ ...l }));
        this.history = [];
        this.selectedId = null;
        if (this.selectedClassId === null || !classes.some((c) => c.id === this.selectedClassId)) {
          this.selectedClassId = classes[0]?.id ?? null;
        }
        this.loading = false;
      },
      error: (err) => {
        this.error = errorMessage(err, 'برنامه هفتگی بارگذاری نشد.');
        this.loading = false;
      },
    });
  }

  get selectedClassName(): string {
    return this.classes.find((c) => c.id === this.selectedClassId)?.name ?? '';
  }

  get dirty(): boolean {
    const saved = new Map(this.savedLessons.map((l) => [l.id, l]));
    return this.lessons.some((l) => {
      const s = saved.get(l.id);
      return !s || s.day !== l.day || s.period !== l.period;
    });
  }

  /** Persian conflict messages for the current (possibly unsaved) state. */
  get conflicts(): string[] {
    return this.computeConflicts().messages;
  }

  get conflictingIds(): Set<number> {
    return this.computeConflicts().ids;
  }

  private computeConflicts(): { messages: string[]; ids: Set<number> } {
    const messages: string[] = [];
    const ids = new Set<number>();
    for (let i = 0; i < this.lessons.length; i++) {
      for (let j = i + 1; j < this.lessons.length; j++) {
        const a = this.lessons[i],
          b = this.lessons[j];
        if (a.day !== b.day || a.period !== b.period) continue;
        if (a.classId === b.classId) {
          messages.push(
            `کلاس ${a.className} ${this.days[a.day]} زنگ ${faNum(a.period)} دو درس هم‌زمان دارد (${a.subjectName} و ${b.subjectName}).`,
          );
          ids.add(a.id);
          ids.add(b.id);
        } else if (a.teacherId !== null && a.teacherId === b.teacherId) {
          messages.push(
            `${a.teacherName ?? 'معلم'} ${this.days[a.day]} زنگ ${faNum(a.period)} هم‌زمان در ${a.className} (${a.subjectName}) و ${b.className} (${b.subjectName}) است.`,
          );
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
    return { messages, ids };
  }

  lessonAt(day: number, period: number): ScheduleLessonRow | undefined {
    return this.lessons.find(
      (l) => l.classId === this.selectedClassId && l.day === day && l.period === period,
    );
  }

  cellHasConflict(day: number, period: number): boolean {
    const lesson = this.lessonAt(day, period);
    return !!lesson && this.conflictingIds.has(lesson.id);
  }

  selectClass(classId: number): void {
    this.selectedClassId = classId;
    this.selectedId = null;
  }

  onDragStart(event: DragEvent, lesson: ScheduleLessonRow): void {
    this.draggingId = lesson.id;
    this.selectedId = null;
    event.dataTransfer?.setData('text/plain', String(lesson.id));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  onDragOver(event: DragEvent, day: number, period: number): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.hoverKey = `${day}:${period}`;
  }

  onDrop(event: DragEvent, day: number, period: number): void {
    event.preventDefault();
    const id = Number(event.dataTransfer?.getData('text/plain')) || this.draggingId;
    this.hoverKey = '';
    this.draggingId = null;
    if (id) this.moveLesson(id, day, period);
  }

  onDragEnd(): void {
    this.draggingId = null;
    this.hoverKey = '';
  }

  /** Touch/keyboard path: tap a lesson to select, tap a cell to move/swap. */
  onLessonClick(event: Event, lesson: ScheduleLessonRow): void {
    event.stopPropagation();
    if (this.selectedId !== null && this.selectedId !== lesson.id) {
      this.moveLesson(this.selectedId, lesson.day, lesson.period);
      this.selectedId = null;
      return;
    }
    this.selectedId = this.selectedId === lesson.id ? null : lesson.id;
  }

  onCellClick(day: number, period: number): void {
    if (this.selectedId === null) return;
    this.moveLesson(this.selectedId, day, period);
    this.selectedId = null;
  }

  private moveLesson(id: number, day: number, period: number): void {
    const lesson = this.lessons.find((l) => l.id === id);
    if (!lesson || (lesson.day === day && lesson.period === period)) return;
    this.history.push(this.lessons.map((l) => ({ ...l })));
    const occupant = this.lessons.find(
      (l) => l.id !== id && l.classId === lesson.classId && l.day === day && l.period === period,
    );
    const from = { day: lesson.day, period: lesson.period };
    lesson.day = day;
    lesson.period = period;
    if (occupant) {
      // swap within the same class grid
      occupant.day = from.day;
      occupant.period = from.period;
    }
    const conflicts = this.conflicts;
    if (conflicts.length) {
      this.toast.error('تداخل ایجاد شد: ' + conflicts[0]);
    }
  }

  undo(): void {
    const previous = this.history.pop();
    if (previous) {
      this.lessons = previous;
      this.selectedId = null;
    }
  }

  reset(): void {
    this.history.push(this.lessons.map((l) => ({ ...l })));
    this.lessons = this.savedLessons.map((l) => ({ ...l }));
    this.selectedId = null;
  }

  save(): void {
    if (!this.dirty || this.conflicts.length || this.saving) return;
    this.saving = true;
    this.api
      .saveSchedule(this.lessons.map(({ id, day, period }) => ({ id, day, period })))
      .subscribe({
        next: ({ lessons }) => {
          this.lessons = lessons;
          this.savedLessons = lessons.map((l) => ({ ...l }));
          this.history = [];
          this.saving = false;
          this.toast.success('برنامه هفتگی ذخیره شد.');
        },
        error: (err) => {
          this.saving = false;
          this.toast.error(errorMessage(err, 'ذخیره برنامه انجام نشد.'));
        },
      });
  }
}
