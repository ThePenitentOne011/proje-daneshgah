/**
 * GET  /api/attendance?studentId=&date=&from=&to=
 * POST /api/attendance  { date, records: [{ studentId, status, excuseReason? }] }
 *
 * قانون دسترسی: والدین فقط فرزند خودشان، دانش‌آموز فقط خودش،
 * معلم فقط دانش‌آموزان کلاس خودش، مدیر همه. ثبت فقط با معلم و مدیر است.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readBody, requireAuth, sendError, sendJson } from './_lib/http';
import { getStore, type AttendanceInput } from './_lib/store';
import type { AttendanceStatus } from './_lib/types';

const VALID_STATUSES: AttendanceStatus[] = ['present', 'absent', 'late'];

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
    const rows = await store.getAttendance(studentIds, {
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    });
    return sendJson(res, 200, { attendance: rows });
  }

  if (req.method === 'POST') {
    if (auth.role !== 'teacher' && auth.role !== 'principal') {
      return sendError(res, 403, 'فقط معلم و مدیر می‌توانند حضور و غیاب ثبت کنند.');
    }
    const body = readBody(req);
    const date = String(body.date ?? '');
    const rawRecords = Array.isArray(body.records) ? body.records : [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || rawRecords.length === 0) {
      return sendError(res, 400, 'تاریخ و فهرست حضور و غیاب را کامل وارد کنید.');
    }
    const records: AttendanceInput[] = [];
    for (const raw of rawRecords as Array<Record<string, unknown>>) {
      const studentId = Number(raw.studentId);
      const status = raw.status as AttendanceStatus;
      if (!accessible.includes(studentId)) {
        return sendError(res, 403, 'این دانش‌آموز در کلاس شما نیست.');
      }
      if (!VALID_STATUSES.includes(status)) {
        return sendError(res, 400, 'وضعیت حضور و غیاب نامعتبر است.');
      }
      records.push({
        studentId,
        date,
        status,
        excuseReason: typeof raw.excuseReason === 'string' && raw.excuseReason ? raw.excuseReason : null,
      });
    }
    await store.upsertAttendance(records);
    return sendJson(res, 200, { saved: records.length, date });
  }

  return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
}
