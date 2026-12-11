/**
 * انواع داده مشترک لایه API.
 * این فایل بین حالت دمو (داده نمونه داخلی) و حالت Neon (PostgreSQL) مشترک است.
 */

export type Role = 'principal' | 'teacher' | 'student' | 'parent';

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface UserRow {
  id: number;
  role: Role;
  name: string;
  username: string | null;
  passwordHash: string | null;
  phone: string | null;
}

export interface ClassRow {
  id: number;
  name: string;
  gradeLevel: number;
  studentCount?: number;
  teacherName?: string | null;
}

export interface StudentInfo {
  id: number; // شناسه کاربر دانش‌آموز
  name: string;
  classId: number;
  className: string;
  studentCode: string;
}

export interface AttendanceRow {
  id: number;
  studentId: number;
  studentName?: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  excuseReason: string | null;
}

export interface GradeRow {
  id: number;
  studentId: number;
  studentName?: string;
  subjectId: number;
  subjectName: string;
  score: number; // از ۲۰
  term: string;
  recordedBy: number | null;
  recordedAt: string;
}

export interface AnnouncementRow {
  id: number;
  title: string;
  body: string;
  audience: 'all' | Role;
  createdAt: string;
}

export interface HomeworkRow {
  id: number;
  classId: number;
  className: string;
  subjectName: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
}

export interface SubjectRow {
  id: number;
  name: string;
}

/** اطلاعات کاربر واردشده که از توکن JWT خوانده می‌شود. */
export interface AuthUser {
  id: number;
  role: Role;
  name: string;
}
