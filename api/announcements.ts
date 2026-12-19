import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, methodGuard, queryString, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

const AUDIENCES = ['all', 'principal', 'teacher', 'student', 'parent'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST', 'DELETE'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  if (req.method === 'DELETE') {
    if (auth.role !== 'principal') { fail(res, 403, 'حذف اطلاعیه فقط برای مدیر است.'); return; }
    const id = Number(queryString(req, 'id'));
    if (!Number.isInteger(id) || id <= 0) { fail(res, 400, 'اطلاعیه معتبر نیست.'); return; }
    if (!(await store.deleteAnnouncement(id))) { fail(res, 404, 'اطلاعیه پیدا نشد.'); return; }
    send(res, 200, { deleted: id }); return;
  }
  if (req.method === 'GET') {
    send(res, 200, { announcements: await store.announcements(auth.role, auth.sub) });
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
  const personalMatch = /^user:(\d+)$/.exec(audience);
  if (!AUDIENCES.includes(audience) && !personalMatch) {
    fail(res, 400, 'گروه مخاطب معتبر نیست.');
    return;
  }
  if (personalMatch) {
    if (auth.role !== 'principal') {
      fail(res, 403, 'اطلاعیه شخصی فقط برای مدیر است.');
      return;
    }
    const targetId = Number(personalMatch[1]);
    const target = (await store.directory()).find((u) => u.id === targetId && u.role !== 'principal');
    if (!target) {
      fail(res, 400, 'شخص انتخاب‌شده پیدا نشد.');
      return;
    }
  }
  const announcement = await store.addAnnouncement(title, text, audience);
  send(res, 201, { announcement });
}
