import { hashPassword } from './auth';
import { isoDaysFromToday } from './http';
import type {
  AnnouncementRow,
  AuditRow,
  AttendanceRow,
  CalendarEventRow,
  GradeRow,
  HomeworkRow,
  ScheduleLessonRow,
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
  teacherSubjects: { teacherId: number; subjectId: number }[];
  subjects: SubjectRow[];
  attendance: AttendanceRow[];
  grades: GradeRow[];
  homework: HomeworkRow[];
  announcements: AnnouncementRow[];
  tickets: TicketRow[];
  calendarEvents: CalendarEventRow[];
  schedule: ScheduleLessonRow[];
  auditLog: AuditRow[];
  nextGradeId: number;
  nextAnnouncementId: number;
  nextHomeworkId: number;
  nextTicketId: number;
  nextTicketMessageId: number;
  nextCalendarEventId: number;
  nextAuditId: number;
}

const faNum = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const STUDENT_NAMES = Array.from({ length: 60 }, (_, i) => `دانش‌آموز ${faNum(i + 1)}`);
const PARENT_NAMES = Array.from({ length: 60 }, (_, i) => `والدین دانش‌آموز ${faNum(i + 1)}`);

const SUBJECT_NAMES = ['ریاضی', 'علوم', 'فارسی', 'زبان انگلیسی', 'مطالعات اجتماعی'];
export const SUBJECT_TEACHERS = [
  { subject: 'ریاضی', name: 'معلم ۱', username: 'moallem1' },
  { subject: 'علوم', name: 'معلم ۲', username: 'moallem2' },
  { subject: 'فارسی', name: 'معلم ۳', username: 'moallem3' },
  { subject: 'زبان انگلیسی', name: 'معلم ۴', username: 'moallem4' },
  { subject: 'مطالعات اجتماعی', name: 'معلم ۵', username: 'moallem5' },
];

function buildDemoDb(): DemoDb {
  const users: User[] = [
    {
      id: 1,
      role: 'principal',
      name: 'مدیر',
      username: 'modir',
      passwordHash: hashPassword('modir123'),
      phone: null,
    },
    ...SUBJECT_TEACHERS.map((teacher, index) => ({
      id: 2 + index,
      role: 'teacher' as const,
      name: teacher.name,
      username: teacher.username,
      passwordHash: hashPassword('moallem123'),
      phone: null,
    })),
  ];

  STUDENT_NAMES.forEach((name, index) => {
    users.push({
      id: 7 + index,
      role: 'student',
      name,
      username: `danesh${index + 1}`,
      passwordHash: hashPassword('123456'),
      phone: null,
    });
  });

  PARENT_NAMES.forEach((name, index) => {
    users.push({
      id: 67 + index,
      role: 'parent',
      name,
      username: null,
      passwordHash: null,
      phone: `0912${String(index + 1).padStart(7, '0')}`,
    });
  });

  const classes: SchoolClass[] = [
    { id: 1, name: 'هفتم الف', gradeLevel: 7 },
    { id: 2, name: 'هشتم ب', gradeLevel: 8 },
  ];

  const students: StudentRow[] = STUDENT_NAMES.map((name, index) => {
    const classId = index < 30 ? 1 : 2;
    return {
      userId: 7 + index,
      name,
      classId,
      className: classes[classId - 1].name,
      studentCode: String(classId * 1000 + (index % 30) + 1),
    };
  });

  const subjects: SubjectRow[] = SUBJECT_NAMES.map((name, index) => ({
    id: index + 1,
    name,
    teacherId: index + 2,
    teacherName: SUBJECT_TEACHERS[index].name,
    teacherUsername: SUBJECT_TEACHERS[index].username,
  }));

  const attendance: AttendanceRow[] = [];
  const schoolOffsets: number[] = [];
  for (let offset = 0; schoolOffsets.length < 60; offset -= 1) {
    const date = new Date(`${isoDaysFromToday(offset)}T00:00:00Z`);
    if (date.getUTCDay() !== 5) schoolOffsets.push(offset);
  }
  schoolOffsets.reverse();
  for (const student of students) {
    for (const offset of schoolOffsets) {
      const roll = Math.abs(Math.sin(student.userId * 127.1 + offset * 311.7) * 10000) % 100;
      const absent = roll >= 95;
      const late = !absent && roll >= 88;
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
  const kinds: [string, number, number][] = [
    ['مستمر نیمسال اول', 1, 40],
    ['امتحان نیمسال اول', 0, 20],
  ];
  for (const student of students) {
    for (const subject of subjects) {
      const base = Math.min(20, 10 + ((student.userId * 3 + subject.id * 7) % 21) * 0.5);
      kinds.forEach(([term, delta, daysAgo], kindIndex) => {
        grades.push({
          id: gradeId,
          studentId: student.userId,
          subjectId: subject.id,
          subjectName: subject.name,
          score: Math.min(
            20,
            Math.max(0, base + delta + ((student.userId + subject.id + kindIndex) % 3) * 0.25),
          ),
          term,
          recordedAt: isoDaysFromToday(-daysAgo),
        });
        gradeId += 1;
      });
    }
  }

  return {
    users,
    classes,
    students,
    parentStudents: STUDENT_NAMES.map((_, index) => ({
      parentId: 67 + index,
      studentId: 7 + index,
    })),
    teacherClasses: SUBJECT_TEACHERS.flatMap((_, index) => [
      { teacherId: index + 2, classId: 1 },
      { teacherId: index + 2, classId: 2 },
    ]),
    teacherSubjects: SUBJECT_TEACHERS.map((_, index) => ({
      teacherId: index + 2,
      subjectId: index + 1,
    })),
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
    calendarEvents: [
      {
        id: 1,
        title: 'جلسه اولیا و مربیان',
        description: 'سالن مدرسه، ساعت ۱۶',
        type: 'meeting',
        date: isoDaysFromToday(3),
        classId: null,
        createdBy: 1,
        createdAt: isoDaysFromToday(-1),
        updatedAt: isoDaysFromToday(-1),
      },
      {
        id: 2,
        title: 'امتحان ریاضی هفتم الف',
        description: 'فصل‌های اول تا سوم',
        type: 'exam',
        date: isoDaysFromToday(7),
        classId: 1,
        createdBy: 1,
        createdAt: isoDaysFromToday(-1),
        updatedAt: isoDaysFromToday(-1),
      },
    ],
    schedule: classes.flatMap((schoolClass, classIndex) =>
      Array.from({ length: 6 }, (_, day) =>
        Array.from({ length: 5 }, (_, p) => ({ day, period: p + 1 }))
          .filter(({ day, period }) => !(day === 5 && period === 5))
          .map(({ day, period }) => {
            const subject = subjects[(day + period + classIndex * 2) % subjects.length];
            return {
              id: classIndex * 100 + day * 10 + period,
              classId: schoolClass.id,
              className: schoolClass.name,
              subjectId: subject.id,
              subjectName: subject.name,
              teacherId: subject.teacherId,
              teacherName: subject.teacherName,
              day,
              period,
            };
          }),
      ).flat(),
    ),
    auditLog: [],
    nextTicketId: 1,
    nextTicketMessageId: 1,
    nextHomeworkId: 5,
    nextCalendarEventId: 3,
    nextAuditId: 1,
  };
}

let demoDb: DemoDb | null = null;

export function getDemoDb(): DemoDb {
  if (!demoDb) demoDb = buildDemoDb();
  return demoDb;
}
