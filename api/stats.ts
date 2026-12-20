import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isoDaysFromToday, methodGuard, requireAuth, send, todayIso } from './_lib/http';
import { getStore } from './_lib/store';

// Principal command center aggregate. Kept inside the existing /api/stats
// function so the project stays within Vercel Hobby's 12-function limit.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res, ['principal']);
  if (!auth) return;
  const store = getStore();
  const [counts, classes, students, subjects, directory, grades, announcements] =
    await Promise.all([
      store.counts(), store.classes(), store.students(), store.subjects(),
      store.directory(), store.allGrades(), store.allAnnouncements(),
    ]);
  const today = todayIso();
  const from = isoDaysFromToday(-89);
  const attendance = await store.attendance(students.map((s) => s.userId), from, today);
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
    return { classId: schoolClass.id, className: schoolClass.name, gradeLevel: schoolClass.gradeLevel,
      students: members.length, present, absent, late,
      unrecorded: members.length - present - absent - late,
      rate: members.length ? Math.round(((present + late) / members.length) * 100) : 0 };
  });
  const present = todayRows.filter((row) => row.status === 'present').length;
  send(res, 200, {
    generatedAt: new Date().toISOString(), range: { from, to: today }, counts,
    today: { date: reportDate, present,
      absent: todayRows.filter((row) => row.status === 'absent').length,
      late: todayRows.filter((row) => row.status === 'late').length,
      unrecorded: students.length - todayRows.length,
      rate: students.length ? Math.round(((present + todayRows.filter((row) => row.status === 'late').length) / students.length) * 100) : 0 },
    classStats, classes, students, subjects, directory, attendance, grades, homework, announcements,
  });
}
