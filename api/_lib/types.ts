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
  childIds: number[];
  childNames: string[];
}

export interface SubjectRow {
  id: number;
  name: string;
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
