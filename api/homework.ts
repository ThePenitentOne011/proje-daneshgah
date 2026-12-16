import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fail, methodGuard, queryString, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  const rawClassId = queryString(req, 'classId');
  if (rawClassId) {
    const classId = Number(rawClassId);
    if (!Number.isInteger(classId) || classId <= 0) {
      fail(res, 400, 'کلاس انتخاب‌شده معتبر نیست.');
      return;
    }
    if (auth.role === 'teacher') {
      const own = await store.teacherClassIds(auth.sub);
      if (!own.includes(classId)) {
        fail(res, 403, 'این کلاس برای شما ثبت نشده است.');
        return;
      }
    } else if (auth.role === 'student') {
      const student = await store.studentById(auth.sub);
      if (!student || student.classId !== classId) {
        fail(res, 403, 'به تکلیف‌های این کلاس دسترسی ندارید.');
        return;
      }
    } else if (auth.role === 'parent') {
      const children = await store.parentChildren(auth.sub);
      if (!children.some((child) => child.classId === classId)) {
        fail(res, 403, 'به تکلیف‌های این کلاس دسترسی ندارید.');
        return;
      }
    }
    send(res, 200, { homework: await store.homework([classId]) });
    return;
  }

  if (auth.role === 'student') {
    const student = await store.studentById(auth.sub);
    send(res, 200, {
      homework: student ? await store.homework([student.classId]) : [],
    });
    return;
  }
  if (auth.role === 'parent') {
    const children = await store.parentChildren(auth.sub);
    const classIds = [...new Set(children.map((child) => child.classId))];
    send(res, 200, { homework: await store.homework(classIds) });
    return;
  }
  if (auth.role === 'teacher') {
    const own = await store.teacherClassIds(auth.sub);
    send(res, 200, { homework: await store.homework(own) });
    return;
  }
  const classes = await store.classes();
  send(res, 200, {
    homework: await store.homework(classes.map((row) => row.id)),
  });
}
