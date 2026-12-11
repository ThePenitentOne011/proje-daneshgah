/** انواع داده سمت فرانت‌اند؛ هم‌قالب با پاسخ‌های API. */

export type Role = 'principal' | 'teacher' | 'student' | 'parent';

export interface CurrentUser {
  id: number;
  role: Role;
  name: string;
}

export interface ClassInfo {
  id: number;
  name: string;
  gradeLevel: number;
  studentCount?: number;
  teacherName?: string | null;
}

export interface StudentInfo {
  id: number;
  name: string;
  classId: number;
  className: string;
  studentCode: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface AttendanceRow {
  id: number;
  studentId: number;
  studentName?: string;
  date: string;
  status: AttendanceStatus;
  excuseReason: string | null;
}

export interface GradeRow {
  id: number;
  studentId: number;
  studentName?: string;
  subjectId: number;
  subjectName: string;
  score: number;
  term: string;
  recordedAt: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
}

export interface Homework {
  id: number;
  classId: number;
  className: string;
  subjectName: string;
  title: string;
  dueDate: string;
}

export interface Subject {
  id: number;
  name: string;
}

export interface ChildSummary extends StudentInfo {
  todayStatus: AttendanceStatus | null;
  latestGrades: GradeRow[];
  average: number | null;
  homework: Homework[];
}

export const ROLE_LABELS: Record<Role, string> = {
  principal: 'مدیر',
  teacher: 'معلم',
  student: 'دانش‌آموز',
  parent: 'والدین',
};

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  absent: 'غایب',
  late: 'با تأخیر',
};

/** تبدیل عددهای انگلیسی به فارسی برای نمایش. */
export function toFa(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** نمایش تاریخ میلادی ذخیره‌شده به صورت تاریخ شمسی. */
export function faDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
}
