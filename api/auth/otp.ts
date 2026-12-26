import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  generateOtpCode,
  hashOtpCode,
  issueToken,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_SECONDS,
  verifyOtpHash,
  verifyTurnstile,
} from '../_lib/auth';
import { bodyOf, clientKeyOf, fail, methodGuard, send } from '../_lib/http';
import { sendOtpSms, smsConfig } from '../_lib/sms';
import { getStore } from '../_lib/store';
import { toPublicUser, type ParentOtpRecord } from '../_lib/types';

function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  let phone = toLatinDigits(value).replace(/[\s()-]/g, '');
  if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith('0098')) phone = `0${phone.slice(4)}`;
  else if (/^9\d{9}$/.test(phone)) phone = `0${phone}`;
  return phone;
}

function normalizeCode(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return toLatinDigits(String(value)).replace(/\D/g, '');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['POST'])) return;
  const body = bodyOf(req);
  const phone = normalizePhone(body.phone);
  if (!/^09\d{9}$/.test(phone)) {
    fail(res, 400, 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.');
    return;
  }
  const turnstile = await verifyTurnstile(
    body,
    `${clientKeyOf(req)}:otp:${phone}`,
    clientKeyOf(req),
  );
  if (!turnstile.ok) {
    fail(
      res,
      turnstile.rateLimited ? 429 : turnstile.unavailable ? 503 : 400,
      turnstile.rateLimited
        ? 'تلاش‌های ورود زیاد شده است. چند دقیقه بعد دوباره تلاش کنید.'
        : turnstile.unavailable
          ? 'بررسی امنیتی موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.'
          : 'بررسی امنیتی کامل نشد. لطفاً دوباره تلاش کنید.',
    );
    return;
  }
  const store = getStore();
  const user = await store.userByPhone(phone);
  if (!user || user.role !== 'parent') {
    fail(res, 404, 'این شماره برای والدین ثبت نشده است.');
    return;
  }

  const code = normalizeCode(body.code);
  const now = Date.now();

  if (!code) {
    // ---- Request a new code (sent by SMS, or shown in demo mode) ----
    const config = smsConfig();
    if (config.misconfigured) {
      // A real provider was selected but its keys are missing: fail closed,
      // never fall back to showing the code on screen.
      fail(res, 503, 'ارسال پیامک هنوز راه‌اندازی نشده است. لطفاً به دفتر مدرسه اطلاع دهید.');
      return;
    }
    const existing = await store.getParentOtp(phone);
    if (existing) {
      const sinceLast = Math.floor((now - existing.lastSentAt) / 1000);
      if (sinceLast < OTP_RESEND_COOLDOWN_SECONDS) {
        send(res, 429, {
          error: `برای ارسال دوباره کد ${OTP_RESEND_COOLDOWN_SECONDS - sinceLast} ثانیه صبر کنید.`,
          retryAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS - sinceLast,
        });
        return;
      }
      const windowAge = now - existing.windowStartedAt;
      if (windowAge < 60 * 60 * 1000 && existing.sendCount >= OTP_MAX_SENDS_PER_HOUR) {
        send(res, 429, {
          error: 'تعداد کدهای ارسال‌شده زیاد شده است. یک ساعت بعد دوباره تلاش کنید.',
          retryAfterSeconds: Math.ceil((60 * 60 * 1000 - windowAge) / 1000),
        });
        return;
      }
    }
    const freshCode = generateOtpCode();
    const inWindow = !!existing && now - existing.windowStartedAt < 60 * 60 * 1000;
    const record: ParentOtpRecord = {
      phone,
      codeHash: hashOtpCode(phone, freshCode),
      expiresAt: now + OTP_TTL_SECONDS * 1000,
      attempts: 0,
      lastSentAt: now,
      sendCount: (inWindow && existing ? existing.sendCount : 0) + 1,
      windowStartedAt: inWindow && existing ? existing.windowStartedAt : now,
    };
    await store.saveParentOtp(record);
    const result = await sendOtpSms(phone, freshCode);
    if (!result.ok) {
      // Invalidate the code but keep the record so the resend cooldown and
      // hourly cap still apply; log only provider status, never the code.
      await store.saveParentOtp({ ...record, codeHash: '', attempts: OTP_MAX_ATTEMPTS });
      console.error(
        `[sms] OTP send failed provider=${result.provider} detail=${result.detail ?? ''}`,
      );
      fail(res, 502, 'ارسال پیامک انجام نشد. چند دقیقه بعد دوباره تلاش کنید.');
      return;
    }
    if (config.provider === 'demo') {
      send(res, 200, {
        demoCode: freshCode,
        message: 'حالت نمایشی: پنل پیامکی هنوز وصل نشده، کد تایید روی همین صفحه نشان داده می‌شود.',
        expiresInSeconds: OTP_TTL_SECONDS,
        resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      });
      return;
    }
    send(res, 200, {
      message: 'کد تایید پیامک شد. تا ۵ دقیقه معتبر است.',
      expiresInSeconds: OTP_TTL_SECONDS,
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
    return;
  }

  // ---- Verify a code ----
  const record = await store.getParentOtp(phone);
  if (!record || !record.codeHash) {
    fail(res, 401, 'کد فعالی برای این شماره نیست. اول کد تایید بگیرید.');
    return;
  }
  if (record.expiresAt < now) {
    await store.deleteParentOtp(phone);
    fail(res, 401, 'کد تایید منقضی شده است. کد جدید بگیرید.');
    return;
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    fail(res, 429, 'تعداد تلاش‌ها زیاد شده است. کد جدید بگیرید.');
    return;
  }
  if (!verifyOtpHash(phone, code, record.codeHash)) {
    const attempts = record.attempts + 1;
    await store.saveParentOtp({ ...record, attempts });
    if (attempts >= OTP_MAX_ATTEMPTS) {
      fail(res, 429, 'کد اشتباه بود و تعداد تلاش‌ها تمام شد. کد جدید بگیرید.');
      return;
    }
    fail(res, 401, 'کد تایید درست نیست.');
    return;
  }
  await store.deleteParentOtp(phone);
  send(res, 200, { token: issueToken(user), user: toPublicUser(user) });
}
