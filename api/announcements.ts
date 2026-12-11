import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, methodGuard, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

const AUDIENCES = ['all', 'principal', 'teacher', 'student', 'parent'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  if (req.method === 'GET') {
    send(res, 200, { announcements: await store.announcements(auth.role) });
    return;
  }

  if (auth.role !== 'teacher' && auth.role !== 'principal') {
    fail(res, 403, 'ثبت اطلاعیه برای معلم و مدیر است.');
    return;
  }
  const body = bodyOf(req);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  const audience = typeof body.audience === 'string' ? body.audience : 'all';
  if (title.length < 3 || text.length < 5) {
    fail(res, 400, 'عنوان و متن اطلاعیه را کامل وارد کنید.');
    return;
  }
  if (!AUDIENCES.includes(audience)) {
    fail(res, 400, 'گروه مخاطب معتبر نیست.');
    return;
  }
  const announcement = await store.addAnnouncement(title, text, audience);
  send(res, 201, { announcement });
}
