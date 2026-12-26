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
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  if (req.method === 'POST') {
    if (auth.role !== 'principal' && auth.role !== 'teacher') {
      fail(res, 403, 'ثبت تکلیف برای مدیر و معلم است.');
      return;
    }
    const body = bodyOf(req);
    const classId = Number(body.classId);
    const subjectId = Number(body.subjectId);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate : '';
    if (
      !Number.isInteger(classId) ||
      !Number.isInteger(subjectId) ||
      title.length < 3 ||
      !isIsoDate(dueDate)
    ) {
      fail(res, 400, 'کلاس، درس، عنوان و تاریخ تحویل را کامل وارد کنید.');
      return;
    }
    if (auth.role === 'teacher' && !(await store.teacherClassIds(auth.sub)).includes(classId)) {
      fail(res, 403, 'این کلاس برای شما ثبت نشده است.');
      return;
    }
    if (auth.role === 'teacher' && !(await store.teacherSubjectIds(auth.sub)).includes(subjectId)) {
      fail(res, 403, 'فقط برای درس خودتان می‌توانید تکلیف ثبت کنید.');
      return;
    }
    const [classes, subjects] = await Promise.all([store.classes(), store.subjects()]);
    if (!classes.some((c) => c.id === classId) || !subjects.some((x) => x.id === subjectId)) {
      fail(res, 400, 'کلاس یا درس انتخاب‌شده معتبر نیست.');
      return;
    }
    send(res, 201, { homework: await store.addHomework(classId, subjectId, title, dueDate) });
    return;
  }
  const rawClassId = queryString(req, 'classId');
  if (rawClassId) {
    const classId = Number(rawClassId);
    if (!isPositiveId(classId)) {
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
    const rows = await store.homework([classId]);
    const ownSubjects = auth.role === 'teacher' ? await store.teacherSubjectIds(auth.sub) : null;
    send(res, 200, {
      homework: ownSubjects ? rows.filter((row) => ownSubjects.includes(row.subjectId)) : rows,
    });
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
    const ownSubjects = await store.teacherSubjectIds(auth.sub);
    send(res, 200, {
      homework: (await store.homework(own)).filter((row) => ownSubjects.includes(row.subjectId)),
    });
    return;
  }
  const classes = await store.classes();
  send(res, 200, {
    homework: await store.homework(classes.map((row) => row.id)),
  });
}
