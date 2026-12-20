import type { AttendanceRow, AttendanceStatus, GradeRow } from '../core/models';

export function faNum(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

export function faScore(value: number): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return faNum(text).replace('.', '٫');
}

// One school-day definition for every role: the Asia/Tehran calendar date,
// matching the API server. Using the browser's local date made parent and
// student views disagree with teacher/principal around midnight.
export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function isoOffset(offset: number): string {
  const date = new Date(`${todayIso()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function jalaliDate(iso?: string): string {
  const date = new Date(`${iso ?? todayIso()}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).formatToParts(date);
  const part = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}`;
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'fa', { numeric: true, sensitivity: 'base' });
}

export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function isFridayIso(iso: string): boolean {
  return new Date(`${iso}T00:00:00Z`).getUTCDay() === 5;
}

export function schoolDayIsos(count: number, endIso = todayIso()): string[] {
  const days: string[] = [];
  const date = new Date(`${endIso}T00:00:00Z`);
  while (days.length < count) {
    const iso = date.toISOString().slice(0, 10);
    if (!isFridayIso(iso)) days.push(iso);
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return days.reverse();
}

export function jalaliShort(iso: string): string {
  return new Intl.DateTimeFormat('fa-IR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${iso}T00:00:00`));
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'شب بخیر';
  if (hour < 12) return 'صبح بخیر';
  if (hour < 15) return 'روز بخیر';
  if (hour < 19) return 'عصر بخیر';
  return 'شب بخیر';
}

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  absent: 'غایب',
  late: 'با تأخیر',
};

export function averageOf(grades: GradeRow[]): number | null {
  if (grades.length === 0) return null;
  const latestBySubject = new Map<number, GradeRow>();
  for (const grade of grades) {
    if (!latestBySubject.has(grade.subjectId)) {
      latestBySubject.set(grade.subjectId, grade);
    }
  }
  const values = [...latestBySubject.values()].map((grade) => grade.score);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export interface SubjectAverage {
  subjectId: number;
  subjectName: string;
  average: number;
  latest: number;
  count: number;
}

export function subjectAverages(grades: GradeRow[]): SubjectAverage[] {
  const grouped = new Map<number, GradeRow[]>();
  for (const grade of grades) {
    const list = grouped.get(grade.subjectId) ?? [];
    list.push(grade);
    grouped.set(grade.subjectId, list);
  }
  return [...grouped.values()]
    .map((list) => ({
      subjectId: list[0].subjectId,
      subjectName: list[0].subjectName,
      average: list.reduce((sum, grade) => sum + grade.score, 0) / list.length,
      latest: list[0].score,
      count: list.length,
    }))
    .sort((a, b) => a.subjectId - b.subjectId);
}

export interface WeekDay {
  iso: string;
  weekday: string;
  status: AttendanceStatus | null;
  isToday: boolean;
}

export function weekStrip(attendance: AttendanceRow[]): WeekDay[] {
  const byDate = new Map(attendance.map((row) => [row.date, row.status]));
  const days: WeekDay[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const iso = isoOffset(offset);
    days.push({
      iso,
      weekday: new Intl.DateTimeFormat('fa-IR', { weekday: 'narrow' }).format(
        new Date(`${iso}T00:00:00`),
      ),
      status: byDate.get(iso) ?? null,
      isToday: offset === 0,
    });
  }
  return days;
}

export function todayStatus(
  attendance: AttendanceRow[],
): AttendanceStatus | null {
  const today = todayIso();
  return attendance.find((row) => row.date === today)?.status ?? null;
}

export function relativeDue(iso: string): string {
  const diff = Math.round(
    (new Date(`${iso}T00:00:00`).getTime() -
      new Date(`${todayIso()}T00:00:00`).getTime()) /
      86400000,
  );
  if (diff < 0) return 'موعدش گذشته';
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === 2) return 'پس‌فردا';
  return `${faNum(diff)} روز دیگر`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join(' ');
}
