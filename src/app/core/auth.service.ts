import { Injectable, signal } from '@angular/core';
import { displayLabel, type PublicUser } from './models';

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
    const safeUser = { ...user, name: displayLabel(user) };
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    this.user.set(safeUser);
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.user.set(null);
  }

  private readUser(): PublicUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const user = JSON.parse(raw) as PublicUser;
      return { ...user, name: displayLabel(user) };
    } catch {
      return null;
    }
  }
}
