// Server-side SMS sending for parent OTP codes.
//
// Provider is chosen with SMS_PROVIDER (smsir | kavenegar | melipayamak | demo).
// Keys live only in Vercel environment variables and are never sent to the
// browser. If SMS_PROVIDER names a real provider but its credentials are
// missing, sending fails closed (no demo code is ever leaked in that case).
// Demo mode (no provider configured) is for the classroom presentation:
// the OTP endpoint returns the code on screen, clearly marked as demo.

export type SmsProvider = 'smsir' | 'kavenegar' | 'melipayamak' | 'demo';

export interface SmsConfig {
  provider: SmsProvider;
  /** True when a real provider is selected but its credentials are missing. */
  misconfigured: boolean;
}

function env(name: string): string {
  return (process.env[name] ?? '').trim();
}

export function smsConfig(): SmsConfig {
  const raw = env('SMS_PROVIDER').toLowerCase();
  if (raw === 'smsir' || raw === 'sms.ir') {
    const templateId = Number(env('SMSIR_TEMPLATE_ID'));
    const ready = !!env('SMSIR_API_KEY') && Number.isInteger(templateId) && templateId > 0;
    return { provider: 'smsir', misconfigured: !ready };
  }
  if (raw === 'kavenegar') {
    return { provider: 'kavenegar', misconfigured: !env('KAVENEGAR_API_KEY') };
  }
  if (raw === 'melipayamak') {
    const ready =
      !!env('MELIPAYAMAK_USERNAME') &&
      !!env('MELIPAYAMAK_PASSWORD') &&
      (!!env('MELIPAYAMAK_FROM') || !!env('MELIPAYAMAK_BODY_ID'));
    return { provider: 'melipayamak', misconfigured: !ready };
  }
  // Unset, "demo", or anything unrecognised: presentation mode, no real SMS.
  return { provider: 'demo', misconfigured: false };
}

export interface SmsSendResult {
  ok: boolean;
  provider: SmsProvider;
  /** Provider-side status/detail for server logs; never contains the code. */
  detail?: string;
}

function otpMessage(code: string): string {
  return `کد تایید ورود به سامانه مدرسه: ${code}\nاین کد را با کسی به اشتراک نگذارید.`;
}

async function sendSmsIr(phone: string, code: string): Promise<SmsSendResult> {
  // SMS.ir fast-send (ارسال سریع) verify template: the template is created in
  // the panel under Developers > Fast Send with a placeholder such as #CODE#
  // and must be approved before use. It goes through the service line, so it
  // is not filtered as advertising. Docs: https://sms.ir (API v1).
  const paramName = env('SMSIR_PARAM_NAME') || 'CODE';
  try {
    const response = await fetch('https://api.sms.ir/v1/send/verify', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-api-key': env('SMSIR_API_KEY'),
      },
      body: JSON.stringify({
        mobile: phone,
        templateId: Number(env('SMSIR_TEMPLATE_ID')),
        parameters: [{ name: paramName, value: code }],
      }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await response.json().catch(() => null)) as {
      status?: number;
      message?: string;
    } | null;
    // status 1 = accepted ("موفق"); anything else is a provider error whose
    // Persian message is logged server-side only, never shown to the client.
    const ok = response.ok && data?.status === 1;
    return {
      ok,
      provider: 'smsir',
      detail: `status=${data?.status ?? response.status}${ok ? '' : ` message=${data?.message ?? ''}`}`,
    };
  } catch (error) {
    return { ok: false, provider: 'smsir', detail: error instanceof Error ? error.name : 'error' };
  }
}

async function sendKavenegar(phone: string, code: string): Promise<SmsSendResult> {
  const apiKey = env('KAVENEGAR_API_KEY');
  const template = env('KAVENEGAR_TEMPLATE');
  try {
    let response: Response;
    if (template) {
      // Verify/lookup (pattern) sending: needs a template approved in the
      // Kavenegar panel, e.g. "کد تایید شما: %token". Best for OTP because
      // it uses the service line and is not filtered as advertising.
      const params = new URLSearchParams({ receptor: phone, token: code, template });
      response = await fetch(
        `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json?${params}`,
        { signal: AbortSignal.timeout(10000) },
      );
    } else {
      const form = new URLSearchParams({ receptor: phone, message: otpMessage(code) });
      const sender = env('KAVENEGAR_SENDER');
      if (sender) form.set('sender', sender);
      response = await fetch(
        `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/sms/send.json`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: form,
          signal: AbortSignal.timeout(10000),
        },
      );
    }
    const data = (await response.json().catch(() => null)) as {
      return?: { status?: number; message?: string };
    } | null;
    const status = data?.return?.status;
    return {
      ok: response.ok && status === 200,
      provider: 'kavenegar',
      detail: `status=${status ?? response.status}`,
    };
  } catch (error) {
    return {
      ok: false,
      provider: 'kavenegar',
      detail: error instanceof Error ? error.name : 'error',
    };
  }
}

async function sendMeliPayamak(phone: string, code: string): Promise<SmsSendResult> {
  const username = env('MELIPAYAMAK_USERNAME');
  const password = env('MELIPAYAMAK_PASSWORD');
  const bodyId = env('MELIPAYAMAK_BODY_ID');
  try {
    // With a bodyId (الگوی خدماتی اشتراکی) the code goes through the shared
    // service line; otherwise a plain send from the panel line (MELIPAYAMAK_FROM).
    const url = bodyId
      ? 'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber'
      : 'https://rest.payamak-panel.com/api/SendSMS/SendSMS';
    const payload = bodyId
      ? { username, password, text: code, to: phone, bodyId: Number(bodyId) }
      : {
          username,
          password,
          to: phone,
          from: env('MELIPAYAMAK_FROM'),
          text: otpMessage(code),
          isflash: false,
        };
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await response.json().catch(() => null)) as {
      Value?: string;
      RetStatus?: number;
      StrRetStatus?: string;
    } | null;
    // RetStatus 1 = accepted; Value holds the message id on success and a
    // negative error code on failure.
    const ok = response.ok && data?.RetStatus === 1 && !!data?.Value && !data.Value.startsWith('-');
    return {
      ok,
      provider: 'melipayamak',
      detail: `retStatus=${data?.RetStatus ?? response.status}`,
    };
  } catch (error) {
    return {
      ok: false,
      provider: 'melipayamak',
      detail: error instanceof Error ? error.name : 'error',
    };
  }
}

/**
 * Send an OTP code by SMS. In demo mode nothing is sent and ok=true is
 * returned so the caller can show the code on screen (presentation only).
 */
export async function sendOtpSms(phone: string, code: string): Promise<SmsSendResult> {
  const config = smsConfig();
  if (config.misconfigured) {
    return { ok: false, provider: config.provider, detail: 'missing-credentials' };
  }
  if (config.provider === 'smsir') return sendSmsIr(phone, code);
  if (config.provider === 'kavenegar') return sendKavenegar(phone, code);
  if (config.provider === 'melipayamak') return sendMeliPayamak(phone, code);
  return { ok: true, provider: 'demo', detail: 'demo-mode' };
}
