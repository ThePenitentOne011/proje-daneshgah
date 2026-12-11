/**
 * POST /api/auth/otp
 * ورود والدین با شماره موبایل و کد یک‌بارمصرف.
 *
 * پیامک واقعی رایگان نیست، پس در فاز اول کد شبیه‌سازی می‌شود و در پاسخ
 * برگردانده می‌شود تا روی صفحه نشان داده شود (برای ارائه دانشگاه).
 * کد داخل یک توکن کوتاه‌مدت امضاشده نگه داشته می‌شود تا بدون دیتابیس
 * و در محیط Serverless هم قابل بررسی باشد.
 *
 * بدنه درخواست کد:   { phone }
 * بدنه بررسی کد:     { phone, code, otpToken }
 */
import { createHash, randomInt } from 'crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueSessionToken, signJwt, verifyJwt } from '../_lib/auth';
import { readBody, sendError, sendJson } from '../_lib/http';
import { getStore } from '../_lib/store';

function codeHash(phone: string, code: string): string {
  return createHash('sha256').update(`${phone}:${code}`).digest('hex');
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const body = readBody(req);
  const phone = String(body.phone ?? '').trim();
  if (!/^09\d{9}$/.test(phone)) {
    return sendError(res, 400, 'شماره موبایل را درست وارد کنید؛ مثل 09120000001');
  }

  const store = getStore();
  const parent = await store.findUserByPhone(phone);
  if (!parent) return sendError(res, 404, 'والدی با این شماره موبایل پیدا نشد.');

  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const otpToken = typeof body.otpToken === 'string' ? body.otpToken : '';

  // مرحله اول: ساخت کد
  if (!code) {
    const demoCode = String(randomInt(1000, 10000));
    const token = signJwt(
      { purpose: 'otp', phone, codeHash: codeHash(phone, demoCode) },
      5 * 60,
    );
    return sendJson(res, 200, {
      otpToken: token,
      // فقط برای ارائه: در نسخه واقعی این کد با پیامک ارسال می‌شود.
      demoCode,
      message: 'کد ورود ساخته شد (شبیه‌سازی پیامک برای ارائه).',
    });
  }

  // مرحله دوم: بررسی کد
  const payload = otpToken ? verifyJwt(otpToken) : null;
  if (
    !payload ||
    payload.purpose !== 'otp' ||
    payload.phone !== phone ||
    payload.codeHash !== codeHash(phone, code)
  ) {
    return sendError(res, 401, 'کد ورود اشتباه است یا منقضی شده است.');
  }

  sendJson(res, 200, {
    token: issueSessionToken(parent),
    user: { id: parent.id, role: parent.role, name: parent.name },
    mode: store.mode,
  });
}
