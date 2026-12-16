import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import type { Role } from './types';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const OTP_TTL_SECONDS = 60 * 5;
const HUMAN_CHECK_TTL_SECONDS = 60 * 10;
const HUMAN_CHECK_MIN_AGE_MS = 1200;
const AUTH_RATE_WINDOW_MS = 10 * 60 * 1000;
const AUTH_RATE_LIMIT = 20;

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

interface HumanCheckPayload {
  purpose: 'human-check';
  nonce: string;
  issuedAt: number;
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



const authAttempts = new Map<string, number[]>();

export function issueHumanCheck(): { token: string } {
  const now = Date.now();
  const token = encode({
    purpose: 'human-check',
    nonce: randomBytes(12).toString('hex'),
    issuedAt: now,
    exp: Math.floor(now / 1000) + HUMAN_CHECK_TTL_SECONDS,
  } satisfies HumanCheckPayload);
  return { token };
}

export interface HumanCheckResult {
  ok: boolean;
  rateLimited?: boolean;
}

/**
 * A deliberately simple checkbox check for school users. The signed,
 * short-lived token proves the form was issued by this server; the minimum
 * age and empty honeypot catch instant form-filling bots, and the per-client
 * attempt window slows repeated automated submissions. This is a friction
 * check, not a substitute for a managed CAPTCHA on a high-traffic site.
 */
export function verifyHumanCheck(
  body: Record<string, unknown>,
  clientKey: string,
): HumanCheckResult {
  const now = Date.now();
  const key = clientKey || 'unknown';
  const recent = (authAttempts.get(key) ?? []).filter(
    (attempt) => now - attempt < AUTH_RATE_WINDOW_MS,
  );
  recent.push(now);
  authAttempts.set(key, recent);
  if (recent.length > AUTH_RATE_LIMIT) return { ok: false, rateLimited: true };

  if (body.notRobot !== true) return { ok: false };
  if (typeof body.website === 'string' && body.website.trim()) return { ok: false };
  const token = typeof body.humanToken === 'string' ? body.humanToken : '';
  const payload = decode<HumanCheckPayload>(token);
  if (!payload || payload.purpose !== 'human-check' || !payload.nonce) {
    return { ok: false };
  }
  if (!Number.isFinite(payload.issuedAt) || now - payload.issuedAt < HUMAN_CHECK_MIN_AGE_MS) {
    return { ok: false };
  }
  return { ok: true };
}
