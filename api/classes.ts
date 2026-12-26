import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, methodGuard, requireAuth, send, isPositiveId } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  // Weekly schedule shares this function to stay within 12 Vercel functions.
  if (req.query.schedule !== undefined) {
    if (req.method === 'GET') {
      const [lessons, classes, subjects] = await Promise.all([
        store.schedule(),
        store.classes(),
        store.subjects(),
      ]);
      send(res, 200, { lessons, classes, subjects });
      return;
    }
    if (auth.role !== 'principal') {
      fail(res, 403, 'ویرایش برنامه هفتگی فقط برای مدیر است.');
      return;
    }
    const body = bodyOf(req);
    const raw = Array.isArray(body.lessons) ? body.lessons : null;
    if (!raw || raw.length > 500) {
      fail(res, 400, 'برنامه هفتگی معتبر نیست.');
      return;
    }
    const lessons: { id: number; day: number; period: number }[] = [];
    for (const item of raw as Record<string, unknown>[]) {
      const id = Number(item?.id),
        day = Number(item?.day),
        period = Number(item?.period);
      if (
        !isPositiveId(id) ||
        !Number.isInteger(day) ||
        day < 0 ||
        day > 5 ||
        !Number.isInteger(period) ||
        period < 1 ||
        period > 6
      ) {
        fail(res, 400, 'روز یا زنگ یکی از درس‌ها معتبر نیست.');
        return;
      }
      lessons.push({ id, day, period });
    }
    try {
      send(res, 200, { lessons: await store.saveSchedule(lessons, auth.sub) });
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.startsWith('schedule-conflict:')) {
        fail(res, 409, 'تداخل در برنامه: ' + message.slice('schedule-conflict:'.length));
      } else {
        fail(res, 404, 'یکی از درس‌های برنامه پیدا نشد.');
      }
    }
    return;
  }

  if (req.method !== 'GET') {
    fail(res, 405, 'روش مجاز نیست.');
    return;
  }
  const all = await store.classes();
  if (auth.role === 'teacher') {
    const ids = await store.teacherClassIds(auth.sub);
    send(res, 200, { classes: all.filter((row) => ids.includes(row.id)) });
    return;
  }
  send(res, 200, { classes: all });
}
