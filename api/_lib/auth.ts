import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import type { Role } from './types';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const OTP_TTL_SECONDS = 60 * 5;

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
