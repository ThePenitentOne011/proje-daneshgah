import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, methodGuard, queryString, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

function normalizePhone(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  let phone = String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\s()-]/g, '');
  if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith('0098')) phone = `0${phone.slice(4)}`;
  else if (/^9\d{9}$/.test(phone)) phone = `0${phone}`;
  return phone;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const store = getStore();

  // Parent phone edit piggybacks on this function (Vercel 12-function cap).
  if (req.method === 'POST') {
    if (queryString(req, 'parentPhone') !== '1') {
      fail(res, 404, 'درخواست معتبر نیست.');
      return;
    }
    const auth = requireAuth(req, res, ['principal']);
    if (!auth) return;
    const body = bodyOf(req);
    const parentId = Number(body.parentId);
    if (!Number.isInteger(parentId) || parentId <= 0) {
      fail(res, 400, 'والدین انتخاب‌شده معتبر نیست.');
      return;
    }
    const phone = normalizePhone(body.phone);
    if (!/^09\d{9}$/.test(phone)) {
      fail(res, 400, 'شماره موبایل معتبر نیست؛ باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }
    const result = await store.updateParentPhone(parentId, phone, auth.sub);
    if (result === 'not-found') {
      fail(res, 404, 'این والدین در سامانه پیدا نشد.');
      return;
    }
    if (result === 'duplicate') {
      fail(res, 409, 'این شماره قبلاً برای کاربر دیگری ثبت شده است.');
      return;
    }
    send(res, 200, { ok: true, parentId, phone });
    return;
  }

  const auth = requireAuth(req, res, ['principal', 'teacher']);
  if (!auth) return;
  const rawClassId = queryString(req, 'classId');
  const classId = rawClassId ? Number(rawClassId) : undefined;
  if (classId !== undefined && (!Number.isInteger(classId) || classId <= 0)) {
    fail(res, 400, 'کلاس انتخاب‌شده معتبر نیست.');
    return;
  }
  if (auth.role === 'teacher') {
    const own = await store.teacherClassIds(auth.sub);
    if (classId !== undefined && !own.includes(classId)) {
      fail(res, 403, 'این کلاس برای شما ثبت نشده است.');
      return;
    }
    const lists = await Promise.all(own.map((id) => store.students(id)));
    send(res, 200, {
      students: lists.flat().filter(
        (student) => classId === undefined || student.classId === classId,
      ),
    });
    return;
  }
  send(res, 200, { students: await store.students(classId) });
}
