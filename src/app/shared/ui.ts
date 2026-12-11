/**
 * ابزارهای تجربه کاربری مشترک: سلام و تاریخ شمسی، برچسب نسبی روزها،
 * نوار هفته حضور و غیاب، میانگین درس‌ها و آیکون‌های خطی منو.
 * همه محاسبات سمت کاربر از همان داده‌های API انجام می‌شود.
 */
import {
  STATUS_LABELS,
  toFa,
  type AttendanceRow,
  type AttendanceStatus,
  type GradeRow,
} from '../core/models';

/** سلام بر اساس ساعت روز. */
export function greetingWord(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'شب بخیر';
  if (h < 12) return 'صبح بخیر';
  if (h < 15) return 'روز بخیر';
  if (h < 19) return 'عصر بخیر';
  return 'شب بخیر';
}

/** تاریخ امروز شمسی، مثل «جمعه ۲۰ آذر ۱۴۰۵». */
export function faToday(now = new Date()): string {
  return new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
}

const WEEKDAY_INITIALS = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']; // یکشنبه تا شنبه
const WEEKDAY_NAMES = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];

function parseIso(iso: string): Date | null {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isoOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** اختلاف روز نسبت به امروز (۰ = امروز). */
export function dayDiff(iso: string): number | null {
  const target = parseIso(iso);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** برچسب نسبی دوستانه: امروز، فردا، پس‌فردا، ۳ روز دیگر، دیروز… */
export function relativeDay(iso: string): string {
  const diff = dayDiff(iso);
  if (diff === null) return iso;
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === 2) return 'پس‌فردا';
  if (diff === -1) return 'دیروز';
  if (diff > 2) return `${toFa(diff)} روز دیگر`;
  return `${toFa(-diff)} روز پیش`;
}

/** لحن رنگی موعد تکلیف: فوری (امروز/گذشته)، نزدیک (فردا)، عادی. */
export function dueTone(iso: string): 'urgent' | 'soon' | 'normal' {
  const diff = dayDiff(iso);
  if (diff === null) return 'normal';
  if (diff <= 0) return 'urgent';
  if (diff === 1) return 'soon';
  return 'normal';
}

export interface WeekDay {
  iso: string;
  initial: string;
  name: string;
  status: AttendanceStatus | null;
  isToday: boolean;
  /** متن کامل روز برای صفحه‌خوان و راهنما، مثل «شنبه: حاضر». */
  label: string;
}

/** جابه‌جایی تاریخ ISO به اندازه چند روز؛ برای قدم‌زدن شمسی معلم، بدون تغییر API. */
export function shiftIsoDate(iso: string, days: number): string {
  const d = parseIso(iso) ?? new Date();
  d.setDate(d.getDate() + days);
  return isoOf(d);
}

/** تاریخ ISO امروز به وقت محلی. */
export function todayIso(): string {
  return isoOf(new Date());
}

/** نوار ۷ روز اخیر حضور و غیاب؛ روزهای بدون رکورد خالی می‌مانند. */
export function weekStrip(attendance: AttendanceRow[]): WeekDay[] {
  const byDate = new Map(attendance.map((a) => [a.date.slice(0, 10), a.status]));
  const days: WeekDay[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let offset = -6; offset <= 0; offset++) {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    const iso = isoOf(d);
    const status = byDate.get(iso) ?? null;
    const name = WEEKDAY_NAMES[d.getDay()];
    days.push({
      iso,
      initial: WEEKDAY_INITIALS[d.getDay()],
      name,
      status,
      isToday: offset === 0,
      label: `${name}: ${status ? STATUS_LABELS[status] : 'ثبت نشده'}${offset === 0 ? ' (امروز)' : ''}`,
    });
  }
  return days;
}

export interface SubjectAverage {
  subjectName: string;
  average: number;
  count: number;
  latest: number;
  latestAt: string;
}

/** میانگین هر درس از روی فهرست نمره‌ها، مرتب از بالاترین میانگین. */
export function subjectAverages(grades: GradeRow[]): SubjectAverage[] {
  const map = new Map<string, GradeRow[]>();
  for (const g of grades) {
    const list = map.get(g.subjectName) ?? [];
    list.push(g);
    map.set(g.subjectName, list);
  }
  return [...map.entries()]
    .map(([subjectName, list]) => {
      const sorted = [...list].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
      return {
        subjectName,
        average: Math.round((list.reduce((s, g) => s + g.score, 0) / list.length) * 100) / 100,
        count: list.length,
        latest: sorted[0].score,
        latestAt: sorted[0].recordedAt,
      };
    })
    .sort((a, b) => b.average - a.average);
}

/** لحن رنگی نمره از ۲۰ برای نوارها. */
export function scoreTone(score: number): 'excellent' | 'good' | 'ok' | 'weak' {
  if (score >= 17) return 'excellent';
  if (score >= 14) return 'good';
  if (score >= 10) return 'ok';
  return 'weak';
}

/** درصد پر شدن نوار نمره (از ۲۰). */
export function scorePercent(score: number): number {
  return Math.max(0, Math.min(100, (score / 20) * 100));
}

export interface CharacterLevel {
  level: number;
  /** درصد پر شدن نوار تجربه تا سطح بعدی (۰ تا ۱۰۰). */
  xpPercent: number;
  /** معدل لازم برای سطح بعدی؛ در سطح آخر null. */
  nextAverage: number | null;
}

/**
 * سطح شخصیت از معدل واقعی: هر ۲ نمره معدل یک سطح، از سطح ۱ تا ۱۰.
 * فقط نمایش است و از همان معدل ثبت‌شده می‌آید، عدد ساختگی نیست.
 */
export function levelFromAverage(average: number | null): CharacterLevel | null {
  if (average === null) return null;
  const clamped = Math.max(0, Math.min(20, average));
  const level = Math.min(10, Math.floor(clamped / 2) + 1);
  const intoLevel = clamped - (level - 1) * 2;
  return {
    level,
    xpPercent: level >= 10 ? 100 : Math.round((intoLevel / 2) * 100),
    nextAverage: level >= 10 ? null : level * 2,
  };
}

/** رکورد حضور پیاپی: روزهای حاضر یا با تأخیر از تازه‌ترین رکورد به عقب، تا اولین غیبت. */
export function attendanceStreak(attendance: AttendanceRow[]): number {
  const sorted = [...attendance].sort((a, b) => b.date.localeCompare(a.date));
  let streak = 0;
  for (const row of sorted) {
    if (row.status === 'absent') break;
    streak += 1;
  }
  return streak;
}

export interface EarnedBadge {
  id: string;
  label: string;
  detail: string;
}

/**
 * نشان‌هایی که فقط از داده واقعی به دست آمده‌اند.
 * اگر داده‌ای نباشد، نشانی هم نیست؛ نشان قفل‌شده یا ساختگی نشان داده نمی‌شود.
 */
export function earnedBadges(input: {
  attendance: AttendanceRow[];
  subjects: SubjectAverage[];
  average: number | null;
  homeworkCount: number;
}): EarnedBadge[] {
  const badges: EarnedBadge[] = [];
  const strip = weekStrip(input.attendance);
  const recorded = strip.filter((d) => d.status !== null);
  if (recorded.length >= 5 && recorded.every((d) => d.status !== 'absent')) {
    badges.push({
      id: 'full-week',
      label: 'هفته کامل',
      detail: 'در ۷ روز گذشته غیبتی ثبت نشده است',
    });
  }
  const streak = attendanceStreak(input.attendance);
  if (streak >= 5) {
    badges.push({
      id: 'streak',
      label: `رکورد حضور ${toFa(streak)} روزه`,
      detail: 'حضور پیاپی بدون غیبت',
    });
  }
  const top = input.subjects[0];
  if (top && top.average >= 18) {
    badges.push({
      id: 'top-subject',
      label: `ستاره ${top.subjectName}`,
      detail: `میانگین ${toFa(top.average)} از ۲۰`,
    });
  }
  if (input.average !== null && input.average >= 17) {
    badges.push({
      id: 'high-average',
      label: 'معدل درخشان',
      detail: `معدل ${toFa(input.average)} از ۲۰`,
    });
  }
  if (input.homeworkCount === 0 && input.subjects.length > 0) {
    badges.push({
      id: 'quests-clear',
      label: 'مأموریت‌ها تمام',
      detail: 'تکلیف پیش رویی در فهرست نیست',
    });
  }
  return badges;
}

/** تبدیل رقم‌های فارسی/عربی ورودی کاربر به انگلیسی. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** آیکون‌های خطی منو (مسیرهای SVG با viewBox ۲۴). */
export const ICONS = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-6h5v6'],
  book: [
    'M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2z',
    'M12 6v14',
  ],
  calendar: [
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    'M3 10h18',
    'M8 3v4M16 3v4',
    'm9 15.5 2 2 4-4.5',
  ],
  megaphone: ['M3 10.5v3h3.5L17 19V5L6.5 10.5H3z', 'M6.5 13.5V18a2 2 0 0 0 4 0v-3.2'],
  chart: ['M6 20v-6', 'M12 20V6', 'M18 20v-9', 'M3 20h18'],
  users: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M22 21v-2a4 4 0 0 0-3-3.9',
    'M16 3.1a4 4 0 0 1 0 7.8',
  ],
  pen: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'],
} as const;

export interface NavItem {
  id: string;
  label: string;
  icon: readonly string[];
}
