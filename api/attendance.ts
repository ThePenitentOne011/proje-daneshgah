import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  bodyOf,
  fail,
  isIsoDate,
  methodGuard,
  queryString,
  requireAuth,
  send,
  todayIso,
} from './_lib/http';
import { defaultRange, getStore } from './_lib/store';
import type { AttendanceStatus } from './_lib/types';

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'late'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();

  if (req.method === 'GET') {
    const rawStudentId = queryString(req, 'studentId');
    const rawClassId = queryString(req, 'classId');
    const range = defaultRange();
    const from = queryString(req, 'from') || range.from;
    const to = queryString(req, 'to') || range.to;
    if (!isIsoDate(from) || !isIsoDate(to)) {
      fail(res, 400, 'بازه تاریخ معتبر نیست.');
      return;
    }

    let studentIds: number[] = [];
    if (rawStudentId) {
      const studentId = Number(rawStudentId);
      if (!Number.isInteger(studentId) || studentId <= 0) {
        fail(res, 400, 'دانش‌آموز انتخاب‌شده معتبر نیست.');
        return;
      }
      if (!(await store.canAccessStudent(auth.sub, auth.role, studentId))) {
        fail(res, 403, 'به اطلاعات این دانش‌آموز دسترسی ندارید.');
        return;
      }
      studentIds = [studentId];
    } else if (rawClassId) {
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
      } else if (auth.role !== 'principal') {
        fail(res, 403, 'به فهرست کلاس دسترسی ندارید.');
        return;
      }
      studentIds = (await store.students(classId)).map((student) => student.userId);
    } else if (auth.role === 'student') {
      studentIds = [auth.sub];
    } else if (auth.role === 'parent') {
      studentIds = (await store.parentChildren(auth.sub)).map(
        (child) => child.userId,
      );
    } else {
      fail(res, 400, 'دانش‌آموز یا کلاس را انتخاب کنید.');
      return;
    }

    send(res, 200, { attendance: await store.attendance(studentIds, from, to) });
    return;
  }

  if (auth.role !== 'teacher') {
    fail(res, 403, 'ثبت حضور و غیاب فقط کار معلم است.');
    return;
  }
  const body = bodyOf(req);
  const date = typeof body.date === 'string' ? body.date : todayIso();
  if (!isIsoDate(date)) {
    fail(res, 400, 'تاریخ معتبر نیست.');
    return;
  }
  if (date > todayIso()) { fail(res, 400, 'برای تاریخ آینده نمی‌شود حضور ثبت کرد.'); return; }
  if (new Date(`${date}T00:00:00Z`).getUTCDay() === 5) {
    fail(res, 400, 'جمعه‌ها مدرسه تعطیل است و حضور ثبت نمی‌شود.'); return;
  }
  const records = Array.isArray(body.records) ? body.records : [];
  if (records.length === 0) {
    fail(res, 400, 'هیچ رکوردی برای ذخیره فرستاده نشده است.');
    return;
  }
  const clean: { studentId: number; status: AttendanceStatus }[] = [];
  for (const item of records) {
    const record = item as Record<string, unknown>;
    const studentId = Number(record.studentId);
    const status = record.status as AttendanceStatus;
    if (!Number.isInteger(studentId) || !STATUSES.includes(status)) {
      fail(res, 400, 'یکی از رکوردهای حضور و غیاب معتبر نیست.');
      return;
    }
    if (!(await store.canAccessStudent(auth.sub, auth.role, studentId))) {
      fail(res, 403, 'به یکی از دانش‌آموزان این فهرست دسترسی ندارید.');
      return;
    }
    clean.push({ studentId, status });
  }
  await store.saveAttendance(date, clean, auth.sub);
  send(res, 200, { saved: clean.length, date });
}
