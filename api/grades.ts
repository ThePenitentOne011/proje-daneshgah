/**
 * GET  /api/grades?studentId=
 * POST /api/grades  { studentId, subjectId, score, term? }
 *
 * قانون دسترسی مثل حضور و غیاب است؛ ثبت نمره فقط با معلم و مدیر،
 * و معلم فقط برای دانش‌آموزان کلاس خودش.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readBody, requireAuth, sendError, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();
  const accessible = await store.accessibleStudentIds(auth);

  if (req.method === 'GET') {
    const studentIdParam = req.query.studentId ? Number(req.query.studentId) : null;
    let studentIds = accessible;
    if (studentIdParam) {
      if (!accessible.includes(studentIdParam)) {
        return sendError(res, 403, 'به اطلاعات این دانش‌آموز دسترسی ندارید.');
      }
      studentIds = [studentIdParam];
    }
    const grades = await store.getGrades(studentIds);
    const average =
      grades.length > 0
        ? Math.round((grades.reduce((sum, g) => sum + g.score, 0) / grades.length) * 100) / 100
        : null;
    return sendJson(res, 200, { grades, average });
  }

  if (req.method === 'POST') {
    if (auth.role !== 'teacher' && auth.role !== 'principal') {
      return sendError(res, 403, 'فقط معلم و مدیر می‌توانند نمره ثبت کنند.');
    }
    const body = readBody(req);
    const studentId = Number(body.studentId);
    const subjectId = Number(body.subjectId);
    const score = Number(body.score);
    const term = typeof body.term === 'string' && body.term ? body.term : 'نیمسال اول';
    if (!accessible.includes(studentId)) {
      return sendError(res, 403, 'این دانش‌آموز در کلاس شما نیست.');
    }
    if (!subjectId || Number.isNaN(score) || score < 0 || score > 20) {
      return sendError(res, 400, 'درس و نمره (بین ۰ تا ۲۰) را درست وارد کنید.');
    }
    const grade = await store.addGrade({ studentId, subjectId, score, term, recordedBy: auth.id });
    return sendJson(res, 201, { grade });
  }

  return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
}
