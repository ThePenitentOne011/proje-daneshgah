import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  bodyOf,
  fail,
  isIsoDate,
  methodGuard,
  queryString,
  requireAuth,
  send,
  isPositiveId,
} from './_lib/http';
import type { CalendarEventType } from './_lib/types';
import { getStore } from './_lib/store';

const AUDIENCES = ['all', 'principal', 'teacher', 'student', 'parent'];
const EVENT_TYPES: CalendarEventType[] = ['exam', 'meeting', 'holiday', 'occasion'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST', 'DELETE'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  // Calendar events share this function to stay within 12 Vercel functions.
  if (req.query.events !== undefined) {
    if (req.method === 'GET') {
      send(res, 200, { events: await store.calendarEvents() });
      return;
    }
    if (auth.role !== 'principal') {
      fail(res, 403, 'مدیریت رویدادهای تقویم فقط برای مدیر است.');
      return;
    }
    if (req.method === 'DELETE') {
      const id = Number(queryString(req, 'id'));
      if (!isPositiveId(id) || !(await store.deleteCalendarEvent(id, auth.sub))) {
        fail(res, 404, 'رویداد پیدا نشد.');
        return;
      }
      send(res, 200, { deleted: id });
      return;
    }
    const body = bodyOf(req);
    const id = body.id === undefined || body.id === null ? undefined : Number(body.id);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const type = body.type as CalendarEventType;
    const date = typeof body.date === 'string' ? body.date : '';
    const classId =
      body.classId === undefined || body.classId === null || body.classId === ''
        ? null
        : Number(body.classId);
    if (
      (id !== undefined && !isPositiveId(id)) ||
      title.length < 3 ||
      title.length > 120 ||
      description.length > 500 ||
      !EVENT_TYPES.includes(type) ||
      !isIsoDate(date)
    ) {
      fail(res, 400, 'عنوان، نوع و تاریخ رویداد را درست وارد کنید.');
      return;
    }
    if (classId !== null && !(await store.classes()).some((c) => c.id === classId)) {
      fail(res, 400, 'کلاس انتخاب‌شده پیدا نشد.');
      return;
    }
    try {
      const event = await store.saveCalendarEvent(
        { id, title, description, type, date, classId },
        auth.sub,
      );
      send(res, id ? 200 : 201, { event });
    } catch {
      fail(res, 404, 'رویداد پیدا نشد.');
    }
    return;
  }
  if (req.method === 'DELETE') {
    if (auth.role !== 'principal') {
      fail(res, 403, 'حذف اطلاعیه فقط برای مدیر است.');
      return;
    }
    const id = Number(queryString(req, 'id'));
    if (!isPositiveId(id)) {
      fail(res, 400, 'اطلاعیه معتبر نیست.');
      return;
    }
    if (!(await store.deleteAnnouncement(id, auth.sub))) {
      fail(res, 404, 'اطلاعیه پیدا نشد.');
      return;
    }
    send(res, 200, { deleted: id });
    return;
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
    const target = (await store.directory()).find(
      (u) => u.id === targetId && u.role !== 'principal',
    );
    if (!target) {
      fail(res, 400, 'شخص انتخاب‌شده پیدا نشد.');
      return;
    }
  }
  const announcement = await store.addAnnouncement(title, text, audience, auth.sub);
  send(res, 201, { announcement });
}
