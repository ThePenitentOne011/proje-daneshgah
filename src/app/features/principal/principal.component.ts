import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import type {
  AnnouncementRow,
  AttendanceStatus,
  BackupData,
  CalendarEventRow,
  CalendarEventType,
  HomeworkRow,
  PrincipalDashboard,
  Role,
  StudentRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import {
  DatePickerComponent,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
} from '../../shared/date-picker.component';
import {
  FancySearchComponent,
  FancySelectComponent,
  type FancyOption,
} from '../../shared/fancy-controls.component';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import { TicketsComponent } from '../../shared/tickets.component';
import { ScheduleComponent } from './schedule.component';
import {
  STATUS_LABEL,
  faNum,
  faScore,
  isFridayIso,
  jalaliDate,
  jalaliShort,
  naturalCompare,
  normalizeDigits,
  relativeDue,
  schoolDayIsos,
  todayIso,
} from '../../shared/ui';

interface StudentStat {
  absent: number;
  late: number;
  present: number;
  average: number;
  risk: number;
  reasons: string[];
}
interface Person {
  id: number;
  name: string;
  role: Role;
  meta: string;
  detail: string;
  risk: number;
  average: number;
  absent: number;
}

@Component({
  selector: 'app-principal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ShellComponent,
    DatePickerComponent,
    FancySelectComponent,
    FancySearchComponent,
    TicketsComponent,
    ScheduleComponent,
  ],
  templateUrl: './principal.component.html',
  styleUrls: ['./principal.component.css'],
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly sections: ShellSection[] = [
    { id: 'overview', label: 'نمای کلی' },
    { id: 'attendance', label: 'حضور و نمره' },
    { id: 'people', label: 'دانش‌آموز و معلم' },
    { id: 'schedule', label: 'برنامه هفتگی' },
    { id: 'communication', label: 'ارتباط' },
  ];
  section = 'overview';
  classTab = 'attendance';
  peopleTab = 'students';
  commTab = 'tickets';
  loading = true;
  saving = false;
  error = '';
  data: PrincipalDashboard | null = null;
  selectedStudent: StudentRow | null = null;
  attendanceDate = todayIso();
  attendanceClass: number | null = null;
  attendanceSearch = '';
  attendanceStatus = 'all';
  gradeSubject: number | null = null;
  gradeStudentId: number | null = null;
  gradeSubjectId: number | null = null;
  gradeScore: number | null = null;
  gradeScoreText = '';
  gradeClass: number | null = null;
  gradeTerm = 'مستمر نیمسال اول';
  karnameSearch = '';
  karnameClass: number | null = null;
  peopleSearch = '';
  peopleClass: number | null = null;
  peopleSort = 'name';
  peopleRisk = 'all';
  teacherSearch = '';
  teacherClass: number | null = null;
  annTitle = '';
  annBody = '';
  annAudience = 'all';
  annPersonId: number | null = null;
  annSearch = '';
  annFilter = 'all-filter';
  attendancePage = 1;
  karnamePage = 1;
  detailPage = 1;
  readonly pageSize = 15;
  attendanceSort = 'name';
  attendanceSortDir = 1;
  karnameSort = 'name';
  karnameSortDir = 1;
  calendarYear = isoToJalali(todayIso()).jy;
  calendarMonth = isoToJalali(todayIso()).jm;
  eventId: number | null = null;
  eventTitle = '';
  eventDescription = '';
  eventType: CalendarEventType = 'exam';
  eventDate = todayIso();
  eventClass: number | null = null;
  eventSearch = '';
  eventTypeFilter = 'all';
  auditSearch = '';
  auditAction = 'all';
  reportKind = 'report-card';
  reportStudentId: number | null = null;
  reportClassId: number | null = null;
  reportMonth = '';
  printTitle = '';
  parentPhoneEditId: number | null = null;
  parentPhoneDraft = '';
  parentPhoneSaving = false;
  backupBusy = false;
  restoreFileName = '';
  restorePreview: BackupData | null = null;
  restoreSummary = '';

  get todayLabel() {
    return jalaliDate();
  }
  get todayIsoValue() {
    return todayIso();
  }
  get reportDate() {
    return this.data?.today.date ?? todayIso();
  }
  get reportDateLabel() {
    return this.reportDate === todayIso()
      ? 'حضور امروز'
      : `حضور آخرین روز مدرسه · ${jalaliShort(this.reportDate)}`;
  }
  get currentJalaliMonth() {
    return isoToJalali(todayIso()).jm;
  }
  get secondTermStarted() {
    return this.currentJalaliMonth >= 11 || this.currentJalaliMonth <= 3;
  }
  get availableGradeKinds() {
    return this.secondTermStarted ? this.gradeKinds : this.gradeKinds.slice(0, 2);
  }
  get schoolAverage() {
    return this.average((this.data?.students ?? []).map((s) => this.studentFinalAverage(s.userId)));
  }
  get below10Count() {
    return this.allFinals.filter((v) => v < 10).length;
  }
  get excellentCount() {
    return this.allFinals.filter((v) => v >= 18).length;
  }
  get allFinals() {
    return (this.data?.students ?? [])
      .flatMap((s) => (this.data?.subjects ?? []).map((sub) => this.subjectFinal(s.userId, sub.id)))
      .filter((v): v is number => v !== null);
  }
  get attendanceRate30() {
    if (!this.data?.students.length) return 0;
    const days = schoolDayIsos(30, this.reportDate);
    const rows = this.data.attendance.filter((a) => days.includes(a.date));
    const attended = rows.filter((a) => a.status === 'present' || a.status === 'late').length;
    return Math.round((attended / (this.data.students.length * days.length)) * 100);
  }
  get attendanceRate14() {
    const days = this.attendanceTrend;
    return days.length ? Math.round(days.reduce((sum, day) => sum + day.rate, 0) / days.length) : 0;
  }
  get attendanceTrend() {
    return this.trend(14);
  }
  get attendanceTrend30() {
    return this.trend(30);
  }
  get annualAttendance() {
    if (!this.data) return null;
    const now = isoToJalali(todayIso());
    const startYear = now.jm >= 7 ? now.jy : now.jy - 1;
    const start = jalaliToIso(startYear, 7, 1),
      end = todayIso();
    const monthNames = [
      'فروردین',
      'اردیبهشت',
      'خرداد',
      'تیر',
      'مرداد',
      'شهریور',
      'مهر',
      'آبان',
      'آذر',
      'دی',
      'بهمن',
      'اسفند',
    ];
    const scoped = this.data.students.filter(
      (st) => this.attendanceClass === null || st.classId === this.attendanceClass,
    );
    const scopedIds = new Set(scoped.map((st) => st.userId));
    const rows = this.data.attendance.filter(
      (a) => scopedIds.has(a.studentId) && a.date >= start && a.date <= end && !isFridayIso(a.date),
    );
    const dates = [...new Set(rows.map((a) => a.date))].sort();
    const count = (list: typeof rows, status: string) =>
      list.filter((a) => a.status === status).length;
    const summarize = (list: typeof rows) => {
      const present = count(list, 'present'),
        late = count(list, 'late'),
        absent = count(list, 'absent'),
        total = list.length;
      const pct = (value: number) => (total ? (value / total) * 100 : 0);
      return {
        present,
        late,
        absent,
        total,
        presentPct: pct(present),
        latePct: pct(late),
        absentPct: pct(absent),
        rate: pct(present + late),
      };
    };
    const monthMap = new Map<
      string,
      {
        key: string;
        label: string;
        year: number;
        month: number;
        dates: Set<string>;
        rows: typeof rows;
      }
    >();
    for (const row of rows) {
      const j = isoToJalali(row.date),
        key = `${j.jy}-${j.jm}`;
      if (!monthMap.has(key))
        monthMap.set(key, {
          key,
          label: monthNames[j.jm - 1],
          year: j.jy,
          month: j.jm,
          dates: new Set(),
          rows: [],
        });
      const month = monthMap.get(key)!;
      month.dates.add(row.date);
      month.rows.push(row);
    }
    const months = [...monthMap.values()]
      .sort((a, b) => a.year - b.year || ((a.month + 5) % 12) - ((b.month + 5) % 12))
      .map((month) => {
        const summary = summarize(month.rows);
        return {
          ...month,
          days: month.dates.size,
          ...summary,
          height: Math.max(6, Math.min(100, ((summary.rate - 70) / 30) * 100)),
        };
      });
    const classRows = this.data.classes
      .map((schoolClass) => {
        const ids = new Set(
          this.data!.students.filter((st) => st.classId === schoolClass.id).map((st) => st.userId),
        );
        const classAttendance = this.data!.attendance.filter(
          (a) => ids.has(a.studentId) && a.date >= start && a.date <= end && !isFridayIso(a.date),
        );
        return {
          classId: schoolClass.id,
          name: schoolClass.name,
          days: new Set(classAttendance.map((a) => a.date)).size,
          ...summarize(classAttendance),
        };
      })
      .filter((row) => row.total > 0);
    const byRate = [...months].sort((a, b) => b.rate - a.rate || b.days - a.days);
    const classByRate = [...classRows].sort((a, b) => b.rate - a.rate || b.days - a.days);
    return {
      ...summarize(rows),
      days: dates.length,
      months,
      classRows,
      title: `${this.fa(startYear)}–${this.fa(startYear + 1)}`,
      scope:
        this.attendanceClass === null
          ? 'همه کلاس‌ها'
          : (this.data.classes.find((c) => c.id === this.attendanceClass)?.name ??
            'کلاس انتخاب‌شده'),
      period: dates.length
        ? `${this.shortDate(dates[0])} ${this.fa(isoToJalali(dates[0]).jy)} تا ${this.shortDate(dates[dates.length - 1])} ${this.fa(isoToJalali(dates[dates.length - 1]).jy)}`
        : '',
      bestMonth: byRate[0] ?? null,
      worstMonth: months.length > 1 ? byRate[byRate.length - 1] : null,
      bestClass: classByRate[0] ?? null,
      worstClass: classRows.length > 1 ? classByRate[classByRate.length - 1] : null,
    };
  }
  get subjectStats() {
    if (!this.data) return [];
    return this.data.subjects
      .map((subject) => {
        const scores = this.data!.students.map((st) =>
          this.subjectFinal(st.userId, subject.id),
        ).filter((v): v is number => v !== null);
        return {
          id: subject.id,
          name: subject.name,
          average: this.average(scores),
          count: scores.length,
          below10: scores.filter((s) => s < 10).length,
          min: scores.length ? Math.min(...scores) : 0,
          max: scores.length ? Math.max(...scores) : 0,
        };
      })
      .sort((a, b) => a.average - b.average);
  }
  get classPerformance() {
    if (!this.data) return [];
    return this.data.classStats
      .map((row) => {
        const ids = new Set(
          this.data!.students.filter((s) => s.classId === row.classId).map((s) => s.userId),
        );
        return {
          ...row,
          average: this.average([...ids].map((id) => this.studentFinalAverage(id))),
        };
      })
      .sort((a, b) => b.average - a.average);
  }
  get atRisk() {
    if (!this.data) return [];
    return this.data.students
      .map((student) => ({ student, ...this.studentStats(student.userId) }))
      .filter((row) => row.risk > 0)
      .sort((a, b) => b.risk - a.risk || a.average - b.average);
  }
  get alerts() {
    if (!this.data) return [];
    const rows: { title: string; detail: string; studentId: number; level: string }[] = [];
    for (const row of this.atRisk.slice(0, 8))
      rows.push({
        title: row.student.name,
        detail: row.reasons.join(' · '),
        studentId: row.student.userId,
        level: row.risk >= 3 ? 'danger' : 'warn',
      });
    return rows;
  }
  get allAnnouncements() {
    const byId = new Map<number, AnnouncementRow>();
    for (const item of this.data?.announcements ?? []) {
      const normalized = { ...item, createdAt: String(item.createdAt).slice(0, 10) };
      if (!byId.has(normalized.id)) byId.set(normalized.id, normalized);
    }
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }
  get latestAnnouncements() {
    return this.allAnnouncements.slice(0, 5).map((item) => ({
      date: item.createdAt,
      title: item.title,
      detail: this.audienceLabel(item.audience),
    }));
  }
  get upcomingEvents() {
    if (!this.data) return [];
    return [...(this.data.calendarEvents ?? [])]
      .filter((e) => e.date >= todayIso())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5)
      .map((e) => ({
        date: e.date,
        title: e.title,
        detail: `${this.eventTypeLabel(e.type)}${e.classId ? ' · ' + (this.data?.classes.find((c) => c.id === e.classId)?.name ?? '') : ''}`,
      }));
  }
  get eventTypeOptions(): FancyOption[] {
    return [
      { value: 'exam', label: 'امتحان' },
      { value: 'meeting', label: 'جلسه' },
      { value: 'holiday', label: 'تعطیلی' },
      { value: 'occasion', label: 'مناسبت' },
    ];
  }
  get eventFilterOptions(): FancyOption[] {
    return [{ value: 'all', label: 'همه رویدادها' }, ...this.eventTypeOptions];
  }
  get eventClassOptions(): FancyOption[] {
    return [
      { value: null, label: 'همه مدرسه' },
      ...(this.data?.classes ?? []).map((c) => ({ value: c.id, label: c.name })),
    ];
  }
  className(id: number | null) {
    return id ? (this.data?.classes.find((c) => c.id === id)?.name ?? '') : '';
  }
  eventTypeLabel(type: CalendarEventType) {
    return { exam: 'امتحان', meeting: 'جلسه', holiday: 'تعطیلی', occasion: 'مناسبت' }[type];
  }
  get filteredEvents() {
    const term = this.norm(this.eventSearch);
    return [...(this.data?.calendarEvents ?? [])]
      .filter(
        (e) =>
          (this.eventTypeFilter === 'all' || e.type === this.eventTypeFilter) &&
          (!term || this.norm(`${e.title} ${e.description}`).includes(term)),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  }
  get auditActionOptions(): FancyOption[] {
    const actions = [...new Set((this.data?.auditLog ?? []).map((a) => a.action))];
    return [
      { value: 'all', label: 'همه تغییرات' },
      ...actions.map((a) => ({ value: a, label: this.auditActionLabel(a) })),
    ];
  }
  auditActionLabel(action: string) {
    return (
      {
        'grade.create': 'ثبت نمره',
        'grade.update': 'ویرایش نمره',
        'attendance.save': 'حضور و غیاب',
        'announcement.create': 'ساخت اطلاعیه',
        'announcement.delete': 'حذف اطلاعیه',
        'calendar.create': 'ساخت رویداد',
        'calendar.update': 'ویرایش رویداد',
        'calendar.delete': 'حذف رویداد',
        'backup.restore': 'بازیابی پشتیبان',
        'parent.phone.update': 'ویرایش شماره والدین',
      }[action] ?? action
    );
  }
  get filteredAudit() {
    const term = this.norm(this.auditSearch);
    return (this.data?.auditLog ?? []).filter(
      (a) =>
        (this.auditAction === 'all' || a.action === this.auditAction) &&
        (!term ||
          this.norm(`${a.actorName} ${a.details} ${this.auditActionLabel(a.action)}`).includes(
            term,
          )),
    );
  }
  get reportKindOptions(): FancyOption[] {
    return [
      { value: 'report-card', label: 'کارنامه دانش‌آموز' },
      { value: 'attendance-month', label: 'حضور ماهانه' },
      { value: 'class-performance', label: 'عملکرد کلاس' },
    ];
  }
  get reportStudentOptions(): FancyOption[] {
    return [...(this.data?.students ?? [])]
      .sort((a, b) => naturalCompare(a.name, b.name))
      .map((s) => ({
        value: s.userId,
        label: s.name,
        sub: `${s.className} · کد ${this.fa(s.studentCode)}`,
      }));
  }
  get reportClassOptions(): FancyOption[] {
    return (this.data?.classes ?? []).map((c) => ({ value: c.id, label: c.name }));
  }
  get reportStudent(): StudentRow | null {
    return (
      (this.data?.students ?? []).find((s) => s.userId === this.reportStudentId) ??
      this.selectedStudent ??
      (this.data?.students ?? [])[0] ??
      null
    );
  }
  get reportClass(): PrincipalDashboard['classes'][number] | null {
    return (
      (this.data?.classes ?? []).find((c) => c.id === this.reportClassId) ??
      (this.data?.classes ?? [])[0] ??
      null
    );
  }
  get reportMonthValue() {
    return this.reportMonth || todayIso().slice(0, 7);
  }
  get monthlyAttendanceRows() {
    const month = this.reportMonthValue;
    const students = (this.data?.students ?? []).filter(
      (s) => this.reportClassId === null || s.classId === this.reportClassId,
    );
    return students.map((student) => {
      const rows = (this.data?.attendance ?? []).filter(
        (a) => a.studentId === student.userId && a.date.startsWith(month),
      );
      return {
        student,
        present: rows.filter((a) => a.status === 'present').length,
        absent: rows.filter((a) => a.status === 'absent').length,
        late: rows.filter((a) => a.status === 'late').length,
        total: rows.length,
        rate: rows.length
          ? Math.round((rows.filter((a) => a.status !== 'absent').length / rows.length) * 100)
          : 0,
      };
    });
  }
  get classPerformanceRows() {
    return this.classPerformance
      .filter((row) => this.reportClassId === null || row.classId === this.reportClassId)
      .map((row) => {
        const students = (this.data?.students ?? []).filter((s) => s.classId === row.classId);
        const finals = students
          .flatMap((s) =>
            (this.data?.subjects ?? []).map((sub) => this.subjectFinal(s.userId, sub.id)),
          )
          .filter((v): v is number => v !== null);
        return {
          ...row,
          below10: finals.filter((v) => v < 10).length,
          excellent: finals.filter((v) => v >= 18).length,
        };
      });
  }

  get attendanceStudents() {
    if (!this.data) return [];
    const term = this.norm(this.attendanceSearch);
    return this.data.students.filter(
      (s) =>
        (this.attendanceClass === null || s.classId === this.attendanceClass) &&
        (this.attendanceStatus === 'all' ||
          (this.statusOnDate(s.userId) ?? 'unrecorded') === this.attendanceStatus) &&
        (!term || this.norm(`${s.name} ${s.studentCode} ${s.className}`).includes(term)),
    );
  }
  get attendanceSummary() {
    const rows = this.attendanceStudents.map((s) => this.statusOnDate(s.userId));
    return {
      present: rows.filter((x) => x === 'present').length,
      absent: rows.filter((x) => x === 'absent').length,
      late: rows.filter((x) => x === 'late').length,
      unrecorded: rows.filter((x) => !x).length,
    };
  }
  get attendanceScopeLabel() {
    const parts = [
      this.attendanceClass === null
        ? 'همه کلاس‌ها'
        : (this.data?.classes.find((c) => c.id === this.attendanceClass)?.name ??
          'کلاس انتخاب‌شده'),
    ];
    if (this.attendanceSearch.trim()) parts.push(`جستجوی «${this.attendanceSearch.trim()}»`);
    if (this.attendanceStatus !== 'all')
      parts.push(
        this.attendanceStatusOptions.find((o) => o.value === this.attendanceStatus)?.label ?? '',
      );
    return parts.join(' · ');
  }
  get sortedAttendanceStudents() {
    const rows = [...this.attendanceStudents];
    const value = (st: StudentRow) => {
      if (this.attendanceSort === 'class') return st.className;
      if (this.attendanceSort === 'absent') return this.studentStats(st.userId).absent;
      if (this.attendanceSort === 'late') return this.studentStats(st.userId).late;
      if (this.attendanceSort === 'status') return this.statusLabelOnDate(st.userId);
      return st.name;
    };
    return rows.sort((a, b) => {
      const av = value(a),
        bv = value(b);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : naturalCompare(String(av), String(bv));
      return cmp * this.attendanceSortDir || naturalCompare(a.name, b.name);
    });
  }
  get attendancePageCount() {
    return Math.max(1, Math.ceil(this.sortedAttendanceStudents.length / this.pageSize));
  }
  get pagedAttendanceStudents() {
    const page = Math.min(this.attendancePage, this.attendancePageCount);
    return this.sortedAttendanceStudents.slice((page - 1) * this.pageSize, page * this.pageSize);
  }
  get gradeBands() {
    const grades = this.allFinals.map((score) => ({ score }));
    const total = grades.length || 1;
    return [
      { label: '۱۸ تا ۲۰', count: grades.filter((g) => g.score >= 18).length },
      { label: '۱۵ تا ۱۸', count: grades.filter((g) => g.score >= 15 && g.score < 18).length },
      { label: '۱۲ تا ۱۵', count: grades.filter((g) => g.score >= 12 && g.score < 15).length },
      { label: '۱۰ تا ۱۲', count: grades.filter((g) => g.score >= 10 && g.score < 12).length },
      { label: 'زیر ۱۰', count: grades.filter((g) => g.score < 10).length },
    ].map((x) => ({ ...x, percent: Math.round((x.count / total) * 100) }));
  }
  get karnameRows() {
    if (!this.data) return [];
    return [...this.data.students]
      .filter(
        (st) =>
          (this.karnameClass === null || st.classId === this.karnameClass) &&
          (!this.norm(this.karnameSearch) ||
            this.norm(`${st.name} ${st.studentCode} ${st.className}`).includes(
              this.norm(this.karnameSearch),
            )),
      )
      .sort((a, b) => naturalCompare(a.className, b.className) || naturalCompare(a.name, b.name))
      .map((student) => {
        const scores: Record<number, number> = {};
        const components: Record<number, Record<string, number>> = {};
        for (const sub of this.data!.subjects) {
          const final = this.subjectFinal(student.userId, sub.id);
          if (final !== null) scores[sub.id] = final;
          components[sub.id] = {};
          for (const g of this.data!.grades.filter(
            (g) => g.studentId === student.userId && g.subjectId === sub.id,
          )) {
            components[sub.id][g.term === 'نیمسال اول' ? 'امتحان نیمسال اول' : g.term] = g.score;
          }
        }
        return { student, scores, components, average: this.average(Object.values(scores)) };
      });
  }
  get sortedKarnameRows() {
    const rows = [...this.karnameRows];
    return rows.sort((a, b) => {
      let cmp = 0;
      if (this.karnameSort === 'class')
        cmp = naturalCompare(a.student.className, b.student.className);
      else if (this.karnameSort === 'average') cmp = a.average - b.average;
      else if (this.karnameSort.startsWith('subject:')) {
        const id = Number(this.karnameSort.slice(8));
        cmp = (a.scores[id] ?? -1) - (b.scores[id] ?? -1);
      } else cmp = naturalCompare(a.student.name, b.student.name);
      return cmp * this.karnameSortDir || naturalCompare(a.student.name, b.student.name);
    });
  }
  get karnamePageCount() {
    return Math.max(1, Math.ceil(this.sortedKarnameRows.length / this.pageSize));
  }
  get pagedKarnameRows() {
    const page = Math.min(this.karnamePage, this.karnamePageCount);
    return this.sortedKarnameRows.slice((page - 1) * this.pageSize, page * this.pageSize);
  }
  get detailPageCount() {
    return Math.max(1, Math.ceil(this.sortedKarnameRows.length / this.pageSize));
  }
  get pagedDetailRows() {
    const page = Math.min(this.detailPage, this.detailPageCount);
    return this.sortedKarnameRows.slice((page - 1) * this.pageSize, page * this.pageSize);
  }
  get filteredGrades() {
    return (this.data?.grades ?? []).filter(
      (g) => this.gradeSubject === null || g.subjectId === this.gradeSubject,
    );
  }
  get filteredStudents(): Person[] {
    if (!this.data) return [];
    const term = this.norm(this.peopleSearch);
    let rows: Person[] = this.data.students.map((s) => {
      const st = this.studentStats(s.userId);
      return {
        id: s.userId,
        name: s.name,
        role: 'student',
        meta: `${s.className} · کد ${s.studentCode}`,
        detail: '',
        risk: st.risk,
        average: st.average,
        absent: st.absent,
      };
    });
    rows = rows.filter((p) => {
      const classOk =
        this.peopleClass === null ||
        this.data!.students.find((s) => s.userId === p.id)?.classId === this.peopleClass;
      const riskOk =
        this.peopleRisk === 'all' || (this.peopleRisk === 'risk' ? p.risk > 0 : p.risk === 0);
      return classOk && riskOk && (!term || this.norm(`${p.name} ${p.meta}`).includes(term));
    });
    if (this.peopleSort === 'risk') rows.sort((a, b) => b.risk - a.risk);
    else if (this.peopleSort === 'average')
      rows.sort((a, b) => (a.average || 99) - (b.average || 99));
    else if (this.peopleSort === 'absent') rows.sort((a, b) => b.absent - a.absent);
    else rows.sort((a, b) => naturalCompare(a.name, b.name));
    return rows;
  }
  classTeacherCount(classId: number) {
    return (this.data?.directory ?? []).filter(
      (u) => u.role === 'teacher' && u.classIds.includes(classId),
    ).length;
  }
  get teachers() {
    if (!this.data) return [];
    const term = this.norm(this.teacherSearch);
    return this.data.directory
      .filter((u) => u.role === 'teacher')
      .filter(
        (u) =>
          (this.teacherClass === null || u.classIds.includes(this.teacherClass)) &&
          (!term ||
            this.norm(
              `${u.name} ${u.username ?? ''} ${u.subjectNames.join(' ')} ${u.classNames.join(' ')}`,
            ).includes(term)),
      )
      .map((u) => {
        const classStudents = this.data!.students.filter((s) => u.classIds.includes(s.classId));
        const ids = new Set(classStudents.map((s) => s.userId));
        const subjectId = u.subjectIds[0] ?? null;
        const todayRows = this.data!.attendance.filter(
          (a) => a.date === todayIso() && ids.has(a.studentId),
        );
        const classOrder = new Map(this.data!.classes.map((c, i) => [c.id, i]));
        const sortedClassIds = [...u.classIds].sort(
          (a, b) => (classOrder.get(a) ?? 99) - (classOrder.get(b) ?? 99),
        );
        return {
          ...u,
          classIds: sortedClassIds,
          classNames: sortedClassIds
            .map((id) => this.data!.classes.find((c) => c.id === id)?.name ?? '')
            .filter(Boolean),
          studentCount: classStudents.length,
          average:
            subjectId === null
              ? 0
              : this.average(
                  [...ids]
                    .map((id) => this.subjectFinal(id, subjectId))
                    .filter((v): v is number => v !== null),
                ),
          presentToday: todayRows.filter((a) => a.status === 'present').length,
          absentToday: todayRows.filter((a) => a.status === 'absent').length,
          homeworkCount: this.data!.homework.filter(
            (h) => u.classIds.includes(h.classId) && u.subjectIds.includes(h.subjectId),
          ).length,
        };
      })
      .sort(
        (a, b) =>
          (a.subjectIds[0] ?? 99) - (b.subjectIds[0] ?? 99) || naturalCompare(a.name, b.name),
      );
  }
  get classOptions(): FancyOption[] {
    return [
      { value: null, label: 'همه کلاس‌ها' },
      ...[...(this.data?.classes ?? [])]
        .sort((a, b) => naturalCompare(a.name, b.name))
        .map((c) => ({ value: c.id, label: c.name })),
    ];
  }
  get studentOptions(): FancyOption[] {
    return [...(this.data?.students ?? [])]
      .filter((s) => this.gradeClass === null || s.classId === this.gradeClass)
      .sort((a, b) => naturalCompare(a.name, b.name))
      .map((s) => ({
        value: s.userId,
        label: s.name,
        sub: `${s.className} · کد ${this.fa(s.studentCode)}`,
      }));
  }
  get attendanceStatusOptions(): FancyOption[] {
    return [
      { value: 'all', label: 'همه وضعیت‌ها' },
      { value: 'present', label: 'حاضر' },
      { value: 'absent', label: 'غایب' },
      { value: 'late', label: 'با تأخیر' },
      { value: 'unrecorded', label: 'ثبت‌نشده' },
    ];
  }
  get peopleRiskOptions(): FancyOption[] {
    return [
      { value: 'all', label: 'همه دانش‌آموزان' },
      { value: 'risk', label: 'فقط نیازمند پیگیری' },
      { value: 'ok', label: 'بدون هشدار' },
    ];
  }
  get gradeTermOptions(): FancyOption[] {
    return this.availableGradeKinds.map((k) => ({ value: k.term, label: k.label }));
  }
  get subjectOptions(): FancyOption[] {
    return (this.data?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }));
  }
  get sortOptions(): FancyOption[] {
    return [
      { value: 'name', label: 'شماره' },
      { value: 'risk', label: 'بیشترین هشدار' },
      { value: 'average', label: 'کمترین میانگین' },
      { value: 'absent', label: 'بیشترین غیبت' },
    ];
  }
  get audienceOptions(): FancyOption[] {
    return [
      { value: 'all', label: 'همه' },
      { value: 'parent', label: 'والدین' },
      { value: 'student', label: 'دانش‌آموزان' },
      { value: 'teacher', label: 'معلم‌ها' },
      { value: 'personal', label: 'شخصی', sub: 'فقط یک نفر' },
    ];
  }
  get annFilterOptions(): FancyOption[] {
    return [
      { value: 'all-filter', label: 'همه اطلاعیه‌ها' },
      { value: 'all', label: 'همه' },
      { value: 'parent', label: 'والدین' },
      { value: 'student', label: 'دانش‌آموزان' },
      { value: 'teacher', label: 'معلم‌ها' },
      { value: 'personal', label: 'شخصی' },
    ];
  }
  get personOptions(): FancyOption[] {
    return [...(this.data?.directory ?? [])]
      .filter((u) => u.role !== 'principal')
      .sort((a, b) => naturalCompare(a.name, b.name))
      .map((u) => ({ value: u.id, label: u.name, sub: this.roleLabel(u.role) }));
  }
  get filteredAnnouncements() {
    const term = this.norm(this.annSearch);
    return this.allAnnouncements.filter(
      (a) =>
        (this.annFilter === 'all-filter' ||
          (this.annFilter === 'personal'
            ? a.audience.startsWith('user:')
            : a.audience === this.annFilter)) &&
        (!term || this.norm(`${a.title} ${a.body}`).includes(term)),
    );
  }
  get topStudents() {
    return (this.data?.students ?? [])
      .map((student) => ({ student, average: this.studentStats(student.userId).average }))
      .sort((a, b) => b.average - a.average)
      .slice(0, 5);
  }
  get worstGrades() {
    return [...(this.data?.grades ?? [])]
      .sort((a, b) => a.score - b.score || b.recordedAt.localeCompare(a.recordedAt))
      .slice(0, 10);
  }
  get mostAbsent() {
    return (this.data?.students ?? [])
      .map((student) => ({ student, absent: this.studentStats(student.userId).absent }))
      .sort((a, b) => b.absent - a.absent)
      .slice(0, 5);
  }
  get weekSchedule() {
    if (!this.data) return [];
    const days = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه'];
    const subjects = this.data.subjects.map((s) => s.name);
    return days.map((day, di) => ({
      day,
      cells: this.data!.classes.map((_, ci) =>
        [0, 1, 2].map((k) => subjects[(di + ci + k) % subjects.length]).join(' · '),
      ),
    }));
  }

  private cacheData: PrincipalDashboard | null = null;
  private finalCache = new Map<string, number | null>();
  private statCache = new Map<number, StudentStat>();
  private clearCache() {
    this.finalCache.clear();
    this.statCache.clear();
  }
  private ensureCache() {
    if (this.cacheData !== this.data) {
      this.cacheData = this.data;
      this.clearCache();
    }
  }
  norm(v: string) {
    return normalizeDigits(v.trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک'));
  }
  isoOffset(days: number) {
    const d = new Date(`${todayIso()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  studentSubjectGrades(id: number) {
    return (this.data?.subjects ?? [])
      .map((subject) => ({
        subject,
        final: this.subjectFinal(id, subject.id),
        components: this.availableGradeKinds.map((k) => ({
          label: k.label,
          score:
            (this.data?.grades ?? []).find(
              (g) => g.studentId === id && g.subjectId === subject.id && g.term === k.term,
            )?.score ?? null,
        })),
      }))
      .filter((r) => r.final !== null);
  }
  attendance60(id: number) {
    const rows = this.studentAttendance(id);
    return {
      present: rows.filter((r) => r.status === 'present').length,
      absent: rows.filter((r) => r.status === 'absent').length,
      late: rows.filter((r) => r.status === 'late').length,
      total: rows.length,
    };
  }
  private refreshTimer: number | null = null;
  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    const section = q.get('section');
    const tab = q.get('tab');
    if (
      section &&
      ['overview', 'attendance', 'people', 'schedule', 'communication'].includes(section)
    )
      this.section = section;
    if (tab === 'grades' || tab === 'attendance') this.classTab = tab;
    if (tab === 'students' || tab === 'teachers') this.peopleTab = tab;
    if (
      tab === 'tickets' ||
      tab === 'news' ||
      tab === 'calendar' ||
      tab === 'reports' ||
      tab === 'audit' ||
      tab === 'backup'
    )
      this.commTab = tab;
    this.gradeTerm = this.secondTermStarted ? 'مستمر نیمسال دوم' : 'مستمر نیمسال اول';
    if (isFridayIso(this.attendanceDate))
      this.attendanceDate = schoolDayIsos(1, this.isoOffset(-1))[0];
    this.load();
    this.refreshTimer = window.setInterval(() => this.load(), 30 * 60 * 1000);
  }
  private syncUrl() {
    const tab =
      this.section === 'attendance'
        ? this.classTab
        : this.section === 'people'
          ? this.peopleTab
          : this.section === 'communication'
            ? this.commTab
            : null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { section: this.section, tab, student: this.selectedStudent?.userId ?? null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  scrollToAnnouncementForm() {
    document
      .getElementById('announcement-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  setClassTab(tab: string) {
    this.classTab = tab;
    this.syncUrl();
  }
  setPeopleTab(tab: string) {
    this.peopleTab = tab;
    if (tab === 'teachers') this.selectedStudent = null;
    this.syncUrl();
  }
  setCommTab(tab: string) {
    this.commTab = tab;
    this.syncUrl();
  }
  ngOnDestroy() {
    if (this.refreshTimer) window.clearInterval(this.refreshTimer);
  }
  load(announce = false) {
    this.loading = true;
    this.error = '';
    this.api.principalDashboard().subscribe({
      next: (data) => {
        this.data = data;
        this.loading = false;
        const studentId = Number(this.route.snapshot.queryParamMap.get('student'));
        if (studentId && !this.selectedStudent)
          this.selectedStudent = data.students.find((s) => s.userId === studentId) ?? null;
        if (!this.reportStudentId && data.students.length)
          this.reportStudentId = data.students[0].userId;
        if (!this.reportClassId && data.classes.length) this.reportClassId = data.classes[0].id;
        if (announce) this.toast.success('اطلاعات پنل تازه شد.');
      },
      error: (e) => {
        this.loading = false;
        this.error = errorMessage(e, 'بارگذاری پنل مدیر انجام نشد.');
      },
    });
  }
  clearFilters(scope = 'all') {
    if (scope === 'all' || scope === 'attendance') {
      this.attendanceClass = null;
      this.attendanceSearch = '';
      this.attendanceStatus = 'all';
      this.attendancePage = 1;
    }
    if (scope === 'all' || scope === 'grades') {
      this.gradeSubject = null;
      this.karnameSearch = '';
      this.karnameClass = null;
      this.karnamePage = 1;
      this.detailPage = 1;
    }
    if (scope === 'all' || scope === 'people') {
      this.peopleSearch = '';
      this.peopleClass = null;
      this.peopleRisk = 'all';
      this.teacherSearch = '';
      this.teacherClass = null;
    }
    if (scope === 'all' || scope === 'communication') {
      this.annSearch = '';
      this.annFilter = 'all-filter';
    }
  }
  go(section: string) {
    const keepRisk = section === 'reports';
    if (section === 'students') {
      this.peopleTab = 'students';
      section = 'people';
    } else if (section === 'teachers') {
      this.peopleTab = 'teachers';
      section = 'people';
    } else if (section === 'reports') {
      this.peopleTab = 'students';
      section = 'people';
    } else if (
      section === 'news' ||
      section === 'tickets' ||
      section === 'calendar' ||
      section === 'reports' ||
      section === 'audit' ||
      section === 'backup'
    ) {
      this.commTab = section;
      section = 'communication';
    }
    if (section === 'grades') {
      this.classTab = 'grades';
      section = 'attendance';
    } else if (section === 'attendance') {
      this.classTab = 'attendance';
    }
    this.clearFilters('all');
    if (keepRisk) this.peopleRisk = 'risk';
    if (section === 'people' && this.peopleTab === 'students') this.selectedStudent = null;
    this.section = section;
    this.syncUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  openSubject(subjectId: number) {
    this.clearFilters('all');
    this.gradeSubject = subjectId;
    this.classTab = 'grades';
    this.section = 'attendance';
    this.syncUrl();
    window.setTimeout(
      () =>
        document
          .getElementById('karname-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      80,
    );
  }
  startGradeFor(student: StudentRow) {
    this.clearFilters('all');
    this.gradeClass = student.classId;
    this.gradeStudentId = student.userId;
    this.classTab = 'grades';
    this.section = 'attendance';
    this.syncUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  viewAttendanceFor(student: StudentRow) {
    this.clearFilters('all');
    this.attendanceClass = student.classId;
    this.attendanceSearch = student.name;
    this.attendanceDate = this.reportDate;
    this.classTab = 'attendance';
    this.section = 'attendance';
    this.syncUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  openClass(classId: number) {
    this.clearFilters('all');
    this.peopleClass = classId;
    this.peopleTab = 'students';
    this.selectedStudent = null;
    this.section = 'people';
    this.syncUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  openStudent(id: number) {
    this.selectedStudent = this.data?.students.find((s) => s.userId === id) ?? null;
    if (this.selectedStudent) {
      this.peopleTab = 'students';
      this.section = 'people';
      this.syncUrl();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  closeStudent() {
    this.selectedStudent = null;
    this.syncUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  studentStats(id: number): StudentStat {
    this.ensureCache();
    const cached = this.statCache.get(id);
    if (cached) return cached;
    const schoolDays = schoolDayIsos(30, this.reportDate);
    const attendance = (this.data?.attendance ?? []).filter(
      (a) => a.studentId === id && schoolDays.includes(a.date),
    );
    const grades = (this.data?.grades ?? []).filter((g) => g.studentId === id);
    const absent = attendance.filter((a) => a.status === 'absent').length;
    const late = attendance.filter((a) => a.status === 'late').length;
    const present = attendance.filter((a) => a.status === 'present').length;
    const average = this.studentFinalAverage(id);
    const reasons: string[] = [];
    let risk = 0;
    if (absent >= 2) {
      risk += absent >= 4 ? 3 : 2;
      reasons.push(`${this.fa(absent)} غیبت در ۳۰ روز مدرسه`);
    }
    if (late >= 3) {
      risk += 1;
      reasons.push(`${this.fa(late)} تأخیر`);
    }
    if (grades.length && average < 12) {
      risk += average < 10 ? 3 : 2;
      reasons.push(`میانگین ${this.faScore(average)}`);
    }
    const belowFinals = (this.data?.subjects ?? []).filter((sub) => {
      const f = this.subjectFinal(id, sub.id);
      return f !== null && f < 10;
    });
    if (belowFinals.length) {
      risk += 1;
      reasons.push(`نمره نهایی زیر ۱۰ در ${belowFinals.map((x) => x.name).join('، ')}`);
    }
    const result = { absent, late, present, average, risk, reasons };
    this.statCache.set(id, result);
    return result;
  }
  statusText(id: number) {
    const s = this.data?.attendance.find(
      (a) => a.studentId === id && a.date === this.reportDate,
    )?.status;
    return s ? STATUS_LABEL[s] : 'ثبت‌نشده';
  }
  statusOnDate(id: number) {
    return (
      this.data?.attendance.find((a) => a.studentId === id && a.date === this.attendanceDate)
        ?.status ?? null
    );
  }
  statusLabelOnDate(id: number) {
    const s = this.statusOnDate(id);
    return s ? STATUS_LABEL[s] : 'ثبت‌نشده';
  }
  get gradeStudent() {
    return (this.data?.students ?? []).find((s) => s.userId === this.gradeStudentId) ?? null;
  }
  get existingGrade() {
    return (
      (this.data?.grades ?? []).find(
        (g) =>
          g.studentId === this.gradeStudentId &&
          g.subjectId === this.gradeSubjectId &&
          g.term === this.gradeTerm,
      ) ?? null
    );
  }
  get gradeSubjectName() {
    return (this.data?.subjects ?? []).find((s) => s.id === this.gradeSubjectId)?.name ?? null;
  }
  get gradeScoreValid() {
    return (
      this.gradeScore !== null &&
      Number.isFinite(this.gradeScore) &&
      this.gradeScore >= 0 &&
      this.gradeScore <= 20 &&
      Math.abs(this.gradeScore * 4 - Math.round(this.gradeScore * 4)) < 1e-9
    );
  }
  setGradeScore(value: string) {
    const raw = normalizeDigits(value)
      .replace(/[٫,]/g, '.')
      .replace(/[^0-9.]/g, '');
    const [whole = '', ...fractionParts] = raw.split('.');
    const clean = fractionParts.length ? `${whole}.${fractionParts.join('')}` : whole;
    this.gradeScoreText = clean;
    this.gradeScore = clean === '' || clean === '.' ? null : Number(clean);
  }
  private syncScoreText() {
    this.gradeScoreText = this.gradeScore === null ? '' : String(this.gradeScore);
  }
  bumpScore(step: number) {
    const base = this.gradeScore !== null && Number.isFinite(this.gradeScore) ? this.gradeScore : 0;
    const next = Math.min(20, Math.max(0, base + step));
    this.gradeScore = Math.round(next * 4) / 4;
    this.syncScoreText();
  }
  submitGrade() {
    if (
      !this.gradeStudentId ||
      !this.gradeSubjectId ||
      !this.gradeScoreValid ||
      this.gradeScore === null
    )
      return;
    if (
      this.existingGrade &&
      this.existingGrade.score !== this.gradeScore &&
      !confirm(
        `برای این دانش‌آموز و درس، نمره ${this.faScore(this.existingGrade.score)} ثبت شده است. با نمره تازه جایگزین شود؟`,
      )
    )
      return;
    this.saving = true;
    this.api
      .addGrade(this.gradeStudentId, this.gradeSubjectId, this.gradeScore, this.gradeTerm)
      .subscribe({
        next: ({ grade }) => {
          this.saving = false;
          this.gradeScore = null;
          this.gradeScoreText = '';
          if (this.data) {
            const i = this.data.grades.findIndex(
              (g) =>
                g.studentId === grade.studentId &&
                g.subjectId === grade.subjectId &&
                g.term === grade.term,
            );
            if (i >= 0) this.data.grades[i] = grade;
            else this.data.grades.unshift(grade);
            this.clearCache();
          }
          this.toast.success('نمره ثبت شد.');
        },
        error: (e) => {
          this.saving = false;
          this.toast.error(errorMessage(e, 'ثبت نمره انجام نشد.'));
        },
      });
  }
  submitAnnouncement() {
    this.saving = true;
    this.api
      .addAnnouncement(
        this.annTitle.trim(),
        this.annBody.trim(),
        this.annAudience === 'personal' ? `user:${this.annPersonId}` : this.annAudience,
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.annTitle = '';
          this.annBody = '';
          this.annPersonId = null;
          this.annSearch = '';
          this.annFilter = 'all-filter';
          this.toast.success('اطلاعیه فرستاده شد.');
          this.load();
        },
        error: (e) => {
          this.saving = false;
          this.toast.error(errorMessage(e, 'فرستادن اطلاعیه انجام نشد.'));
        },
      });
  }
  removeAnnouncement(id: number) {
    if (!confirm('این اطلاعیه حذف شود؟')) return;
    this.api.deleteAnnouncement(id).subscribe({
      next: () => {
        this.toast.success('اطلاعیه حذف شد.');
        this.load();
      },
      error: (e) => this.toast.error(errorMessage(e, 'حذف اطلاعیه انجام نشد.')),
    });
  }
  studentName(id: number) {
    return this.data?.students.find((s) => s.userId === id)?.name ?? '—';
  }
  studentClass(id: number) {
    return this.data?.students.find((s) => s.userId === id)?.className ?? '—';
  }
  studentGrades(id: number) {
    return (this.data?.grades ?? []).filter((g) => g.studentId === id);
  }
  startParentPhoneEdit(parent: { id: number; phone?: string | null }) {
    this.parentPhoneEditId = parent.id;
    this.parentPhoneDraft = parent.phone ?? '';
  }
  cancelParentPhoneEdit() {
    this.parentPhoneEditId = null;
    this.parentPhoneDraft = '';
  }
  saveParentPhone(parent: { id: number; phone?: string | null }) {
    const raw = normalizeDigits(this.parentPhoneDraft).replace(/[\s()-]/g, '');
    let phone = raw;
    if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
    else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
    else if (/^9\d{9}$/.test(phone)) phone = '0' + phone;
    if (!/^09\d{9}$/.test(phone)) {
      this.toast.error('شماره موبایل معتبر نیست؛ باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }
    this.parentPhoneSaving = true;
    this.api.updateParentPhone(parent.id, phone).subscribe({
      next: (res) => {
        this.parentPhoneSaving = false;
        const row = this.data?.directory.find((u) => u.id === parent.id);
        if (row) row.phone = res.phone;
        this.cancelParentPhoneEdit();
        this.toast.success('شماره تماس والدین ذخیره شد. کد ورود پیامکی به همین شماره می‌رود.');
      },
      error: (e) => {
        this.parentPhoneSaving = false;
        this.toast.error(errorMessage(e, 'ذخیره شماره انجام نشد.'));
      },
    });
  }
  studentParents(id: number) {
    return (this.data?.directory ?? []).filter(
      (u) => u.role === 'parent' && u.childIds.includes(id),
    );
  }
  studentAttendance(id: number) {
    return (this.data?.attendance ?? [])
      .filter((a) => a.studentId === id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  attendanceLabel(status: AttendanceStatus) {
    return STATUS_LABEL[status];
  }
  studentHomework(student: StudentRow): HomeworkRow[] {
    return (this.data?.homework ?? []).filter((h) => h.classId === student.classId);
  }
  roleLabel(role: Role) {
    return { principal: 'مدیر', teacher: 'معلم', student: 'دانش‌آموز', parent: 'والدین' }[role];
  }
  audienceLabel(a: string) {
    if (a.startsWith('user:')) {
      const person = (this.data?.directory ?? []).find((u) => u.id === Number(a.slice(5)));
      return person ? `شخصی · ${person.name}` : 'شخصی';
    }
    return (
      {
        all: 'همه',
        principal: 'مدیر',
        teacher: 'معلم‌ها',
        student: 'دانش‌آموزان',
        parent: 'والدین',
      }[a] ?? a
    );
  }
  fa(v: number | string) {
    return faNum(v);
  }
  faScore(v: number) {
    return faScore(v);
  }
  faPrecise(v: number) {
    return faNum(v.toFixed(2)).replace('.', '٫');
  }
  // متوسطه اول: نمره هر نوبت میانگین مستمر و پایانی است؛ نمره سالانه=(نوبت اول+۲×نوبت دوم)/۳.
  readonly gradeKinds: { term: string; label: string; weight: number }[] = [
    { term: 'مستمر نیمسال اول', label: 'مستمر نوبت اول', weight: 1 / 6 },
    { term: 'امتحان نیمسال اول', label: 'پایانی نوبت اول', weight: 1 / 6 },
    { term: 'مستمر نیمسال دوم', label: 'مستمر نوبت دوم', weight: 1 / 3 },
    { term: 'امتحان نیمسال دوم', label: 'پایانی نوبت دوم', weight: 1 / 3 },
  ];
  subjectFinal(studentId: number, subjectId: number): number | null {
    this.ensureCache();
    const key = `${studentId}:${subjectId}`;
    if (this.finalCache.has(key)) return this.finalCache.get(key)!;
    const rows = (this.data?.grades ?? []).filter(
      (g) => g.studentId === studentId && g.subjectId === subjectId,
    );
    if (!rows.length) {
      this.finalCache.set(key, null);
      return null;
    }
    let total = 0,
      weight = 0;
    for (const kind of this.availableGradeKinds) {
      const row =
        rows.find((g) => g.term === kind.term) ??
        (kind.term === 'امتحان نیمسال اول' ? rows.find((g) => g.term === 'نیمسال اول') : undefined);
      if (row) {
        total += row.score * kind.weight;
        weight += kind.weight;
      }
    }
    const result = !weight ? this.average(rows.map((g) => g.score)) : total / weight;
    this.finalCache.set(key, result);
    return result;
  }
  studentFinalAverage(id: number) {
    const finals = (this.data?.subjects ?? [])
      .map((sub) => this.subjectFinal(id, sub.id))
      .filter((v): v is number => v !== null);
    return this.average(finals);
  }
  shortDate(iso: string) {
    return jalaliShort(iso);
  }
  jalali(iso: string) {
    return jalaliDate(iso);
  }
  relative(iso: string) {
    return relativeDue(iso);
  }
  private trend(days: number) {
    if (!this.data) return [];
    const scoped =
      days === 30 && this.attendanceClass !== null
        ? this.data.students.filter((s) => s.classId === this.attendanceClass)
        : this.data.students;
    const ids = new Set(scoped.map((s) => s.userId));
    const total = scoped.length || 1;
    return schoolDayIsos(days, this.reportDate).map((iso) => {
      const present = this.data!.attendance.filter(
        (a) =>
          a.date === iso && ids.has(a.studentId) && (a.status === 'present' || a.status === 'late'),
      ).length;
      const rate = Math.round((present / total) * 100);
      return {
        date: iso,
        rate,
        height: Math.max(6, Math.min(100, ((rate - 70) / 30) * 100)),
        isLatest: iso === this.reportDate,
        label: new Intl.DateTimeFormat('fa-IR', { day: 'numeric' }).format(
          new Date(`${iso}T12:00:00Z`),
        ),
      };
    });
  }
  setAttendanceSort(key: string) {
    if (this.attendanceSort === key) this.attendanceSortDir *= -1;
    else {
      this.attendanceSort = key;
      this.attendanceSortDir = 1;
    }
    this.attendancePage = 1;
  }
  setKarnameSort(key: string) {
    if (this.karnameSort === key) this.karnameSortDir *= -1;
    else {
      this.karnameSort = key;
      this.karnameSortDir = key === 'average' || key.startsWith('subject:') ? -1 : 1;
    }
    this.karnamePage = 1;
    this.detailPage = 1;
  }
  sortMark(active: string, dir: number) {
    return active ? ' ' + (dir === 1 ? '↑' : '↓') : '';
  }
  get calendarTitle() {
    return `${['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'][this.calendarMonth - 1]} ${this.fa(this.calendarYear)}`;
  }
  get calendarCells() {
    const first = jalaliToIso(this.calendarYear, this.calendarMonth, 1);
    const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 1) % 7;
    const cells: {
      day: number | null;
      iso: string;
      isToday: boolean;
      isFriday: boolean;
      items: { title: string; type: string }[];
    }[] = [];
    for (let i = 0; i < lead; i++)
      cells.push({ day: null, iso: '', isToday: false, isFriday: false, items: [] });
    for (let day = 1; day <= jalaliMonthLength(this.calendarYear, this.calendarMonth); day++) {
      const iso = jalaliToIso(this.calendarYear, this.calendarMonth, day);
      cells.push({
        day,
        iso,
        isToday: iso === todayIso(),
        isFriday: isFridayIso(iso),
        items: [
          ...(this.data?.calendarEvents ?? [])
            .filter((e) => e.date === iso)
            .map((e) => ({ title: `${this.eventTypeLabel(e.type)}: ${e.title}`, type: e.type })),
          ...this.allAnnouncements
            .filter((a) => a.createdAt === iso)
            .map((a) => ({ title: `اطلاعیه: ${a.title}`, type: 'announcement' })),
        ],
      });
    }
    return cells;
  }
  moveCalendar(step: number) {
    this.calendarMonth += step;
    if (this.calendarMonth > 12) {
      this.calendarMonth = 1;
      this.calendarYear++;
    }
    if (this.calendarMonth < 1) {
      this.calendarMonth = 12;
      this.calendarYear--;
    }
  }
  editEvent(event: CalendarEventRow) {
    this.eventId = event.id;
    this.eventTitle = event.title;
    this.eventDescription = event.description;
    this.eventType = event.type;
    this.eventDate = event.date;
    this.eventClass = event.classId;
    document.getElementById('event-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  resetEventForm() {
    this.eventId = null;
    this.eventTitle = '';
    this.eventDescription = '';
    this.eventType = 'exam';
    this.eventDate = todayIso();
    this.eventClass = null;
  }
  submitEvent() {
    if (this.eventTitle.trim().length < 3 || !this.eventDate) return;
    this.saving = true;
    this.api
      .saveCalendarEvent({
        id: this.eventId ?? undefined,
        title: this.eventTitle.trim(),
        description: this.eventDescription.trim(),
        type: this.eventType,
        date: this.eventDate,
        classId: this.eventClass,
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this.resetEventForm();
          this.toast.success('رویداد تقویم ذخیره شد.');
          this.load();
        },
        error: (e) => {
          this.saving = false;
          this.toast.error(errorMessage(e, 'ذخیره رویداد انجام نشد.'));
        },
      });
  }
  removeEvent(event: CalendarEventRow) {
    if (!confirm(`رویداد «${event.title}» حذف شود؟`)) return;
    this.api.deleteCalendarEvent(event.id).subscribe({
      next: () => {
        if (this.eventId === event.id) this.resetEventForm();
        this.toast.success('رویداد حذف شد.');
        this.load();
      },
      error: (e) => this.toast.error(errorMessage(e, 'حذف رویداد انجام نشد.')),
    });
  }
  auditDateTime(iso: string) {
    const date = new Date(iso);
    return `${jalaliDate(iso.slice(0, 10))} · ${this.fa(String(date.getHours()).padStart(2, '0'))}:${this.fa(String(date.getMinutes()).padStart(2, '0'))}`;
  }
  printReport(kind?: string, studentId?: number) {
    if (kind) this.reportKind = kind;
    if (studentId) this.reportStudentId = studentId;
    this.printTitle =
      this.reportKind === 'report-card'
        ? `کارنامه ${this.reportStudent?.name ?? ''}`
        : this.reportKind === 'attendance-month'
          ? 'گزارش حضور ماهانه'
          : 'گزارش عملکرد کلاس';
    document.body.classList.add('printing-report');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => document.body.classList.remove('printing-report'), 300);
    }, 80);
  }
  downloadBackup() {
    this.backupBusy = true;
    this.api.exportBackup().subscribe({
      next: ({ backup }) => {
        this.backupBusy = false;
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `proje-daneshgah-backup-${todayIso()}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.toast.success('فایل پشتیبان ساخته شد؛ رمز عبور و هش رمز در آن نیست.');
      },
      error: (e) => {
        this.backupBusy = false;
        this.toast.error(errorMessage(e, 'ساخت پشتیبان انجام نشد.'));
      },
    });
  }
  async chooseRestoreFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.restorePreview = null;
    this.restoreSummary = '';
    this.restoreFileName = file?.name ?? '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as BackupData;
      if (
        parsed.version !== 1 ||
        !Array.isArray(parsed.users) ||
        !Array.isArray(parsed.students) ||
        JSON.stringify(parsed).includes('passwordHash') ||
        JSON.stringify(parsed).includes('password_hash')
      ) {
        throw new Error('invalid');
      }
      this.restorePreview = parsed;
      this.restoreSummary = `${this.fa(parsed.users.length)} کاربر، ${this.fa(parsed.students.length)} دانش‌آموز، ${this.fa(parsed.grades.length)} نمره، ${this.fa(parsed.attendance.length)} رکورد حضور، ${this.fa(parsed.calendarEvents?.length ?? 0)} رویداد و ${this.fa(parsed.tickets?.length ?? 0)} تیکت`;
    } catch {
      this.toast.error('فایل پشتیبان معتبر نیست یا رمز عبور دارد.');
    } finally {
      input.value = '';
    }
  }
  restoreBackup() {
    if (!this.restorePreview) return;
    if (
      !confirm(
        'بازیابی انجام شود؟ رکوردهای هم‌شناسه به‌روزرسانی می‌شوند، رکوردهای فعلی حذف نمی‌شوند و رمزها تغییر نمی‌کنند.',
      )
    )
      return;
    this.backupBusy = true;
    this.api.restoreBackup(this.restorePreview).subscribe({
      next: () => {
        this.backupBusy = false;
        this.restorePreview = null;
        this.restoreSummary = '';
        this.restoreFileName = '';
        this.toast.success('پشتیبان بازیابی شد.');
        this.load();
      },
      error: (e) => {
        this.backupBusy = false;
        this.toast.error(errorMessage(e, 'بازیابی انجام نشد.'));
      },
    });
  }
  private average(values: number[]) {
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  }
}
