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
  classIds: number[]; classNames: string[]; childIds: number[]; childNames: string[];
}
export interface PrincipalDashboard extends StatsResponse {
  generatedAt: string;
  range: { from: string; to: string };
  today: StatsResponse['today'] & { unrecorded: number };
  classStats: (StatsResponse['classStats'][number] & { gradeLevel: number; unrecorded: number })[];
  classes: SchoolClass[]; students: StudentRow[]; subjects: SubjectRow[];
  directory: DirectoryUser[]; attendance: AttendanceRow[]; grades: GradeRow[];
  homework: HomeworkRow[]; announcements: AnnouncementRow[];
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
  other: { id: number; name: string; role: Role };
  messages: TicketMessage[];
}

export interface TicketRecipient {
  id: number;
  name: string;
  role: Role;
}
