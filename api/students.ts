import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fail, methodGuard, queryString, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res, ['principal', 'teacher']);
  if (!auth) return;
  const store = getStore();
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
