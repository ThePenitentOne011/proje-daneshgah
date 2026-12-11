/**
 * احراز هویت: هش رمز عبور با scrypt (کتابخانه داخلی Node) و توکن JWT با الگوریتم HS256.
 * وابستگی خارجی نداریم تا نصب روی Vercel ساده و بدون کامپایل بومی (مثل bcrypt) باشد.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import type { AuthUser, Role } from './types';

const JWT_SECRET = process.env.JWT_SECRET || 'demo-secret-change-in-production';

/* ---------------- رمز عبور (scrypt) ---------------- */

/** قالب ذخیره‌سازی: scrypt$<salt-hex>$<hash-hex> */
export function hashPassword(plain: string, saltHex?: string): string {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : randomBytes(16);
  const derived = scryptSync(plain, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(plain: string, stored: string | null): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const derived = scryptSync(plain, salt, expected.length);
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/* ---------------- JWT (HS256) ---------------- */

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

export function signJwt(payload: Record<string, unknown>, expiresInSec = 60 * 60 * 12): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec }));
  const signature = base64url(
    createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest(),
  );
  return `${header}.${body}.${signature}`;
}

export function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expected = base64url(
    createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest(),
  );
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(fromBase64url(body).toString('utf8')) as Record<string, unknown>;
    const exp = typeof payload.exp === 'number' ? payload.exp : 0;
    if (exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

/** توکن نشست کاربر بعد از ورود موفق. */
export function issueSessionToken(user: { id: number; role: Role; name: string }): string {
  return signJwt({ sub: user.id, role: user.role, name: user.name });
}

/** خواندن کاربر از هدر Authorization: Bearer <token> */
export function authUserFromHeader(authorization: string | undefined): AuthUser | null {
  if (!authorization || !authorization.startsWith('Bearer ')) return null;
  const payload = verifyJwt(authorization.slice('Bearer '.length).trim());
  if (!payload) return null;
  const id = typeof payload.sub === 'number' ? payload.sub : Number(payload.sub);
  const role = payload.role as Role;
  const name = typeof payload.name === 'string' ? payload.name : '';
  if (!id || !['principal', 'teacher', 'student', 'parent'].includes(role)) return null;
  return { id, role, name };
}
