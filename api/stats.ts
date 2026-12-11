import type { VercelRequest, VercelResponse } from '@vercel/node';
import { methodGuard, requireAuth, send, todayIso } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res, ['principal']);
  if (!auth) return;
  const store = getStore();
  const counts = await store.counts();
  const classes = await store.classes();
  const students = await store.students();
  const today = todayIso();
  const rows = await store.attendance(
    students.map((student) => student.userId),
    today,
    today,
  );
  const byStudent = new Map(rows.map((row) => [row.studentId, row.status]));

  const classStats = classes.map((schoolClass) => {
    const members = students.filter(
      (student) => student.classId === schoolClass.id,
    );
    const present = members.filter(
      (student) => byStudent.get(student.userId) === 'present',
    ).length;
    const absent = members.filter(
      (student) => byStudent.get(student.userId) === 'absent',
    ).length;
    const late = members.filter(
      (student) => byStudent.get(student.userId) === 'late',
    ).length;
    return {
      classId: schoolClass.id,
      className: schoolClass.name,
      students: members.length,
      present,
      absent,
      late,
      rate: members.length ? Math.round((present / members.length) * 100) : 0,
    };
  });

  const present = rows.filter((row) => row.status === 'present').length;
  send(res, 200, {
    counts,
    today: {
      date: today,
      present,
      absent: rows.filter((row) => row.status === 'absent').length,
      late: rows.filter((row) => row.status === 'late').length,
      rate: students.length ? Math.round((present / students.length) * 100) : 0,
    },
    classStats,
  });
}
