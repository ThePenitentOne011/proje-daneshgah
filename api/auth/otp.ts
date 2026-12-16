import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueOtp, issueToken, verifyCaptcha, verifyOtp } from '../_lib/auth';
import { bodyOf, fail, methodGuard, send } from '../_lib/http';
import { getStore } from '../_lib/store';
import { toPublicUser } from '../_lib/types';

function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\s-]/g, '');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['POST'])) return;
  const body = bodyOf(req);
  const phone = normalizePhone(body.phone);
  if (!/^09\d{9}$/.test(phone)) {
    fail(res, 400, 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.');
    return;
  }
  const store = getStore();
  const user = await store.userByPhone(phone);
  if (!user || user.role !== 'parent') {
    fail(res, 404, 'این شماره برای والدین ثبت نشده است.');
    return;
  }

  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const otpToken = typeof body.otpToken === 'string' ? body.otpToken : '';

  if (!code) {
    const captchaToken = typeof body.captchaToken === 'string' ? body.captchaToken : '';
    const captchaAnswer = typeof body.captchaAnswer === 'string' ? body.captchaAnswer : '';
    if (!verifyCaptcha(captchaToken, captchaAnswer)) {
      fail(res, 400, 'کد امنیتی درست نیست یا منقضی شده است. کد تازه را وارد کنید.');
      return;
    }
    const issued = issueOtp(phone);
    send(res, 200, {
      otpToken: issued.token,
      demoCode: issued.code,
      message: 'کد تایید برای نمایش نمونه روی همین صفحه نشان داده می‌شود.',
    });
    return;
  }

  if (!otpToken || !verifyOtp(otpToken, phone, code)) {
    fail(res, 401, 'کد تایید درست نیست یا منقضی شده است.');
    return;
  }
  send(res, 200, { token: issueToken(user), user: toPublicUser(user) });
}
