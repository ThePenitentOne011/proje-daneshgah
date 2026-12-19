import { hashPassword } from './auth';
import { isoDaysFromToday } from './http';
import type {
  AnnouncementRow,
  AttendanceRow,
  GradeRow,
  HomeworkRow,
  SchoolClass,
  StudentRow,
  SubjectRow,
  TicketRow,
  User,
} from './types';

export interface DemoDb {
  users: User[];
  classes: SchoolClass[];
  students: StudentRow[];
  parentStudents: { parentId: number; studentId: number }[];
  teacherClasses: { teacherId: number; classId: number }[];
  subjects: SubjectRow[];
  attendance: AttendanceRow[];
  grades: GradeRow[];
  homework: HomeworkRow[];
  announcements: AnnouncementRow[];
  tickets: TicketRow[];
  nextGradeId: number;
  nextAnnouncementId: number;
  nextHomeworkId: number;
  nextTicketId: number;
  nextTicketMessageId: number;
}

const STUDENT_NAMES = [
  'امیر حسینی',
  'زهرا احمدی',
  'محمد رضایی',
  'فاطمه موسوی',
  'علی نجفی',
  'سارا حسینی',
  'رضا کریمی',
  'مریم صادقی',
  'حسین عزیزی',
  'نگار جلالی',
];

const PARENT_NAMES = [
  'حسن حسینی',
  'زهره احمدی',
  'کریم رضایی',
  'لیلا کریمی',
  'مهدی صادقی',
  'نسرین جلالی',
];

const SUBJECT_NAMES = ['ریاضی', 'علوم', 'فارسی', 'زبان انگلیسی', 'مطالعات اجتماعی'];

function buildDemoDb(): DemoDb {
  const users: User[] = [
    {
      id: 1,
      role: 'principal',
      name: 'مریم رضایی',
      username: 'modir',
      passwordHash: hashPassword('modir123'),
      phone: null,
    },
    {
      id: 2,
      role: 'teacher',
      name: 'علی محمدی',
      username: 'moallem1',
      passwordHash: hashPassword('moallem123'),
      phone: null,
    },
    {
      id: 3,
      role: 'teacher',
      name: 'سارا کریمی',
      username: 'moallem2',
      passwordHash: hashPassword('moallem123'),
      phone: null,
    },
  ];

  STUDENT_NAMES.forEach((name, index) => {
    users.push({
      id: 4 + index,
      role: 'student',
      name,
      username: `danesh${index + 1}`,
      passwordHash: hashPassword('123456'),
      phone: null,
    });
  });

  PARENT_NAMES.forEach((name, index) => {
    users.push({
      id: 14 + index,
      role: 'parent',
      name,
      username: null,
      passwordHash: null,
      phone: `0912000000${index + 1}`,
    });
  });

  const classes: SchoolClass[] = [
    { id: 1, name: 'هفتم الف', gradeLevel: 7 },
    { id: 2, name: 'هشتم ب', gradeLevel: 8 },
  ];

  const students: StudentRow[] = STUDENT_NAMES.map((name, index) => {
    const classId = index < 5 ? 1 : 2;
    return {
      userId: 4 + index,
      name,
      classId,
      className: classes[classId - 1].name,
      studentCode: classId === 1 ? `100${index + 1}` : `200${index - 4}`,
    };
  });

  const subjects: SubjectRow[] = SUBJECT_NAMES.map((name, index) => ({
    id: index + 1,
    name,
  }));

  const attendance: AttendanceRow[] = [];
  for (const student of students) {
    for (let offset = -6; offset <= 0; offset += 1) {
      const absent = (student.userId * 2 + offset) % 13 === 5;
      const late = !absent && (student.userId - offset) % 7 === 0;
      attendance.push({
        studentId: student.userId,
        date: isoDaysFromToday(offset),
        status: absent ? 'absent' : late ? 'late' : 'present',
        excuseReason: absent && offset < 0 ? 'بیماری' : null,
      });
    }
  }

  const grades: GradeRow[] = [];
  let gradeId = 1;
  for (const student of students) {
    for (const subject of subjects) {
      grades.push({
        id: gradeId,
        studentId: student.userId,
        subjectId: subject.id,
        subjectName: subject.name,
        score: Math.min(20, 12 + ((student.userId * 3 + subject.id * 7) % 17) * 0.5),
        term: 'نیمسال اول',
        recordedAt: isoDaysFromToday(-subject.id),
      });
      gradeId += 1;
    }
  }

  return {
    users,
    classes,
    students,
    parentStudents: [
      { parentId: 14, studentId: 4 },
      { parentId: 14, studentId: 9 },
      { parentId: 15, studentId: 5 },
      { parentId: 16, studentId: 6 },
      { parentId: 17, studentId: 10 },
      { parentId: 18, studentId: 11 },
      { parentId: 19, studentId: 13 },
    ],
    teacherClasses: [
      { teacherId: 2, classId: 1 },
      { teacherId: 3, classId: 2 },
    ],
    subjects,
    attendance,
    grades,
    homework: [
      {
        id: 1,
        classId: 1,
        className: 'هفتم الف',
        subjectId: 1,
        subjectName: 'ریاضی',
        title: 'تمرین‌های صفحه ۴۵ کتاب',
        dueDate: isoDaysFromToday(1),
      },
      {
        id: 2,
        classId: 1,
        className: 'هفتم الف',
        subjectId: 2,
        subjectName: 'علوم',
        title: 'خلاصه فصل سوم در یک صفحه',
        dueDate: isoDaysFromToday(2),
      },
      {
        id: 3,
        classId: 2,
        className: 'هشتم ب',
        subjectId: 4,
        subjectName: 'زبان انگلیسی',
        title: 'حفظ لغت‌های درس چهارم',
        dueDate: isoDaysFromToday(1),
      },
      {
        id: 4,
        classId: 2,
        className: 'هشتم ب',
        subjectId: 3,
        subjectName: 'فارسی',
        title: 'انشا با موضوع «مدرسه من»',
        dueDate: isoDaysFromToday(3),
      },
    ],
    announcements: [
      {
        id: 1,
        title: 'جلسه اولیا و مربیان',
        body: 'جلسه اولیا و مربیان هفته آینده روز سه‌شنبه ساعت ۱۶ در سالن مدرسه برگزار می‌شود. حضور یکی از والدین کافی است.',
        audience: 'parent',
        createdAt: isoDaysFromToday(-1),
      },
      {
        id: 2,
        title: 'شروع امتحان‌های نیمسال اول',
        body: 'امتحان‌های نیمسال اول از دو هفته دیگر شروع می‌شود. برنامه دقیق امتحان‌ها به‌زودی اعلام می‌شود.',
        audience: 'all',
        createdAt: isoDaysFromToday(-2),
      },
      {
        id: 3,
        title: 'مسابقه کتاب‌خوانی',
        body: 'دانش‌آموزان علاقه‌مند برای شرکت در مسابقه کتاب‌خوانی تا پایان هفته به دفتر مدرسه مراجعه کنند.',
        audience: 'student',
        createdAt: isoDaysFromToday(-4),
      },
    ],
    nextGradeId: gradeId,
    nextAnnouncementId: 4,
    tickets: [],
    nextTicketId: 1,
    nextTicketMessageId: 1,
    nextHomeworkId: 5,
  };
}

let demoDb: DemoDb | null = null;

export function getDemoDb(): DemoDb {
  if (!demoDb) demoDb = buildDemoDb();
  return demoDb;
}
