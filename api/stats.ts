import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, isIsoDate, methodGuard, requireAuth, send, todayIso } from './_lib/http';
import type { BackupData } from './_lib/types';
import { getStore } from './_lib/store';

const ROLES = ['principal', 'teacher', 'student', 'parent'];
const EVENT_TYPES = ['exam', 'meeting', 'holiday', 'occasion'];
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown) => Number.isInteger(v) && Number(v) > 0;
const isText = (v: unknown, max = 2000) => typeof v === 'string' && v.length <= max;
function validateBackup(value: unknown): BackupData | null {
  if (!isObj(value) || value.version !== 1 || typeof value.exportedAt !== 'string') return null;
  const keys = [
    'users',
    'classes',
    'subjects',
    'students',
    'teacherClasses',
    'parentStudents',
    'attendance',
    'grades',
    'homework',
    'announcements',
    'calendarEvents',
    'tickets',
    'auditLog',
  ];
  if (value.teacherSubjects !== undefined && !Array.isArray(value.teacherSubjects)) return null;
  if (keys.some((k) => !Array.isArray(value[k]))) return null;
  const b = value as unknown as BackupData;
  if (
    b.users.length > 5000 ||
    b.attendance.length > 100000 ||
    b.grades.length > 50000 ||
    b.tickets.length > 10000
  )
    return null;
  const hasSecret =
    JSON.stringify(value).includes('passwordHash') ||
    JSON.stringify(value).includes('password_hash');
  if (hasSecret) return null;
  if (
    !b.users.every(
      (u) =>
        isId(u.id) &&
        ROLES.includes(u.role) &&
        isText(u.name, 120) &&
        (u.username === null || isText(u.username, 80)) &&
        (u.phone === null || isText(u.phone, 30)),
    )
  )
    return null;
  if (!b.classes.every((c) => isId(c.id) && isText(c.name, 120) && Number.isInteger(c.gradeLevel)))
    return null;
  if (!b.subjects.every((x) => isId(x.id) && isText(x.name, 120))) return null;
  if (!b.students.every((x) => isId(x.userId) && isId(x.classId) && isText(x.studentCode, 40)))
    return null;
  if (!b.teacherClasses.every((x) => isId(x.teacherId) && isId(x.classId))) return null;
  if (b.teacherSubjects && !b.teacherSubjects.every((x) => isId(x.teacherId) && isId(x.subjectId)))
    return null;
  if (
    b.teacherSubjects &&
    (new Set(b.teacherSubjects.map((x) => x.teacherId)).size !== b.teacherSubjects.length ||
      new Set(b.teacherSubjects.map((x) => x.subjectId)).size !== b.teacherSubjects.length)
  )
    return null;
  if (!b.parentStudents.every((x) => isId(x.parentId) && isId(x.studentId))) return null;
  if (
    !b.attendance.every(
      (x) =>
        isId(x.studentId) &&
        isIsoDate(x.date) &&
        ['present', 'absent', 'late'].includes(x.status) &&
        (x.excuseReason === null || isText(x.excuseReason, 300)),
    )
  )
    return null;
  if (
    !b.grades.every(
      (x) =>
        isId(x.id) &&
        isId(x.studentId) &&
        isId(x.subjectId) &&
        Number.isFinite(x.score) &&
        x.score >= 0 &&
        x.score <= 20 &&
        isText(x.term, 80) &&
        (x.recordedBy === null || isId(x.recordedBy)) &&
        isIsoDate(x.recordedAt),
    )
  )
    return null;
  if (
    !b.homework.every(
      (x) =>
        isId(x.id) &&
        isId(x.classId) &&
        isId(x.subjectId) &&
        isText(x.title, 300) &&
        isIsoDate(x.dueDate),
    )
  )
    return null;
  if (
    !b.announcements.every(
      (x) =>
        isId(x.id) &&
        isText(x.title, 200) &&
        isText(x.body, 3000) &&
        isText(x.audience, 80) &&
        isIsoDate(x.createdAt),
    )
  )
    return null;
  if (
    !b.calendarEvents.every(
      (x) =>
        isId(x.id) &&
        isText(x.title, 200) &&
        isText(x.description, 1000) &&
        EVENT_TYPES.includes(x.type) &&
        isIsoDate(x.date) &&
        (x.classId === null || isId(x.classId)),
    )
  )
    return null;
  if (
    !b.tickets.every(
      (x) =>
        isId(x.id) &&
        isId(x.senderId) &&
        isId(x.recipientId) &&
        isText(x.subject, 200) &&
        ['open', 'closed'].includes(x.status) &&
        Array.isArray(x.messages) &&
        x.messages.every(
          (m) =>
            isId(m.id) &&
            isId(m.senderId) &&
            isText(m.body, 4000) &&
            typeof m.createdAt === 'string',
        ),
    )
  )
    return null;
  if (
    !b.auditLog.every(
      (x) =>
        isId(x.id) &&
        (x.actorId === null || isId(x.actorId)) &&
        isText(x.action, 100) &&
        isText(x.entity, 100) &&
        isText(x.details, 4000) &&
        typeof x.createdAt === 'string',
    )
  )
    return null;
  const userIds = new Set(b.users.map((u) => u.id));
  const classIds = new Set(b.classes.map((c) => c.id));
  const subjectIds = new Set(b.subjects.map((x) => x.id));
  if (b.students.some((x) => !userIds.has(x.userId) || !classIds.has(x.classId))) return null;
  if (b.grades.some((x) => !userIds.has(x.studentId) || !subjectIds.has(x.subjectId))) return null;
  if (b.attendance.some((x) => !userIds.has(x.studentId))) return null;
  if (b.teacherSubjects?.some((x) => !userIds.has(x.teacherId) || !subjectIds.has(x.subjectId)))
    return null;
  return b;
}

