import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  bodyOf,
  fail,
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

  if (req.method === 'GET') {
    const raw = queryString(req, 'studentId');
    const studentId = raw ? Number(raw) : auth.role === 'student' ? auth.sub : NaN;
    if (!isPositiveId(studentId)) {
      fail(res, 400, 'دانش‌آموز انتخاب‌شده معتبر نیست.');
      return;
    }
    if (!(await store.canAccessStudent(auth.sub, auth.role, studentId))) {
      fail(res, 403, 'به نمره‌های این دانش‌آموز دسترسی ندارید.');
      return;
    }
    send(res, 200, { grades: await store.grades(studentId) });
    return;
  }

  if (auth.role !== 'teacher' && auth.role !== 'principal') {
    fail(res, 403, 'ثبت نمره برای معلم و مدیر است.');
    return;
  }
  const body = bodyOf(req);
  const studentId = Number(body.studentId);
  const subjectId = Number(body.subjectId);
  const score = Number(body.score);
  const term = typeof body.term === 'string' ? body.term : 'مستمر نیمسال اول';
  const allowedTerms = [
    'مستمر نیمسال اول',
    'امتحان نیمسال اول',
    'مستمر نیمسال دوم',
    'امتحان نیمسال دوم',
  ];
  if (!Number.isInteger(studentId) || !Number.isInteger(subjectId)) {
    fail(res, 400, 'دانش‌آموز و درس را انتخاب کنید.');
    return;
  }
  if (
    !Number.isFinite(score) ||
    score < 0 ||
    score > 20 ||
    Math.abs(score * 4 - Math.round(score * 4)) > 1e-9
  ) {
    fail(res, 400, 'نمره باید بین ۰ تا ۲۰ و با گام ۰٫۲۵ باشد.');
    return;
  }
  if (!allowedTerms.includes(term)) {
    fail(res, 400, 'نوع نمره معتبر نیست.');
    return;
  }
  if (!(await store.canAccessStudent(auth.sub, auth.role, studentId))) {
    fail(res, 403, 'به این دانش‌آموز دسترسی ندارید.');
    return;
  }
  const subjects = await store.subjects();
  if (auth.role === 'teacher' && !(await store.teacherSubjectIds(auth.sub)).includes(subjectId)) {
    fail(res, 403, 'فقط برای درس خودتان می‌توانید نمره ثبت کنید.');
    return;
  }
  if (!subjects.some((subject) => subject.id === subjectId)) {
    fail(res, 400, 'درس انتخاب‌شده معتبر نیست.');
    return;
  }
  const grade = await store.addGrade(studentId, subjectId, score, auth.sub, term);
  send(res, 201, { grade });
}
