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

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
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

export type CalendarEventType = 'exam' | 'meeting' | 'holiday' | 'occasion';
export interface CalendarEventRow {
  id: number; title: string; description: string; type: CalendarEventType;
  date: string; classId: number | null; createdBy: number | null;
  createdAt: string; updatedAt: string;
}
export interface AuditRow {
  id: number; actorId: number | null; actorName: string; actorRole: Role | null;
  action: string; entity: string; entityId: string | null; details: string; createdAt: string;
}
export interface BackupData {
  version: 1; exportedAt: string;
  users: {id:number;role:Role;name:string;username:string|null;phone:string|null}[];
  classes: SchoolClass[]; subjects: SubjectRow[];
  students: {userId:number;classId:number;studentCode:string}[];
  teacherClasses: {teacherId:number;classId:number}[];
  teacherSubjects: {teacherId:number;subjectId:number}[];
  parentStudents: {parentId:number;studentId:number}[];
  attendance: AttendanceRow[];
  grades: {id:number;studentId:number;subjectId:number;score:number;term:string;recordedBy:number|null;recordedAt:string}[];
  homework: {id:number;classId:number;subjectId:number;title:string;dueDate:string}[];
  announcements: AnnouncementRow[]; calendarEvents: CalendarEventRow[];
  tickets: TicketRow[]; auditLog: AuditRow[];
}
