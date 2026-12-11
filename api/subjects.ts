/**
 * GET /api/subjects — فهرست درس‌ها (برای فرم ثبت نمره معلم).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const auth = requireAuth(req, res);
  if (!auth) return;
  const subjects = await getStore().listSubjects();
  sendJson(res, 200, { subjects });
}
