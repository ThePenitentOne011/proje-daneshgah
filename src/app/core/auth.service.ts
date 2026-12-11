import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import type { CurrentUser, Role } from './models';

interface LoginResponse {
  token: string;
  user: CurrentUser;
}

const TOKEN_KEY = 'pd_token';
const USER_KEY = 'pd_user';

/** نگهداری نشست کاربر و عملیات ورود/خروج. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly currentUser = signal<CurrentUser | null>(this.readStoredUser());

  constructor(private http: HttpClient) {}

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  get isLoggedIn(): boolean {
    return !!this.token && !!this.currentUser();
  }

  /** صفحه خانه هر نقش بعد از ورود. */
  homeRoute(role: Role): string {
    return `/${role}`;
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>('/api/auth/login', { username, password })
      .pipe(tap((res) => this.saveSession(res)));
  }

  /** مرحله اول ورود والدین: ساخت کد یک‌بارمصرف (شبیه‌سازی پیامک). */
  requestOtp(phone: string): Observable<{ otpToken: string; demoCode: string; message: string }> {
    return this.http.post<{ otpToken: string; demoCode: string; message: string }>(
      '/api/auth/otp',
      { phone },
    );
  }

  /** مرحله دوم ورود والدین: بررسی کد. */
  verifyOtp(phone: string, code: string, otpToken: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>('/api/auth/otp', { phone, code, otpToken })
      .pipe(tap((res) => this.saveSession(res)));
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
  }

  private saveSession(res: LoginResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.currentUser.set(res.user);
  }

  private readStoredUser(): CurrentUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as CurrentUser) : null;
    } catch {
      return null;
    }
  }
}
