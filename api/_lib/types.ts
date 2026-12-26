export type Role = 'principal' | 'teacher' | 'student' | 'parent';
export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface User {
  id: number;
  role: Role;
  name: string;
  username: string | null;
  passwordHash: string | null;
  phone: string | null;
}

export interface PublicUser {
  id: number;
  role: Role;
  name: string;
  username: string | null;
  phone: string | null;
}

export interface ParentOtpRecord {
  phone: string;
  /** HMAC hash of the code; empty string means invalidated. */
  codeHash: string;
  expiresAt: number; // epoch ms
  attempts: number;
  lastSentAt: number; // epoch ms
  sendCount: number;
  windowStartedAt: number; // epoch ms, hourly send-limit window
}

export interface SchoolClass {
  id: number;
  name: string;
  gradeLevel: number;
}

export interface StudentRow {
  userId: number;
  name: string;
  classId: number;
  className: string;
  studentCode: string;
}

export interface AttendanceRow {
  studentId: number;
  date: string;
  status: AttendanceStatus;
  excuseReason: string | null;
}

export interface GradeRow {
  id: number;
  studentId: number;
  subjectId: number;
  subjectName: string;
  score: number;
  term: string;
  recordedAt: string;
}

export interface HomeworkRow {
  id: number;
  classId: number;
  className: string;
  subjectId: number;
  subjectName: string;
  title: string;
  dueDate: string;
}

export interface AnnouncementRow {
  id: number;
  title: string;
  body: string;
  audience: string;
  createdAt: string;
}

export interface DirectoryUser extends PublicUser {
  classIds: number[];
  classNames: string[];
  subjectIds: number[];
  subjectNames: string[];
  childIds: number[];
  childNames: string[];
}

export interface SubjectRow {
  id: number;
  name: string;
  teacherId: number | null;
  teacherName: string | null;
  teacherUsername: string | null;
}

const faDigits = (value: number | string) =>
  String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const latinDigits = (value: string) =>
  value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** Display identity is role/number only; stored personal names never leave the API. */
export function displayLabel(user: {
  id?: number;
  role: Role;
  name?: string | null;
  username?: string | null;
  phone?: string | null;
}): string {
  if (user.role === 'principal') return 'مدیر';
  const usernameNumber = /(?:moallem|danesh)(\d+)$/i.exec(user.username ?? '')?.[1];
  const nameNumber = /(\d+)\s*$/.exec(latinDigits(user.name ?? ''))?.[1];
  const phoneNumber = user.role === 'parent' ? /(\d{1,3})$/.exec(user.phone ?? '')?.[1] : undefined;
  const number = usernameNumber ?? nameNumber ?? phoneNumber;
  const suffix = number ? ` ${faDigits(Number(number))}` : '';
  if (user.role === 'teacher') return `معلم${suffix}`;
  if (user.role === 'student') return `دانش‌آموز${suffix}`;
  return `والدین دانش‌آموز${suffix}`;
}

export function sanitizePersonNames(
  text: string,
  users: {
    id?: number;
    role: Role;
    name?: string | null;
    username?: string | null;
    phone?: string | null;
  }[],
): string {
  let result = text;
  const named = users
    .filter((u) => u.name && u.name !== displayLabel(u))
    .sort((a, b) => (b.name?.length ?? 0) - (a.name?.length ?? 0));
  for (const user of named) result = result.split(user.name as string).join(displayLabel(user));
  return result;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    role: user.role,
    name: displayLabel(user),
    username: user.username,
    phone: user.phone,
  };
}

export interface TicketMessageRow {
  id: number;
  senderId: number;
  body: string;
  createdAt: string;
}

export interface TicketRow {
  id: number;
  senderId: number;
  recipientId: number;
  subject: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  senderReadAt: string | null;
  recipientReadAt: string | null;
  messages: TicketMessageRow[];
}

export interface ScheduleLessonRow {
  id: number;
  classId: number;
  className: string;
  subjectId: number;
  subjectName: string;
  teacherId: number | null;
  teacherName: string | null;
  day: number; // 0=شنبه .. 5=پنجشنبه
  period: number; // 1..6 زنگ
}
export type CalendarEventType = 'exam' | 'meeting' | 'holiday' | 'occasion';
export interface CalendarEventRow {
  id: number;
  title: string;
  description: string;
  type: CalendarEventType;
  date: string;
  classId: number | null;
  createdBy: number | null;
  createdAt: string;
  updatedAt: string;
}
export interface AuditRow {
  id: number;
  actorId: number | null;
  actorName: string;
  actorRole: Role | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: string;
  createdAt: string;
}
export interface BackupData {
  version: 1;
  exportedAt: string;
  users: { id: number; role: Role; name: string; username: string | null; phone: string | null }[];
  classes: SchoolClass[];
  subjects: SubjectRow[];
  students: { userId: number; classId: number; studentCode: string }[];
  teacherClasses: { teacherId: number; classId: number }[];
  teacherSubjects: { teacherId: number; subjectId: number }[];
  parentStudents: { parentId: number; studentId: number }[];
  attendance: AttendanceRow[];
  grades: {
    id: number;
    studentId: number;
    subjectId: number;
    score: number;
    term: string;
    recordedBy: number | null;
    recordedAt: string;
  }[];
  homework: { id: number; classId: number; subjectId: number; title: string; dueDate: string }[];
  announcements: AnnouncementRow[];
  calendarEvents: CalendarEventRow[];
  tickets: TicketRow[];
  auditLog: AuditRow[];
}
