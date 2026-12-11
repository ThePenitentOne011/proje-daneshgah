/**
 * GET /api/me
 * پروفایل کاربر واردشده و اطلاعات تکمیلی نقش او
 * (کلاس‌های معلم، کلاس دانش‌آموز، فرزندان والدین).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;

  const store = getStore();
  const user = await store.findUserById(auth.id);
  if (!user) return sendError(res, 404, 'کاربر پیدا نشد.');

  const extra: Record<string, unknown> = {};
  if (user.role === 'teacher') {
    const classIds = await store.teacherClassIds(user.id);
    extra.classes = (await store.listClasses()).filter((c) => classIds.includes(c.id));
  } else if (user.role === 'student') {
    const students = await store.listStudents();
    extra.student = students.find((s) => s.id === user.id) ?? null;
  } else if (user.role === 'parent') {
    const childIds = await store.parentChildIds(user.id);
    extra.children = (await store.listStudents()).filter((s) => childIds.includes(s.id));
  }

  sendJson(res, 200, {
    user: { id: user.id, role: user.role, name: user.name, phone: user.phone },
    mode: store.mode,
    ...extra,
  });
}
