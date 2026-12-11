/**
 * GET  /api/announcements
 * POST /api/announcements  { title, body, audience? }
 * هر نقش فقط اطلاعیه‌های همگانی و اطلاعیه‌های مخصوص خودش را می‌بیند.
 * ثبت اطلاعیه با مدیر و معلم است.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readBody, requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';
import type { Role } from './_lib/types';

const AUDIENCES = ['all', 'principal', 'teacher', 'student', 'parent'];

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  if (req.method === 'GET') {
    const announcements = await store.getAnnouncements(auth.role);
    return sendJson(res, 200, { announcements });
  }

  if (req.method === 'POST') {
    if (auth.role !== 'principal' && auth.role !== 'teacher') {
      return sendError(res, 403, 'فقط مدیر و معلم می‌توانند اطلاعیه ثبت کنند.');
    }
    const body = readBody(req);
    const title = String(body.title ?? '').trim();
    const text = String(body.body ?? '').trim();
    const audience = AUDIENCES.includes(String(body.audience))
      ? (String(body.audience) as 'all' | Role)
      : 'all';
    if (!title || !text) return sendError(res, 400, 'عنوان و متن اطلاعیه را وارد کنید.');
    const announcement = await store.addAnnouncement({ title, body: text, audience });
    return sendJson(res, 201, { announcement });
  }

  return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
}
