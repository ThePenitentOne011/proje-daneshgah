/**
 * GET /api/homework
 * تکالیف کلاس‌های مرتبط با کاربر:
 * دانش‌آموز تکالیف کلاس خودش، والدین تکالیف کلاس فرزندانشان،
 * معلم تکالیف کلاس خودش و مدیر همه تکالیف را می‌بیند.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;

  const store = getStore();
  let classIds: number[];
  if (auth.role === 'principal') {
    classIds = (await store.listClasses()).map((c) => c.id);
  } else if (auth.role === 'teacher') {
    classIds = await store.teacherClassIds(auth.id);
  } else {
    const accessible = await store.accessibleStudentIds(auth);
    const students = (await store.listStudents()).filter((s) => accessible.includes(s.id));
    classIds = [...new Set(students.map((s) => s.classId))];
  }

  const homework = await store.getHomework(classIds);
  sendJson(res, 200, { homework });
}
