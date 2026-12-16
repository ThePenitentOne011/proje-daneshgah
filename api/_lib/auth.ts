import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import type { Role } from './types';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const OTP_TTL_SECONDS = 60 * 5;
const CAPTCHA_TTL_SECONDS = 60 * 5;

export interface TokenPayload {
  sub: number;
  role: Role;
  name: string;
  exp: number;
}

interface OtpPayload {
  phone: string;
  codeHash: string;
  exp: number;
}

interface CaptchaPayload {
  purpose: 'captcha';
  nonce: string;
  answerHash: string;
  exp: number;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function sign(data: string): string {
  return base64url(createHmac('sha256', SECRET).update(data).digest());
}

function encode(payload: object): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify(payload));
  return `${header}.${body}.${sign(`${header}.${body}`)}`;
}

function decode<T>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const expected = sign(`${parts[0]}.${parts[1]}`);
  const given = Buffer.from(parts[2]);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
    ) as T & { exp?: number };
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const derived = scryptSync(password, salt, expected.length);
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function issueToken(user: { id: number; role: Role; name: string }): string {
  return encode({
    sub: user.id,
    role: user.role,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  } satisfies TokenPayload);
}

export function readToken(authorization: string | undefined): TokenPayload | null {
  if (!authorization || !authorization.startsWith('Bearer ')) return null;
  return decode<TokenPayload>(authorization.slice('Bearer '.length).trim());
}

function hashCode(phone: string, code: string): string {
  return createHmac('sha256', SECRET).update(`${phone}:${code}`).digest('hex');
}

export function issueOtp(phone: string): { code: string; token: string } {
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const token = encode({
    phone,
    codeHash: hashCode(phone, code),
    exp: Math.floor(Date.now() / 1000) + OTP_TTL_SECONDS,
  } satisfies OtpPayload);
  return { code, token };
}

export function verifyOtp(token: string, phone: string, code: string): boolean {
  const payload = decode<OtpPayload>(token);
  if (!payload || payload.phone !== phone) return false;
  const given = Buffer.from(hashCode(phone, code));
  const want = Buffer.from(payload.codeHash);
  return given.length === want.length && timingSafeEqual(given, want);
}


function normalizeCaptcha(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\s-]/g, '')
    .toUpperCase();
}

function hashCaptcha(nonce: string, answer: string): string {
  return createHmac('sha256', SECRET).update(`captcha:${nonce}:${answer}`).digest('hex');
}

export function issueCaptcha(): { token: string; image: string } {
  // Unambiguous characters only (no 0/O, 1/I/L) so parents can read it easily.
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(5);
  const answer = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
  const nonce = randomBytes(12).toString('hex');
  const token = encode({
    purpose: 'captcha',
    nonce,
    answerHash: hashCaptcha(nonce, answer),
    exp: Math.floor(Date.now() / 1000) + CAPTCHA_TTL_SECONDS,
  } satisfies CaptchaPayload);

  const noise = randomBytes(24);
  const lines = Array.from({ length: 5 }, (_, i) => {
    const y1 = 8 + (noise[i * 3] % 44);
    const y2 = 8 + (noise[i * 3 + 1] % 44);
    const bend = 40 + (noise[i * 3 + 2] % 120);
    return `<path d="M0 ${y1} Q ${bend} ${y2} 200 ${y1}" fill="none" stroke="#9db8bd" stroke-width="2" opacity=".55"/>`;
  }).join('');
  const dots = Array.from({ length: 28 }, (_, i) => {
    const x = noise[(i * 7) % noise.length] % 200;
    const y = noise[(i * 11 + 3) % noise.length] % 60;
    return `<circle cx="${x}" cy="${y}" r="1.6" fill="#315c63" opacity=".28"/>`;
  }).join('');
  const chars = Array.from(answer, (char, i) => {
    const x = 28 + i * 38;
    const y = 40 + ((noise[i + 15] % 9) - 4);
    const rotate = (noise[i + 20] % 25) - 12;
    return `<text x="${x}" y="${y}" transform="rotate(${rotate} ${x} ${y})" font-family="monospace" font-size="34" font-weight="700" fill="#24474d">${char}</text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60" viewBox="0 0 200 60"><rect width="200" height="60" rx="12" fill="#eef3f1"/>${lines}${dots}${chars}</svg>`;
  return { token, image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}

export function verifyCaptcha(token: string, answer: string): boolean {
  const payload = decode<CaptchaPayload>(token);
  if (!payload || payload.purpose !== 'captcha' || !payload.nonce) return false;
  const normalized = normalizeCaptcha(answer);
  if (normalized.length !== 5) return false;
  const given = Buffer.from(hashCaptcha(payload.nonce, normalized));
  const want = Buffer.from(payload.answerHash);
  return given.length === want.length && timingSafeEqual(given, want);
}
