/**
 * داده نمونه داخلی (حالت دمو).
 *
 * وقتی متغیر محیطی DATABASE_URL تنظیم نشده باشد، API از همین داده‌ها استفاده می‌کند
 * تا سایت بلافاصله بعد از دیپلوی روی Vercel کار کند. به محض وصل شدن Neon،
 * همان حساب‌های نمونه از جدول‌های دیتابیس خوانده می‌شوند (db/seed.sql).
 *
 * تاریخ‌های حضور و غیاب نسبت به «امروز» ساخته می‌شوند تا کارت وضعیت امروز
 * والدین در روز ارائه هم درست کار کند.
 */
import { hashPassword } from './auth';
import type {
  AnnouncementRow,
  AttendanceRow,
  ClassRow,
  GradeRow,
  HomeworkRow,
  StudentInfo,
  SubjectRow,
  UserRow,
} from './types';

function isoDaysFromNow(offset: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

/** هش رمزهای نمونه با نمک ثابت، تا در هر اجرا یکسان باشند. */
function demoHash(plain: string, salt: string): string {
  return hashPassword(plain, Buffer.from(salt.padEnd(16, '0')).toString('hex'));
}

export const demoUsers: UserRow[] = [
  { id: 1, role: 'principal', name: 'مریم رضایی', username: 'modir', passwordHash: demoHash('modir123', 'principal'), phone: null },
  { id: 2, role: 'teacher', name: 'علی محمدی', username: 'moallem1', passwordHash: demoHash('moallem123', 'teacher1'), phone: null },
  { id: 3, role: 'teacher', name: 'سارا کریمی', username: 'moallem2', passwordHash: demoHash('moallem123', 'teacher2'), phone: null },
  // دانش‌آموزان کلاس هفتم الف
  { id: 4, role: 'student', name: 'امیر حسینی', username: 'danesh1', passwordHash: demoHash('123456', 'student1'), phone: null },
  { id: 5, role: 'student', name: 'زهرا احمدی', username: 'danesh2', passwordHash: demoHash('123456', 'student2'), phone: null },
  { id: 6, role: 'student', name: 'محمد رضایی', username: 'danesh3', passwordHash: demoHash('123456', 'student3'), phone: null },
  { id: 7, role: 'student', name: 'فاطمه موسوی', username: 'danesh4', passwordHash: demoHash('123456', 'student4'), phone: null },
  { id: 8, role: 'student', name: 'علی نجفی', username: 'danesh5', passwordHash: demoHash('123456', 'student5'), phone: null },
  // دانش‌آموزان کلاس هشتم ب
  { id: 9, role: 'student', name: 'سارا حسینی', username: 'danesh6', passwordHash: demoHash('123456', 'student6'), phone: null },
  { id: 10, role: 'student', name: 'رضا کریمی', username: 'danesh7', passwordHash: demoHash('123456', 'student7'), phone: null },
  { id: 11, role: 'student', name: 'مریم صادقی', username: 'danesh8', passwordHash: demoHash('123456', 'student8'), phone: null },
  { id: 12, role: 'student', name: 'حسین عزیزی', username: 'danesh9', passwordHash: demoHash('123456', 'student9'), phone: null },
  { id: 13, role: 'student', name: 'نگار جلالی', username: 'danesh10', passwordHash: demoHash('123456', 'studentX'), phone: null },
  // والدین (ورود با شماره موبایل و کد یک‌بارمصرف)
  { id: 14, role: 'parent', name: 'حسن حسینی', username: null, passwordHash: null, phone: '09120000001' },
  { id: 15, role: 'parent', name: 'زهره احمدی', username: null, passwordHash: null, phone: '09120000002' },
  { id: 16, role: 'parent', name: 'کریم رضایی', username: null, passwordHash: null, phone: '09120000003' },
  { id: 17, role: 'parent', name: 'لیلا کریمی', username: null, passwordHash: null, phone: '09120000004' },
  { id: 18, role: 'parent', name: 'مهدی صادقی', username: null, passwordHash: null, phone: '09120000005' },
  { id: 19, role: 'parent', name: 'نسرین جلالی', username: null, passwordHash: null, phone: '09120000006' },
];

export const demoClasses: ClassRow[] = [
  { id: 1, name: 'هفتم الف', gradeLevel: 7 },
  { id: 2, name: 'هشتم ب', gradeLevel: 8 },
];

/** معلم هر کلاس: معلم ۲ ← هفتم الف، معلم ۳ ← هشتم ب */
export const demoTeacherClasses: Array<{ teacherId: number; classId: number }> = [
  { teacherId: 2, classId: 1 },
  { teacherId: 3, classId: 2 },
];

export const demoStudents: StudentInfo[] = [
  { id: 4, name: 'امیر حسینی', classId: 1, className: 'هفتم الف', studentCode: '1001' },
  { id: 5, name: 'زهرا احمدی', classId: 1, className: 'هفتم الف', studentCode: '1002' },
  { id: 6, name: 'محمد رضایی', classId: 1, className: 'هفتم الف', studentCode: '1003' },
  { id: 7, name: 'فاطمه موسوی', classId: 1, className: 'هفتم الف', studentCode: '1004' },
  { id: 8, name: 'علی نجفی', classId: 1, className: 'هفتم الف', studentCode: '1005' },
  { id: 9, name: 'سارا حسینی', classId: 2, className: 'هشتم ب', studentCode: '2001' },
  { id: 10, name: 'رضا کریمی', classId: 2, className: 'هشتم ب', studentCode: '2002' },
  { id: 11, name: 'مریم صادقی', classId: 2, className: 'هشتم ب', studentCode: '2003' },
  { id: 12, name: 'حسین عزیزی', classId: 2, className: 'هشتم ب', studentCode: '2004' },
  { id: 13, name: 'نگار جلالی', classId: 2, className: 'هشتم ب', studentCode: '2005' },
];

/** والد ۱۴ دو فرزند دارد (امیر و سارا) تا جابه‌جایی بین فرزندان دیده شود. */
export const demoParentStudents: Array<{ parentId: number; studentId: number }> = [
  { parentId: 14, studentId: 4 },
  { parentId: 14, studentId: 9 },
  { parentId: 15, studentId: 5 },
  { parentId: 16, studentId: 6 },
  { parentId: 17, studentId: 10 },
  { parentId: 18, studentId: 11 },
  { parentId: 19, studentId: 13 },
];

export const demoSubjects: SubjectRow[] = [
  { id: 1, name: 'ریاضی' },
  { id: 2, name: 'علوم' },
  { id: 3, name: 'فارسی' },
  { id: 4, name: 'زبان انگلیسی' },
  { id: 5, name: 'مطالعات اجتماعی' },
];

function buildAttendance(): AttendanceRow[] {
  const rows: AttendanceRow[] = [];
  let id = 1;
  // الگوی ثابت برای هر دانش‌آموز در ۷ روز گذشته تا امروز (۰ = امروز)
  const patterns: Record<number, string[]> = {
    4: ['present', 'present', 'present', 'late', 'present', 'present', 'present'],
    5: ['present', 'absent', 'present', 'present', 'present', 'late', 'present'],
    6: ['present', 'present', 'late', 'present', 'absent', 'present', 'late'],
    7: ['present', 'present', 'present', 'present', 'present', 'present', 'present'],
    8: ['absent', 'present', 'present', 'absent', 'present', 'present', 'absent'],
    9: ['present', 'present', 'present', 'present', 'late', 'present', 'absent'],
    10: ['present', 'late', 'present', 'present', 'present', 'absent', 'present'],
    11: ['present', 'present', 'absent', 'present', 'present', 'present', 'present'],
    12: ['late', 'present', 'present', 'late', 'present', 'late', 'present'],
    13: ['present', 'present', 'present', 'absent', 'present', 'present', 'present'],
  };
  for (const student of demoStudents) {
    const pattern = patterns[student.id];
    for (let offset = -6; offset <= 0; offset++) {
      const status = pattern[offset + 6] as AttendanceRow['status'];
      rows.push({
        id: id++,
        studentId: student.id,
        studentName: student.name,
        date: isoDaysFromNow(offset),
        status,
        excuseReason: status === 'absent' && offset < 0 ? 'بیماری' : null,
      });
    }
  }
  return rows;
}

export const demoAttendance: AttendanceRow[] = buildAttendance();

function buildGrades(): GradeRow[] {
  const rows: GradeRow[] = [];
  let id = 1;
  // نمره‌های هر دانش‌آموز در پنج درس (از ۲۰)
  const scores: Record<number, number[]> = {
    4: [18.5, 17, 19, 16.5, 18],
    5: [19.5, 18.5, 20, 18, 19],
    6: [14, 15.5, 16, 13.5, 15],
    7: [17, 18, 18.5, 17.5, 18],
    8: [12.5, 13, 14.5, 12, 13.5],
    9: [19, 18, 19.5, 17.5, 18.5],
    10: [15.5, 16, 15, 14.5, 16.5],
    11: [18, 19, 17.5, 18.5, 17],
    12: [13.5, 14, 15, 13, 14.5],
    13: [17.5, 16.5, 18, 19, 17],
  };
  for (const student of demoStudents) {
    const teacherId = student.classId === 1 ? 2 : 3;
    demoSubjects.forEach((subject, index) => {
      rows.push({
        id: id++,
        studentId: student.id,
        studentName: student.name,
        subjectId: subject.id,
        subjectName: subject.name,
        score: scores[student.id][index],
        term: 'نیمسال اول',
        recordedBy: teacherId,
        recordedAt: isoDaysFromNow(-3 - index),
      });
    });
  }
  return rows;
}

export const demoGrades: GradeRow[] = buildGrades();

export const demoHomework: HomeworkRow[] = [
  { id: 1, classId: 1, className: 'هفتم الف', subjectName: 'ریاضی', title: 'تمرین‌های صفحه ۴۵ کتاب', dueDate: isoDaysFromNow(1) },
  { id: 2, classId: 1, className: 'هفتم الف', subjectName: 'علوم', title: 'خلاصه فصل سوم در یک صفحه', dueDate: isoDaysFromNow(2) },
  { id: 3, classId: 2, className: 'هشتم ب', subjectName: 'زبان انگلیسی', title: 'حفظ لغت‌های درس چهارم', dueDate: isoDaysFromNow(1) },
  { id: 4, classId: 2, className: 'هشتم ب', subjectName: 'فارسی', title: 'انشا با موضوع «مدرسه من»', dueDate: isoDaysFromNow(3) },
];

export const demoAnnouncements: AnnouncementRow[] = [
  {
    id: 1,
    title: 'جلسه اولیا و مربیان',
    body: 'جلسه اولیا و مربیان هفته آینده روز سه‌شنبه ساعت ۱۶ در سالن مدرسه برگزار می‌شود. حضور یکی از والدین کافی است.',
    audience: 'parent',
    createdAt: isoDaysFromNow(-1),
  },
  {
    id: 2,
    title: 'شروع امتحان‌های نیمسال اول',
    body: 'امتحان‌های نیمسال اول از دو هفته دیگر شروع می‌شود. برنامه دقیق امتحان‌ها به‌زودی اعلام می‌شود.',
    audience: 'all',
    createdAt: isoDaysFromNow(-2),
  },
  {
    id: 3,
    title: 'مسابقه کتاب‌خوانی',
    body: 'دانش‌آموزان علاقه‌مند برای شرکت در مسابقه کتاب‌خوانی تا پایان هفته به دفتر مدرسه مراجعه کنند.',
    audience: 'student',
    createdAt: isoDaysFromNow(-4),
  },
];
