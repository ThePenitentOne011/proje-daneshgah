/**
 * GET /api/stats
 * آمار کلی داشبورد مدیر: تعدادها و خلاصه حضور و غیاب امروز.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson, todayIso } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;
  if (auth.role !== 'principal') {
    return sendError(res, 403, 'آمار کلی فقط برای مدیر است.');
  }

  const store = getStore();
  const [counts, allStudentIds] = await Promise.all([
    store.counts(),
    store.accessibleStudentIds(auth),
  ]);
  const todayRows = await store.getAttendance(allStudentIds, { date: todayIso() });
  const today = {
    present: todayRows.filter((r) => r.status === 'present').length,
    absent: todayRows.filter((r) => r.status === 'absent').length,
    late: todayRows.filter((r) => r.status === 'late').length,
  };

  sendJson(res, 200, { counts, today, mode: store.mode });
}
