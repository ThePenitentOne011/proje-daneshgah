export type Role = 'principal' | 'teacher' | 'student' | 'parent';
export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface PublicUser {
  id: number;
  role: Role;
  name: string;
  username: string | null;
  phone: string | null;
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

export interface SubjectRow {
  id: number;
  name: string;
  teacherId: number | null;
  teacherName: string | null;
  teacherUsername: string | null;
}

export interface StatsResponse {
  counts: { students: number; classes: number; teachers: number; parents: number };
  today: { date: string; present: number; absent: number; late: number; rate: number };
  classStats: {
    classId: number;
    className: string;
    students: number;
    present: number;
    absent: number;
    late: number;
    rate: number;
  }[];
}

export const ROLE_LABELS: Record<Role, string> = {
  principal: 'مدیر',
  teacher: 'معلم',
  student: 'دانش‌آموز',
  parent: 'والدین',
};

export const ROLE_HOME: Record<Role, string> = {
  principal: '/principal',
  teacher: '/teacher',
  student: '/student',
  parent: '/parent',
};

export interface DirectoryUser extends PublicUser {
  classIds: number[];
  classNames: string[];
  subjectIds: number[];
  subjectNames: string[];
  childIds: number[];
  childNames: string[];
}
export interface PrincipalDashboard extends StatsResponse {
  generatedAt: string;
  range: { from: string; to: string };
  today: StatsResponse['today'] & { unrecorded: number };
  classStats: (StatsResponse['classStats'][number] & { gradeLevel: number; unrecorded: number })[];
  classes: SchoolClass[];
  students: StudentRow[];
  subjects: SubjectRow[];
  directory: DirectoryUser[];
  attendance: AttendanceRow[];
  grades: GradeRow[];
  homework: HomeworkRow[];
  announcements: AnnouncementRow[];
  calendarEvents: CalendarEventRow[];
  auditLog: AuditRow[];
}

export interface TicketMessage {
  id: number;
  body: string;
  createdAt: string;
  mine: boolean;
}

export interface Ticket {
  id: number;
  subject: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  unread: number;
  direction: 'inbox' | 'sent';
  other: { id: number; name: string; role: Role };
  messages: TicketMessage[];
}

export interface TicketRecipient {
  id: number;
  name: string;
  role: Role;
}

export interface ScheduleLessonRow {
  id: number;
  classId: number;
  className: string;
  subjectId: number;
  subjectName: string;
  teacherId: number | null;
  teacherName: string | null;
  day: number;
  period: number;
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
  tickets: {
    id: number;
    senderId: number;
    recipientId: number;
    subject: string;
    status: 'open' | 'closed';
    createdAt: string;
    updatedAt: string;
    senderReadAt: string | null;
    recipientReadAt: string | null;
    messages: { id: number; senderId: number; body: string; createdAt: string }[];
  }[];
  auditLog: AuditRow[];
}

const faDigits = (value: number | string) =>
  String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const latinDigits = (value: string) =>
  value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** Never show a personal name, including one cached by an older session. */
export function displayLabel(user: {
  role: Role;
  name?: string | null;
  username?: string | null;
  phone?: string | null;
}): string {
  if (user.role === 'principal') return 'مدیر';
  const number =
    /(?:moallem|danesh)(\d+)$/i.exec(user.username ?? '')?.[1] ??
    /(\d+)\s*$/.exec(latinDigits(user.name ?? ''))?.[1] ??
    (user.role === 'parent' ? /(\d{1,3})$/.exec(user.phone ?? '')?.[1] : undefined);
  const suffix = number ? ` ${faDigits(Number(number))}` : '';
  if (user.role === 'teacher') return `معلم${suffix}`;
  if (user.role === 'student') return `دانش‌آموز${suffix}`;
  return `والدین دانش‌آموز${suffix}`;
}