function jalaliParts(iso: string) {
  const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(`${iso}T12:00:00Z`));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: value('year'), month: value('month'), day: value('day') };
}

function schoolYearStartIso(today: string) {
  const current = jalaliParts(today);
  const startYear = current.month >= 7 ? current.year : current.year - 1;
  // 1 Mehr falls in September of startYear + 621; scan that window instead of
  // assuming a fixed Gregorian date (leap years move it by a day).
  const cursor = new Date(Date.UTC(startYear + 621, 8, 1));
  for (let i = 0; i < 45; i += 1) {
    const iso = cursor.toISOString().slice(0, 10);
    const jalali = jalaliParts(iso);
    if (jalali.year === startYear && jalali.month === 7 && jalali.day === 1) return iso;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return today;
}

// Principal command center aggregate. Kept inside the existing /api/stats
// function so the project stays within Vercel Hobby's 12-function limit.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const auth = requireAuth(req, res, ['principal']);
  if (!auth) return;
  const store = getStore();
  if (req.query.backup !== undefined) {
    if (req.method === 'GET') {
      send(res, 200, { backup: await store.exportBackup() });
      return;
    }
    const body = bodyOf(req);
    if (body.confirm !== 'RESTORE') {
      fail(res, 400, 'برای بازیابی، تأیید نهایی لازم است.');
      return;
    }
    const backup = validateBackup(body.backup);
    if (!backup) {
      fail(res, 400, 'فایل پشتیبان معتبر نیست یا رمز عبور دارد؛ چیزی بازیابی نشد.');
      return;
    }
    try {
      const counts = await store.restoreBackup(backup, auth.sub);
      send(res, 200, { restored: true, counts });
    } catch {
      fail(res, 400, 'بازیابی انجام نشد؛ فایل با داده‌های مدرسه سازگار نیست.');
    }
    return;
  }
  if (req.method !== 'GET') {
    fail(res, 405, 'روش درخواست معتبر نیست.');
    return;
  }
  const [
    counts,
    classes,
    students,
    subjects,
    directory,
    grades,
    announcements,
    calendarEvents,
    auditLog,
  ] = await Promise.all([
    store.counts(),
    store.classes(),
    store.students(),
    store.subjects(),
    store.directory(),
    store.allGrades(),
    store.allAnnouncements(),
    store.calendarEvents(),
    store.auditLog(300),
  ]);
  const today = todayIso();
  const from = schoolYearStartIso(today);
  const attendance = await store.attendance(
    students.map((s) => s.userId),
    from,
    today,
  );
  const homework = await store.homework(classes.map((row) => row.id));
  const schoolDates = [...new Set(attendance.map((row) => row.date))].sort();
  const reportDate = schoolDates[schoolDates.length - 1] ?? today;
  const todayRows = attendance.filter((row) => row.date === reportDate);
  const byStudent = new Map(todayRows.map((row) => [row.studentId, row.status]));
  const classStats = classes.map((schoolClass) => {
    const members = students.filter((student) => student.classId === schoolClass.id);
    const present = members.filter((s) => byStudent.get(s.userId) === 'present').length;
    const absent = members.filter((s) => byStudent.get(s.userId) === 'absent').length;
    const late = members.filter((s) => byStudent.get(s.userId) === 'late').length;
    return {
      classId: schoolClass.id,
      className: schoolClass.name,
      gradeLevel: schoolClass.gradeLevel,
      students: members.length,
      present,
      absent,
      late,
      unrecorded: members.length - present - absent - late,
      rate: members.length ? Math.round(((present + late) / members.length) * 100) : 0,
    };
  });
  const present = todayRows.filter((row) => row.status === 'present').length;
  send(res, 200, {
    generatedAt: new Date().toISOString(),
    range: { from, to: today },
    counts,
    today: {
      date: reportDate,
      present,
      absent: todayRows.filter((row) => row.status === 'absent').length,
      late: todayRows.filter((row) => row.status === 'late').length,
      unrecorded: students.length - todayRows.length,
      rate: students.length
        ? Math.round(
            ((present + todayRows.filter((row) => row.status === 'late').length) /
              students.length) *
              100,
          )
        : 0,
    },
    classStats,
    classes,
    students,
    subjects,
    directory,
    attendance,
    grades,
    homework,
    announcements,
    calendarEvents,
    auditLog,
  });
}
