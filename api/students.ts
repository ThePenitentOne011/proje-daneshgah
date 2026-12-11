/**
 * GET /api/students?classId=
 * مدیر همه دانش‌آموزان و معلم فقط دانش‌آموزان کلاس خودش را می‌بیند.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;
  if (auth.role !== 'principal' && auth.role !== 'teacher') {
    return sendError(res, 403, 'به فهرست دانش‌آموزان دسترسی ندارید.');
  }

  const store = getStore();
  const classIdParam = req.query.classId ? Number(req.query.classId) : null;

  if (auth.role === 'teacher') {
    const ownClassIds = await store.teacherClassIds(auth.id);
    if (classIdParam && !ownClassIds.includes(classIdParam)) {
      return sendError(res, 403, 'این کلاس برای شما نیست.');
    }
    const students = await store.listStudents(classIdParam ? [classIdParam] : ownClassIds);
    return sendJson(res, 200, { students });
  }

  const students = await store.listStudents(classIdParam ? [classIdParam] : undefined);
  return sendJson(res, 200, { students });
}
