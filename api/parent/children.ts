/**
 * GET /api/parent/children
 * فرزندان والد واردشده، همراه با وضعیت امروز، آخرین نمره‌ها و تکالیف هر فرزند.
 * فقط والدین به این مسیر دسترسی دارند و فقط فرزند خودشان را می‌بینند.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson, todayIso } from '../_lib/http';
import { getStore } from '../_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;
  if (auth.role !== 'parent') {
    return sendError(res, 403, 'این بخش فقط برای والدین است.');
  }

  const store = getStore();
  const childIds = await store.parentChildIds(auth.id);
  const students = (await store.listStudents()).filter((s) => childIds.includes(s.id));
  const today = todayIso();

  const children = await Promise.all(
    students.map(async (student) => {
      const [todayRows, grades, homework] = await Promise.all([
        store.getAttendance([student.id], { date: today }),
        store.getGrades([student.id]),
        store.getHomework([student.classId]),
      ]);
      const average =
        grades.length > 0
          ? Math.round((grades.reduce((sum, g) => sum + g.score, 0) / grades.length) * 100) / 100
          : null;
      return {
        ...student,
        todayStatus: todayRows[0]?.status ?? null,
        latestGrades: grades.slice(0, 5),
        average,
        homework,
      };
    }),
  );

  sendJson(res, 200, { children, today });
}
