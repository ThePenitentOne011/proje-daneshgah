import { Injectable, signal } from '@angular/core';
import type { PublicUser } from './models';

const TOKEN_KEY = 'pd_token';
const USER_KEY = 'pd_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<PublicUser | null>(this.readUser());

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  get isLoggedIn(): boolean {
    return !!this.token && !!this.user();
  }

  saveSession(token: string, user: PublicUser): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.user.set(user);
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.user.set(null);
  }

  private readUser(): PublicUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as PublicUser) : null;
    } catch {
      return null;
    }
  }
}
