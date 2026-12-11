/**
 * GET /api/classes
 * مدیر همه کلاس‌ها را می‌بیند؛ معلم فقط کلاس‌های خودش را.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;

  const store = getStore();
  const all = await store.listClasses();
  if (auth.role === 'teacher') {
    const ownIds = await store.teacherClassIds(auth.id);
    return sendJson(res, 200, { classes: all.filter((c) => ownIds.includes(c.id)) });
  }
  if (auth.role === 'principal') return sendJson(res, 200, { classes: all });
  return sendError(res, 403, 'به فهرست کلاس‌ها دسترسی ندارید.');
}
